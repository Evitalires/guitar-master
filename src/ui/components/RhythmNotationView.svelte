<script lang="ts">
import type { Snippet } from "svelte";
import { STRING_LABELS } from "../../engine/technique";
import {
  SONG_BEAT_WIDTH,
  SONG_START_X,
  previewLaps,
} from "../../renderer/highway-projection";
import { displayBeat } from "../../renderer/highway-songs";
import type { PlaybackClock } from "../../renderer/playback-clock";
import type {
  RhythmChart,
  RhythmChartEvent,
} from "../../renderer/rhythm-chart";
import { markProjection } from "./projection-marker";
import { chartBarlineX, lyricRows, secondaryBeams } from "./staff";

interface Props {
  ariaLabel?: string;
  compact?: boolean;
  /** Keep the instrument above expandable annotations during playback. */
  instrument?: Snippet;
  showFingeringControl?: boolean;
  visible?: Record<LayerId, boolean>;
  chartMaxHeight?: number;
  /** Song chart; when omitted the fixed five-bar specimen renders. */
  chart?: RhythmChart;
  /** Drives the horizontal follow when a chart is shown. */
  playing?: boolean;
  /**
   * Shared Mock Loop clock. When present the chart translates under a fixed
   * playhead instead of scroll-following on its own.
   */
  clock?: PlaybackClock;
  /** Overrides the tempo label when the shared clock runs at another BPM. */
  tempo?: number;
  tempoUnit?: number;
}

let {
  ariaLabel,
  chart,
  playing = true,
  clock,
  tempo,
  tempoUnit = 1,
  compact = false,
  instrument,
  showFingeringControl = false,
  visible = $bindable({
    chords: true,
    fretboards: true,
    fingering: false,
    counts: true,
    strums: true,
    lyrics: true,
    nav: true,
  }),
  chartMaxHeight,
}: Props = $props();

type RhythmEventKind = RhythmChartEvent["kind"] | "rest4" | "rest8";
type StrumDirection = "down" | "up" | "mute" | "ghost";
type LayerId =
  | "chords"
  | "fretboards"
  | "fingering"
  | "counts"
  | "strums"
  | "lyrics"
  | "nav";

interface RhythmEvent {
  readonly measure: number;
  readonly beat: number;
  readonly value: 1 | 2 | 4 | 8 | 16;
  readonly kind: RhythmEventKind;
  readonly beam?: string;
  readonly triplet?: boolean;
  readonly strum?: StrumDirection;
  readonly accent?: boolean;
  readonly staccato?: boolean;
  readonly dotted?: boolean;
  readonly syllable?: string;
}

/** Fields shared by the specimen events and the song chart events. */
type GlyphEvent = Pick<
  RhythmEvent,
  | "value"
  | "kind"
  | "beam"
  | "strum"
  | "accent"
  | "staccato"
  | "dotted"
  | "syllable"
> & {
  /** Diatonic staff step for pitched chart notes (C4 = 28). */
  readonly step?: number;
  readonly natural?: boolean;
  /** Accidental drawn before the head (-1 flat, 1 sharp). */
  readonly accidental?: -2 | -1 | 0 | 1 | 2;
};

interface LayerToggle {
  readonly id: LayerId;
  readonly label: string;
  readonly hint: string;
}

interface MicroChord {
  readonly name: string;
  readonly roman: string;
  readonly fn: string;
  /** Low E to high e: fret number, "x" for muted, 0 for open. */
  readonly frets: readonly (number | "x")[];
}

interface BeamSpan {
  readonly x1: number;
  readonly x2: number;
  readonly double: boolean;
}

/** Horizontal beam for a chart group, at the common stem end. */
interface ChartBeam {
  readonly id: string;
  readonly x1: number;
  readonly x2: number;
  readonly y: number;
  readonly down: boolean;
  readonly secondary: ReturnType<typeof secondaryBeams>;
}

interface RhythmTie {
  readonly fromMeasure: number;
  readonly fromBeat: number;
  readonly toMeasure: number;
  readonly toBeat: number;
}

interface CountToken {
  readonly measure: number;
  readonly beat: number;
  readonly text: string;
}

const MEASURE_WIDTH = 200;
const STAFF_START_X = 48;
const STAFF_TOP = 134;
const STAFF_GAP = 6;
const STAFF_BOTTOM = STAFF_TOP + 4 * STAFF_GAP;
const SLASH_Y = STAFF_TOP + 2 * STAFF_GAP;
const STEM_TOP = SLASH_Y - 26;
const STEM_LENGTH = 26;
const STEM_OFFSET = 5.4;
/** Diatonic steps of the treble staff: E4 bottom, B4 middle, F5 top. */
const CHART_BOTTOM_STEP = 30;
const CHART_MIDDLE_STEP = 34;
const CHART_TOP_STEP = 38;
const BEAM_Y = STEM_TOP;
const ACCENT_Y = 116;
const TRIPLET_Y = STEM_TOP - 12;
const NAV_Y = 12;
const ENDING_Y = 28;
const CHORD_NAME_Y = 46;
const CHORD_ROMAN_Y = 58;
const MICRO_TOP = 62;
const FINGER_Y = 170;
const COUNT_Y = 184;
const DYNAMIC_Y = 198;
const STRUM_Y = 216;
const LYRIC_Y = 232;
const SIX_EIGHT_INDEX = 4;
const SIX_EIGHT_WIDTH = 150;
const SIX_EIGHT_GAP = 34;
const SIX_EIGHT_START = STAFF_START_X + 4 * MEASURE_WIDTH + SIX_EIGHT_GAP;
const MEASURE_FOUR_END = STAFF_START_X + 4 * MEASURE_WIDTH;
const VIEW_WIDTH = SIX_EIGHT_START + SIX_EIGHT_WIDTH + 16;
const VIEW_HEIGHT = 248;

/** Scrolling chart geometry: one beat of the song owns this many pixels. */
const CHART_BEAT_WIDTH = SONG_BEAT_WIDTH;
const CHART_START_X = SONG_START_X;
// Keep horizontal time independent of the annotation rows.
const chartTop = $derived(clock ? 102 : 28);
const beatWidth = $derived(clock ? CHART_BEAT_WIDTH : 144);
const lyrics = $derived(lyricRows(chart?.events ?? [], beatWidth));
// Reserve the annotation rows in the lab. Removing just one aid must not
// change staff scale, move the instrument below it or clip a restored lyric.
const extraLyricHeight = $derived(
  clock || visible.lyrics
    ? Math.max(0, ...lyrics.map((label) => label.row)) * 12
    : 0,
);
const chartHeight = $derived(
  (clock ? 144 : VIEW_HEIGHT - chartTop) + extraLyricHeight,
);
const renderedHeight = $derived(
  Math.min(chartMaxHeight ?? chartHeight, clock ? 128 : chartHeight),
);
const CHART_END_PADDING = 30;

const LAYERS: readonly LayerToggle[] = [
  { id: "chords", label: "Chords", hint: "Cmaj7 · I" },
  { id: "fretboards", label: "Fretboards", hint: "▤" },
  { id: "fingering", label: "Fingering", hint: "E×…e0" },
  { id: "counts", label: "Counts", hint: "1 e & a" },
  { id: "strums", label: "Strums", hint: "↓ ↑ X" },
  { id: "lyrics", label: "Lyrics", hint: "abc" },
  { id: "nav", label: "Dynamics & Nav", hint: "mf ||:" },
];

function toggleLayer(id: LayerId): void {
  visible[id] = !visible[id];
}

const CHORDS: readonly MicroChord[] = [
  {
    name: "Cmaj7",
    roman: "I",
    fn: "TONIC",
    frets: ["x", 3, 2, 0, 0, 0],
  },
  {
    name: "Am7",
    roman: "vi",
    fn: "SUBMEDIANT",
    frets: ["x", 0, 2, 0, 1, 0],
  },
  {
    name: "Dm7",
    roman: "ii",
    fn: "PREDOMINANT",
    frets: ["x", "x", 0, 2, 1, 1],
  },
  {
    name: "G7",
    roman: "V",
    fn: "DOMINANT",
    frets: [3, 2, 0, 0, 0, 1],
  },
];

interface FingeringRow {
  readonly measure: number;
  readonly x: number;
  readonly label: string;
}

function fretToken(marker: number | "x"): string {
  return marker === "x" ? "×" : String(marker);
}

/** One string/fret readout per bar, low E to high e. */
const FINGERING_ROWS: readonly FingeringRow[] = Array.from(
  { length: 5 },
  (_, measure) => {
    const chord = measure === SIX_EIGHT_INDEX ? CHORDS[0] : CHORDS[measure];
    return {
      measure,
      x:
        measure === SIX_EIGHT_INDEX
          ? SIX_EIGHT_START + SIX_EIGHT_WIDTH / 2
          : chordCenter(measure),
      label: chord
        ? chord.frets
            .map(
              (marker, index) =>
                `${STRING_LABELS[index] ?? "?"}${fretToken(marker)}`,
            )
            .join(" ")
        : "",
    };
  },
);

const EVENTS: readonly RhythmEvent[] = [
  // Measure 1 · quarter, dotted quarter + eighth, four beamed sixteenths.
  {
    measure: 0,
    beat: 0,
    value: 4,
    kind: "note",
    strum: "down",
    accent: true,
    syllable: "Hold",
  },
  {
    measure: 0,
    beat: 1,
    value: 4,
    kind: "note",
    strum: "down",
    dotted: true,
    syllable: "the",
  },
  {
    measure: 0,
    beat: 2.5,
    value: 8,
    kind: "note",
    strum: "up",
  },
  {
    measure: 0,
    beat: 3,
    value: 16,
    kind: "note",
    beam: "m1-16",
    strum: "down",
    syllable: "line",
  },
  {
    measure: 0,
    beat: 3.25,
    value: 16,
    kind: "note",
    beam: "m1-16",
    strum: "up",
  },
  {
    measure: 0,
    beat: 3.5,
    value: 16,
    kind: "note",
    beam: "m1-16",
    strum: "down",
  },
  {
    measure: 0,
    beat: 3.75,
    value: 16,
    kind: "note",
    beam: "m1-16",
    strum: "up",
  },
  // Measure 2 · two eighth pairs, quarter, eighth rest, ghost eighth.
  {
    measure: 1,
    beat: 0,
    value: 8,
    kind: "note",
    beam: "m2-8",
    strum: "down",
    syllable: "Ev-",
  },
  { measure: 1, beat: 0.5, value: 8, kind: "note", beam: "m2-8", strum: "up" },
  {
    measure: 1,
    beat: 1,
    value: 8,
    kind: "note",
    beam: "m2-8b",
    strum: "down",
    syllable: "ery",
  },
  { measure: 1, beat: 1.5, value: 8, kind: "note", beam: "m2-8b", strum: "up" },
  {
    measure: 1,
    beat: 2,
    value: 4,
    kind: "note",
    strum: "down",
    accent: true,
    syllable: "time",
  },
  { measure: 1, beat: 3, value: 8, kind: "rest8" },
  {
    measure: 1,
    beat: 3.5,
    value: 8,
    kind: "note",
    strum: "ghost",
    syllable: "we",
  },
  // Measure 3 · triplet bracket, quarter, beamed eighths, tied quarter.
  {
    measure: 2,
    beat: 0,
    value: 8,
    kind: "note",
    beam: "m3-trip",
    triplet: true,
    strum: "down",
    syllable: "sing",
  },
  {
    measure: 2,
    beat: 1 / 3,
    value: 8,
    kind: "note",
    beam: "m3-trip",
    triplet: true,
    strum: "up",
  },
  {
    measure: 2,
    beat: 2 / 3,
    value: 8,
    kind: "note",
    beam: "m3-trip",
    triplet: true,
    strum: "down",
  },
  {
    measure: 2,
    beat: 1,
    value: 4,
    kind: "note",
    strum: "down",
    accent: true,
    syllable: "it",
  },
  { measure: 2, beat: 2, value: 8, kind: "note", beam: "m3-8", strum: "down" },
  { measure: 2, beat: 2.5, value: 8, kind: "note", beam: "m3-8", strum: "up" },
  {
    measure: 2,
    beat: 3,
    value: 4,
    kind: "note",
    strum: "down",
    syllable: "out",
  },
  // Measure 4 · tied quarter, quarter rest, staccato eighth + rest, X chuck.
  {
    measure: 3,
    beat: 0,
    value: 4,
    kind: "note",
  },
  { measure: 3, beat: 1, value: 4, kind: "rest4" },
  {
    measure: 3,
    beat: 2,
    value: 8,
    kind: "note",
    strum: "down",
    staccato: true,
  },
  { measure: 3, beat: 2.5, value: 8, kind: "rest8" },
  {
    measure: 3,
    beat: 3,
    value: 4,
    kind: "mute",
    strum: "mute",
    accent: true,
    syllable: "chuck",
  },
];

const SIX_EIGHT_EVENTS: readonly RhythmEvent[] = [
  // Two beamed groups of three eighths: 1 2 3 / 4 5 6.
  {
    measure: 4,
    beat: 0,
    value: 8,
    kind: "note",
    beam: "68a",
    strum: "down",
    syllable: "One-and-a",
  },
  { measure: 4, beat: 0.5, value: 8, kind: "note", beam: "68a", strum: "up" },
  { measure: 4, beat: 1, value: 8, kind: "note", beam: "68a", strum: "down" },
  {
    measure: 4,
    beat: 1.5,
    value: 8,
    kind: "note",
    beam: "68b",
    strum: "up",
    syllable: "Two-and-a",
  },
  { measure: 4, beat: 2, value: 8, kind: "note", beam: "68b", strum: "down" },
  { measure: 4, beat: 2.5, value: 8, kind: "note", beam: "68b", strum: "up" },
];

const ALL_EVENTS: readonly RhythmEvent[] = [...EVENTS, ...SIX_EIGHT_EVENTS];

const COUNT_TOKENS: readonly CountToken[] = [
  { measure: 0, beat: 0, text: "1" },
  { measure: 0, beat: 1, text: "2" },
  { measure: 0, beat: 2.5, text: "&" },
  { measure: 0, beat: 3, text: "4" },
  { measure: 0, beat: 3.25, text: "e" },
  { measure: 0, beat: 3.5, text: "&" },
  { measure: 0, beat: 3.75, text: "a" },
  { measure: 1, beat: 0, text: "1" },
  { measure: 1, beat: 0.5, text: "&" },
  { measure: 1, beat: 1, text: "2" },
  { measure: 1, beat: 1.5, text: "&" },
  { measure: 1, beat: 2, text: "3" },
  { measure: 1, beat: 3, text: "4" },
  { measure: 1, beat: 3.5, text: "&" },
  { measure: 2, beat: 0, text: "1" },
  { measure: 2, beat: 1 / 3, text: "&" },
  { measure: 2, beat: 2 / 3, text: "a" },
  { measure: 2, beat: 1, text: "2" },
  { measure: 2, beat: 2, text: "3" },
  { measure: 2, beat: 2.5, text: "&" },
  { measure: 2, beat: 3, text: "4" },
  { measure: 3, beat: 0, text: "1" },
  { measure: 3, beat: 1, text: "2" },
  { measure: 3, beat: 2, text: "3" },
  { measure: 3, beat: 2.5, text: "&" },
  { measure: 3, beat: 3, text: "4" },
  { measure: 4, beat: 0, text: "1" },
  { measure: 4, beat: 0.5, text: "2" },
  { measure: 4, beat: 1, text: "3" },
  { measure: 4, beat: 1.5, text: "4" },
  { measure: 4, beat: 2, text: "5" },
  { measure: 4, beat: 2.5, text: "6" },
];

const TIES: readonly RhythmTie[] = [
  { fromMeasure: 2, fromBeat: 3, toMeasure: 3, toBeat: 0 },
];

function measureX(index: number): number {
  return index === SIX_EIGHT_INDEX
    ? SIX_EIGHT_START
    : STAFF_START_X + index * MEASURE_WIDTH;
}

function beatX(measure: number, beat: number): number {
  const base = measureX(measure);
  if (measure === SIX_EIGHT_INDEX) {
    const left = base + 28;
    const right = base + SIX_EIGHT_WIDTH - 10;
    return left + (beat / 3) * (right - left);
  }
  const left = measure === 0 ? base + 36 : base + 12;
  const right = base + MEASURE_WIDTH - 12;
  return left + (beat / 4) * (right - left);
}

function chordCenter(index: number): number {
  return measureX(index) + MEASURE_WIDTH / 2;
}

function stemX(noteX: number): number {
  return noteX + STEM_OFFSET;
}

/** Stem side for a pitched note: down on and above the middle line. */
function stemXFor(noteX: number, down: boolean): number {
  return down ? noteX - STEM_OFFSET : noteX + STEM_OFFSET;
}

/** Concert-pitch Y on the chart staff (C4 = step 28). */
function chartStepY(step: number): number {
  return STAFF_BOTTOM - (step - CHART_BOTTOM_STEP) * (STAFF_GAP / 2);
}

/** Ledger lines needed above or below the chart staff. */
function chartLedgerYs(step: number): number[] {
  const ys: number[] = [];
  if (step < CHART_BOTTOM_STEP) {
    for (let line = CHART_BOTTOM_STEP - 2; line >= step; line -= 2) {
      ys.push(chartStepY(line));
    }
  } else if (step > CHART_TOP_STEP) {
    for (let line = CHART_TOP_STEP + 2; line <= step; line += 2) {
      ys.push(chartStepY(line));
    }
  }
  return ys;
}

function tieStartY(): number {
  return SLASH_Y + 9;
}

const BEAMS: readonly BeamSpan[] = (() => {
  const groups = new Map<string, RhythmEvent[]>();
  for (const event of ALL_EVENTS) {
    if (!event.beam) {
      continue;
    }
    const list = groups.get(event.beam) ?? [];
    list.push(event);
    groups.set(event.beam, list);
  }
  const spans: BeamSpan[] = [];
  for (const list of groups.values()) {
    const sorted = [...list].sort((a, b) => a.beat - b.beat);
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    if (!first || !last) {
      continue;
    }
    spans.push({
      x1: stemX(beatX(first.measure, first.beat)),
      x2: stemX(beatX(last.measure, last.beat)),
      double: sorted.some((event) => event.value >= 16),
    });
  }
  return spans;
})();

const TRIPLET_X1 = beatX(2, 0);
const TRIPLET_X2 = beatX(2, 2 / 3);

const STROKE_CLASS: Record<StrumDirection, string> = {
  down: "↓",
  up: "↑",
  mute: "X",
  ghost: "↓",
};

const chartTotalBeats = $derived(
  chart ? chart.pickup + chart.bars * chart.beatsPerBar : 0,
);
const chartWidth = $derived(chartX(chartTotalBeats) + CHART_END_PADDING);
const chartTimeSignature = $derived(
  chart ? `${chart.timeSignature[0]}/${chart.timeSignature[1]}` : "4/4",
);
const resolvedAriaLabel = $derived(
  ariaLabel ??
    (chart
      ? `${chart.title} pitched rhythm and strum chart`
      : "Standalone rhythm and strumming notation specimen"),
);
const chartDescription = $derived(
  chart
    ? `${chart.title}: ${chart.bars} bars in ${chartTimeSignature}, pickup ${chart.pickup} beats, ${chart.events.length} written events in treble clef, ${chart.loopBeats}-beat loop.`
    : "",
);
const activeLayers = $derived(
  chart
    ? LAYERS.filter(
        (layer) =>
          ["chords", "counts", "strums", "lyrics"].includes(layer.id) ||
          (showFingeringControl && layer.id === "fingering"),
      )
    : LAYERS,
);

function chartX(beat: number): number {
  return CHART_START_X + (clock ? 0 : 16) + beat * beatWidth;
}

const chartBarlines = $derived.by(() => {
  if (!chart) {
    return [] as number[];
  }
  const xs: number[] = [];
  for (let bar = 0; bar < chart.bars; bar += 1) {
    const beat = chart.pickup + bar * chart.beatsPerBar;
    if (clock && beat === 0) continue;
    const previousBeat = chart.events.reduce(
      (latest, event) =>
        event.beat < beat ? Math.max(latest, event.beat) : latest,
      Number.NEGATIVE_INFINITY,
    );
    xs.push(
      chartBarlineX(
        chartX(beat),
        chart.events.find((event) => event.beat === beat),
        chartX(previousBeat) + 9,
      ),
    );
  }
  // In Mock Loop the next lap already marks the boundary before its first head.
  if (!clock) xs.push(chartX(chartTotalBeats));
  return xs;
});

const chartBarStarts = $derived.by(() => {
  if (!chart) {
    return [] as { bar: number; x: number }[];
  }
  return Array.from({ length: chart.bars }, (_, bar) => ({
    bar: bar + 1,
    x: chartX(chart.pickup + bar * chart.beatsPerBar),
  }));
});

const chartChordMarks = $derived.by(() => {
  if (!chart) {
    return [] as { bar: number; name: string; x: number }[];
  }
  return chart.chords.map((chord) => ({
    ...chord,
    x: chartX(
      chart.pickup + chord.bar * chart.beatsPerBar + chart.beatsPerBar / 2,
    ),
  }));
});

const chartBeams = $derived.by(() => {
  if (!chart) {
    return [] as ChartBeam[];
  }
  const groups = new Map<string, RhythmChartEvent[]>();
  for (const event of chart.events) {
    if (!event.beam) {
      continue;
    }
    const list = groups.get(event.beam) ?? [];
    list.push(event);
    groups.set(event.beam, list);
  }
  const spans: ChartBeam[] = [];
  for (const [id, list] of groups) {
    const sorted = [...list].sort((a, b) => a.beat - b.beat);
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    if (!first || !last) {
      continue;
    }
    // Beams are horizontal at the outermost stem end: above the group when
    // stems point up, below it when they point down.
    const headYs = sorted.map((event) =>
      event.step === undefined ? SLASH_Y : chartStepY(event.step),
    );
    const firstStep = first.step ?? CHART_MIDDLE_STEP - 1;
    const down = firstStep >= CHART_MIDDLE_STEP;
    const y = down
      ? Math.max(...headYs) + STEM_LENGTH
      : Math.min(...headYs) - STEM_LENGTH;
    spans.push({
      id,
      x1: stemXFor(chartX(first.beat), down),
      x2: stemXFor(chartX(last.beat), down),
      y,
      down,
      secondary: secondaryBeams(sorted, (beat) => stemXFor(chartX(beat), down)),
    });
  }
  return spans;
});

const chartTies = $derived.by(() => {
  const events = chart?.events ?? [];
  const byId = new Map(events.map((event) => [event.id, event]));
  return events.flatMap((event) => {
    const from = event.tieFrom && byId.get(event.tieFrom);
    if (!from || event.step === undefined) return [];
    const x1 = chartX(from.beat) + 6;
    const x2 = chartX(event.beat) - 6;
    const side = event.step >= CHART_MIDDLE_STEP ? -1 : 1;
    const y = chartStepY(event.step) + side * 7;
    return [
      {
        id: event.id,
        path: `M ${x1} ${y} Q ${(x1 + x2) / 2} ${y + side * 10} ${x2} ${y}`,
      },
    ];
  });
});

const chartTriplets = $derived.by(() => {
  const groups = new Map<string, { x1: number; x2: number }>();
  for (const event of chart?.events ?? []) {
    if (!event.tuplet) continue;
    const x = chartX(event.beat);
    groups.set(event.tuplet, { x1: groups.get(event.tuplet)?.x1 ?? x, x2: x });
  }
  return [...groups.values()];
});

// Shared-clock playback: translate the chart under a fixed playhead. Reading
// the clock inside `requestAnimationFrame` keeps the frame loop out of Svelte
// reactivity, and the highway reads the same instance so both stay in sync.
let scrollEl = $state<HTMLDivElement | null>(null);
let trackEl = $state<HTMLDivElement | null>(null);
let lastChartKey = "";

$effect(() => {
  const element = trackEl;
  const activeChart = chart;
  const activeClock = clock;
  if (!element || !activeChart || !activeClock) {
    return;
  }

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let previous = Number.NaN;
  const apply = (now: number): void => {
    const position = activeClock.loopAt(now);
    markProjection(element, activeChart.events, position);
    const beat = displayBeat(
      activeChart.events,
      position.absoluteBeat < 0 ? position.absoluteBeat : position.beat,
      motion.matches,
    );
    if (beat === previous) return;
    previous = beat;
    element.style.transform = `translate3d(${-beat * CHART_BEAT_WIDTH}px, 0, 0)`;
  };

  const paint = () => apply(performance.now());
  paint();
  if (!playing) {
    motion.addEventListener("change", paint);
    return () => motion.removeEventListener("change", paint);
  }

  let frame = 0;
  const tick = (now: number): void => {
    apply(now);
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
});

// Legacy rhythm specimen: follow the loop by writing scrollLeft, still without
// Svelte state per frame. The Mock Loop uses the shared clock above instead.
$effect(() => {
  const element = scrollEl;
  const activeChart = chart;
  if (!element || !activeChart || clock) {
    return;
  }

  const key = `${activeChart.title}-${activeChart.bpm}-${activeChart.bars}`;
  if (key !== lastChartKey) {
    lastChartKey = key;
    element.scrollLeft = 0;
  }

  if (!playing) {
    return;
  }

  const duration = Math.max(
    0.001,
    (60 / Math.max(1, activeChart.bpm)) * Math.max(1, activeChart.loopBeats),
  );
  let maxScroll = Math.max(0, element.scrollWidth - element.clientWidth);
  const startProgress = maxScroll > 0 ? element.scrollLeft / maxScroll : 0;
  const startedAt = performance.now() - startProgress * duration * 1000;
  let frame = 0;

  const tick = (now: number) => {
    maxScroll = Math.max(0, element.scrollWidth - element.clientWidth);
    if (maxScroll > 0) {
      const elapsed = ((now - startedAt) / 1000) % duration;
      element.scrollLeft = (elapsed / duration) * maxScroll;
    }
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);

  return () => cancelAnimationFrame(frame);
});
</script>

<section class="rhythm-notation" class:compact aria-label={resolvedAriaLabel}>
  {#snippet notationControls()}
    <header class="rv-head">
      <div class="rv-head-top">
        <div class="rv-title">
          {#if chart}
            <span class="rehearsal">{chart.badge}</span>
            <span class="chart-title">{chart.title}</span>
          {:else}
            <span class="rehearsal">[A] Verse 1</span>
          {/if}
          <span class="tempo"
            ><span class="note-glyph">{tempoUnit === 1.5 ? "♩." : "♩"}</span> = {tempo ?? (chart ? chart.bpm : 92)} BPM</span
          >
        </div>
        <div class="rv-meta">
          {#if !chart}
          <span class="meta-label">Feel</span>
          <span class="feel active">Straight</span>
          <span class="feel">Swing</span>
          {/if}
          <span class="meter"
            >{chart ? chartTimeSignature : "4/4 · 6/8"}</span
          >
        </div>
      </div>

      <div class="rv-layers" role="group" aria-label="Notation layers">
        {#each activeLayers as layer (layer.id)}
          <button
            type="button"
            class="rv-toggle"
            class:active={visible[layer.id]}
            aria-pressed={visible[layer.id]}
            onclick={() => toggleLayer(layer.id)}
          >
            <span class="rv-toggle-hint">{layer.hint}</span>
            <span class="rv-toggle-label">{chart && layer.id === "strums" ? "Suggested picking" : layer.label}</span>
          </button>
        {/each}
      </div>
    </header>
  {/snippet}

  {#if !compact}
    {@render notationControls()}
  {/if}

  {#snippet rhythmEventGlyph(event: GlyphEvent, x: number, beam?: ChartBeam)}
    {@const step = event.step}
    {@const noteY = step === undefined ? SLASH_Y : chartStepY(step)}
    {@const down = beam
      ? beam.down
      : step !== undefined && step >= CHART_MIDDLE_STEP}
    {@const stemEnd = beam
      ? beam.y
      : down
        ? noteY + STEM_LENGTH
        : noteY - STEM_LENGTH}
    {@const ledgers = step === undefined ? [] : chartLedgerYs(step)}
    {#if event.kind === "note" || event.kind === "mute" || event.kind === "ghost"}
      {#if event.kind === "mute" || event.value !== 1}
        <line
          class:ghost={event.strum === "ghost"}
          class="note-stem"
          x1={stemXFor(x, down)}
          y1={noteY}
          x2={stemXFor(x, down)}
          y2={stemEnd}
        />
      {/if}
      {#if event.kind === "mute"}
        <line
          class="chuck-head"
          x1={x - 5}
          y1={noteY - 5}
          x2={x + 5}
          y2={noteY + 5}
        />
        <line
          class="chuck-head"
          x1={x + 5}
          y1={noteY - 5}
          x2={x - 5}
          y2={noteY + 5}
        />
      {:else}
        {#each ledgers as ledgerY (ledgerY)}
          <line
            class="ledger"
            x1={x - 10}
            y1={ledgerY}
            x2={x + 10}
            y2={ledgerY}
          />
        {/each}
        {#if event.accidental || event.natural}
          <text
            class="chart-accidental"
            x={x - 14}
            y={noteY + 3.5}
            text-anchor="middle"
          >
            {event.natural ? "♮" : (event.accidental ?? 0) < 0
              ? "♭".repeat(-(event.accidental ?? 0))
              : "♯".repeat(event.accidental ?? 0)}
          </text>
        {/if}
        <ellipse
          class:ghost={event.strum === "ghost"}
          class:open={event.value <= 2}
          class="note-head"
          cx={x}
          cy={noteY}
          rx="6"
          ry="4.5"
        />
        {#if event.strum === "ghost"}
          <text
            class="ghost-paren"
            x={x - 11}
            y={noteY + 5}
            text-anchor="middle"
          >
            (
          </text>
          <text
            class="ghost-paren"
            x={x + 11}
            y={noteY + 5}
            text-anchor="middle"
          >
            )
          </text>
        {/if}
      {/if}
      {#if event.value >= 8 && !event.beam}
        {#each event.value === 16 ? [0, 6] : [0] as offset (offset)}
          <path
            class:ghost={event.strum === "ghost"}
            class="note-flag"
            d={`M ${stemXFor(x, down)} ${stemEnd + (down ? -offset : offset)} q 10 ${down ? -4 : 4} 7 ${down ? -13 : 13}`}
          />
        {/each}
      {/if}
      {#if event.strum && visible.strums}
        <text
          class:accent={event.accent}
          class="strum-arrow"
          class:ghost={event.strum === "ghost"}
          x={x}
          y={clock ? 224 : STRUM_Y}
          text-anchor="middle"
        >
          {STROKE_CLASS[event.strum]}
        </text>
        {#if event.strum === "ghost"}
          <rect
            class="ghost-box"
            x={x - 8}
            y={STRUM_Y - 11}
            width="16"
            height="15"
            rx="3"
          />
        {/if}
      {/if}
      {#if event.accent}
        <text class="accent-mark" x={x} y={clock ? 144 : chart ? 124 : ACCENT_Y} text-anchor="middle">
          &gt;
        </text>
      {/if}
      {#if event.staccato}
        <circle
          class="staccato-dot"
          cx={x}
          cy={down ? noteY - 15 : noteY + 15}
          r="1.8"
        />
      {/if}
    {:else if event.value <= 2}
      <rect class="rest-dot" x={x - 6} y={SLASH_Y - (event.value === 1 ? 6 : 4)} width="12" height="4" />
    {:else if event.value === 4}
      <path
        class="rest-line"
        d={`M ${x - 2} ${SLASH_Y - 13} q 9 5 1 10 q -6 4 1 7 q 9 4 -1 10`}
      />
    {:else}
      <path class="rest-line" d={`M ${x - 2} ${SLASH_Y + 8} l 6 -16`} />
      {#each event.value === 16 ? [0, 6] : [0] as offset (offset)}
        <circle class="rest-dot" cx={x - 3 - offset / 3} cy={SLASH_Y - 7 + offset} r="2" />
        <path class="rest-line" d={`M ${x - 3 - offset / 3} ${SLASH_Y - 7 + offset} q 4 4 7 -1`} />
      {/each}
    {/if}
    {#if event.dotted}
      <circle class="augmentation-dot" cx={x + 10} cy={noteY - (step === undefined || step % 2 === 0 ? STAFF_GAP / 2 : 0)} r="1.8" />
    {/if}
  {/snippet}

  {#if chart}
    <div
      class="rv-scroll"
      class:clocked={Boolean(clock)}
      bind:this={scrollEl}
    >
      <div class="rv-track" bind:this={trackEl}>
        <svg
          class="rhythm-svg chart"
          viewBox={`0 ${chartTop} ${chartWidth} ${chartHeight}`}
          preserveAspectRatio="none"
          style={`width:${chartWidth}px;height:${renderedHeight}px`}
          role="img"
          aria-label={resolvedAriaLabel}
        >
        <title>{chart.title}</title>
        <desc>{chartDescription}</desc>

        {#each [0, 1, 2, 3, 4] as staffLine (staffLine)}
          <line
            class="staff-line"
            x1={clock ? -chart.beatsPerBar * beatWidth : 8}
            y1={STAFF_TOP + staffLine * STAFF_GAP}
            x2={clock ? chartWidth + 840 : chartWidth - 8}
            y2={STAFF_TOP + staffLine * STAFF_GAP}
          />
        {/each}
        {#if !clock}
        <text class="clef" x="14" y={STAFF_TOP + 30}>𝄞</text>

        <text
          class="time-signature"
          x="58"
          y={STAFF_TOP + 7}
          text-anchor="middle"
        >
          {chart.timeSignature[0]}
        </text>
        <text
          class="time-signature"
          x="58"
          y={STAFF_TOP + 21}
          text-anchor="middle"
        >
          {chart.timeSignature[1]}
        </text>

        {/if}
        {#each clock ? previewLaps(chart.loopBeats) : [0] as lapOffset (lapOffset)}
        <g data-lap-offset={lapOffset} transform={`translate(${lapOffset * chart.loopBeats * beatWidth}, 0)`}>
        {#if clock}
          <line class="loop-boundary" x1={CHART_START_X - 13} x2={CHART_START_X - 13} y1="145" y2="184"/>
        {/if}
        {#if chart.pickup > 0}
          <text
            class="measure-number pickup"
            x={chartX(0) + 4}
            y={clock ? 120 : CHORD_NAME_Y}
          >
            P
          </text>
        {/if}

        {#each chartBarStarts as mark (mark.bar)}
          <text class="measure-number" x={mark.x + 4} y={clock ? 120 : CHORD_NAME_Y}>
            {mark.bar}
          </text>
        {/each}

        {#if visible.chords}
          {#each chartChordMarks as chord (chord.bar)}
            <text
              class="chord-name"
              x={chord.x}
              y={clock ? 120 : CHORD_NAME_Y}
              text-anchor="middle"
            >
              {chord.name}
            </text>
          {/each}
        {/if}

        {#each chartBarlines as barline (barline)}
          <line
            class="barline"
            x1={barline}
            y1={STAFF_TOP - 4}
            x2={barline}
            y2={STAFF_BOTTOM + 4}
          />
        {/each}

        {#each chartBeams as beam (beam.id)}
          <line
            class="beam"
            x1={beam.x1}
            y1={beam.y}
            x2={beam.x2}
            y2={beam.y}
          />
          {#each beam.secondary as segment (segment.x1)}
            <line class="beam" x1={segment.x1} x2={segment.x2}
              y1={beam.y + (beam.down ? -5 : 5)}
              y2={beam.y + (beam.down ? -5 : 5)} />
          {/each}
        {/each}
        {#each chartTies as tie (tie.id)}
          <path class="tie-curve" d={tie.path} />
        {/each}
        {#each chartTriplets as group (group.x1)}
          <path class="triplet-bracket" fill="none" d={`M ${group.x1} 110 v -5 H ${group.x2} v 5`} />
          <text class="triplet-number" x={(group.x1 + group.x2) / 2} y="101" text-anchor="middle">3</text>
        {/each}

        {#each chart.events as event (event.id)}
          <g data-event-id={event.id} data-attack={event.attack}>
            {#if showFingeringControl && visible.fingering && event.string !== undefined && event.fret !== undefined}
              <text
                class="fingering"
                x={chartX(event.beat)}
                y={clock ? 132 : 72}
                text-anchor="middle"
              >{STRING_LABELS[event.string]}{event.fret}</text>
              {#if event.finger !== undefined}
                <text class="fingering" x={chartX(event.beat) + (clock ? 16 : 0)} y={clock ? 132 : 87} text-anchor="middle">
                  {event.finger === "open" ? "0" : event.finger}
                </text>
              {/if}
            {/if}
            {@render rhythmEventGlyph(
            event,
            chartX(event.beat),
            event.beam
              ? chartBeams.find((beam) => beam.id === event.beam)
              : undefined,
          )}
          </g>
        {/each}

        {#if visible.counts}
          {#each chart.counts as token (token.beat)}
            <text
              class="subdivision-label"
              x={chartX(token.beat)}
              y={clock ? 211 : 222}
              text-anchor="middle"
            >
              {token.text}
            </text>
          {/each}
        {/if}

        {#if visible.lyrics}
          {#each lyrics as label (label.id)}
            <text class="lyric" x={chartX(label.beat)}
              y={(clock ? 236 : LYRIC_Y) + label.row * 12} text-anchor="middle">
              {label.text}
            </text>
          {/each}
        {/if}
        </g>
        {/each}
        </svg>
      </div>
      {#if clock}
        <svg class="rv-clef" viewBox={`0 ${chartTop} 64 ${chartHeight}`} width="64" height={renderedHeight} preserveAspectRatio="none" aria-hidden="true">
        <text class="clef" x="14" y={STAFF_TOP + 30}>𝄞</text>

        <text
          class="time-signature"
          x="58"
          y={STAFF_TOP + 7}
          text-anchor="middle"
        >
          {chart.timeSignature[0]}
        </text>
        <text
          class="time-signature"
          x="58"
          y={STAFF_TOP + 21}
          text-anchor="middle"
        >
          {chart.timeSignature[1]}
        </text>

        </svg>
        <div
          class="rv-playhead"
          style={`left:${CHART_START_X}px;top:${32 * renderedHeight / chartHeight}px;height:${52 * renderedHeight / chartHeight}px`}
          aria-hidden="true"
        >
          <span class="rv-playhead-head"></span>
        </div>
      {/if}
    </div>
  {:else}
  <svg
    class="rhythm-svg"
    viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
    role="img"
    aria-label="Rhythm staff with standard note values, rests, chords, layer toggles, counts, fingering, strums, dynamics and a 6/8 second ending"
  >
    <title>Rhythm and strumming notation</title>
    <desc>
      Five-bar rhythm chart. Bar 1: quarter, dotted quarter, eighth, four
      beamed sixteenths. Bar 2: four beamed eighths, quarter, eighth rest,
      ghost eighth. Bar 3: eighth triplet, quarter, two beamed eighths, tied
      quarter into bar 4. Bar 4: tied quarter, quarter rest, staccato eighth,
      eighth rest, muted chuck. Bar 5 in 6/8, second ending: two beamed groups
      of three eighths.
    </desc>

    {#if visible.nav}
      <text class="nav-glyph" x={STAFF_START_X + 18} y={NAV_Y + 1}>𝄋</text>
      <text class="nav-mark" x={MEASURE_FOUR_END - 2} y={NAV_Y} text-anchor="end">
        D.S. al Coda
      </text>
      <text class="nav-glyph" x={SIX_EIGHT_START + 24} y={NAV_Y + 1}>𝄌</text>
      <text
        class="nav-mark fine"
        x={SIX_EIGHT_START + SIX_EIGHT_WIDTH - 10}
        y={NAV_Y}
        text-anchor="end"
      >
        Fine
      </text>

      <!-- 1st ending closes measure 4 with the repeat sign. -->
      <path
        class="ending-bracket"
        d={`M ${measureX(3) + 4} ${ENDING_Y + 4} L ${measureX(3) + 4} ${ENDING_Y} L ${MEASURE_FOUR_END - 2} ${ENDING_Y} L ${MEASURE_FOUR_END - 2} ${ENDING_Y + 4}`}
      />
      <text class="ending-label" x={measureX(3) + 10} y={ENDING_Y - 4}>1.</text>

      <!-- 2nd ending is the 6/8 bar. -->
      <path
        class="ending-bracket"
        d={`M ${SIX_EIGHT_START + 4} ${ENDING_Y + 4} L ${SIX_EIGHT_START + 4} ${ENDING_Y} L ${SIX_EIGHT_START + SIX_EIGHT_WIDTH - 2} ${ENDING_Y} L ${SIX_EIGHT_START + SIX_EIGHT_WIDTH - 2} ${ENDING_Y + 4}`}
      />
      <text class="ending-label" x={SIX_EIGHT_START + 10} y={ENDING_Y - 4}>2.</text>
    {/if}

    {#each [0, 1, 2, 3] as measure (measure)}
      {@const chord = CHORDS[measure]}
      {@const cx = chordCenter(measure)}
      <text class="measure-number" x={measureX(measure) + 4} y={NAV_Y}>
        {measure + 1}
      </text>
      {#if chord && visible.chords}
        <text class="chord-name" x={cx} y={CHORD_NAME_Y} text-anchor="middle">
          {chord.name}
        </text>
        <text class="chord-roman" x={cx} y={CHORD_ROMAN_Y} text-anchor="middle">
          {chord.roman} · {chord.fn}
        </text>
      {/if}
      {#if chord && visible.fretboards}
        <g class="micro-chord" transform={`translate(${cx - 24} ${MICRO_TOP})`}>
          {#each [4, 12, 20, 28, 36, 44] as stringX (stringX)}
            <line class="micro-string" x1={stringX} y1="16" x2={stringX} y2="56" />
          {/each}
          {#each [16, 26, 36, 46, 56] as lineY, index (lineY)}
            <line
              class:micro-nut={index === 0}
              class="micro-fret"
              x1="4"
              y1={lineY}
              x2="44"
              y2={lineY}
            />
          {/each}
          {#each chord.frets as marker, stringIndex (stringIndex)}
            {@const stringX = 4 + stringIndex * 8}
            {#if marker === "x"}
              <text class="micro-marker" x={stringX} y="11" text-anchor="middle">
                ×
              </text>
            {:else if marker === 0}
              <text class="micro-marker" x={stringX} y="11" text-anchor="middle">
                ○
              </text>
            {:else if marker > 0 && marker <= 4}
              <circle
                class="micro-dot"
                cx={stringX}
                cy={16 + (marker - 0.5) * 10}
                r="2.8"
              />
            {/if}
          {/each}
        </g>
      {/if}
    {/each}

    <text class="measure-number" x={SIX_EIGHT_START + 4} y={NAV_Y}>5</text>

    {#each [0, 1, 2, 3, 4] as staffLine (staffLine)}
      <line
        class="staff-line"
        x1={STAFF_START_X}
        y1={STAFF_TOP + staffLine * STAFF_GAP}
        x2={VIEW_WIDTH - 12}
        y2={STAFF_TOP + staffLine * STAFF_GAP}
      />
    {/each}

    {#each [1, 2, 3] as bar (bar)}
      <line
        class="barline"
        x1={measureX(bar)}
        y1={STAFF_TOP - 4}
        x2={measureX(bar)}
        y2={STAFF_BOTTOM + 4}
      />
    {/each}

    <!-- Repeat start ||: at measure 1 replaces the opening barline. -->
    <rect
      class="barline-thick"
      x={STAFF_START_X}
      y={STAFF_TOP - 4}
      width="3"
      height={4 * STAFF_GAP + 8}
    />
    <line
      class="barline"
      x1={STAFF_START_X + 7}
      y1={STAFF_TOP - 4}
      x2={STAFF_START_X + 7}
      y2={STAFF_BOTTOM + 4}
    />
    <circle
      class="repeat-dot"
      cx={STAFF_START_X + 11}
      cy={STAFF_TOP + STAFF_GAP * 1.5}
      r="1.8"
    />
    <circle
      class="repeat-dot"
      cx={STAFF_START_X + 11}
      cy={STAFF_TOP + STAFF_GAP * 3.5}
      r="1.8"
    />

    <!-- Repeat end :|| closes measure 4; no extra barline follows it. -->
    <rect
      class="barline-thick"
      x={MEASURE_FOUR_END - 3}
      y={STAFF_TOP - 4}
      width="3"
      height={4 * STAFF_GAP + 8}
    />
    <line
      class="barline"
      x1={MEASURE_FOUR_END - 9}
      y1={STAFF_TOP - 4}
      x2={MEASURE_FOUR_END - 9}
      y2={STAFF_BOTTOM + 4}
    />
    <circle
      class="repeat-dot"
      cx={MEASURE_FOUR_END - 17}
      cy={STAFF_TOP + STAFF_GAP * 1.5}
      r="1.8"
    />
    <circle
      class="repeat-dot"
      cx={MEASURE_FOUR_END - 17}
      cy={STAFF_TOP + STAFF_GAP * 3.5}
      r="1.8"
    />

    <!-- Final double bar closes the second ending. -->
    <rect
      class="barline-thick"
      x={VIEW_WIDTH - 15}
      y={STAFF_TOP - 4}
      width="3"
      height={4 * STAFF_GAP + 8}
    />
    <line
      class="barline"
      x1={VIEW_WIDTH - 20}
      y1={STAFF_TOP - 4}
      x2={VIEW_WIDTH - 20}
      y2={STAFF_BOTTOM + 4}
    />

    <text
      class="time-signature"
      x={STAFF_START_X + 20}
      y={STAFF_TOP + 7}
      text-anchor="middle"
    >
      4
    </text>
    <text
      class="time-signature"
      x={STAFF_START_X + 20}
      y={STAFF_TOP + 21}
      text-anchor="middle"
    >
      4
    </text>
    <text
      class="time-signature"
      x={SIX_EIGHT_START + 16}
      y={STAFF_TOP + 7}
      text-anchor="middle"
    >
      6
    </text>
    <text
      class="time-signature"
      x={SIX_EIGHT_START + 16}
      y={STAFF_TOP + 21}
      text-anchor="middle"
    >
      8
    </text>

    {#each BEAMS as beam (beam.x1)}
      <line class="beam" x1={beam.x1} y1={BEAM_Y} x2={beam.x2} y2={BEAM_Y} />
      {#if beam.double}
        <line
          class="beam"
          x1={beam.x1}
          y1={BEAM_Y + 5}
          x2={beam.x2}
          y2={BEAM_Y + 5}
        />
      {/if}
    {/each}

    <line
      class="triplet-bracket"
      x1={TRIPLET_X1 - 4}
      y1={TRIPLET_Y}
      x2={TRIPLET_X2 + 4}
      y2={TRIPLET_Y}
    />
    <line
      class="triplet-tick"
      x1={TRIPLET_X1 - 4}
      y1={TRIPLET_Y}
      x2={TRIPLET_X1 - 4}
      y2={TRIPLET_Y + 6}
    />
    <line
      class="triplet-tick"
      x1={TRIPLET_X2 + 4}
      y1={TRIPLET_Y}
      x2={TRIPLET_X2 + 4}
      y2={TRIPLET_Y + 6}
    />
    <text
      class="triplet-number"
      x={(TRIPLET_X1 + TRIPLET_X2) / 2}
      y={TRIPLET_Y - 4}
    >
      3
    </text>

    {#each ALL_EVENTS as event (`${event.measure}-${event.beat}-${event.kind}`)}
      {@render rhythmEventGlyph(event, beatX(event.measure, event.beat))}
    {/each}

    {#each TIES as tie (`${tie.fromMeasure}-${tie.fromBeat}`)}
      <path
        class="tie-curve"
        d={`M ${beatX(tie.fromMeasure, tie.fromBeat) + 4} ${tieStartY()} Q ${(beatX(tie.fromMeasure, tie.fromBeat) + beatX(tie.toMeasure, tie.toBeat)) / 2} ${tieStartY() + 7} ${beatX(tie.toMeasure, tie.toBeat) - 4} ${tieStartY()}`}
      />
    {/each}

    {#if visible.fingering}
      {#each FINGERING_ROWS as row (row.measure)}
        <text
          class="fingering"
          x={row.x}
          y={FINGER_Y}
          text-anchor="middle"
        >
          {row.label}
        </text>
      {/each}
    {/if}

    {#if visible.counts}
      {#each COUNT_TOKENS as token (`${token.measure}-${token.beat}`)}
        <text
          class="subdivision-label"
          x={beatX(token.measure, token.beat)}
          y={COUNT_Y}
          text-anchor="middle"
        >
          {token.text}
        </text>
      {/each}
    {/if}

    {#if visible.nav}
      <text
        class="dynamic"
        x={chordCenter(0)}
        y={DYNAMIC_Y}
        text-anchor="middle"
      >
        mf
      </text>
      <text class="cresc-label" x={measureX(1) + 14} y={DYNAMIC_Y}>cresc.</text>
      <path
        class="hairpin"
        d={`M ${measureX(1) + 50} ${DYNAMIC_Y - 2} L ${measureX(3) - 20} ${DYNAMIC_Y - 8}`}
      />
      <path
        class="hairpin"
        d={`M ${measureX(1) + 50} ${DYNAMIC_Y + 2} L ${measureX(3) - 20} ${DYNAMIC_Y + 8}`}
      />
      <text
        class="dynamic"
        x={chordCenter(3)}
        y={DYNAMIC_Y}
        text-anchor="middle"
      >
        f
      </text>
      <text
        class="dynamic"
        x={SIX_EIGHT_START + SIX_EIGHT_WIDTH / 2}
        y={DYNAMIC_Y}
        text-anchor="middle"
      >
        p
      </text>
    {/if}

    {#if visible.lyrics}
      {#each ALL_EVENTS as event (`lyric-${event.measure}-${event.beat}`)}
        {#if event.syllable}
          <text
            class="lyric"
            x={beatX(event.measure, event.beat)}
            y={LYRIC_Y}
            text-anchor="middle"
          >
            {event.syllable}
          </text>
        {/if}
      {/each}
    {/if}
  </svg>
  {/if}

  {#snippet notationLegend()}
    <footer class="rv-legend">
      <span><b>♩</b> note value</span>
      <span><b>♩·</b> dotted</span>
      <span><b>3</b> triplet</span>
      <span><b>↓</b> down</span>
      <span><b>↑</b> up</span>
      <span><b>&gt;</b> accent</span>
      <span><b>X</b> chuck</span>
      <span><b>◡</b> tie</span>
      <span><b>·</b> staccato</span>
      <span><b>( )</b> no contact</span>
      <span><b>𝄽</b> quarter rest</span>
      <span><b>𝄾</b> eighth rest</span>
      {#if visible.fingering && chart && showFingeringControl}
        <span><b>e0 · B5</b> string and fret</span>
        {#if chart.events.some(event => event.finger !== undefined)}
          <span><b>0 · 1–4 · T</b> open · left hand · thumb</span>
        {/if}
      {:else if visible.fingering && !chart}
        <span><b>E× A3 … e0</b> voicing, low E → high e</span>
      {/if}
    </footer>
  {/snippet}

  {#if instrument}
    <div class="rv-instrument">{@render instrument()}</div>
  {/if}
  {#if compact}
    <details class="rv-options">
      <summary>Layers · hidden {activeLayers.filter(layer => !visible[layer.id]).map(layer => layer.id === "strums" ? "picking" : layer.label).join(", ") || "none"}</summary>
      {@render notationControls()}
      {@render notationLegend()}
    </details>
  {:else}
    {@render notationLegend()}
  {/if}
</section>

<style>
  .rhythm-notation {
    display: grid;
    gap: 10px;
    min-width: 0;
    padding: 14px;
    border: 1px solid var(--border-subtle);
    border-radius: 14px;
    background: var(--bg-canvas);
  }

  .compact {
    gap: 6px;
    padding: 8px;
  }

  .compact:has(.clocked) {
    padding: 0;
    gap: 0;
    border-radius: 8px;
  }

  .rv-instrument {
    min-width: 0;
    margin-block-start: var(--space-1);
    /* Match the board's outer width so the two 1px borders share x = 0. */
    margin-inline: -1px;
  }

  .rv-clef {
    position: absolute;
    top: 0;
    left: 0;
    background: var(--bg-canvas);
  }

  .loop-boundary {
    stroke: var(--color-primary);
    stroke-width: 3;
    stroke-dasharray: 4 2;
  }

  .clocked .subdivision-label,
  .clocked .lyric {
    font-size: 11px;
  }

  .compact .rv-head {
    gap: 6px;
  }

  .compact .rv-legend {
    gap: 4px 8px;
  }

  .rv-options > summary {
    width: fit-content;
    padding-block: 4px;
    color: var(--text-primary);
    font: 500 12px/1.3 var(--font-body);
    cursor: pointer;
  }

  .rv-options[open] .rv-head,
  .rv-options[open] .rv-legend {
    margin-block-start: 8px;
  }

  .rv-options > summary:focus-visible,
  .rv-toggle:focus-visible {
    outline: 2px solid var(--color-primary);
    outline-offset: 2px;
  }

  .rv-head {
    display: grid;
    gap: 10px;
  }

  .rv-head-top {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
  }

  .rv-title,
  .rv-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 8px;
  }

  .rehearsal {
    padding: 4px 8px;
    border: 1px solid var(--color-primary);
    border-radius: 6px;
    color: var(--color-primary);
    font-family: var(--font-mono);
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.08em;
  }

  .tempo,
  .meta-label,
  .meter,
  .feel {
    font-family: var(--font-mono);
  }

  .tempo {
    color: var(--text-primary);
    font-size: 11px;
    font-weight: 600;
  }

  .note-glyph {
    font-family: "Segoe UI Symbol", "Noto Music", var(--font-mono);
    font-size: 13px;
    font-weight: 400;
  }

  .meta-label {
    color: var(--text-muted);
    font-size: 8px;
    letter-spacing: 0.12em;
    text-transform: uppercase;
  }

  .feel {
    padding: 3px 8px;
    border: 1px solid var(--border-subtle);
    border-radius: 999px;
    color: var(--text-muted);
    font-size: 9px;
  }

  .feel.active {
    border-color: var(--text-muted);
    color: var(--text-primary);
  }

  .meter {
    color: var(--text-muted);
    font-size: 9px;
  }

  .rv-layers {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .rv-toggle {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 9px;
    border: 1px solid var(--border-subtle);
    border-radius: 999px;
    background: transparent;
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 9px;
    letter-spacing: 0.03em;
    cursor: pointer;
  }

  .rv-toggle:hover {
    border-color: var(--text-muted);
    color: var(--text-primary);
  }

  .rv-toggle.active {
    border-color: var(--color-primary);
    color: var(--text-primary);
  }

  .rv-toggle-hint {
    color: var(--text-muted);
    font-size: 8px;
  }

  .rv-toggle.active .rv-toggle-hint {
    color: var(--color-primary);
  }

  .rhythm-svg {
    display: block;
    width: 100%;
    height: auto;
    min-width: 520px;
    overflow: visible;
  }

  .rv-scroll {
    position: relative;
    overflow-x: auto;
    overflow-y: hidden;
    padding-bottom: 6px;
    scrollbar-color: var(--border-strong) transparent;
  }

  .rv-scroll.clocked {
    overflow: hidden;
    padding-bottom: 0;
  }

  .rv-track {
    width: max-content;
    will-change: transform;
  }

  .rv-playhead {
    position: absolute;
    top: 124px;
    bottom: 42px;
    left: 0;
    width: 2px;
    border-radius: 1px;
    background: var(--color-primary);
    box-shadow: 0 0 10px var(--color-primary);
    transform: translateX(-1px);
    pointer-events: none;
  }

  .rv-playhead-head {
    position: absolute;
    top: -6px;
    left: 50%;
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: var(--color-primary);
    transform: translateX(-50%);
  }

  .rhythm-svg.chart {
    width: auto;
    min-width: 0;
    max-width: none;
    height: auto;
  }

  .chart-title {
    color: var(--text-primary);
    font-family: var(--font-mono);
    font-size: 12px;
    font-weight: 600;
  }

  .staff-line {
    stroke: var(--text-muted);
    stroke-width: 1;
    opacity: 0.5;
  }

  .barline {
    stroke: var(--text-primary);
    stroke-width: 1.3;
    opacity: 0.8;
  }

  .barline-thick {
    fill: var(--text-primary);
    opacity: 0.9;
  }

  .repeat-dot {
    fill: var(--text-primary);
    opacity: 0.9;
  }

  .measure-number,
  .chord-roman,
  .subdivision-label,
  .fingering,
  .lyric,
  .micro-marker,
  .time-signature,
  .nav-mark,
  .ending-label {
    font-family: var(--font-mono);
  }

  .measure-number {
    fill: var(--text-muted);
    font-size: 9px;
    letter-spacing: 0.06em;
  }

  .chord-name {
    fill: var(--text-primary);
    font-family: var(--font-display);
    font-size: 13px;
    font-weight: 700;
  }

  .chord-roman {
    fill: var(--text-muted);
    font-size: 8px;
    font-weight: 600;
    letter-spacing: 0.06em;
  }

  .time-signature {
    fill: var(--text-primary);
    font-size: 10px;
    font-weight: 700;
  }

  .clef {
    fill: var(--color-primary);
    font-family: var(--font-display);
    font-size: 36px;
  }

  .ledger {
    stroke: var(--text-muted);
    stroke-width: 1;
    opacity: 0.75;
  }

  .chart-accidental {
    fill: var(--text-primary);
    font-family: var(--font-body);
    font-size: 11px;
    font-weight: 600;
  }

  .micro-string,
  .micro-fret {
    stroke: var(--text-muted);
    stroke-width: 0.8;
    opacity: 0.6;
  }

  .micro-fret.micro-nut {
    stroke-width: 1.4;
    opacity: 0.95;
  }

  .micro-marker {
    fill: var(--text-muted);
    font-size: 7px;
  }

  .micro-dot {
    fill: var(--color-primary);
  }

  .note-head {
    fill: var(--text-primary);
    stroke: var(--text-primary);
    stroke-width: 1.4;
  }

  .note-head.open {
    fill: none;
  }

  .note-head.ghost {
    fill: var(--bg-canvas);
    stroke: var(--text-muted);
    stroke-dasharray: 2 2;
  }

  .note-stem {
    stroke: var(--text-primary);
    stroke-width: 2;
    stroke-linecap: round;
  }

  .note-stem.ghost {
    stroke: var(--text-muted);
    opacity: 0.6;
  }

  .beam {
    stroke: var(--text-primary);
    stroke-width: 2.6;
    stroke-linecap: butt;
  }

  .note-flag {
    fill: none;
    stroke: var(--text-primary);
    stroke-width: 2;
    stroke-linecap: round;
  }

  .note-flag.ghost {
    stroke: var(--text-muted);
    opacity: 0.6;
  }

  .triplet-bracket,
  .triplet-tick {
    stroke: var(--color-primary);
    stroke-width: 1.1;
  }

  .triplet-number {
    fill: var(--color-primary);
    font-family: var(--font-mono);
    font-size: 8px;
    font-weight: 700;
  }

  .ghost-paren {
    fill: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 13px;
  }

  .chuck-head {
    stroke: var(--text-primary);
    stroke-width: 2;
    stroke-linecap: round;
  }

  .rest-line {
    fill: none;
    stroke: var(--text-primary);
    stroke-width: 2.6;
    stroke-linecap: round;
  }

  .rest-dot {
    fill: var(--text-primary);
  }

  .strum-arrow {
    fill: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 12px;
    font-weight: 700;
  }

  .strum-arrow.accent {
    fill: var(--color-primary);
  }

  .strum-arrow.ghost {
    opacity: 0.45;
  }

  .ghost-box {
    fill: none;
    stroke: var(--text-muted);
    stroke-width: 1;
    stroke-dasharray: 2 2;
    opacity: 0.65;
  }

  .accent-mark {
    fill: var(--color-primary);
    font-family: var(--font-mono);
    font-size: 11px;
    font-weight: 700;
  }

  .staccato-dot,
  .augmentation-dot {
    fill: var(--color-primary);
  }

  .tie-curve {
    fill: none;
    stroke: var(--color-primary);
    stroke-width: 1.6;
    stroke-linecap: round;
    opacity: 0.9;
  }

  .subdivision-label {
    fill: var(--text-muted);
    font-size: 8px;
  }

  .chart .fingering,
  .chart .triplet-number {
    font-size: 11px;
    fill: var(--color-primary);
  }

  .fingering {
    fill: var(--text-muted);
    font-size: 8px;
    letter-spacing: 0.04em;
  }

  .lyric {
    fill: var(--text-muted);
    font-size: 9px;
    font-style: italic;
  }

  .nav-mark {
    fill: var(--text-primary);
    font-size: 8px;
    font-weight: 600;
    letter-spacing: 0.04em;
  }

  .nav-mark.fine {
    fill: var(--text-muted);
  }

  .nav-glyph {
    fill: var(--text-primary);
    font-family: "Segoe UI Symbol", "Noto Music", var(--font-display);
    font-size: 11px;
  }

  .ending-bracket {
    fill: none;
    stroke: var(--color-primary);
    stroke-width: 1.4;
    stroke-linecap: round;
  }

  .ending-label {
    fill: var(--color-primary);
    font-size: 9px;
    font-weight: 700;
  }

  .dynamic {
    fill: var(--text-primary);
    font-family: var(--font-display);
    font-size: 11px;
    font-style: italic;
    font-weight: 600;
  }

  .cresc-label {
    fill: var(--text-primary);
    font-family: var(--font-display);
    font-size: 9px;
    font-style: italic;
    font-weight: 600;
  }

  .hairpin {
    fill: none;
    stroke: var(--text-primary);
    stroke-width: 1.2;
    stroke-linecap: round;
    opacity: 0.8;
  }

  .rv-legend {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 14px;
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 8px;
    letter-spacing: 0.03em;
  }

  .rv-legend b {
    color: var(--text-primary);
    font-weight: 700;
  }

  @media (max-width: 720px) {
    .rhythm-svg {
      min-width: 0;
    }
  }
</style>

<script lang="ts">
import { degreeForPitchClass, layerForDegree } from "./degree-colors";

type TabColorMode = "degree" | "layers";
type TabLabelMode = "degree" | "name" | "finger";

interface Props {
  colorMode?: TabColorMode;
  labelMode?: TabLabelMode;
  rootPitchClass?: number;
  showPickingMarks?: boolean;
  ariaLabel?: string;
}

let {
  colorMode = "degree",
  labelMode = "degree",
  rootPitchClass = 0,
  showPickingMarks = true,
  ariaLabel = "Standalone six-string TAB notation specimen",
}: Props = $props();

interface ChordTone {
  readonly degree: string;
  readonly name: string;
}

interface TabMeasure {
  readonly number: number;
  readonly beats: number;
  readonly width: number;
  readonly chord: string;
  readonly tones: readonly ChordTone[];
}

interface TabNote {
  readonly measure: number;
  readonly beat: number;
  readonly string: number;
  readonly fret: number;
  readonly beam?: string;
  readonly pick?: "down" | "up";
  readonly accent?: boolean;
  readonly slide?: "up" | "down";
  readonly link?: "hammer" | "pull";
  readonly bend?: "1/2" | "Full";
  readonly release?: boolean;
  readonly vibrato?: boolean;
  readonly dead?: boolean;
  readonly harmonic?: boolean;
  readonly palmMute?: boolean;
  readonly tieToNext?: boolean;
}

interface TabRest {
  readonly measure: number;
  readonly beat: number;
}

interface ArcMark {
  readonly x1: number;
  readonly x2: number;
  readonly y: number;
  readonly label: string;
}

const TAB_TOP = 62;
const TAB_GAP = 12;
const TAB_BOTTOM = TAB_TOP + 5 * TAB_GAP;
const TAB_START = 82;
const CLEF_X = 14;
const STEM_TIP = 144;
const PICK_Y = 156;
const PM_LABEL_Y = 44;
const PM_LINE_Y = 40;
const VIEW_HEIGHT = 190;

const STANDARD_TUNING = [40, 45, 50, 55, 59, 64] as const;

const MEASURES: readonly TabMeasure[] = [
  {
    number: 53,
    beats: 4,
    width: 200,
    chord: "Am7",
    tones: [
      { degree: "1", name: "A" },
      { degree: "b3", name: "C" },
      { degree: "5", name: "E" },
      { degree: "b7", name: "G" },
    ],
  },
  {
    number: 54,
    beats: 4,
    width: 200,
    chord: "Dm7",
    tones: [
      { degree: "1", name: "D" },
      { degree: "b3", name: "F" },
      { degree: "5", name: "A" },
      { degree: "b7", name: "C" },
    ],
  },
  {
    number: 55,
    beats: 4,
    width: 200,
    chord: "Fmaj7",
    tones: [
      { degree: "1", name: "F" },
      { degree: "3", name: "A" },
      { degree: "5", name: "C" },
      { degree: "7", name: "E" },
    ],
  },
  {
    number: 56,
    beats: 2.5,
    width: 132,
    chord: "E7",
    tones: [
      { degree: "1", name: "E" },
      { degree: "3", name: "G♯" },
      { degree: "5", name: "B" },
      { degree: "b7", name: "D" },
    ],
  },
];

const NOTES: readonly TabNote[] = [
  // 53 · Am7 arpeggio with hammer-ons and a slide.
  {
    measure: 0,
    beat: 0,
    string: 1,
    fret: 0,
    pick: "down",
    accent: true,
    beam: "m53a",
  },
  { measure: 0, beat: 0.5, string: 1, fret: 3, link: "hammer", beam: "m53a" },
  { measure: 0, beat: 1, string: 2, fret: 2, pick: "down", beam: "m53b" },
  { measure: 0, beat: 1.5, string: 2, fret: 5, pick: "up", beam: "m53b" },
  {
    measure: 0,
    beat: 2,
    string: 3,
    fret: 2,
    pick: "down",
    accent: true,
    beam: "m53c",
  },
  { measure: 0, beat: 2.5, string: 3, fret: 5, link: "hammer", beam: "m53c" },
  { measure: 0, beat: 3, string: 5, fret: 0, pick: "down", beam: "m53d" },
  {
    measure: 0,
    beat: 3.5,
    string: 5,
    fret: 3,
    pick: "up",
    slide: "up",
    beam: "m53d",
  },
  // 54 · bend, release, pull-off, slide-down, dead note and harmonic.
  {
    measure: 1,
    beat: 0,
    string: 2,
    fret: 0,
    pick: "down",
    accent: true,
    beam: "m54a",
  },
  {
    measure: 1,
    beat: 0.5,
    string: 2,
    fret: 3,
    bend: "1/2",
    release: true,
    beam: "m54a",
  },
  { measure: 1, beat: 1, string: 3, fret: 2, pick: "up" },
  { measure: 1, beat: 1.5, string: 3, fret: 0, link: "pull" },
  { measure: 1, beat: 2, string: 4, fret: 3, pick: "down", slide: "down" },
  { measure: 1, beat: 2.5, string: 4, fret: 0, pick: "up" },
  {
    measure: 1,
    beat: 3,
    string: 5,
    fret: 5,
    dead: true,
    pick: "down",
    beam: "m54c",
  },
  {
    measure: 1,
    beat: 3.5,
    string: 5,
    fret: 12,
    harmonic: true,
    pick: "up",
    beam: "m54c",
  },
  // 55 · tied note, upper register, rest and palm-muted eighth pair.
  {
    measure: 2,
    beat: 0,
    string: 5,
    fret: 1,
    pick: "down",
    accent: true,
    tieToNext: true,
  },
  { measure: 2, beat: 1, string: 5, fret: 1 },
  {
    measure: 2,
    beat: 1.5,
    string: 4,
    fret: 1,
    pick: "down",
    bend: "Full",
    release: true,
  },
  {
    measure: 2,
    beat: 3,
    string: 2,
    fret: 3,
    pick: "down",
    palmMute: true,
    beam: "m55b",
  },
  {
    measure: 2,
    beat: 3.5,
    string: 2,
    fret: 5,
    pick: "up",
    palmMute: true,
    beam: "m55b",
  },
  // 56 · 5/8 turnaround.
  {
    measure: 3,
    beat: 0,
    string: 5,
    fret: 0,
    pick: "down",
    accent: true,
    beam: "m56",
  },
  { measure: 3, beat: 0.5, string: 4, fret: 0, pick: "up", beam: "m56" },
  {
    measure: 3,
    beat: 1,
    string: 3,
    fret: 1,
    pick: "down",
    beam: "m56",
  },
  { measure: 3, beat: 1.5, string: 2, fret: 0, pick: "up", beam: "m56" },
  {
    measure: 3,
    beat: 2,
    string: 5,
    fret: 24,
    pick: "down",
    accent: true,
    vibrato: true,
    beam: "m56",
  },
];

const RESTS: readonly TabRest[] = [{ measure: 2, beat: 2 }];

const TUNING_LABELS = ["e", "B", "G", "D", "A", "E"] as const;

function measureStart(index: number): number {
  let x = TAB_START;
  for (let current = 0; current < index; current += 1) {
    x += MEASURES[current]?.width ?? 0;
  }
  return x;
}

function beatX(measureIndex: number, beat: number): number {
  const measure = MEASURES[measureIndex];
  if (!measure) {
    return TAB_START;
  }
  const start = measureStart(measureIndex);
  const left = start + 20;
  const right = start + measure.width - 16;
  return left + (beat / measure.beats) * (right - left);
}

function tabLineY(string: number): number {
  return TAB_TOP + (5 - string) * TAB_GAP;
}

function bendLabelY(stringY: number): number {
  return Math.max(52, stringY - 26);
}

function pitchClassFor(string: number, fret: number): number {
  return ((STANDARD_TUNING[string] ?? 40) + fret) % 12;
}

function degreeClass(degree: string): string {
  return `degree-${degree.replace(/^b/, "")}`;
}

function toneClassForDegree(degree: string): string {
  return colorMode === "layers"
    ? `layer-${layerForDegree(degree)}`
    : degreeClass(degree);
}

function noteToneClass(note: TabNote): string {
  const degree = degreeForPitchClass(
    pitchClassFor(note.string, note.fret),
    rootPitchClass,
  );
  return toneClassForDegree(degree);
}

function toneLabel(tone: ChordTone, index: number): string {
  if (labelMode === "name") {
    return tone.name;
  }
  if (labelMode === "finger") {
    return String(index + 1);
  }
  return tone.degree;
}

const TAB_LINE_YS: readonly number[] = Array.from(
  { length: 6 },
  (_, index) => TAB_TOP + index * TAB_GAP,
);

const END_X = measureStart(MEASURES.length);
const VIEW_WIDTH = END_X + 20;

const BEAM_GROUPS: readonly { readonly x1: number; readonly x2: number }[] =
  (() => {
    const groups = new Map<string, TabNote[]>();
    for (const note of NOTES) {
      if (!note.beam) {
        continue;
      }
      const list = groups.get(note.beam) ?? [];
      list.push(note);
      groups.set(note.beam, list);
    }
    const spans: { x1: number; x2: number }[] = [];
    for (const list of groups.values()) {
      const sorted = [...list].sort((a, b) => a.beat - b.beat);
      const first = sorted[0];
      const last = sorted[sorted.length - 1];
      if (first && last) {
        spans.push({
          x1: beatX(first.measure, first.beat),
          x2: beatX(last.measure, last.beat),
        });
      }
    }
    return spans;
  })();

const LINK_ARCS: readonly ArcMark[] = (() => {
  const arcs: ArcMark[] = [];
  for (const note of NOTES) {
    if (!note.link) {
      continue;
    }
    const previous = [...NOTES]
      .filter(
        (entry) =>
          entry.measure === note.measure &&
          entry.string === note.string &&
          entry.beat < note.beat,
      )
      .sort((a, b) => b.beat - a.beat)[0];
    if (!previous) {
      continue;
    }
    arcs.push({
      x1: beatX(previous.measure, previous.beat),
      x2: beatX(note.measure, note.beat),
      y: tabLineY(note.string) - 4,
      label: note.link === "hammer" ? "H" : "P",
    });
  }
  return arcs;
})();

const TIE_ARCS: readonly ArcMark[] = (() => {
  const arcs: ArcMark[] = [];
  for (const note of NOTES) {
    if (!note.tieToNext) {
      continue;
    }
    const next = [...NOTES]
      .filter(
        (entry) =>
          entry.measure === note.measure &&
          entry.string === note.string &&
          entry.beat > note.beat,
      )
      .sort((a, b) => a.beat - b.beat)[0];
    if (!next) {
      continue;
    }
    arcs.push({
      x1: beatX(note.measure, note.beat),
      x2: beatX(next.measure, next.beat),
      y: tabLineY(note.string) + 4,
      label: "",
    });
  }
  return arcs;
})();

const PALM_MUTE_X1 = beatX(2, 3);
const PALM_MUTE_X2 = beatX(2, 4);
</script>

<section class="tab-notation" aria-label={ariaLabel}>
  <header class="tv-head">
    <div class="tv-title">
      <span class="rehearsal">TAB 53–56</span>
      <span class="tuning">Standard · e B G D A E</span>
    </div>
    <div class="tv-meta">
      <span class="meters">4/4 → 5/8</span>
      <span class="hint">Fret tints follow the global preview controls</span>
    </div>
  </header>

  <svg
    class="tab-svg"
    viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
    role="img"
    aria-label="Six-string TAB with chords, degree pills, articulation marks, palm mute and a 5/8 bar"
  >
    <title>Guitar TAB notation specimen</title>

    {#each MEASURES as measure, measureIndex (measure.number)}
      {@const start = measureStart(measureIndex)}
      {@const center = start + measure.width / 2}
      {@const pillTotal = measure.tones.length * 26 - 4}
      <text class="measure-number" x={start + 4} y="10">
        {measure.number}
      </text>
      <text class="chord-name" x={center} y="12" text-anchor="middle">
        {measure.chord}
      </text>
      {#each measure.tones as tone, toneIndex (tone.degree)}
        <g
          class={`degree-pill ${toneClassForDegree(tone.degree)}`}
          transform={`translate(${center - pillTotal / 2 + toneIndex * 26} 19)`}
        >
          <rect width="22" height="13" rx="6.5"></rect>
          <text x="11" y="9.4" text-anchor="middle">
            {toneLabel(tone, toneIndex)}
          </text>
        </g>
      {/each}
    {/each}

    <text class="tab-clef" x={CLEF_X} y="78">T</text>
    <text class="tab-clef" x={CLEF_X} y="94">A</text>
    <text class="tab-clef" x={CLEF_X} y="110">B</text>
    <line
      class="clef-rule"
      x1="40"
      y1={TAB_TOP - 4}
      x2="40"
      y2={TAB_BOTTOM + 4}
    />

    {#each TAB_LINE_YS as lineY, index (lineY)}
      <line
        class="tab-line"
        x1="40"
        y1={lineY}
        x2={END_X}
        y2={lineY}
      />
      <text class="tuning-letter" x="54" y={lineY + 3.2} text-anchor="middle">
        {TUNING_LABELS[index] ?? ""}
      </text>
    {/each}

    <text class="meter" x={measureStart(0) + 4} y="56">4/4</text>
    <text class="meter" x={measureStart(3) + 4} y="56">5/8</text>

    {#each [0, 1, 2, 3] as measureIndex (measureIndex)}
      {@const x = measureStart(measureIndex)}
      {#if measureIndex === 2}
        <line
          class="barline"
          x1={x}
          y1={TAB_TOP - 4}
          x2={x}
          y2={TAB_BOTTOM + 4}
        />
        <line
          class="barline"
          x1={x + 5}
          y1={TAB_TOP - 4}
          x2={x + 5}
          y2={TAB_BOTTOM + 4}
        />
      {:else if measureIndex === 3}
        <rect
          class="barline-thick"
          x={x - 1.5}
          y={TAB_TOP - 4}
          width="3"
          height={TAB_BOTTOM - TAB_TOP + 8}
        />
        <line
          class="barline"
          x1={x + 6}
          y1={TAB_TOP - 4}
          x2={x + 6}
          y2={TAB_BOTTOM + 4}
        />
        <circle class="repeat-dot" cx={x + 13} cy={TAB_TOP + 12} r="1.8" />
        <circle class="repeat-dot" cx={x + 13} cy={TAB_BOTTOM - 12} r="1.8" />
      {:else}
        <line
          class="barline"
          x1={x}
          y1={TAB_TOP - 4}
          x2={x}
          y2={TAB_BOTTOM + 4}
        />
      {/if}
    {/each}

    <line
      class="barline"
      x1={END_X - 6}
      y1={TAB_TOP - 4}
      x2={END_X - 6}
      y2={TAB_BOTTOM + 4}
    />
    <rect
      class="barline-thick"
      x={END_X - 1.5}
      y={TAB_TOP - 4}
      width="3"
      height={TAB_BOTTOM - TAB_TOP + 8}
    />
    <circle class="repeat-dot" cx={END_X - 13} cy={TAB_TOP + 12} r="1.8" />
    <circle class="repeat-dot" cx={END_X - 13} cy={TAB_BOTTOM - 12} r="1.8" />

    {#each NOTES as note (note.measure + "-" + note.beat + "-" + note.string)}
      {@const x = beatX(note.measure, note.beat)}
      <line class="stem" x1={x} y1={TAB_BOTTOM} x2={x} y2={STEM_TIP} />
    {/each}

    {#each BEAM_GROUPS as beam, index (index)}
      <line
        class="beam"
        x1={beam.x1}
        y1={STEM_TIP}
        x2={beam.x2}
        y2={STEM_TIP}
      />
    {/each}

    {#each RESTS as rest (rest.measure + "-" + rest.beat)}
      {@const x = beatX(rest.measure, rest.beat)}
      <text class="rest-glyph" x={x} y={tabLineY(3) + 5} text-anchor="middle">
        𝄽
      </text>
    {/each}

    {#each NOTES as note (note.measure + "-" + note.beat + "-" + note.string)}
      {@const x = beatX(note.measure, note.beat)}
      {@const y = tabLineY(note.string)}
      {@const chipWidth = note.dead ? 15 : note.fret >= 10 ? 21 : 17}
      {#if note.harmonic}
        <text
          class="harmonic-mark on-string"
          x={x}
          y={y + 3.4}
          text-anchor="middle"
        >
          ◇{note.fret}
        </text>
      {:else}
        <g class={`tab-note ${note.dead ? "dead" : noteToneClass(note)}`}>
          <rect
            class="fret-chip"
            x={x - chipWidth / 2}
            y={y - 6.5}
            width={chipWidth}
            height="13"
            rx="2.5"
          />
          <text class="fret-label" x={x} y={y + 3.2} text-anchor="middle">
            {note.dead ? "×" : note.fret}
          </text>
        </g>
      {/if}

      {#if note.accent}
        <text class="accent-mark" x={x} y={y - 9} text-anchor="middle">
          >
        </text>
      {/if}

      {#if note.slide}
        <text
          class="slide-mark"
          x={x + 11}
          y={y - 8}
          text-anchor="middle"
        >
          {note.slide === "up" ? "/" : "\\"}
        </text>
      {/if}

      {#if note.bend}
        <g class="bend-mark">
          <text class="bend-label" x={x} y={bendLabelY(y)} text-anchor="middle">
            {note.bend}
          </text>
          <path
            class="bend-arrow"
            d={`M ${x} ${bendLabelY(y) + 13} q 6 -6 0 -11`}
          />
          {#if note.release}
            <path
              class="release-arrow"
              d={`M ${x + 8} ${bendLabelY(y) + 8} l 3 4 l -4 1`}
            />
          {/if}
        </g>
      {/if}

      {#if note.vibrato}
        <text
          class="vibrato-mark"
          x={x + chipWidth / 2 + 1}
          y={y + 3.2}
          text-anchor="start"
        >
          ~~~
        </text>
      {/if}
    {/each}

    {#each LINK_ARCS as arc, index (index)}
      <path
        class="link-arc"
        d={`M ${arc.x1} ${arc.y} Q ${(arc.x1 + arc.x2) / 2} ${arc.y - 11} ${arc.x2} ${arc.y}`}
      />
      <text
        class="link-label"
        x={(arc.x1 + arc.x2) / 2}
        y={arc.y - 13}
        text-anchor="middle"
      >
        {arc.label}
      </text>
    {/each}

    {#each TIE_ARCS as arc, index (index)}
      {@const tieX1 = arc.x1 + 8}
      {@const tieX2 = arc.x2 - 8}
      <path
        class="tie-arc"
        d={`M ${tieX1} ${arc.y} Q ${(tieX1 + tieX2) / 2} ${arc.y + 8} ${tieX2} ${arc.y}`}
      />
    {/each}

    {#if showPickingMarks}
      {#each NOTES as note (note.measure + "-" + note.beat + "-" + note.string)}
        {#if note.pick}
          {@const x = beatX(note.measure, note.beat)}
          <text class="pick-mark" x={x} y={PICK_Y} text-anchor="middle">
            {note.pick === "down" ? "∏" : "V"}
          </text>
        {/if}
      {/each}
    {/if}

    <text class="pm-label" x={PALM_MUTE_X1} y={PM_LABEL_Y}>
      P.M.
    </text>
    <line
      class="pm-line"
      x1={PALM_MUTE_X1 + 24}
      y1={PM_LINE_Y}
      x2={PALM_MUTE_X2}
      y2={PM_LINE_Y}
    />
    <line
      class="pm-line"
      x1={PALM_MUTE_X2}
      y1={PM_LINE_Y - 4}
      x2={PALM_MUTE_X2}
      y2={PM_LINE_Y + 8}
    />
  </svg>

  <footer class="tv-legend">
    <span><b>∏ / V</b> picking</span>
    <span><b>&gt;</b> accent</span>
    <span><b>H / P</b> hammer · pull</span>
    <span><b>/ \</b> slide</span>
    <span><b>◡</b> tie</span>
    <span><b>1/2 · Full</b> bend</span>
    <span><b>~~~</b> vibrato</span>
    <span><b>×</b> dead note</span>
    <span><b>◇12</b> harmonic</span>
    <span><b>P.M.</b> palm mute</span>
    <span><b>𝄽</b> rest</span>
  </footer>
</section>

<style>
  .tab-notation {
    display: grid;
    gap: 10px;
    min-width: 0;
    padding: 14px;
    border: 1px solid var(--border-subtle);
    border-radius: 14px;
    background: var(--bg-canvas);
  }

  .tv-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
  }

  .tv-title,
  .tv-meta {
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

  .tuning,
  .meters,
  .hint {
    font-family: var(--font-mono);
  }

  .tuning {
    color: var(--text-primary);
    font-size: 11px;
    font-weight: 600;
  }

  .meters {
    color: var(--color-secondary);
    font-size: 10px;
    font-weight: 600;
  }

  .hint {
    color: var(--text-muted);
    font-size: 8px;
    letter-spacing: 0.04em;
  }

  .tab-svg {
    display: block;
    width: 100%;
    height: auto;
    min-width: 600px;
    overflow: visible;
  }

  .tab-line {
    stroke: var(--text-muted);
    stroke-width: 1;
    opacity: 0.34;
  }

  .clef-rule {
    stroke: var(--text-muted);
    stroke-width: 1.4;
    opacity: 0.75;
  }

  .tab-clef,
  .tuning-letter,
  .measure-number,
  .chord-name,
  .meter,
  .fret-label,
  .pick-mark,
  .pm-label,
  .link-label,
  .bend-label,
  .repeat-dot {
    font-family: var(--font-mono);
  }

  .measure-number {
    fill: var(--text-muted);
    font-size: 8px;
    font-weight: 600;
    letter-spacing: 0.06em;
  }

  .tab-clef {
    fill: var(--text-primary);
    font-size: 10px;
    font-weight: 700;
    text-anchor: middle;
  }

  .tuning-letter {
    fill: var(--text-muted);
    font-size: 8px;
    font-weight: 600;
  }

  .chord-name {
    fill: var(--text-primary);
    font-family: var(--font-display);
    font-size: 12px;
    font-weight: 700;
  }

  .meter {
    fill: var(--text-primary);
    font-size: 9px;
    font-weight: 700;
  }

  .barline {
    stroke: var(--text-muted);
    stroke-width: 1.3;
    opacity: 0.9;
  }

  .barline-thick {
    fill: var(--text-primary);
    opacity: 0.9;
  }

  .repeat-dot {
    fill: var(--text-primary);
    opacity: 0.9;
  }

  .stem {
    stroke: var(--text-muted);
    stroke-width: 1.2;
    stroke-linecap: round;
  }

  .beam {
    stroke: var(--text-muted);
    stroke-width: 2.6;
    stroke-linecap: butt;
  }

  .rest-glyph {
    fill: var(--text-primary);
    font-size: 17px;
  }

  .degree-1 {
    --note-tone: var(--fret-degree-1);
  }

  .degree-2 {
    --note-tone: var(--fret-degree-2);
  }

  .degree-3 {
    --note-tone: var(--fret-degree-3);
  }

  .degree-4 {
    --note-tone: var(--fret-degree-4);
  }

  .degree-5 {
    --note-tone: var(--fret-degree-5);
  }

  .degree-6 {
    --note-tone: var(--fret-degree-6);
  }

  .degree-7 {
    --note-tone: var(--fret-degree-7);
  }

  .layer-triad {
    --note-tone: var(--fret-layer-triad);
  }

  .layer-pentatonic {
    --note-tone: var(--fret-layer-pentatonic);
  }

  .layer-scale {
    --note-tone: var(--fret-layer-scale);
  }

  .dead {
    --note-tone: var(--color-neutral);
  }

  .degree-pill rect {
    fill: color-mix(in srgb, var(--note-tone) 16%, transparent);
    stroke: var(--note-tone);
    stroke-width: 1;
  }

  .degree-pill text {
    fill: var(--note-tone);
    font-family: var(--font-mono);
    font-size: 8px;
    font-weight: 600;
  }

  .fret-chip {
    fill: color-mix(in srgb, var(--note-tone) 28%, var(--bg-canvas));
    stroke: var(--note-tone);
    stroke-width: 1.2;
  }

  .fret-label {
    fill: var(--text-primary);
    font-size: 8px;
    font-weight: 600;
  }

  .accent-mark {
    fill: var(--color-primary);
    font-family: var(--font-mono);
    font-size: 11px;
    font-weight: 700;
  }

  .slide-mark {
    fill: var(--color-secondary);
    font-family: var(--font-mono);
    font-size: 12px;
    font-weight: 700;
  }

  .bend-label {
    fill: var(--color-tertiary);
    font-family: var(--font-mono);
    font-size: 8px;
    font-weight: 600;
  }

  .bend-arrow,
  .release-arrow {
    fill: none;
    stroke: var(--color-tertiary);
    stroke-width: 1.3;
    stroke-linecap: round;
  }

  .vibrato-mark {
    fill: var(--color-secondary);
    font-family: var(--font-mono);
    font-size: 8px;
    font-weight: 700;
    letter-spacing: 0.5px;
  }

  .harmonic-mark {
    fill: var(--color-tertiary);
    font-family: var(--font-mono);
    font-size: 11px;
    font-weight: 700;
  }

  .harmonic-mark.on-string {
    font-size: 8px;
  }

  .link-arc,
  .tie-arc {
    fill: none;
    stroke: var(--color-secondary);
    stroke-width: 1.3;
    stroke-linecap: round;
  }

  .tie-arc {
    stroke-width: 1.8;
  }

  .link-label {
    fill: var(--color-secondary);
    font-size: 7px;
    font-weight: 700;
  }

  .pick-mark {
    fill: var(--color-primary);
    font-size: 10px;
    font-weight: 700;
  }

  .pm-label {
    fill: var(--text-muted);
    font-size: 8px;
    font-weight: 600;
  }

  .pm-line {
    stroke: var(--text-muted);
    stroke-width: 1;
    stroke-dasharray: 3 2;
  }

  .tv-legend {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 14px;
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 8px;
    letter-spacing: 0.03em;
  }

  .tv-legend b {
    color: var(--text-primary);
    font-weight: 700;
  }

  @media (max-width: 720px) {
    .tab-svg {
      min-width: 0;
    }
  }
</style>

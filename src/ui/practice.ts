import type { PlaybackClock } from "../renderer/playback-clock";

export const views = {
  lane: "Practice lane",
  tab: "TAB",
  notes: "Notes",
  both: "TAB + Notes",
  "staff-tab": "Staff + TAB",
  "staff-fret": "Staff + Fret",
  staff: "Staff",
} as const;
export type View = keyof typeof views;
export const layers = [
  "chords",
  "counts",
  "fingering",
  "strums",
  "lyrics",
  "nav",
  "fretboards",
  "pulse",
  "diagrams",
  "inlays",
  "mirror",
  "hitLine",
] as const;
export type Layer = (typeof layers)[number];
export function layerAvailable(view: View, layer: Layer) {
  if (view === "lane") return false;
  switch (layer) {
    case "pulse":
      return true;
    case "mirror":
      return view === "staff-tab";
    case "diagrams":
      return !view.startsWith("staff");
    case "inlays":
    case "hitLine":
      return view !== "staff" && view !== "staff-fret";
    default:
      return view.startsWith("staff");
  }
}
export type Part =
  | "theme"
  | "links"
  | "stage"
  | "attack"
  | "transport"
  | "header"
  | "stats"
  | "settings"
  | "session"
  | "picker"
  | "routine"
  | "upcoming"
  | "transfer"
  | "title"
  | "options"
  | "range"
  | "labels"
  | "colors"
  | "view"
  | "layers"
  | "pitch"
  | "degreeRoot"
  | "follow"
  | "tempoUnit"
  | "bars"
  | "feedback"
  | "timeline"
  | "previous"
  | "next"
  | "restart"
  | "speed"
  | "presets"
  | "tempo"
  | "loop"
  | "markers"
  | "click"
  | "drums"
  | "techniques"
  | "guitar"
  | "gap"
  | "countIn"
  | "microphone"
  | "delay"
  | "recording"
  | "reference"
  | "wait"
  | "diagnostics";
export type Lesson = {
  songId?: string;
  preset?: "practice" | "lesson";
  controls?: Partial<Record<Part, "visible" | "hidden" | "disabled">>;
  views?: readonly View[];
  hiddenLayers?: readonly Layer[];
  locks?: {
    view?: View;
    speed?: number;
    tempo?: number;
    tempoUnit?: 1 | 1.5;
    degreeRoot?: number | "chord";
    colors?: "degree" | "layers";
    fretLabels?: "name" | "degree" | "none";
    follow?: "notes" | "beat";
    metronome?: boolean;
    pitch?: "concert" | "guitar";
    layers?: Partial<Record<Layer, boolean>>;
  };
};
const minimal: readonly Part[] = [
  "links",
  "session",
  "microphone",
  "recording",
  "presets",
  "markers",
  "transfer",
  "previous",
  "next",
  "stats",
  "diagnostics",
  "routine",
];
export function control(config: Lesson, id: Part) {
  return (
    config.controls?.[id] ??
    (config.preset === "lesson" && minimal.includes(id) ? "hidden" : "visible")
  );
}
export function availableViews(config: Lesson) {
  const choices = Array.from(
    new Set(config.views ?? (Object.keys(views) as View[])),
  );
  return choices.length ? choices : ["lane" as const];
}
export function selectedView(config: Lesson, preferred: View): View {
  const choices = availableViews(config);
  const locked = config.locks?.view;
  return locked && choices.includes(locked)
    ? locked
    : choices.includes(preferred)
      ? preferred
      : (choices[0] ?? "lane");
}
export function lessonTempo(config: Lesson, preferred: number) {
  const n = config.locks?.tempo;
  return n !== undefined && Number.isFinite(n)
    ? Math.max(30, Math.min(240, n))
    : preferred;
}
export function lessonSpeed(config: Lesson, preferred: number) {
  const n = config.locks?.speed;
  return n !== undefined && Number.isFinite(n)
    ? Math.max(25, Math.min(200, n))
    : preferred;
}

// Sample the audio clock once per animation timestamp, including across projections.
export type ProjectionClock = Pick<
  PlaybackClock,
  "getLoopBeats" | "loopAt" | "positionAt" | "progressAt" | "beatAt"
>;
export function projectionClock(
  clock: PlaybackClock,
  now: () => number,
): ProjectionClock {
  let frame = Number.NaN;
  let sample = 0;
  function time(stamp: number) {
    if (frame !== stamp) {
      frame = stamp;
      sample = now();
    }
    return sample;
  }
  return {
    getLoopBeats: () => clock.getLoopBeats(),
    loopAt: (t) => clock.loopAt(time(t)),
    positionAt: (t) => clock.positionAt(time(t)),
    beatAt: (t) => clock.beatAt(time(t)),
    progressAt: (t) => clock.progressAt(time(t)),
  };
}

// The five monophonic practice songs are ordered by written onset.
// A second attack may anticipate exactly one note, never skip a pending one.
export const REPEAT_GAP_MS = 150;
type WrittenNote = { beat: number; midi: number };

export function noteDeadline(
  notes: readonly WrittenNote[],
  index: number,
  end: number,
) {
  return Math.min(notes[index + 1]?.beat ?? end, end);
}

export function practiceTarget(
  notes: readonly WrittenNote[],
  start: number,
  end: number,
  beat: number,
  matchedAt: ReadonlyMap<number, number>,
  attackMs: number,
): number {
  if (beat < start || beat >= end) return -1;
  let index = notes.length - 1;
  while (index >= 0 && (notes[index]?.beat ?? Number.POSITIVE_INFINITY) > beat)
    index--;
  const current = notes[index];
  if (!current || current.beat < start) return -1;
  const first = matchedAt.get(index);
  if (first === undefined) return index;
  const next = notes[index + 1];
  if (
    !next ||
    next.beat >= end ||
    matchedAt.has(index + 1) ||
    attackMs <= first
  )
    return -1;
  if (current.midi === next.midi && attackMs - first < REPEAT_GAP_MS) return -1;
  return index + 1;
}

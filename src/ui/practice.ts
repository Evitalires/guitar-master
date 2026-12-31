import { ON_TIME_MS, TIMING_WINDOW_BEATS } from "../engine/grading";
import type { PlaybackClock } from "../renderer/playback-clock";

export const playbackSpeedRange = { min: 25, max: 200, step: 5 } as const;
export const speedPresets = [50, 75, 100, 150, 200].map((value) => ({
  value,
  label: `${value / 100}×`,
}));

export const views = {
  tab: "TAB",
  classic: "Classic TAB",
  notes: "Notes",
  both: "TAB + Notes",
  "staff-tab": "Staff + TAB",
  "staff-fret": "Staff + Fret",
  staff: "Staff",
} as const;
export type View = keyof typeof views;

export function usesUnifiedTab(view: View | "lane"): boolean {
  return (
    view === "staff-tab" ||
    view === "tab" ||
    view === "notes" ||
    view === "both"
  );
}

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
  if (view === "classic") return layer === "hitLine";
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
    new Set(
      (config.views ?? (Object.keys(views) as View[])).filter((v) =>
        Object.hasOwn(views, v),
      ),
    ),
  );
  return choices.length ? choices : ["tab" as const];
}
export function selectedView(config: Lesson, preferred: View): View {
  const choices = availableViews(config);
  const locked = config.locks?.view;
  return locked && choices.includes(locked)
    ? locked
    : choices.includes(preferred)
      ? preferred
      : (choices[0] ?? "tab");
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
  | "getTraversalStart"
  | "getLoopBeats"
  | "loopAt"
  | "positionAt"
  | "progressAt"
  | "beatAt"
>;
export function projectionClock(
  clock: PlaybackClock,
  now: (stamp: number) => number,
  scoreBeats?: number,
): ProjectionClock {
  let frame = Number.NaN;
  let sample = 0;
  function time(stamp: number) {
    if (frame !== stamp) {
      frame = stamp;
      sample = now(stamp);
    }
    return sample;
  }
  return {
    getTraversalStart: () => clock.getTraversalStart(),
    getLoopBeats: () => scoreBeats ?? clock.getLoopBeats(),
    loopAt: (t) => clock.loopAt(time(t)),
    positionAt: (t) => clock.positionAt(time(t)),
    beatAt: (t) => clock.beatAt(time(t)),
    progressAt: (t) =>
      scoreBeats === undefined
        ? clock.progressAt(time(t))
        : clock.beatAt(time(t)) / scoreBeats,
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

/** Project a reliable pickup into the next lap, keeping its signed offset.
 * Never skip a leading rest or take a closer occurrence of the same pitch. */
export function loopPickup(
  notes: readonly WrittenNote[],
  start: number,
  end: number,
  beat: number,
  midi: number | undefined,
) {
  const early = end - beat;
  if (
    midi === undefined ||
    beat < start ||
    early <= 0 ||
    early > TIMING_WINDOW_BEATS
  )
    return;
  const index = notes.findIndex((n) => n.beat === start && n.midi === midi);
  if (index < 0) return;
  if (
    notes.some(
      (n) =>
        n.beat >= start &&
        n.beat < end &&
        n.midi === midi &&
        Math.abs(n.beat - beat) <= early,
    )
  )
    return;
  return { index, beat: start - early };
}

/** A mixed playlist may wrap into a different score. Keep the signed
 * attack offset but bind it to the incoming segment's local index. */
export function sessionNotePickup(
  notes: readonly (WrittenNote & { strum?: unknown; gesture?: unknown })[],
  start: number,
  end: number,
  beat: number,
  midi: number | undefined,
  quarterMs: number,
) {
  if ((end - beat) * quarterMs > ON_TIME_MS) return;
  const first = notes.findIndex((n) => n.beat === start);
  const note = notes[first];
  if (!note || note.strum || note.gesture || notes[first + 1]?.beat === start)
    return;
  const pickup = loopPickup(notes, start, end, beat, midi);
  if (pickup?.index === first) return { ...pickup, index: 0 };
}

export function practiceTarget(
  notes: readonly WrittenNote[],
  start: number,
  end: number,
  beat: number,
  matchedAt: ReadonlyMap<number, number>,
  attackMs: number,
  reliableMidi?: number,
  quarterMs?: number,
): number {
  if (
    beat < 0 &&
    start === 0 &&
    notes[0]?.beat === 0 &&
    end > 0 &&
    !matchedAt.has(0) &&
    reliableMidi !== undefined &&
    reliableMidi === notes[0]?.midi &&
    quarterMs !== undefined &&
    quarterMs > 0 &&
    -beat * quarterMs <= ON_TIME_MS &&
    -beat <= TIMING_WINDOW_BEATS
  )
    return 0;
  if (beat < start || beat >= end) return -1;
  let index = notes.length - 1;
  while (index >= 0 && (notes[index]?.beat ?? Number.POSITIVE_INFINITY) > beat)
    index--;
  const current = notes[index];
  if (!current || current.beat < start) return -1;
  // Within the on-time lead, even a mistaken pitch belongs to the
  // impending target. Do not steal a closer attack or a repeated pluck.
  const upcoming = notes[index + 1];
  if (
    upcoming &&
    quarterMs !== undefined &&
    quarterMs > 0 &&
    upcoming.beat < end &&
    !matchedAt.has(index + 1) &&
    upcoming.beat - beat < beat - current.beat &&
    upcoming.beat - beat <= TIMING_WINDOW_BEATS &&
    (upcoming.beat - beat) * quarterMs <= ON_TIME_MS &&
    reliableMidi !== current.midi &&
    attackMs - (matchedAt.get(index) ?? Number.NEGATIVE_INFINITY) >=
      REPEAT_GAP_MS
  )
    return index + 1;
  // A fresh, reliable attack may belong to the next note even if the
  // previous one was lost. Taps and uncertain readings stay sequential.
  if (reliableMidi !== undefined) {
    let best = -1;
    let distance = Number.POSITIVE_INFINITY;
    for (const i of [index, index + 1, index - 1]) {
      const note = notes[i];
      if (
        !note ||
        note.beat < start ||
        note.beat >= end ||
        note.midi !== reliableMidi ||
        matchedAt.has(i)
      )
        continue;
      const delta = Math.abs(beat - note.beat);
      if (delta > TIMING_WINDOW_BEATS || delta >= distance) continue;
      if (i < index && matchedAt.has(index)) continue;
      best = i;
      distance = delta;
    }
    if (best >= 0) {
      const prior = matchedAt.get(best - 1);
      if (
        prior !== undefined &&
        (attackMs <= prior ||
          (notes[best - 1]?.midi === reliableMidi &&
            attackMs - prior < REPEAT_GAP_MS))
      )
        return -1;
      return best;
    }
    // A held pitch must not consume another slot far ahead of the clock.
    if (matchedAt.has(index)) return -1;
    if (
      notes[index - 1]?.midi === reliableMidi &&
      attackMs - (matchedAt.get(index - 1) ?? Number.NEGATIVE_INFINITY) <
        REPEAT_GAP_MS
    )
      return -1;
    return index;
  }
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

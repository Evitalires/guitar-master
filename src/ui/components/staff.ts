import type {
  AccidentalPreference,
  Clef,
  NotationEvent,
  SpelledPitch,
} from "../../engine/notation";
import {
  accidentalGlyph,
  measureAccidental,
  notationEventBeats,
  spellPitch,
} from "../../engine/notation";
import type { RhythmChartEvent } from "../../renderer/rhythm-chart";

export { chartBarlineX } from "../../renderer/highway-projection";

/** Secondary beams cover sixteenths and shorter values, with a short hook for a singleton. */
export function secondaryBeams(
  group: readonly RhythmChartEvent[],
  x: (beat: number) => number,
  threshold: 16 | 32 = 16,
) {
  const segments: { x1: number; x2: number }[] = [];
  for (let index = 0; index < group.length; index++) {
    const event = group[index];
    if (!event || event.value < threshold) continue;
    const previous = group[index - 1];
    const next = group[index + 1];
    const x1 = x(event.beat);
    if (next && next.value >= threshold)
      segments.push({ x1, x2: x(next.beat) });
    else if (!previous || previous.value < threshold)
      segments.push({ x1, x2: x1 + (index ? -8 : 8) });
  }
  return segments;
}

/** Reserve a second lyric row for close syllables without shifting attacks. */
export function lyricRows(
  events: readonly RhythmChartEvent[],
  beatWidth: number,
) {
  const ends: number[] = [];
  return events.flatMap((event) => {
    if (!event.syllable) return [];
    const center = beatWidth * event.beat;
    const radius = event.syllable.length * 4 + 3;
    const available = ends.findIndex((end) => end <= center - radius);
    const row = available < 0 ? ends.length : available;
    ends[row] = center + radius;
    return [{ id: event.id, beat: event.beat, text: event.syllable, row }];
  });
}

export type StaffPitch = "guitar" | "concert";

export function writtenStep(step: number, pitch: StaffPitch) {
  return step + (pitch === "guitar" ? 7 : 0);
}

/** SVG ink is fixed by ADR-011. The grid and dot use staff spaces. */
export function staffMetrics(gap: number) {
  return {
    step: gap / 2,
    rx: 6,
    ry: 4.5,
    stemWidth: 2,
    stemOffset: 5.4,
    stemLength: Math.max(26, 3.25 * gap),
    ledgerRadius: 10,
    accidentalOffset: 14,
    dotOffset: 10,
    tieMargin: 7,
    tieRise: Math.max(5, gap * 0.75),
  };
}

/** Vertical distance between two staff lines. */
export const STAFF_LINE_GAP = 8;
/** Y of the top staff line. */
export const STAFF_TOP = 20;
/** Y of the bottom staff line (E4 in treble, G2 in bass). */
export const STAFF_BOTTOM_Y = STAFF_TOP + 4 * STAFF_LINE_GAP;
/** Left margin reserved for the clef and time signature. */
export const STAFF_START_X = 62;
/** Horizontal slot per notation event. */
export const STAFF_SLOT_WIDTH = 34;
/** Gap between an internal barline and the event that starts the next bar. */
export const STAFF_BARLINE_GUTTER = 9;
/** Right margin after the last event. */
export const STAFF_END_PADDING = 22;
/** First TAB line, below the staff. */
export const TAB_TOP = STAFF_BOTTOM_Y + 18;
/** Vertical distance between TAB strings. */
export const TAB_LINE_GAP = 7;

/** Bottom-line diatonic step: E4 for treble, G2 for bass. */
const BOTTOM_LINE_STEP: Record<Clef, number> = {
  treble: 4 * 7 + 2,
  bass: 2 * 7 + 4,
};

/** Top-line diatonic step: F5 for treble, A3 for bass. */
const TOP_LINE_STEP: Record<Clef, number> = {
  treble: 5 * 7 + 3,
  bass: 3 * 7 + 5,
};

export interface StaffLayoutEvent {
  readonly event: NotationEvent;
  readonly x: number;
  readonly y: number;
  readonly step: number;
  readonly accidental: string;
  /** Ledger-line Y positions required by this note. */
  readonly ledgers: readonly number[];
}

export interface StaffLayout {
  readonly width: number;
  readonly height: number;
  readonly lineYs: readonly number[];
  readonly tabLineYs: readonly number[];
  /** Vertical barline X positions, including the final bar. */
  readonly barlines: readonly number[];
  readonly events: readonly StaffLayoutEvent[];
}

/** The five staff line Y positions, top to bottom. */
export function staffLineYs(
  top = STAFF_TOP,
  gap = STAFF_LINE_GAP,
): readonly number[] {
  return Array.from({ length: 5 }, (_, index) => top + index * gap);
}

/** Y for a diatonic step (C4 = 28), independent of accidentals. */
export function staffStepY(step: number, clef: Clef = "treble"): number {
  return (
    STAFF_BOTTOM_Y - (step - BOTTOM_LINE_STEP[clef]) * (STAFF_LINE_GAP / 2)
  );
}

/** True when a step needs a ledger line above or below the staff. */
export function needsLedger(step: number, clef: Clef = "treble"): boolean {
  return step < BOTTOM_LINE_STEP[clef] || step > TOP_LINE_STEP[clef];
}

/** Every ledger line Y between the staff and the given step. */
export function ledgerLineYs(step: number, clef: Clef = "treble"): number[] {
  const ys: number[] = [];
  const bottom = BOTTOM_LINE_STEP[clef];
  const top = TOP_LINE_STEP[clef];
  if (step < bottom) {
    for (let current = bottom - 2; current >= step; current -= 2) {
      ys.push(staffStepY(current, clef));
    }
  } else if (step > top) {
    for (let current = top + 2; current <= step; current += 2) {
      ys.push(staffStepY(current, clef));
    }
  }
  return ys;
}

/** Resolves every event to an x/y position plus its ledger lines. */
export function layoutStaff(
  events: readonly NotationEvent[],
  options: {
    clef?: Clef;
    staffPitch?: StaffPitch;
    prefer?: AccidentalPreference;
    startX?: number;
    slotWidth?: number;
    /** Space events by their beat value instead of one slot per event. */
    rhythmic?: boolean;
    beatsPerMeasure?: number;
    /** Pickup length in beats; the first barline lands after it. */
    pickupBeats?: number;
    /** Reserve the TAB band and its padding (default true). */
    showTab?: boolean;
  } = {},
): StaffLayout {
  const clef = options.clef ?? "treble";
  const startX = options.startX ?? STAFF_START_X;
  const slotWidth = options.slotWidth ?? STAFF_SLOT_WIDTH;
  const beatsPerMeasure = Math.max(1, options.beatsPerMeasure ?? 4);
  const pickup = Math.min(
    beatsPerMeasure - 0.001,
    Math.max(0, options.pickupBeats ?? 0),
  );

  let beatCursor = 0;
  let measure = -1;
  const alterations = new Map<number, SpelledPitch["accidental"]>();
  const layoutEvents = events.map((event, index) => {
    const eventMeasure = Math.floor(
      (beatCursor - pickup + 1e-7) / beatsPerMeasure,
    );
    if (eventMeasure !== measure) {
      measure = eventMeasure;
      alterations.clear();
    }
    const x = options.rhythmic
      ? startX + beatCursor * slotWidth
      : startX + index * slotWidth;
    beatCursor += notationEventBeats(event);
    const pitch =
      event.kind === "note"
        ? (event.spelling ??
          spellPitch(
            event.pitchClass,
            event.octave,
            event.prefer ?? options.prefer ?? "sharp",
          ))
        : undefined;
    const step = pitch
      ? writtenStep(pitch.step, options.staffPitch ?? "concert")
      : 0;
    const alteration = pitch && measureAccidental(alterations, pitch);
    return {
      event,
      x,
      step,
      accidental:
        alteration === 0
          ? "♮"
          : alteration && pitch
            ? accidentalGlyph(pitch)
            : "",
      y: event.kind === "note" ? staffStepY(step, clef) : 0,
      ledgers: event.kind === "note" ? ledgerLineYs(step, clef) : ([] as const),
    };
  });

  const totalBeats = beatCursor;
  const contentWidth = options.rhythmic
    ? totalBeats * slotWidth
    : events.length * slotWidth;
  const barlines: number[] = [];
  if (options.rhythmic && totalBeats > 0) {
    for (
      let beat = pickup > 0 ? pickup : beatsPerMeasure;
      beat < totalBeats - 0.001;
      beat += beatsPerMeasure
    ) {
      barlines.push(startX + beat * slotWidth - STAFF_BARLINE_GUTTER);
    }
    barlines.push(startX + totalBeats * slotWidth + 6);
  }

  const tabTop = Math.max(TAB_TOP, ...layoutEvents.map((note) => note.y + 10));
  return {
    width: startX + contentWidth + STAFF_END_PADDING,
    height:
      options.showTab === false
        ? STAFF_BOTTOM_Y + 48
        : tabTop + 5 * TAB_LINE_GAP + 18,
    lineYs: staffLineYs(),
    tabLineYs: Array.from(
      { length: 6 },
      (_, index) => tabTop + index * TAB_LINE_GAP,
    ),
    barlines,
    events: layoutEvents,
  };
}

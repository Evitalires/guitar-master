/**
 * Pure technique helpers: finger assignment, barre detection, single-string
 * interval maps and alternate-picking plans.
 */

import { parseScale } from "./theory";
import type {
  Articulation,
  FretFinger,
  PickDirection,
  ScaleName,
} from "./types";

export interface BarreShape {
  readonly fret: number;
  readonly from: number;
  readonly to: number;
}

import { MAX_FRET, STANDARD_TUNING } from "./instrument";
export { MAX_FRET, STANDARD_TUNING } from "./instrument";
export const GESTURE_MIDPOINT = 0.5;
export const STRING_LABELS = ["E", "A", "D", "G", "B", "e"] as const;
export type LeftFinger = FretFinger | "open" | "T";

/** Practice rows start on the prima. Song and chord arrays start on low E. */
export function guitarString(source: { row: number } | { string: number }) {
  const number = "row" in source ? source.row + 1 : 6 - source.string;
  if (!Number.isInteger(number) || number < 1 || number > 6)
    throw new RangeError("Invalid guitar string");
  return { number, row: number - 1, string: 6 - number };
}

export function guitarPosition(
  source: { row: number } | { string: number },
  fret: number | null,
  tuning: readonly number[] = STANDARD_TUNING,
  capo = 0,
) {
  const position = guitarString(source);
  const open = tuning[position.string];
  if (
    tuning.length !== 6 ||
    open === undefined ||
    !Number.isSafeInteger(open) ||
    !Number.isSafeInteger(capo) ||
    capo < 0 ||
    (fret !== null && (!Number.isSafeInteger(fret) || fret < 0))
  )
    throw new RangeError("Invalid tuning, capo or fret");
  const midi = fret === null ? null : open + capo + fret;
  if (open < 0 || open + capo > 127 || (midi !== null && midi > 127))
    throw new RangeError("Position outside MIDI range");
  return { ...position, fret, midi };
}

/** Optional study hint for a pair of fretted notes in one four-fret position. */
export function fingerOptions(fret: number, nextFret: number): FretFinger[] {
  if (![fret, nextFret].every((n) => Number.isSafeInteger(n) && n > 0))
    return [];
  const fingers: FretFinger[] = [1, 2, 3, 4];
  return fingers.filter((finger) => {
    const next = finger + nextFret - fret;
    return finger <= fret && next >= 1 && next <= 4;
  });
}

/**
 * Assigns left-hand fingers 1..4 by increasing fret. Open and muted strings
 * return `null`. The result is a demo heuristic, not a definitive fingering.
 */
export function assignFingers(
  frets: readonly (number | null)[],
): readonly (FretFinger | null)[] {
  const fretted = frets.filter(
    (fret): fret is number => fret !== null && fret > 0,
  );
  const distinct = [...new Set(fretted)].sort((a, b) => a - b).slice(0, 4);

  return frets.map((fret) => {
    if (fret === null || fret <= 0) {
      return null;
    }
    const index = distinct.indexOf(fret);
    return index < 0 ? 4 : ((index + 1) as FretFinger);
  });
}

/**
 * Detects a barre when the lowest fretted fret appears on both the first and
 * the last sounding string, which is what separates a movable barre shape from
 * an open shape that happens to repeat a fret.
 */
export function detectBarre(
  frets: readonly (number | null)[],
): BarreShape | null {
  const sounding = frets
    .map((fret, index) => (fret === null ? null : index))
    .filter((index): index is number => index !== null);
  const first = sounding[0];
  const last = sounding[sounding.length - 1];
  if (first === undefined || last === undefined || first === last) {
    return null;
  }

  const fretted = frets.filter(
    (fret): fret is number => fret !== null && fret > 0,
  );
  const lowest = Math.min(...fretted);
  if (!Number.isFinite(lowest)) {
    return null;
  }

  return frets[first] === lowest && frets[last] === lowest
    ? { fret: lowest, from: first, to: last }
    : null;
}

export type IntervalTone =
  | "root"
  | "third-fifth"
  | "seventh-extension"
  | "neutral";

export interface SingleStringInterval {
  readonly fret: number;
  readonly pitchClass: number;
  /** Scale degree token, for example `1`, `♭3` or `5`. */
  readonly label: string;
  /** Natural scale degree 1..7, so the ruler can use the SPJ palette. */
  readonly degree: number;
  /** Semitones from the previous scale tone when the gap is a half or whole step. */
  readonly stepFromPrevious: 1 | 2 | null;
  readonly tone: IntervalTone;
}

function toneForDegree(degree: number): IntervalTone {
  if (degree === 1) {
    return "root";
  }
  if (degree === 3 || degree === 5) {
    return "third-fifth";
  }
  if (degree === 7) {
    return "seventh-extension";
  }
  return "neutral";
}

/**
 * Maps a scale onto one string. Frets outside the scale are omitted and the
 * gap to the previous scale tone is returned as 1/2/3 semitones so the ruler
 * can draw half-step and whole-step brackets.
 */
export function singleStringIntervals(
  openMidi: number,
  rootPitchClass: number,
  scaleName: ScaleName,
  maxFret: number = MAX_FRET,
): SingleStringInterval[] {
  const root = ((Math.floor(rootPitchClass) % 12) + 12) % 12;
  const parsed = parseScale(scaleName);
  const labelByPc = new Map<number, string>();
  const degreeByPc = new Map<number, number>();
  for (const degree of parsed) {
    const pc = (root + degree.semitones) % 12;
    labelByPc.set(pc, degree.intervalLabel);
    degreeByPc.set(pc, degree.degree);
  }

  const intervals: SingleStringInterval[] = [];
  let previousFret: number | null = null;
  for (let fret = 0; fret <= Math.max(0, Math.floor(maxFret)); fret += 1) {
    const pc = (((openMidi + fret) % 12) + 12) % 12;
    const label = labelByPc.get(pc);
    if (label === undefined) {
      continue;
    }
    const gap = previousFret === null ? null : fret - previousFret;
    const step = gap === 1 || gap === 2 ? gap : null;
    const degree = degreeByPc.get(pc) ?? 1;
    intervals.push({
      fret,
      pitchClass: pc,
      label,
      degree,
      stepFromPrevious: step,
      tone: toneForDegree(degree),
    });
    previousFret = fret;
  }

  return intervals;
}

/** Alternating down-up picks, starting on `start`. */
export function alternatePicking(
  count: number,
  start: PickDirection = "down",
): PickDirection[] {
  const total = Math.max(0, Math.floor(count));
  const opposite: PickDirection = start === "down" ? "up" : "down";
  return Array.from({ length: total }, (_, index) =>
    index % 2 === 0 ? start : opposite,
  );
}

const ARTICULATION_COPY: Record<Articulation, string> = {
  slide: "Slide",
  hammer: "Hammer-on",
  pull: "Pull-off",
  bend: "Bend",
  vibrato: "Vibrato",
  tap: "Tap",
  harmonic: "Harmonic",
  "palm-mute": "Palm mute",
  trill: "Trill",
};

const ARTICULATION_GLYPH: Record<Articulation, string> = {
  slide: "/",
  hammer: "H",
  pull: "P",
  bend: "b",
  vibrato: "~",
  tap: "T",
  harmonic: "◇",
  "palm-mute": "P.M.",
  trill: "tr",
};

export function articulationLabel(articulation: Articulation): string {
  return ARTICULATION_COPY[articulation];
}

export function articulationGlyph(articulation: Articulation): string {
  return ARTICULATION_GLYPH[articulation];
}

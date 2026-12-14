/**
 * Pure harmony helpers for the chromatic wheel and the diatonic matrix.
 *
 * Everything is derived from the major-scale formula, so the visual layer only
 * renders what this module returns. No DOM access.
 */

import { type AccidentalPreference, pitchClassName } from "./notation";
import type { ScaleName } from "./types";

export interface ChromaticStep {
  /** Semitone offset from C, 0..11. */
  readonly semitones: number;
  readonly pitchClass: number;
  readonly name: string;
  /** True for C, D, E, F, G, A and B. */
  readonly natural: boolean;
  /**
   * True when the step that follows is a natural half step: E -> F and B -> C.
   * The wheel uses it to explain why those pairs have no black key.
   */
  readonly naturalHalfStepAfter: boolean;
}

const NATURAL_PITCH_CLASSES = new Set([0, 2, 4, 5, 7, 9, 11]);

/** The twelve pitch classes in chromatic order, starting on C. */
export function chromaticSteps(
  prefer: AccidentalPreference = "sharp",
): ChromaticStep[] {
  return Array.from({ length: 12 }, (_, semitones) => ({
    semitones,
    pitchClass: semitones,
    name: pitchClassName(semitones, prefer),
    natural: NATURAL_PITCH_CLASSES.has(semitones),
    naturalHalfStepAfter: semitones === 4 || semitones === 11,
  }));
}

export type HarmonicFunction = "Tonic" | "Subdominant" | "Dominant";
export type TriadQuality = "major" | "minor" | "diminished";

export interface DiatonicChord {
  /** Scale degree, 1..7. */
  readonly degree: number;
  readonly roman: string;
  readonly name: string;
  readonly quality: TriadQuality;
  readonly rootPitchClass: number;
  readonly triadPitchClasses: readonly [number, number, number];
  readonly harmonicFunction: HarmonicFunction;
  /** Standard scale-degree name: Tonic, Supertonic, Mediant, ... */
  readonly degreeName: string;
  readonly mode: ScaleName;
}

const MAJOR_SEMITONES = [0, 2, 4, 5, 7, 9, 11] as const;
const ROMANS = ["I", "ii", "iii", "IV", "V", "vi", "vii°"] as const;
const QUALITIES: readonly TriadQuality[] = [
  "major",
  "minor",
  "minor",
  "major",
  "major",
  "minor",
  "diminished",
];
const FUNCTIONS: readonly HarmonicFunction[] = [
  "Tonic",
  "Tonic",
  "Tonic",
  "Subdominant",
  "Dominant",
  "Tonic",
  "Dominant",
];
const DEGREE_NAMES = [
  "Tonic",
  "Supertonic",
  "Mediant",
  "Subdominant",
  "Dominant",
  "Submediant",
  "Leading Tone",
] as const;
const MODES: readonly ScaleName[] = [
  "Major (Ionian)",
  "Dorian",
  "Phrygian",
  "Lydian",
  "Mixolydian",
  "Natural minor (Aeolian)",
  "Locrian",
];

const QUALITY_SUFFIX: Record<TriadQuality, string> = {
  major: "",
  minor: "m",
  diminished: "dim",
};

/**
 * Builds the seven diatonic triads of a major key with their roman numeral,
 * harmonic function and matching mode (I Ionian ... vii° Locrian).
 */
export function diatonicHarmony(
  keyPitchClass: number,
  prefer: AccidentalPreference = "sharp",
): DiatonicChord[] {
  const key = ((Math.floor(keyPitchClass) % 12) + 12) % 12;
  const scale = MAJOR_SEMITONES.map((step) => (key + step) % 12);

  return scale.map((rootPc, index) => {
    const third = scale[(index + 2) % 7] ?? rootPc;
    const fifth = scale[(index + 4) % 7] ?? rootPc;
    const quality = QUALITIES[index] ?? "major";
    return {
      degree: index + 1,
      roman: ROMANS[index] ?? "I",
      name: `${pitchClassName(rootPc, prefer)}${QUALITY_SUFFIX[quality]}`,
      quality,
      rootPitchClass: rootPc,
      triadPitchClasses: [rootPc, third, fifth],
      harmonicFunction: FUNCTIONS[index] ?? "Tonic",
      degreeName: DEGREE_NAMES[index] ?? "Tonic",
      mode: MODES[index] ?? "Major (Ionian)",
    };
  });
}

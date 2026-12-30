/**
 * Pure notation helpers: pitch spelling, staff placement, durations and rests.
 *
 * The UI never computes staff geometry by hand; it asks this module for the
 * diatonic step of a pitch and draws the SVG from there. No DOM or Canvas
 * access lives here, so `bun test` covers the notation contract directly.
 */

export type AccidentalPreference = "sharp" | "flat";
export type Clef = "treble" | "bass";

/** Note value denominator: 1 = whole, 2 = half, 4 = quarter, 8, 16, 32. */
export type NoteValue = 1 | 2 | 4 | 8 | 16 | 32;

export interface NotationNote {
  readonly kind: "note";
  readonly pitchClass: number;
  readonly octave: number;
  readonly value: NoteValue;
  readonly dotted?: boolean;
  /** Optional scale degree (1..7) used by the letter/degree translator. */
  readonly degree?: number;
  /** Optional TAB string, 0 = low E .. 5 = high e. */
  readonly string?: number;
  /** Optional TAB fret. */
  readonly fret?: number;
  readonly prefer?: AccidentalPreference;
  /** Authored concert spelling wins over the display preference. */
  readonly spelling?: SpelledPitch;
}

export interface NotationRest {
  readonly kind: "rest";
  readonly value: NoteValue;
  readonly dotted?: boolean;
}

export type NotationEvent = NotationNote | NotationRest;

export interface SpelledPitch {
  /** Letter plus accidental, for example `C♯` or `D♭`. */
  readonly name: string;
  /** Diatonic letter without accidental. */
  readonly letter: string;
  readonly accidental: -2 | -1 | 0 | 1 | 2;
  /** Zero-based letter index (C = 0 ... B = 6). */
  readonly letterIndex: number;
  readonly octave: number;
  /** Diatonic staff step: `octave * 7 + letterIndex`. */
  readonly step: number;
}

/** Resolve an accidental against pitches already written in this measure. */
export function measureAccidental(
  state: Map<number, SpelledPitch["accidental"]>,
  pitch: SpelledPitch,
): SpelledPitch["accidental"] | undefined {
  const prior = state.get(pitch.step) ?? 0;
  state.set(pitch.step, pitch.accidental);
  return prior === pitch.accidental ? undefined : pitch.accidental;
}

const LETTERS = ["C", "D", "E", "F", "G", "A", "B"] as const;

/** Preserve the author's octave even for B♯3 = C4 and C♭4 = B3. */
export function writtenPitch(
  name: string,
  octave: number,
): SpelledPitch & { midi: number } {
  const normalized = name.replaceAll("#", "♯").replaceAll("b", "♭");
  if (
    !/^[A-G](?:♯{1,2}|♭{1,2})?$/.test(normalized) ||
    !Number.isSafeInteger(octave)
  )
    throw new RangeError("Invalid written pitch");
  const letter = normalized.charAt(0);
  const letterIndex = LETTERS.findIndex((candidate) => candidate === letter);
  const natural = [0, 2, 4, 5, 7, 9, 11][letterIndex];
  if (natural === undefined) throw new RangeError("Invalid pitch letter");
  const accidental: SpelledPitch["accidental"] =
    normalized.length === 1
      ? 0
      : normalized.includes("♭")
        ? normalized.length === 2
          ? -1
          : -2
        : normalized.length === 2
          ? 1
          : 2;
  return {
    name: normalized,
    letter,
    letterIndex,
    octave,
    accidental,
    step: diatonicStep(letterIndex, octave),
    midi: 12 * (octave + 1) + natural + accidental,
  };
}

const SHARP_SPELL: readonly (readonly [number, 0 | 1])[] = [
  [0, 0],
  [0, 1],
  [1, 0],
  [1, 1],
  [2, 0],
  [3, 0],
  [3, 1],
  [4, 0],
  [4, 1],
  [5, 0],
  [5, 1],
  [6, 0],
];

const FLAT_SPELL: readonly (readonly [number, 0 | -1])[] = [
  [0, 0],
  [1, -1],
  [1, 0],
  [2, -1],
  [2, 0],
  [3, 0],
  [4, -1],
  [4, 0],
  [5, -1],
  [5, 0],
  [6, -1],
  [6, 0],
];

const CHROMATIC_DEGREES = [
  "1",
  "♭2",
  "2",
  "♭3",
  "3",
  "4",
  "♭5",
  "5",
  "♭6",
  "6",
  "♭7",
  "7",
] as const;

function normalizePitchClass(value: number): number {
  return ((Math.floor(value) % 12) + 12) % 12;
}

/** Canonical pitch-class names, sharp or flat spelling. */
export function pitchClassName(
  pitchClass: number,
  prefer: AccidentalPreference = "sharp",
): string {
  const spelled = spellPitch(pitchClass, 4, prefer);
  return spelled.name;
}

/** Spells a pitch class at a scientific octave (C4 = middle C). */
export function spellPitch(
  pitchClass: number,
  octave: number,
  prefer: AccidentalPreference = "sharp",
): SpelledPitch {
  const pc = normalizePitchClass(pitchClass);
  const table = prefer === "flat" ? FLAT_SPELL : SHARP_SPELL;
  const entry = table[pc] ?? [0, 0];
  const letterIndex = entry[0];
  const accidental = entry[1] as -1 | 0 | 1;
  const letter = LETTERS[letterIndex] ?? "C";
  const glyph =
    accidental < 0 ? "♭".repeat(-accidental) : "♯".repeat(accidental);
  return {
    name: `${letter}${glyph}`,
    letter,
    accidental,
    letterIndex,
    octave,
    step: octave * 7 + letterIndex,
  };
}

/** Scientific octave of a MIDI note (A4 = 69 -> octave 4). */
export function midiToOctave(midi: number): number {
  return Math.floor(midi / 12) - 1;
}

/** Spells a MIDI note for the staff. */
export function midiToNotation(
  midi: number,
  prefer: AccidentalPreference = "sharp",
): SpelledPitch & { readonly midi: number } {
  const rounded = Math.round(midi);
  return {
    ...spellPitch(normalizePitchClass(rounded), midiToOctave(rounded), prefer),
    midi: rounded,
  };
}

/** Duration in beats (a quarter note is one beat in 4/4). */
export function notationValueBeats(value: NoteValue, dotted = false): number {
  const base = 4 / Math.max(1, value);
  return dotted ? base * 1.5 : base;
}

/** Total beats for a notation event. */
export function notationEventBeats(event: NotationEvent): number {
  return notationValueBeats(event.value, event.dotted ?? false);
}

/**
 * Chromatic degree relative to a key root: `1`, `♭2`, `2`, `♭3` ... `7`.
 * This is the number used by the translator toggle.
 */
export function degreeLabel(
  rootPitchClass: number,
  pitchClass: number,
): string {
  const semitones =
    (normalizePitchClass(pitchClass) -
      normalizePitchClass(rootPitchClass) +
      12) %
    12;
  return CHROMATIC_DEGREES[semitones] ?? "1";
}

/** Semitone distance from a root, 0..11. */
export function intervalSemitones(
  rootPitchClass: number,
  pitchClass: number,
): number {
  return (
    (normalizePitchClass(pitchClass) -
      normalizePitchClass(rootPitchClass) +
      12) %
    12
  );
}

/** True when the note carries a rest glyph instead of a notehead. */
export function isRest(event: NotationEvent): event is NotationRest {
  return event.kind === "rest";
}

/** Diatonic step of a letter/octave pair used by staff layout. */
export function diatonicStep(letterIndex: number, octave: number): number {
  return octave * 7 + letterIndex;
}

/** Accidental glyph (`♯`, `♭`, or empty) for a spelled pitch. */
export function accidentalGlyph(spelled: SpelledPitch): string {
  if (spelled.accidental === 0) {
    return "";
  }
  return spelled.accidental > 0
    ? "♯".repeat(spelled.accidental)
    : "♭".repeat(-spelled.accidental);
}

const SOLFEGE = [
  "Do",
  "Do♯",
  "Re",
  "Re♯",
  "Mi",
  "Fa",
  "Fa♯",
  "Sol",
  "Sol♯",
  "La",
  "La♯",
  "Si",
] as const;

/** Fixed-do solfège syllable for a pitch class. */
export function solfegeName(pitchClass: number): string {
  return SOLFEGE[normalizePitchClass(pitchClass)] ?? "Do";
}

export interface NoteLabelSet {
  readonly letter: string;
  readonly integer: string;
  readonly solfege: string;
  readonly fret: string;
}

/**
 * All label modes for one note plus the optional TAB fret, which is what the
 * musical-number translator shows side by side.
 */
export function noteLabels(
  pitchClass: number,
  rootPitchClass = 0,
  fret?: number,
  prefer: AccidentalPreference = "sharp",
): NoteLabelSet {
  return {
    letter: pitchClassName(pitchClass, prefer),
    integer: degreeLabel(rootPitchClass, pitchClass),
    solfege: solfegeForSpelling(spellPitch(pitchClass, 4, prefer)),
    fret: fret === undefined ? "—" : String(fret),
  };
}

export function solfegeForSpelling(pitch: SpelledPitch): string {
  return (
    ["Do", "Re", "Mi", "Fa", "Sol", "La", "Si"][pitch.letterIndex] +
    accidentalGlyph(pitch)
  );
}

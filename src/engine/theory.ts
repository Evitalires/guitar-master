import { MAX_FRET, STANDARD_TUNING } from "./instrument";
import { chordBar, isChordPattern, isScalePattern } from "./rhythm-presets";
import type {
  ChordEvent,
  ChordQualityId,
  NoteEvent,
  PitchReading,
  QueueItem,
  ScaffoldingStage,
  ScaleName,
  TimelineEvent,
} from "./types";

export const ROYGBIV_COLORS: readonly [
  string,
  string,
  string,
  string,
  string,
  string,
  string,
] = [
  "#e5484d", // 1: Red
  "#f0883e", // 2: Orange
  "#f5d90a", // 3: Yellow
  "#46a758", // 4: Green
  "#3e8ef7", // 5: Blue
  "#5b4bd1", // 6: Indigo
  "#9b59d0", // 7: Violet
];

export const CHORD_PALETTE: readonly string[] = [
  "#1db4e8",
  "#b520d8",
  "#e0a820",
  "#e8744f",
];

/** Standard tuning MIDI notes from high e (index 0) to low E (index 5). */
export const STANDARD_TUNING_MIDI: readonly [
  number,
  number,
  number,
  number,
  number,
  number,
] = [
  STANDARD_TUNING[5],
  STANDARD_TUNING[4],
  STANDARD_TUNING[3],
  STANDARD_TUNING[2],
  STANDARD_TUNING[1],
  STANDARD_TUNING[0],
];

export const ROOT_NAMES: readonly string[] = [
  "C",
  "C♯",
  "D",
  "E♭",
  "E",
  "F",
  "F♯",
  "G",
  "A♭",
  "A",
  "B♭",
  "B",
];

const LETTERS = ["C", "D", "E", "F", "G", "A", "B"] as const;
const NATURAL_PCS = [0, 2, 4, 5, 7, 9, 11] as const;
const SOLFEGE = ["Do", "Re", "Mi", "Fa", "Sol", "La", "Si"] as const;
const POSITION_COLOR_INDEX = [
  0, 0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 6, 6, 6, 6, 6,
] as const;

export const SCALE_FORMULAS: Record<ScaleName, string> = {
  "Major (Ionian)": "1 2 3 4 5 6 7",
  Dorian: "1 2 b3 4 5 6 b7",
  Phrygian: "1 b2 b3 4 5 b6 b7",
  Lydian: "1 2 3 #4 5 6 7",
  Mixolydian: "1 2 3 4 5 6 b7",
  "Natural minor (Aeolian)": "1 2 b3 4 5 b6 b7",
  Locrian: "1 b2 b3 4 b5 b6 b7",
  "Harmonic minor": "1 2 b3 4 5 b6 7",
  "Melodic minor": "1 2 b3 4 5 6 7",
  "Major pentatonic": "1 2 3 5 6",
  "Minor pentatonic": "1 b3 4 5 b7",
  Blues: "1 b3 4 b5 5 b7",
};

export interface ChordDefinition {
  readonly id: ChordQualityId;
  readonly suffix: string;
  readonly name: string;
  readonly intervals: readonly number[];
}

export const CHORD_TYPES: Record<ChordQualityId, ChordDefinition> = {
  M: { id: "M", suffix: "", name: "Major", intervals: [0, 4, 7] },
  m: { id: "m", suffix: "m", name: "Minor", intervals: [0, 3, 7] },
  "7": { id: "7", suffix: "7", name: "Dom 7", intervals: [0, 4, 7, 10] },
  m7: { id: "m7", suffix: "m7", name: "Min 7", intervals: [0, 3, 7, 10] },
  maj7: { id: "maj7", suffix: "maj7", name: "Maj 7", intervals: [0, 4, 7, 11] },
  sus2: {
    id: "sus2",
    suffix: "sus2",
    name: "Suspended 2",
    intervals: [0, 2, 7],
  },
  sus4: {
    id: "sus4",
    suffix: "sus4",
    name: "Suspended 4",
    intervals: [0, 5, 7],
  },
  "5": { id: "5", suffix: "5", name: "Power 5", intervals: [0, 7] },
};

const OPEN_SHAPES: Record<string, readonly (number | null)[]> = {
  "2sus2": [null, null, 0, 2, 3, 0],
  "2sus4": [null, null, 0, 2, 3, 3],
  "0maj7": [null, 3, 2, 0, 0, 0],
  "9m7": [null, 0, 2, 0, 1, 0],
  "2m7": [null, null, 0, 2, 1, 1],
  "95": [null, 0, 2, 2, null, null],
  "0M": [null, 3, 2, 0, 1, 0], // C
  "9M": [null, 0, 2, 2, 2, 0], // A
  "7M": [3, 2, 0, 0, 0, 3], // G
  "4M": [0, 2, 2, 1, 0, 0], // E
  "2M": [null, null, 0, 2, 3, 2], // D
  "9m": [null, 0, 2, 2, 1, 0], // Am
  "4m": [0, 2, 2, 0, 0, 0], // Em
  "2m": [null, null, 0, 2, 3, 1], // Dm
  "97": [null, 0, 2, 0, 2, 0], // A7
  "47": [0, 2, 0, 1, 0, 0], // E7
  "27": [null, null, 0, 2, 1, 2], // D7
  "77": [3, 2, 0, 0, 0, 1], // G7
  "07": [null, 3, 2, 3, 1, 0], // C7
};

const A4_HZ = 440;
const A4_MIDI = 69;

export interface ParsedScaleDegree {
  readonly degree: number;
  readonly semitones: number;
  readonly intervalLabel: string;
  readonly alteration: number;
}

/** Converts a positive frequency in Hz to MIDI note and cent deviation. */
export function frequencyToPitchReading(hz: number): PitchReading | null {
  if (!Number.isFinite(hz) || hz <= 0) {
    return null;
  }
  const midi = A4_MIDI + 12 * Math.log2(hz / A4_HZ);
  const nearestMidi = Math.round(midi);
  const cents = Math.round((midi - nearestMidi) * 100) || 0;
  const pitchClass = ((nearestMidi % 12) + 12) % 12;
  return { midi, nearestMidi, pitchClass, cents };
}

/** Converts a MIDI note number to frequency in Hz (A4 = 440 Hz). */
export function midiToFrequency(midi: number): number {
  return A4_HZ * 2 ** ((midi - A4_MIDI) / 12);
}

/** Returns the ROY G BIV color hex for a 1-based scale degree (1..7). */
export function degreeColor(degree: number): string {
  const idx = (((degree - 1) % 7) + 7) % 7;
  return ROYGBIV_COLORS[idx] ?? ROYGBIV_COLORS[0];
}

/** Returns the fret-position color hex for a fret number (0..15+). */
export function fretPositionColor(fret: number): string {
  const clamped = Math.max(0, Math.min(15, Math.floor(fret)));
  const colorIdx = POSITION_COLOR_INDEX[clamped] ?? 0;
  return ROYGBIV_COLORS[colorIdx] ?? ROYGBIV_COLORS[0];
}

/** Spells a pitch class relative to a key root and 1-based scale degree. */
export function spellPitchClass(
  rootPc: number,
  targetPc: number,
  degree: number,
): string {
  const rootName = ROOT_NAMES[((rootPc % 12) + 12) % 12] ?? "C";
  const rootLetterIdx = Math.max(0, LETTERS.indexOf(rootName[0] as "C"));
  const letterIdx = (rootLetterIdx + degree - 1) % 7;
  const letter = LETTERS[letterIdx] ?? "C";
  const naturalPc = NATURAL_PCS[letterIdx] ?? 0;

  let diff = (((targetPc - naturalPc) % 12) + 12) % 12;
  if (diff > 6) {
    diff -= 12;
  }
  const accidental =
    diff > 0 ? "♯".repeat(diff) : diff < 0 ? "♭".repeat(-diff) : "";
  return `${letter}${accidental}`;
}

/** Parses a scale formula string into degree/semitone descriptors. */
export function parseScale(scaleName: ScaleName): ParsedScaleDegree[] {
  const formula = SCALE_FORMULAS[scaleName];
  return formula.split(" ").map((rawToken) => {
    let token = rawToken;
    let alteration = 0;
    while (token.startsWith("b") || token.startsWith("#")) {
      alteration += token.startsWith("b") ? -1 : 1;
      token = token.slice(1);
    }
    const degree = Number(token);
    const baseNatural = NATURAL_PCS[degree - 1] ?? 0;
    const semitones = (((baseNatural + alteration) % 12) + 12) % 12;
    const prefix =
      alteration < 0
        ? "♭".repeat(-alteration)
        : alteration > 0
          ? "♯".repeat(alteration)
          : "";
    return {
      degree,
      semitones,
      intervalLabel: `${prefix}${degree}`,
      alteration,
    };
  });
}

/** Generates a 2-octave guitar scale exercise according to the scaffolding stage. */
export function generateScaleEvents(
  rootPc: number,
  scaleName: ScaleName,
  stage: ScaffoldingStage,
  startBeat = 0,
): { events: NoteEvent[]; beats: number } {
  const normalizedRoot = ((rootPc % 12) + 12) % 12;
  const parsed = parseScale(scaleName);
  const scaleLen = parsed.length;
  const baseMidi = 40 + ((normalizedRoot - 4 + 12) % 12);

  const sequence: { midi: number; deg: ParsedScaleDegree }[] = [];
  for (let octave = 0; octave < 2; octave++) {
    for (const deg of parsed) {
      sequence.push({ midi: baseMidi + 12 * octave + deg.semitones, deg });
    }
  }
  const firstDeg = parsed[0];
  if (firstDeg) {
    sequence.push({ midi: baseMidi + 24, deg: firstDeg });
  }

  let boxPos = baseMidi - 40;
  const mapped = sequence.map((item) => {
    let row = -1;
    let fret = 0;
    for (let attempt = 0; attempt < 6 && row < 0; attempt++) {
      for (let r = 5; r >= 0; r--) {
        const openMidi = STANDARD_TUNING_MIDI[r] ?? 40;
        const candidateFret = item.midi - openMidi;
        if (
          candidateFret >= Math.max(0, boxPos - 1) &&
          candidateFret <= boxPos + 4
        ) {
          row = r;
          fret = candidateFret;
          break;
        }
      }
      if (row < 0) {
        boxPos += 3;
      }
    }
    if (row < 0) {
      row = 0;
      fret = Math.max(0, item.midi - STANDARD_TUNING_MIDI[0]);
    }
    const pc = ((item.midi % 12) + 12) % 12;
    const solBase = SOLFEGE[(item.deg.degree - 1) % 7] ?? "Do";
    const solSuffix =
      item.deg.alteration < 0 ? "♭" : item.deg.alteration > 0 ? "♯" : "";
    return {
      pitchClass: pc,
      row,
      fret,
      degree: item.deg.degree,
      intervalLabel: item.deg.intervalLabel,
      noteName: spellPitchClass(normalizedRoot, pc, item.deg.degree),
      solfege: `${solBase}${solSuffix}`,
    };
  });

  const indices: number[] = [];
  if (stage === 1) {
    indices.push(0, scaleLen, 2 * scaleLen, scaleLen);
  } else if (stage === 2) {
    for (let i = 0; i <= scaleLen; i++) indices.push(i);
    for (let i = scaleLen - 1; i >= 1; i--) indices.push(i);
  } else {
    for (let i = 0; i < mapped.length; i++) indices.push(i);
    for (let i = mapped.length - 2; i >= 1; i--) indices.push(i);
  }

  const gap = stage === 1 ? 2 : 1;
  const events: NoteEvent[] = [];
  indices.forEach((idx, step) => {
    const note = mapped[idx];
    if (!note) return;
    events.push({
      kind: "note",
      beat: startBeat + gap * step,
      duration: 1,
      ...note,
    });
  });

  return { events, beats: gap * indices.length };
}

/** Returns a playable 6-string fret shape (low E to high e) for a chord. */
export function getChordFretShape(
  rootPc: number,
  quality: ChordQualityId,
): (number | null)[] {
  const normalizedRoot = ((rootPc % 12) + 12) % 12;
  const openKey = `${normalizedRoot}${quality}`;
  const open = OPEN_SHAPES[openKey];
  if (open) {
    return [...open];
  }
  // Sus2 uses the movable Asus2 shape, the others use E forms.
  const shift = (normalizedRoot - (quality === "sus2" ? 9 : 4) + 12) % 12;
  const eFormBase: Record<ChordQualityId, readonly (number | null)[]> = {
    sus2: [null, 0, 2, 2, 0, 0],
    sus4: [0, 2, 2, 2, 0, 0],
    M: [0, 2, 2, 1, 0, 0],
    m: [0, 2, 2, 0, 0, 0],
    "7": [0, 2, 0, 1, 0, 0],
    m7: [0, 2, 0, 0, 0, 0],
    maj7: [0, 2, 1, 1, 0, 0],
    "5": [0, 2, 2, null, null, null],
  };
  return eFormBase[quality].map((fret) =>
    fret === null ? null : fret + shift,
  );
}

export type RecognitionCapability =
  | "validated"
  | "supported"
  | "experimental"
  | "guided";

/** A superset of the target can itself be another chord (Em contains E5).
 * Only flag complete alternative formulas, not every stray spectral peak. */
export function competingHarmony(
  observed: readonly number[],
  expected: readonly number[],
) {
  if (
    observed.length <= expected.length ||
    !expected.every((pc) => observed.includes(pc))
  )
    return false;
  return observed.some((root) =>
    Object.values(CHORD_TYPES).some(
      ({ intervals }) =>
        intervals.length === observed.length &&
        intervals.every((i) => observed.includes((root + i) % 12)),
    ),
  );
}

/** A chord symbol describes harmony. Only pitches in the chosen shape are targets. */
export function chordTarget(
  symbol: string,
  frets: readonly (number | null | "x")[],
) {
  const match = /^([A-G])([b#♯♭]?)(.*)$/.exec(symbol);
  const natural = NATURAL_PCS[LETTERS.findIndex((l) => l === match?.[1])];
  const accidental = match?.[2] ?? "";
  const offset =
    accidental === "♯" || accidental === "#" ? 1 : accidental ? -1 : 0;
  const root = natural === undefined ? -1 : (natural + offset + 12) % 12;
  const definition = Object.values(CHORD_TYPES).find(
    (d) => d.suffix === match?.[3],
  );
  const formula = definition?.intervals.map((i) => (root + i) % 12) ?? [];
  const midi = STANDARD_TUNING.flatMap((open, i) => {
    const f = frets[i];
    return typeof f === "number" &&
      Number.isInteger(f) &&
      f >= 0 &&
      f <= MAX_FRET
      ? [open + f]
      : [];
  });
  const played = new Set(midi.map((m) => m % 12));
  const pitchClasses = formula.filter((pc) => played.has(pc));
  // A seventh chord may omit the fifth. Its third and seventh remain essential.
  const coherent =
    root >= 0 &&
    frets.length === 6 &&
    frets.filter((f) => f !== null && f !== "x").length === midi.length &&
    formula.length > 0 &&
    pitchClasses.length === played.size &&
    formula.every(
      (pc) =>
        played.has(pc) || (formula.length === 4 && pc === (root + 7) % 12),
    );
  const capability: RecognitionCapability = coherent
    ? "experimental"
    : "guided";
  return { formula, pitchClasses, midi, capability };
}

/** Builds a single ChordEvent at the given beat offset. */
export function createChordEvent(
  rootPc: number,
  quality: ChordQualityId,
  beat: number,
  duration = 4,
  paletteIndex = 0,
): ChordEvent {
  const normalizedRoot = ((rootPc % 12) + 12) % 12;
  const def = CHORD_TYPES[quality];
  const rootName = ROOT_NAMES[normalizedRoot] ?? "C";
  const name = rootName + def.suffix;
  const frets = getChordFretShape(normalizedRoot, quality);
  const target = chordTarget(name, frets);
  return {
    kind: "chord",
    beat,
    duration,
    name,
    colorHex: CHORD_PALETTE[paletteIndex % CHORD_PALETTE.length] ?? "#1db4e8",
    pitchClasses: target.pitchClasses,
    rootPitchClass: normalizedRoot,
    frets,
  };
}

/** Builds a contiguous timeline of events from a Practice Queue. */
export function buildPassFromQueue(
  queue: readonly QueueItem[],
  stage: ScaffoldingStage,
): { events: TimelineEvent[]; totalBeats: number } {
  const events: TimelineEvent[] = [];
  let offset = 0;

  for (const item of queue) {
    if (item.type === "scale") {
      const generated = generateScaleEvents(
        item.root,
        item.scale,
        stage,
        offset,
      );
      if (isScalePattern(item.pattern)) {
        const cells = chordBar(item.pattern);
        for (const [i, note] of generated.events.entries()) {
          const cell = cells[i % cells.length];
          if (!cell) throw Error("Missing scale subdivision");
          events.push({ ...note, beat: offset, duration: cell.duration });
          offset += cell.duration;
        }
      } else {
        events.push(...generated.events);
        offset += generated.beats;
      }
    } else {
      const chord = createChordEvent(
        item.root,
        item.quality,
        offset,
        4,
        events.length,
      );
      if (isChordPattern(item.pattern)) {
        for (const { beat, duration, stroke } of chordBar(item.pattern)) {
          if (stroke === "up" || stroke === "down")
            events.push({ ...chord, beat: offset + beat, duration, stroke });
        }
      } else events.push(chord);
      offset += 4;
    }
  }

  return { events, totalBeats: offset };
}

/** Generates a randomized practice queue of 6-8 scales and chords. */
export function makeRandomQueue(
  count = 6 + Math.floor(Math.random() * 3),
): QueueItem[] {
  const scaleNames = Object.keys(SCALE_FORMULAS) as ScaleName[];
  const qualities = Object.keys(CHORD_TYPES) as ChordQualityId[];
  const items: QueueItem[] = [];

  for (let i = 0; i < count; i++) {
    const root = Math.floor(Math.random() * 12);
    const id = `rnd_${Date.now()}_${i}`;
    if (Math.random() < 0.5) {
      const scale =
        scaleNames[Math.floor(Math.random() * scaleNames.length)] ??
        "Major (Ionian)";
      items.push({ id, type: "scale", root, scale });
    } else {
      const quality =
        qualities[Math.floor(Math.random() * qualities.length)] ?? "M";
      items.push({ id, type: "chord", root, quality });
    }
  }
  return items;
}

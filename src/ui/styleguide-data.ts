import { degreeForPitchClass } from "../engine/degrees";
import type { BarreShape } from "../engine/technique";
import type { Articulation } from "../engine/types";
import type { StrumShape } from "../renderer/highway-mock";
import {
  HIGHWAY_OPEN_MIDI,
  STUDY_SHAPES,
  chordRootPitchClass,
} from "../renderer/highway-songs";
import type { MetricTone } from "./components/metric-bar";
import type {
  CurriculumActionIcon,
  FilterGroupData,
  FilterOption,
  FretNote,
  KpiItem,
  LegendItem,
  LibraryBadgeTone,
  NavItem,
  StatusKind,
  StringMarker,
  StrumBeat,
  TechniqueNote,
} from "./components/types";

/* ------------------------------------------------------------------ */
/* Shell                                                              */
/* ------------------------------------------------------------------ */

export const NAV_ITEMS: readonly NavItem[] = [
  { id: "lessons", label: "Lessons" },
  { id: "practice", label: "Practice" },
  { id: "chords", label: "Chords" },
  { id: "scales", label: "Scales" },
  { id: "triads", label: "Triads" },
  { id: "rhythms", label: "Rhythms" },
  { id: "arpeggios", label: "Arpeggios" },
  { id: "concerts", label: "Concerts" },
];

export const SHELL_COPY = {
  brandName: "Guitar Master",
  streak: "6d",
  streakLabel: "6 day practice streak",
  tunerLabel: "Tuner",
  profileLabel: "Profile",
  navLabel: "Primary navigation",
} as const;

export const STRING_NAMES = ["E", "A", "D", "G", "B", "e"] as const;

/* ------------------------------------------------------------------ */
/* Headers, KPIs and filters                                          */
/* ------------------------------------------------------------------ */

export const PROGRESS_HEADER = {
  kicker: "Structured curriculum",
  kickerMeta: "5 mastery modules",
  title: "My Progress",
  subtitle:
    "Before touching the instrument, you must understand what music is and how it is organized (3:03).",
  continueLabel: "Continue",
} as const;

export const PROGRESS_KPIS: readonly KpiItem[] = [
  { value: "4 / 17", label: "Lessons" },
  { value: "24%", label: "Progress", tone: "secondary" },
];

export const FILTER_GROUPS: readonly FilterGroupData[] = [
  {
    id: "root",
    label: "Root",
    value: "all",
    options: [
      { id: "all", label: "ALL" },
      { id: "c", label: "C" },
      { id: "c-sharp", label: "C#" },
      { id: "d", label: "D" },
      { id: "d-sharp", label: "D#" },
      { id: "e", label: "E" },
      { id: "f", label: "F" },
      { id: "f-sharp", label: "F#" },
      { id: "g", label: "G" },
      { id: "g-sharp", label: "G#" },
      { id: "a", label: "A" },
      { id: "a-sharp", label: "A#" },
      { id: "b", label: "B" },
    ],
  },
  {
    id: "type",
    label: "Type",
    value: "all",
    options: [
      { id: "all", label: "All Types" },
      { id: "major", label: "Major" },
      { id: "minor", label: "Minor" },
      { id: "seventh", label: "7th" },
      { id: "maj7", label: "Maj7" },
      { id: "m7", label: "m7" },
      { id: "sus", label: "Sus" },
      { id: "dim-aug", label: "Dim/Aug" },
    ],
  },
  {
    id: "quality",
    label: "Quality",
    value: "all",
    options: [
      { id: "all", label: "All" },
      { id: "major", label: "Major" },
      { id: "minor", label: "Minor" },
      { id: "diminished", label: "Diminished" },
      { id: "augmented", label: "Augmented" },
    ],
  },
  {
    id: "string-set",
    label: "String set",
    value: "all",
    options: [
      { id: "all", label: "All Sets" },
      { id: "1-2-3", label: "1-2-3" },
      { id: "2-3-4", label: "2-3-4" },
      { id: "3-4-5", label: "3-4-5" },
    ],
  },
];

/* ------------------------------------------------------------------ */
/* Legends and statuses                                               */
/* ------------------------------------------------------------------ */

export const NOTE_LEGEND: readonly LegendItem[] = [
  { label: "1 Do", tone: "degree-1" },
  { label: "2 Re", tone: "degree-2" },
  { label: "3 Mi", tone: "degree-3" },
  { label: "4 Fa", tone: "degree-4" },
  { label: "5 So", tone: "degree-5" },
  { label: "6 La", tone: "degree-6" },
  { label: "7 Ti", tone: "degree-7" },
];

export const STRUM_LEGEND: readonly LegendItem[] = [
  { label: "Downstrum", tone: "root", mark: "down" },
  { label: "Upstrum", tone: "third-fifth", mark: "up" },
  { label: "Mute", tone: "seventh-extension", mark: "mute" },
  { label: "Ghost", tone: "neutral", mark: "ghost" },
];

/** SPJ progression roles: tonic, secondary chord, shared tones, parent-scale context. */
export const PROGRESSION_LEGEND: readonly LegendItem[] = [
  { label: "Tonic G", tone: "progression-tonic" },
  { label: "Secondary Em", tone: "progression-secondary" },
  { label: "Shared G · B", tone: "progression-shared" },
  { label: "Parent scale", tone: "progression-context" },
];

/** Single-pitch tracking legend. */
export const TRACKED_PITCH_LEGEND: readonly LegendItem[] = [
  { label: "C octaves", tone: "tracked" },
];

export const STATUS_SAMPLES: readonly { status: StatusKind; label: string }[] =
  [
    { status: "completed", label: "COMPLETED" },
    { status: "in-progress", label: "IN PROGRESS" },
    { status: "pending", label: "PENDING" },
    { status: "stage", label: "STAGE 01" },
    { status: "position", label: "Pos 1" },
    { status: "level", label: "LEVEL 1" },
    { status: "practicing", label: "45% · PRACTICING" },
    { status: "active", label: "ACTIVE REHEARSAL" },
  ];

/* ------------------------------------------------------------------ */
/* Fretboard, triads and arpeggios                                    */
/* ------------------------------------------------------------------ */

export interface FretboardSample {
  id: string;
  title: string;
  formula: string;
  badgeLabel?: string;
  badgeTone?: LibraryBadgeTone;
  frets?: number;
  startFret?: number;
  fretLabel?: string;
  positionLabel?: string;
  showFretNumbers?: boolean;
  notes: readonly FretNote[];
  markers?: readonly StringMarker[];
  /** Optional barre bar drawn across the given strings. */
  barre?: BarreShape;
}

export const CHORD_SAMPLES: readonly FretboardSample[] = [
  {
    id: "c-major",
    title: "C Major",
    formula: "1 · 3 · 5",
    badgeLabel: "Open",
    badgeTone: "neutral",
    notes: [
      { string: 1, fret: 3, label: "1", tone: "degree-1" },
      { string: 2, fret: 2, label: "3", tone: "degree-3" },
      { string: 4, fret: 1, label: "1", tone: "degree-1" },
    ],
    markers: ["muted", "none", "none", "open", "none", "open"],
  },
  {
    id: "g-major",
    title: "G Major",
    formula: "1 · 3 · 5",
    badgeLabel: "Open",
    badgeTone: "neutral",
    notes: [
      { string: 0, fret: 3, label: "1", tone: "degree-1" },
      { string: 1, fret: 2, label: "3", tone: "degree-3" },
      { string: 4, fret: 3, label: "5", tone: "degree-5" },
      { string: 5, fret: 3, label: "1", tone: "degree-1" },
    ],
    markers: ["none", "none", "open", "open", "none", "none"],
  },
  {
    id: "d-major",
    title: "D Major",
    formula: "1 · 3 · 5",
    badgeLabel: "Open",
    badgeTone: "neutral",
    notes: [
      { string: 2, fret: 2, label: "5", tone: "degree-5" },
      { string: 3, fret: 2, label: "3", tone: "degree-3" },
      { string: 4, fret: 3, label: "1", tone: "degree-1" },
      { string: 5, fret: 2, label: "3", tone: "degree-3" },
    ],
    markers: ["muted", "muted", "open", "none", "none", "none"],
  },
  {
    id: "a-minor",
    title: "A Minor",
    formula: "1 · b3 · 5",
    badgeLabel: "Open",
    badgeTone: "neutral",
    notes: [
      { string: 2, fret: 2, label: "5", tone: "degree-5" },
      { string: 3, fret: 2, label: "1", tone: "degree-1" },
      { string: 4, fret: 1, label: "b3", tone: "degree-3" },
    ],
    markers: ["muted", "open", "none", "none", "none", "open"],
  },
];

/** Section 05 and the travelling cards share the authored voicing. */
export function shapeDiagram(label: string, shape: StrumShape) {
  const root = chordRootPitchClass(label);
  const notes: FretNote[] = [];
  const markers: StringMarker[] = shape.frets.map((fret, string) => {
    if (fret === null || fret === "x") return "muted";
    if (!fret) return "open";
    const degree = degreeForPitchClass(
      (HIGHWAY_OPEN_MIDI[string] ?? 0) + fret,
      root,
    );
    const tone =
      (
        [
          "degree-1",
          "degree-2",
          "degree-3",
          "degree-4",
          "degree-5",
          "degree-6",
          "degree-7",
        ] as const
      )[Number(degree.replace(/^b/, "")) - 1] ?? "neutral";
    notes.push({
      string,
      fret,
      label: degree,
      tone,
      finger: shape.fingers?.[string] ?? undefined,
    });
    return "none";
  });
  return { notes, markers, barre: shape.barre };
}

/** Movable F barre shape used by the finger-number and barre previews. */
export const F_BARRE_SAMPLE: FretboardSample = {
  id: "f-barre",
  title: "F Major (barre)",
  formula: "1 · 3 · 5",
  badgeLabel: "Barre",
  badgeTone: "primary",
  ...shapeDiagram("F", STUDY_SHAPES.F),
};

/** Open C shape with fingers 1-3, for the finger-number toggle. */
export const C_FINGER_SAMPLE: FretboardSample = {
  id: "c-major-fingers",
  title: "C Major (fingers)",
  formula: "1 · 3 · 5",
  badgeLabel: "Open",
  badgeTone: "neutral",
  ...shapeDiagram("C", STUDY_SHAPES.C),
};

export const SCALE_SAMPLES: readonly FretboardSample[] = [
  {
    id: "a-minor-pentatonic",
    title: "A Minor Pentatonic",
    formula: "1 · b3 · 4 · 5 · b7",
    badgeLabel: "Pos 1",
    badgeTone: "neutral",
    frets: 4,
    startFret: 5,
    fretLabel: "Fret 5",
    positionLabel: "Pos 1",
    notes: [
      { string: 1, fret: 1, label: "1", tone: "degree-1" },
      { string: 1, fret: 4, label: "b3", tone: "degree-3" },
      { string: 2, fret: 1, label: "b7", tone: "degree-7" },
      { string: 2, fret: 3, label: "1", tone: "degree-1" },
      { string: 3, fret: 1, label: "b3", tone: "degree-3" },
      { string: 3, fret: 3, label: "4", tone: "degree-4" },
      { string: 4, fret: 1, label: "5", tone: "degree-5" },
      { string: 4, fret: 4, label: "b7", tone: "degree-7" },
      { string: 5, fret: 1, label: "1", tone: "degree-1" },
      { string: 5, fret: 4, label: "b3", tone: "degree-3" },
    ],
  },
  {
    id: "c-major-scale",
    title: "C Major",
    formula: "1 · 2 · 3 · 4 · 5 · 6 · 7",
    badgeLabel: "Pos 1",
    badgeTone: "neutral",
    frets: 5,
    startFret: 7,
    fretLabel: "Fret 7",
    positionLabel: "Pos 1",
    notes: [
      { string: 1, fret: 3, label: "1", tone: "degree-1" },
      { string: 2, fret: 2, label: "3", tone: "degree-3" },
      { string: 2, fret: 5, label: "5", tone: "degree-5" },
      { string: 3, fret: 2, label: "6", tone: "degree-6" },
      { string: 3, fret: 4, label: "7", tone: "degree-7" },
      { string: 4, fret: 1, label: "1", tone: "degree-1" },
      { string: 4, fret: 3, label: "2", tone: "degree-2" },
      { string: 5, fret: 1, label: "3", tone: "degree-3" },
      { string: 5, fret: 3, label: "5", tone: "degree-5" },
      { string: 5, fret: 5, label: "7", tone: "degree-7" },
    ],
  },
  {
    id: "e-blues",
    title: "E Blues",
    formula: "1 · b3 · 4 · b5 · 5 · b7",
    badgeLabel: "Pos 1",
    badgeTone: "neutral",
    frets: 4,
    startFret: 12,
    fretLabel: "Fret 12",
    positionLabel: "Pos 1",
    notes: [
      { string: 1, fret: 1, label: "1", tone: "degree-1" },
      { string: 1, fret: 3, label: "b3", tone: "degree-3" },
      { string: 2, fret: 1, label: "4", tone: "degree-4" },
      { string: 2, fret: 3, label: "b5", tone: "degree-5" },
      { string: 3, fret: 1, label: "5", tone: "degree-5" },
      { string: 3, fret: 3, label: "b7", tone: "degree-7" },
      { string: 4, fret: 1, label: "1", tone: "degree-1" },
      { string: 4, fret: 3, label: "b3", tone: "degree-3" },
      { string: 5, fret: 1, label: "4", tone: "degree-4" },
      { string: 5, fret: 3, label: "5", tone: "degree-5" },
    ],
  },
];

/** C major open position using the SPJ per-degree palette. */
export const DEGREE_SCALE_SAMPLE: FretboardSample = {
  id: "c-major-degrees",
  title: "C Major (degree colors)",
  formula: "1 – 7 · flats keep their degree color",
  badgeLabel: "Open",
  badgeTone: "neutral",
  frets: 5,
  startFret: 1,
  fretLabel: "Open position",
  notes: [
    { string: 0, fret: 3, label: "5", tone: "degree-5" },
    { string: 1, fret: 2, label: "7", tone: "degree-7" },
    { string: 1, fret: 3, label: "1", tone: "degree-1" },
    { string: 1, fret: 5, label: "2", tone: "degree-2" },
    { string: 2, fret: 2, label: "3", tone: "degree-3" },
    { string: 2, fret: 3, label: "4", tone: "degree-4" },
    { string: 3, fret: 2, label: "6", tone: "degree-6" },
    { string: 3, fret: 4, label: "7", tone: "degree-7" },
    { string: 4, fret: 1, label: "1", tone: "degree-1" },
    { string: 4, fret: 3, label: "2", tone: "degree-2" },
    { string: 5, fret: 1, label: "4", tone: "degree-4" },
    { string: 5, fret: 3, label: "5", tone: "degree-5" },
  ],
};

/** G major tonic (red), Em (orange), shared G/B (dual ring) and context (green). */
export const PROGRESSION_SAMPLE: FretboardSample = {
  id: "g-progression",
  title: "G – Em progression",
  formula: "I – vi · shared tones",
  badgeLabel: "Key of G",
  badgeTone: "neutral",
  frets: 5,
  startFret: 1,
  fretLabel: "Open position",
  notes: [
    { string: 0, fret: 2, label: "F#", tone: "progression-context" },
    { string: 0, fret: 3, label: "G", tone: "progression-shared" },
    { string: 1, fret: 2, label: "B", tone: "progression-shared" },
    { string: 1, fret: 3, label: "C", tone: "progression-context" },
    { string: 2, fret: 2, label: "E", tone: "progression-secondary" },
    { string: 3, fret: 2, label: "A", tone: "progression-context" },
    { string: 4, fret: 3, label: "D", tone: "progression-tonic" },
    { string: 4, fret: 5, label: "E", tone: "progression-secondary" },
    { string: 5, fret: 3, label: "G", tone: "progression-shared" },
  ],
};

/** All C octaves across the neck, as an interactive note-name scratch paper. */
export const TRACKED_PITCH_SAMPLE: FretboardSample = {
  id: "c-octaves",
  title: "All C octaves",
  formula: "Pitch class C · frets 1–12",
  badgeLabel: "Tracked",
  badgeTone: "secondary",
  frets: 12,
  startFret: 1,
  fretLabel: "Frets 1–12",
  positionLabel: "Pitch: C",
  showFretNumbers: true,
  notes: [
    { string: 0, fret: 8, label: "C", tone: "tracked" },
    { string: 1, fret: 3, label: "C", tone: "tracked" },
    { string: 2, fret: 10, label: "C", tone: "tracked" },
    { string: 3, fret: 5, label: "C", tone: "tracked" },
    { string: 4, fret: 1, label: "C", tone: "tracked" },
    { string: 5, fret: 8, label: "C", tone: "tracked" },
  ],
};

export const TRIAD_SAMPLES: readonly FretboardSample[] = [
  {
    id: "c-major-root",
    title: "C Major Root Pos",
    formula: "1 · 3 · 5",
    badgeLabel: "Strings 1-2-3",
    badgeTone: "neutral",
    startFret: 1,
    showFretNumbers: true,
    notes: [
      { string: 1, fret: 3, label: "1", tone: "degree-1" },
      { string: 2, fret: 2, label: "3", tone: "degree-3" },
    ],
    markers: ["none", "none", "none", "open", "none", "none"],
  },
  {
    id: "a-minor-first",
    title: "A Minor 1st Inv",
    formula: "b3 · 5 · 1",
    badgeLabel: "Strings 2-3-4",
    badgeTone: "neutral",
    startFret: 1,
    showFretNumbers: true,
    notes: [
      { string: 2, fret: 2, label: "5", tone: "degree-5" },
      { string: 3, fret: 2, label: "1", tone: "degree-1" },
      { string: 4, fret: 1, label: "b3", tone: "degree-3" },
    ],
  },
  {
    id: "g-major-second",
    title: "G Major 2nd Inv",
    formula: "5 · 1 · 3",
    badgeLabel: "Strings 1-2-3",
    badgeTone: "neutral",
    startFret: 3,
    showFretNumbers: true,
    notes: [
      { string: 1, fret: 2, label: "3", tone: "degree-3" },
      { string: 2, fret: 3, label: "5", tone: "degree-5" },
      { string: 3, fret: 4, label: "1", tone: "degree-1" },
    ],
  },
];

/**
 * The five movable CAGED major shapes, all voicing C major. Open positions use
 * markers; the A and E shapes show how a barre hides the dots it already covers.
 */
export const CAGED_SAMPLES: readonly FretboardSample[] = [
  {
    id: "caged-c",
    title: "C shape",
    formula: "x 3 2 0 1 0",
    badgeLabel: "CAGED · C",
    badgeTone: "neutral",
    frets: 4,
    startFret: 1,
    fretLabel: "Open",
    positionLabel: "C shape",
    showFretNumbers: true,
    notes: [
      { string: 1, fret: 3, label: "1", tone: "degree-1" },
      { string: 2, fret: 2, label: "3", tone: "degree-3" },
      { string: 4, fret: 1, label: "1", tone: "degree-1" },
    ],
    markers: ["muted", "none", "none", "open", "none", "open"],
  },
  {
    id: "caged-a",
    title: "A shape",
    formula: "x 3 5 5 5 3",
    badgeLabel: "CAGED · A",
    badgeTone: "neutral",
    frets: 5,
    startFret: 3,
    fretLabel: "Fret 3",
    positionLabel: "A shape",
    showFretNumbers: true,
    notes: [
      { string: 1, fret: 1, label: "1", tone: "degree-1" },
      { string: 2, fret: 3, label: "5", tone: "degree-5" },
      { string: 3, fret: 3, label: "1", tone: "degree-1" },
      { string: 4, fret: 3, label: "3", tone: "degree-3" },
      { string: 5, fret: 1, label: "5", tone: "degree-5" },
    ],
    markers: ["muted", "none", "none", "none", "none", "none"],
    barre: { fret: 1, from: 1, to: 5 },
  },
  {
    id: "caged-g",
    title: "G shape",
    formula: "8 7 5 5 8 8",
    badgeLabel: "CAGED · G",
    badgeTone: "neutral",
    frets: 6,
    startFret: 5,
    fretLabel: "Fret 5",
    positionLabel: "G shape",
    showFretNumbers: true,
    notes: [
      { string: 0, fret: 4, label: "1", tone: "degree-1" },
      { string: 1, fret: 3, label: "3", tone: "degree-3" },
      { string: 2, fret: 1, label: "5", tone: "degree-5" },
      { string: 3, fret: 1, label: "1", tone: "degree-1" },
      { string: 4, fret: 4, label: "5", tone: "degree-5" },
      { string: 5, fret: 4, label: "1", tone: "degree-1" },
    ],
  },
  {
    id: "caged-e",
    title: "E shape",
    formula: "8 10 10 9 8 8",
    badgeLabel: "CAGED · E",
    badgeTone: "neutral",
    frets: 6,
    startFret: 6,
    fretLabel: "Fret 6",
    positionLabel: "E shape",
    showFretNumbers: true,
    notes: [
      { string: 0, fret: 3, label: "1", tone: "degree-1" },
      { string: 1, fret: 5, label: "5", tone: "degree-5" },
      { string: 2, fret: 5, label: "1", tone: "degree-1" },
      { string: 3, fret: 4, label: "3", tone: "degree-3" },
      { string: 4, fret: 3, label: "5", tone: "degree-5" },
      { string: 5, fret: 3, label: "1", tone: "degree-1" },
    ],
    barre: { fret: 3, from: 0, to: 5 },
  },
  {
    id: "caged-d",
    title: "D shape",
    formula: "x x 10 12 13 12",
    badgeLabel: "CAGED · D",
    badgeTone: "neutral",
    frets: 6,
    startFret: 9,
    fretLabel: "Fret 9",
    positionLabel: "D shape",
    showFretNumbers: true,
    notes: [
      { string: 2, fret: 2, label: "1", tone: "degree-1" },
      { string: 3, fret: 4, label: "5", tone: "degree-5" },
      { string: 4, fret: 5, label: "1", tone: "degree-1" },
      { string: 5, fret: 4, label: "3", tone: "degree-3" },
    ],
    markers: ["muted", "muted", "none", "none", "none", "none"],
  },
];

export const ARPEGGIO_SAMPLES: readonly FretboardSample[] = [
  {
    id: "c-major-arpeggio",
    title: "C Major",
    formula: "C-E-G",
    badgeLabel: "Fret 3",
    badgeTone: "neutral",
    frets: 4,
    startFret: 3,
    showFretNumbers: true,
    notes: [
      { string: 1, fret: 1, label: "1", tone: "degree-1" },
      { string: 2, fret: 3, label: "5", tone: "degree-5" },
      { string: 3, fret: 3, label: "1", tone: "degree-1" },
      { string: 4, fret: 3, label: "3", tone: "degree-3" },
      { string: 5, fret: 1, label: "5", tone: "degree-5" },
    ],
  },
  {
    id: "a-minor-arpeggio",
    title: "A Minor",
    formula: "A-C-E",
    badgeLabel: "Fret 5",
    badgeTone: "neutral",
    frets: 4,
    startFret: 5,
    showFretNumbers: true,
    notes: [
      { string: 1, fret: 1, label: "1", tone: "degree-1" },
      { string: 2, fret: 3, label: "5", tone: "degree-5" },
      { string: 3, fret: 3, label: "1", tone: "degree-1" },
      { string: 4, fret: 2, label: "b3", tone: "degree-3" },
      { string: 5, fret: 1, label: "5", tone: "degree-5" },
    ],
  },
  {
    id: "g7-arpeggio",
    title: "G Dominant 7th",
    formula: "G-B-D-F",
    badgeLabel: "Fret 3",
    badgeTone: "neutral",
    frets: 4,
    startFret: 3,
    showFretNumbers: true,
    notes: [
      { string: 1, fret: 1, label: "1", tone: "degree-1" },
      { string: 2, fret: 3, label: "b7", tone: "degree-7" },
      { string: 3, fret: 3, label: "3", tone: "degree-3" },
      { string: 4, fret: 1, label: "5", tone: "degree-5" },
      { string: 5, fret: 3, label: "1", tone: "degree-1" },
    ],
  },
];

/* ------------------------------------------------------------------ */
/* Rhythm and strumming                                               */
/* ------------------------------------------------------------------ */

export interface RhythmSample {
  id: string;
  title: string;
  meta: string;
  feel: string;
  beats: readonly StrumBeat[];
  beatCount?: number;
}

export const RHYTHM_SAMPLES: readonly RhythmSample[] = [
  {
    id: "ballad-sway",
    title: "6/8 Ballad Sway",
    meta: "6/8 · ♩.=72 BPM",
    feel: "STRAIGHT",
    beats: [
      { beat: 1, stroke: "down", accent: true },
      { beat: 2, stroke: "down" },
      { beat: 3, stroke: "up" },
      { beat: 4, stroke: "down", accent: true },
      { beat: 5, stroke: "down" },
      { beat: 6, stroke: "up" },
    ],
  },
  {
    id: "slow-blues",
    title: "Slow Blues 6/8",
    meta: "6/8 · ♩.=64 BPM",
    feel: "SWING",
    beats: [
      { beat: 1, stroke: "down", accent: true },
      { beat: 2, stroke: "down" },
      { beat: 3, stroke: "up" },
      { beat: 4, stroke: "down", accent: true },
      { beat: 5, stroke: "down" },
      { beat: 6, stroke: "up" },
    ],
  },
  {
    id: "celtic-jig",
    title: "Celtic Jig 6/8",
    meta: "6/8 · ♩.=116 BPM",
    feel: "STRAIGHT",
    beats: [
      { beat: 1, stroke: "down", accent: true },
      { beat: 2, stroke: "up" },
      { beat: 3, stroke: "down" },
      { beat: 4, stroke: "down", accent: true },
      { beat: 5, stroke: "up" },
      { beat: 6, stroke: "down" },
    ],
  },
  {
    id: "gospel-groove",
    title: "Gospel 6/8 Groove",
    meta: "6/8 · ♩.=76 BPM",
    feel: "SWING",
    beats: [
      { beat: 1, stroke: "down", accent: true },
      { beat: 2, stroke: "mute" },
      { beat: 3, stroke: "up" },
      { beat: 4, stroke: "down", accent: true },
      { beat: 5, stroke: "up" },
      { beat: 6, stroke: "mute" },
    ],
  },
  {
    id: "arpeggio-flow",
    title: "6/8 Arpeggio Flow",
    meta: "6/8 · ♩.=84 BPM",
    feel: "FINGERSTYLE",
    beats: [
      { beat: 1, stroke: "pluck", glyph: "P", tone: "root", accent: true },
      { beat: 2, stroke: "pluck", glyph: "i", tone: "third-fifth" },
      { beat: 3, stroke: "pluck", glyph: "m", tone: "third-fifth" },
      { beat: 4, stroke: "pluck", glyph: "P", tone: "root", accent: true },
      { beat: 5, stroke: "pluck", glyph: "i", tone: "third-fifth" },
      { beat: 6, stroke: "pluck", glyph: "m", tone: "third-fifth" },
    ],
  },
  {
    id: "indie-sway",
    title: "6/8 Indie Sway",
    meta: "6/8 · ♩.=90 BPM",
    feel: "STRAIGHT",
    beats: [
      { beat: 1, stroke: "down", accent: true },
      { beat: 2, stroke: "down" },
      { beat: 3, stroke: "up" },
      { beat: 4, stroke: "down", accent: true },
      { beat: 5, stroke: "ghost" },
      { beat: 6, stroke: "up" },
    ],
  },
];

/** Dedicated mute and ghost-note rhythm specimens for the strumming section. */
export const MUTE_GHOST_RHYTHMS: readonly RhythmSample[] = [
  {
    id: "muted-chugs",
    title: "Muted Chugs",
    meta: "4/4 · 8ths · 92 BPM",
    feel: "PALM MUTE",
    beatCount: 8,
    beats: [
      { beat: 1, stroke: "down", accent: true },
      { beat: 2, stroke: "mute" },
      { beat: 3, stroke: "down" },
      { beat: 4, stroke: "mute" },
      { beat: 5, stroke: "down", accent: true },
      { beat: 6, stroke: "mute" },
      { beat: 7, stroke: "down" },
      { beat: 8, stroke: "mute" },
    ],
  },
  {
    id: "ghost-sway",
    title: "Ghost Sway",
    meta: "4/4 · 8ths · 84 BPM",
    feel: "GHOST NOTES",
    beatCount: 8,
    beats: [
      { beat: 1, stroke: "down", accent: true },
      { beat: 2, stroke: "ghost" },
      { beat: 3, stroke: "up" },
      { beat: 4, stroke: "ghost" },
      { beat: 5, stroke: "down", accent: true },
      { beat: 6, stroke: "ghost" },
      { beat: 7, stroke: "up" },
      { beat: 8, stroke: "ghost" },
    ],
  },
];

export interface HighwayTechnique {
  articulation: Articulation;
  description: string;
  /** Note the articulation starts on. */
  from: TechniqueNote;
  /** Note the articulation resolves to. */
  to?: TechniqueNote;
}

/**
 * Articulation specimens rendered inside the 3D highway primitives section.
 * Show a second fret only when the gesture has a destination.
 */
export const HIGHWAY_TECHNIQUES: readonly HighwayTechnique[] = [
  {
    articulation: "slide",
    description: "Glide the fretting hand to the next fret without re-picking.",
    from: { label: "5", tone: "amber" },
    to: { label: "7", tone: "green" },
  },
  {
    articulation: "hammer",
    description: "Sound the next note with a fretting-hand finger, no pick.",
    from: { label: "5", tone: "amber" },
    to: { label: "7", tone: "blue" },
  },
  {
    articulation: "pull",
    description: "Pull off to a lower fret to sound it with the fretting hand.",
    from: { label: "7", tone: "green" },
    to: { label: "5", tone: "amber" },
  },
  {
    articulation: "bend",
    description: "Push the string sideways to raise pitch, then release.",
    from: { label: "7", tone: "purple" },
    to: { label: "9", tone: "green" },
  },
  {
    articulation: "vibrato",
    description: "Rock the fretting hand to oscillate pitch and add sustain.",
    from: { label: "7", tone: "green" },
  },
  {
    articulation: "tap",
    description: "Strike the string with a picking-hand finger on the fret.",
    from: { label: "7", tone: "green" },
    to: { label: "12", tone: "purple" },
  },
  {
    articulation: "harmonic",
    description: "Touch a string node lightly for a bell-like harmonic.",
    from: { label: "12", tone: "teal" },
  },
  {
    articulation: "palm-mute",
    description: "Rest the picking hand at the bridge for a tight chug.",
    from: { label: "5", tone: "slate" },
  },
  {
    articulation: "trill",
    description: "Rapidly alternate between two fretted notes.",
    from: { label: "7", tone: "purple" },
    to: { label: "9", tone: "green" },
  },
];

/* ------------------------------------------------------------------ */
/* Curriculum and concerts                                            */
/* ------------------------------------------------------------------ */

export interface CurriculumSample {
  id: string;
  status: StatusKind;
  statusLabel: string;
  title: string;
  description: string;
  durationLabel: string;
  progress: number;
  actionLabel: string;
  actionIcon: CurriculumActionIcon;
  tone?: MetricTone;
  locked?: boolean;
}

export const CURRICULUM_SAMPLES: readonly CurriculumSample[] = [
  {
    id: "musicians-philosophy",
    status: "completed",
    statusLabel: "COMPLETED",
    title: "The Musician's Philosophy",
    description:
      "The difference between being a real musician and a take musician: playing fragments or riffs.",
    durationLabel: "19:52",
    progress: 100,
    actionLabel: "Review",
    actionIcon: "review",
    tone: "secondary",
  },
  {
    id: "six-key-areas",
    status: "completed",
    statusLabel: "COMPLETED",
    title: "The 6 Key Areas of Music",
    description:
      "Musical language is divided into 6 essential parts: Pitch, Rhythm, Timbre, Dynamics, Technique, and Notation.",
    durationLabel: "3:58",
    progress: 100,
    actionLabel: "Review",
    actionIcon: "review",
    tone: "secondary",
  },
  {
    id: "four-dimensions",
    status: "in-progress",
    statusLabel: "IN PROGRESS",
    title: "The 4 Dimensions of Learning",
    description:
      "Every musical pattern must be mastered at four levels: Thinking it, Reading it, Hearing it, and Speaking it.",
    durationLabel: "4:35",
    progress: 60,
    actionLabel: "Continue",
    actionIcon: "continue",
    tone: "primary",
  },
  {
    id: "fretboard-logic",
    status: "pending",
    statusLabel: "PENDING",
    title: "Fretboard Logic",
    description:
      "Why strings are tuned E–A–D–G–B–E and how intervals map across four fingers.",
    durationLabel: "6:51",
    progress: 0,
    actionLabel: "Start",
    actionIcon: "start",
    tone: "primary",
  },
];

export interface ConcertCopy {
  kicker: string;
  kickerMeta: string;
  title: string;
  subtitle: string;
  searchPlaceholder: string;
  searchLabel: string;
  kpis: readonly KpiItem[];
  stagesTitle: string;
  stages: readonly CurriculumSample[];
  continueLabel: string;
  tabsLabel: string;
  filterLabel: string;
  tabs: readonly FilterOption[];
  localeName: string;
}

export const CONCERT_LOCALES: Record<"en" | "es", ConcertCopy> = {
  en: {
    kicker: "STAGE",
    kickerMeta: "SEASON 04 · LIVE",
    title: "Concerts",
    subtitle: "Master each song step by step and track your progress on stage.",
    searchPlaceholder: "Search songs, artists, or levels…",
    searchLabel: "Search concerts",
    kpis: [{ value: "68%", label: "Mastered", tone: "primary" }],
    stagesTitle: "Progressive Mastery Stages",
    continueLabel: "Continue Rehearsal",
    tabsLabel: "Filter concerts",
    filterLabel: "View",
    tabs: [
      { id: "all", label: "All" },
      { id: "in-progress", label: "In Progress" },
      { id: "mastered", label: "Mastered" },
      { id: "upcoming", label: "Upcoming" },
    ],
    localeName: "English",
    stages: [
      {
        id: "concert-intro",
        status: "completed",
        statusLabel: "100% · Completed",
        title: "Intro & Arpeggios",
        description:
          "Fingerpicked intro, rolled chords and the first arpeggio.",
        durationLabel: "STAGE 01",
        progress: 100,
        actionLabel: "Review",
        actionIcon: "review",
        tone: "secondary",
      },
      {
        id: "concert-chords",
        status: "in-progress",
        statusLabel: "85% · In Progress",
        title: "Chord Progression",
        description: "Barre changes, muting and the main verse progression.",
        durationLabel: "STAGE 02",
        progress: 85,
        actionLabel: "Continue",
        actionIcon: "continue",
        tone: "primary",
      },
      {
        id: "concert-solo",
        status: "practicing",
        statusLabel: "45% · Practicing",
        title: "Main Solo",
        description:
          "Bend accuracy, vibrato and the 3rd-position pentatonic run.",
        durationLabel: "STAGE 03",
        progress: 45,
        actionLabel: "Practice",
        actionIcon: "continue",
        tone: "primary",
      },
      {
        id: "concert-live",
        status: "pending",
        statusLabel: "0% · Pending",
        title: "Full Rehearsal (Live)",
        description: "Play the complete arrangement at performance tempo.",
        durationLabel: "STAGE 04",
        progress: 0,
        actionLabel: "Start",
        actionIcon: "start",
        tone: "primary",
        locked: true,
      },
    ],
  },
  es: {
    kicker: "ESCENARIO",
    kickerMeta: "TEMPORADA 04 · EN VIVO",
    title: "Conciertos",
    subtitle:
      "Domina cada canción paso a paso y sigue tu progreso en el escenario.",
    searchPlaceholder: "Buscar canciones, artistas o niveles…",
    searchLabel: "Buscar conciertos",
    kpis: [{ value: "68%", label: "Dominado", tone: "primary" }],
    stagesTitle: "Etapas de Dominio Progresivo",
    continueLabel: "Continuar Ensayo",
    tabsLabel: "Filtrar conciertos",
    filterLabel: "Vista",
    tabs: [
      { id: "all", label: "Todas" },
      { id: "in-progress", label: "En Progreso" },
      { id: "mastered", label: "Dominadas" },
      { id: "upcoming", label: "Próximas" },
    ],
    localeName: "Español",
    stages: [
      {
        id: "concert-intro",
        status: "completed",
        statusLabel: "100% · Completado",
        title: "Intro y Arpegios",
        description:
          "Intro con dedos, acordes desplegados y el primer arpegio.",
        durationLabel: "ETAPA 01",
        progress: 100,
        actionLabel: "Repasar",
        actionIcon: "review",
        tone: "secondary",
      },
      {
        id: "concert-chords",
        status: "in-progress",
        statusLabel: "85% · En Progreso",
        title: "Progresión de Acordes",
        description: "Cambios con cejilla, muteos y la progresión principal.",
        durationLabel: "ETAPA 02",
        progress: 85,
        actionLabel: "Continuar",
        actionIcon: "continue",
        tone: "primary",
      },
      {
        id: "concert-solo",
        status: "practicing",
        statusLabel: "45% · Practicando",
        title: "Solo Principal",
        description:
          "Precisión de bending, vibrato y la pentatónica en 3.ª posición.",
        durationLabel: "ETAPA 03",
        progress: 45,
        actionLabel: "Practicar",
        actionIcon: "continue",
        tone: "primary",
      },
      {
        id: "concert-live",
        status: "pending",
        statusLabel: "0% · Pendiente",
        title: "Ensayo Completo (En Vivo)",
        description: "Toca el arreglo completo a tempo de actuación.",
        durationLabel: "ETAPA 04",
        progress: 0,
        actionLabel: "Empezar",
        actionIcon: "start",
        tone: "primary",
        locked: true,
      },
    ],
  },
};

/** Filters concert stages for the language-agnostic mock filter tabs. */
export function filterConcertStages(
  stages: readonly CurriculumSample[],
  tab: string,
): readonly CurriculumSample[] {
  if (tab === "all") {
    return stages;
  }
  if (tab === "mastered") {
    return stages.filter((stage) => stage.status === "completed");
  }
  if (tab === "in-progress") {
    return stages.filter(
      (stage) =>
        stage.status === "in-progress" || stage.status === "practicing",
    );
  }
  return stages.filter((stage) => stage.status === "pending");
}

/* ------------------------------------------------------------------ */
/* Transport                                                          */
/* ------------------------------------------------------------------ */

export const CARD_ACTIONS = {
  practice: "Practice",
  listen: "Listen",
} as const;

export const TRANSPORT_COPY = {
  play: "Play",
  pause: "Pause",
  tempo: "Tempo",
  tempoUnit: "%",
  levelsLabel: "Microphone input level",
  loop: "Loop",
  metronome: "Metronome",
  microphone: "Microphone",
} as const;

export const LEVELS: readonly number[] = Array.from(
  { length: 48 },
  (_, index) => 0.18 + Math.abs(Math.sin(index * 0.62)) * 0.78,
);

export const FLOATING_DOCK_ITEMS = [
  { id: "practice", label: "Practice", icon: "practice" },
  { id: "routine", label: "Routine", icon: "routine" },
  { id: "electives", label: "Electives", icon: "electives" },
  { id: "settings", label: "Settings", icon: "settings" },
] as const;

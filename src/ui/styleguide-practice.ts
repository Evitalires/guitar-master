import type { NotationEvent } from "../engine/notation";
import type { Articulation, ScaleName } from "../engine/types";
import type {
  DrumGroove,
  EarOption,
  PracticeDimension,
  RecordingChecklistItem,
  SongSection,
} from "./components/types";

export const PICK_DIRECTIONS = ["down", "up"] as const;
export const ARTICULATIONS: readonly Articulation[] = [
  "slide",
  "hammer",
  "pull",
  "bend",
  "vibrato",
  "tap",
  "harmonic",
  "palm-mute",
  "trill",
];

export const PRACTICE_DIMS_FULL: readonly PracticeDimension[] = [
  "think",
  "read",
  "hear",
  "speak",
];
export const PRACTICE_DIMS_PARTIAL: readonly PracticeDimension[] = [
  "think",
  "hear",
];

export const EAR_OPTIONS: readonly EarOption[] = [
  { id: "C", label: "C major" },
  { id: "G", label: "G major" },
  { id: "Am", label: "A minor" },
  { id: "F", label: "F major" },
];

export const RECORDING_CHECKLIST: readonly RecordingChecklistItem[] = [
  { id: "tempo", label: "Stayed with the click", checked: true },
  { id: "chords", label: "Clean chord changes", checked: true },
  { id: "muting", label: "Unwanted strings muted", checked: false },
  { id: "tone", label: "Even attack and tone", checked: false },
];

export const DRUM_GROOVES: readonly DrumGroove[] = [
  {
    id: "rock",
    name: "Rock 4/4",
    bpm: 92,
    feel: "Straight",
    pattern: [2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 1],
  },
  {
    id: "shuffle",
    name: "Blues shuffle",
    bpm: 84,
    feel: "Swung",
    pattern: [2, 0, 1, 1, 2, 0, 1, 0, 2, 0, 1, 1, 2, 0, 1, 0],
  },
  {
    id: "ballad",
    name: "Slow ballad",
    bpm: 68,
    feel: "Half-time",
    pattern: [2, 0, 0, 0, 1, 0, 0, 0, 2, 0, 0, 0, 1, 0, 1, 0],
  },
];

export const SONG_SECTIONS: readonly SongSection[] = [
  { id: "intro", label: "Intro", kind: "intro", beats: 8 },
  { id: "verse", label: "Verse", kind: "verse", beats: 16 },
  { id: "pre", label: "Pre-Chorus", kind: "pre-chorus", beats: 8 },
  { id: "chorus", label: "Chorus", kind: "chorus", beats: 16 },
  { id: "bridge", label: "Bridge", kind: "bridge", beats: 8 },
  { id: "solo", label: "Solo", kind: "solo", beats: 16 },
];
export const SONG_TOTAL_BEATS = SONG_SECTIONS.reduce(
  (sum, section) => sum + section.beats,
  0,
);

export const THEORY_SCALES: readonly ScaleName[] = [
  "Major (Ionian)",
  "Dorian",
  "Blues",
  "Major pentatonic",
];

export const THEORY_KEYS: readonly {
  readonly name: string;
  readonly pc: number;
}[] = [
  { name: "C", pc: 0 },
  { name: "G", pc: 7 },
  { name: "D", pc: 2 },
  { name: "F", pc: 5 },
];

/** Two 4/4 measures: quarter, beamed eighths, quarter, rest, half, half rest. */
export const staffPhrase: readonly NotationEvent[] = [
  { kind: "note", pitchClass: 0, octave: 4, value: 4, string: 4, fret: 1 },
  { kind: "note", pitchClass: 4, octave: 4, value: 8, string: 5, fret: 0 },
  { kind: "note", pitchClass: 7, octave: 4, value: 8, string: 5, fret: 3 },
  { kind: "note", pitchClass: 9, octave: 4, value: 4, string: 5, fret: 5 },
  { kind: "rest", value: 4 },
  { kind: "note", pitchClass: 0, octave: 5, value: 2, string: 4, fret: 13 },
  { kind: "rest", value: 2 },
];

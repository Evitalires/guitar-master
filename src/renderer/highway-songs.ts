/**
 * Song material for the styleguide highway loop.
 *
 * The five melodies mirror `docs/examples/NotationViewAid/guitar-learner-songs-src.html`
 * (same tokens, durations, chords and time signatures) so the sandbox can prove
 * three things at once:
 *
 * - timing: note travel is proportional to its beat and the derived scroll
 *   speed makes one loop last exactly `loopBeats` beats at the song tempo;
 * - pitch: every string/fret pair is chosen from the sounding MIDI note, so the
 *   TAB number and the note name cannot disagree;
 * - labels: `tab`, `notes` and `tab-notes` share one scene and only swap the
 *   pill label.
 *
 * Pure data and math only: no DOM, Canvas or Svelte imports, so `bun test`
 * covers the contract directly.
 */

import { degreeForPitchClass, layerForDegree } from "../engine/degrees";
import { type NotationEvent, writtenPitch } from "../engine/notation";
import { STANDARD_TUNING, guitarPosition } from "../engine/technique";
import {
  INTERVALS,
  type MockHighwayScene,
  type NoteInterval,
} from "./highway-mock";
import { HIGHWAY_TRAVEL_SPAN, stringDepth } from "./highway-projection";

export type HighwayLabelMode = "interval" | "fret" | "note" | "fret-note";

/** Open-string MIDI notes from low E (index 0) to high e (index 5). */
export const HIGHWAY_OPEN_MIDI = STANDARD_TUNING;

const MAX_MELODY_FRET = 8;

const LETTER_SEMITONES: Record<string, number> = {
  A: 9,
  B: 11,
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
};

export interface HighwaySongNote {
  readonly id: string;
  /** Position in quarter-note beats from the start of the song. */
  readonly beat: number;
  /** Duration in quarter-note beats. */
  readonly duration: number;
  readonly midi: number;
  readonly pitchClass: number;
  readonly octave: number;
  /** Label stripped of the octave, for example `E` or `G♯`. */
  readonly noteName: string;
  /** Zero-based string index, low E (0) to high e (5). */
  readonly string: number;
  readonly fret: number;
  readonly chord: string;
  readonly chordRoot: number;
  readonly bar: number;
  readonly interval: NoteInterval;
  readonly degree: string;
  /** Lyric syllable from the reference token, hyphens included. */
  readonly syllable: string;
}

export interface HighwaySong {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly timeSignature: readonly [number, number];
  readonly bpm: number;
  readonly pickup: number;
  /** Quarter-note beats in one measure (6/8 -> 3). */
  readonly beatsPerBar: number;
  readonly bars: number;
  /** Quarter-note beats in one full loop, pickup included. */
  readonly loopBeats: number;
  readonly chords: readonly string[];
  readonly notes: readonly HighwaySongNote[];
}

export interface HighwayVoicingNote {
  readonly string: number;
  /** Absolute fret on the instrument (0 = open string). */
  readonly absoluteFret: number;
  /** One-based fret inside the visible diagram window. */
  readonly fret: number;
  readonly pitchClass: number;
  readonly noteName: string;
  readonly interval: NoteInterval;
}

export interface HighwayBarVoicing {
  readonly bar: number;
  readonly chord: string;
  readonly chordRoot: number;
  readonly startFret: number;
  readonly fretCount: number;
  readonly notes: readonly HighwayVoicingNote[];
  readonly openStrings: readonly number[];
  readonly positionLabel: string;
}

interface SongSource {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly timeSignature: readonly [number, number];
  readonly bpm: number;
  readonly pickup: number;
  readonly chords: readonly string[];
  /** `pitch/duration/lyric` tokens, durations in quarter-note beats. */
  readonly notes: string;
}

interface ParsedPitch {
  readonly letter: string;
  readonly accidental: number;
  readonly octave: number;
  readonly midi: number;
}

function parsePitch(token: string): ParsedPitch | null {
  const match = /^([A-G])([#b]?)(\d)$/.exec(token);
  if (!match) {
    return null;
  }
  const letter = match[1] ?? "C";
  const accidentalGlyph = match[2] ?? "";
  const octaveText = match[3] ?? "4";
  const accidental =
    accidentalGlyph === "#" ? 1 : accidentalGlyph === "b" ? -1 : 0;
  const semitone = LETTER_SEMITONES[letter] ?? 0;
  const octave = Number(octaveText);
  return {
    letter,
    accidental,
    octave,
    midi: semitone + accidental + 12 * (octave + 1),
  };
}

/**
 * Picks the highest string with the lowest playable fret, matching the aid's
 * greedy assignment. Open strings win over any fretted position.
 */
function assignStringAndFret(midi: number): {
  readonly string: number;
  readonly fret: number;
} {
  let string = HIGHWAY_OPEN_MIDI.length - 1;
  let fret = Math.max(0, midi - (HIGHWAY_OPEN_MIDI[string] ?? 64));
  let found = false;

  for (let index = HIGHWAY_OPEN_MIDI.length - 1; index >= 0; index -= 1) {
    const open = HIGHWAY_OPEN_MIDI[index];
    if (open === undefined) {
      continue;
    }
    const candidate = midi - open;
    if (
      candidate >= 0 &&
      candidate <= MAX_MELODY_FRET &&
      (!found || candidate < fret)
    ) {
      string = index;
      fret = candidate;
      found = true;
    }
  }

  return { string, fret };
}

/** Root pitch class of a chord symbol such as `Am`, `G7` or `Cmaj7`. */
export function chordRootPitchClass(symbol: string): number {
  const letter = symbol.charAt(0);
  const accidental = symbol.charAt(1);
  const offset = accidental === "#" ? 1 : accidental === "b" ? -1 : 0;
  return ((((LETTER_SEMITONES[letter] ?? 0) + offset) % 12) + 12) % 12;
}

function songDegree(pitchClass: number, root: number) {
  const degree = degreeForPitchClass(pitchClass, root);
  const interval = INTERVALS[Number(degree.replace(/^b/, "")) - 1];
  if (!interval) throw new RangeError("Invalid song degree");
  return { degree, interval };
}

/** Reinterpret the same written events against a fixed root, preserving the actual harmony. */
export function withDegreeRoot(song: HighwaySong, root: number): HighwaySong {
  return {
    ...song,
    notes: song.notes.map((note) => ({
      ...note,
      ...songDegree(note.pitchClass, root),
    })),
  };
}

/** Sorted melody or one physical cell, within the current lap only. */
export function latestAttack<T extends { readonly beat: number }>(
  events: readonly T[],
  beat: number,
): T | undefined {
  for (let i = events.length - 1; i >= 0; i--) {
    const event = events[i];
    if (event && event.beat <= beat + 1e-9) return event;
  }
  return undefined;
}

/** Reduced motion holds the current attack without stopping the transport. */
export function displayBeat(
  events: readonly { readonly beat: number }[],
  beat: number,
  reduced: boolean,
): number {
  if (beat < 0) return reduced ? Math.floor(beat) : beat;
  return reduced ? (latestAttack(events, beat)?.beat ?? 0) : beat;
}

function noteNameFromPitch(pitch: ParsedPitch): string {
  const accidental =
    pitch.accidental > 0 ? "♯" : pitch.accidental < 0 ? "♭" : "";
  return `${pitch.letter}${accidental}`;
}

function buildSong(source: SongSource): HighwaySong {
  const [numerator, denominator] = source.timeSignature;
  const beatsPerBar = Math.max(
    1,
    (Math.max(1, numerator) * 4) / Math.max(1, denominator),
  );
  const rawNotes = source.notes.trim().split(/\s+/).filter(Boolean);

  let beat = 0;
  const notes: HighwaySongNote[] = [];
  for (const token of rawNotes) {
    const [pitchToken = "", durationToken = "1", syllable = ""] =
      token.split("/");
    const pitch = parsePitch(pitchToken);
    if (!pitch) {
      continue;
    }
    const parsedDuration = Number.parseFloat(durationToken);
    const duration =
      Number.isFinite(parsedDuration) && parsedDuration > 0
        ? parsedDuration
        : 1;
    const position = assignStringAndFret(pitch.midi);
    const pitchClass = ((pitch.midi % 12) + 12) % 12;
    notes.push({
      id: `${source.id}-${notes.length}`,
      beat,
      duration,
      midi: pitch.midi,
      pitchClass,
      octave: pitch.octave,
      noteName: noteNameFromPitch(pitch),
      string: position.string,
      fret: position.fret,
      chord: source.chords[0] ?? "C",
      chordRoot: chordRootPitchClass(source.chords[0] ?? "C"),
      bar: 0,
      interval: "root",
      degree: "1",
      syllable,
    });
    beat += duration;
  }

  const totalBeats = beat;
  const bars = Math.max(
    1,
    Math.round((totalBeats - source.pickup) / beatsPerBar),
  );
  const loopBeats = Math.max(beatsPerBar, source.pickup + bars * beatsPerBar);

  const placed = notes.map((note) => {
    const bar =
      note.beat < source.pickup
        ? 0
        : Math.min(
            bars - 1,
            Math.max(
              0,
              Math.floor((note.beat - source.pickup) / beatsPerBar + 1e-9),
            ),
          );
    const chord =
      source.chords[Math.min(bar, source.chords.length - 1)] ??
      source.chords[0] ??
      "C";
    return {
      ...note,
      bar,
      chord,
      chordRoot: chordRootPitchClass(chord),
      ...songDegree(note.pitchClass, chordRootPitchClass(chord)),
    };
  });

  return {
    id: source.id,
    title: source.title,
    subtitle: source.subtitle,
    timeSignature: source.timeSignature,
    bpm: source.bpm,
    pickup: source.pickup,
    beatsPerBar,
    bars,
    loopBeats,
    chords: source.chords,
    notes: placed,
  };
}

const SONG_SOURCES = [
  {
    id: "ode-to-joy",
    title: "Ode to Joy",
    subtitle: "Beethoven · 4/4 · C major",
    timeSignature: [4, 4],
    bpm: 80,
    pickup: 0,
    chords: ["C", "G", "Am", "G"],
    notes:
      "E4/1/Freu- E4/1/de F4/1/schö- G4/1/ner G4/1/Göt- F4/1/ter E4/1/fun- D4/1/ken C4/1/Toch- C4/1/ter D4/1/aus E4/1/E- E4/1.5/ly- D4/.5/si- D4/2/um",
  },
  {
    id: "amazing-grace",
    title: "Amazing Grace",
    subtitle: "Traditional · 3/4 with pickup · C major",
    timeSignature: [3, 4],
    bpm: 60,
    pickup: 1,
    chords: ["C", "C", "Am", "G"],
    notes:
      "G3/1/A- C4/2/maz- E4/.5/ing C4/.5/grace E4/2/how D4/1/sweet C4/2/the A3/1/sound G3/3",
  },
  {
    id: "row-row-row",
    title: "Row, Row, Row Your Boat",
    subtitle: "Traditional · 6/8 · C major",
    timeSignature: [6, 8],
    bpm: 88,
    pickup: 0,
    chords: ["C", "C", "C", "G"],
    notes:
      "C4/1.5/Row, C4/1.5/row, C4/1/row D4/.5/your E4/1.5/boat E4/1/gent- D4/.5/ly E4/1/down F4/.5/the G4/3/stream",
  },
  {
    id: "jingle-bells",
    title: "Jingle Bells",
    subtitle: "Pierpont · 4/4 · C major · chorus",
    timeSignature: [4, 4],
    bpm: 100,
    pickup: 0,
    chords: ["C", "C", "C", "C"],
    notes:
      "E4/1/Jin- E4/1/gle E4/2/bells E4/1/jin- E4/1/gle E4/2/bells E4/1/jin- G4/1/gle C4/1.5/all D4/.5/the E4/4/way",
  },
  {
    id: "greensleeves",
    title: "Greensleeves",
    subtitle: "Traditional · 6/8 with pickup · A minor",
    timeSignature: [6, 8],
    bpm: 76,
    pickup: 0.5,
    chords: ["Am", "G", "G", "E"],
    notes:
      "A3/.5/A- C4/1/las D4/.5/my E4/1.5/love F4/1/you E4/.5/do D4/1/me B3/.5/wrong G3/1/to A3/.5/cast B3/1/me C4/.5/off A3/1/dis- G#3/.5/cour- A3/1.5/teous-ly",
  },
] as const satisfies readonly [SongSource, ...SongSource[]];

export const HIGHWAY_SONGS: readonly [HighwaySong, ...HighwaySong[]] = [
  buildSong(SONG_SOURCES[0]),
  buildSong(SONG_SOURCES[1]),
  buildSong(SONG_SOURCES[2]),
  buildSong(SONG_SOURCES[3]),
  buildSong(SONG_SOURCES[4]),
];

/** Resolves a song id, falling back to the first entry for stale selections. */
export function getHighwaySong(id: string): HighwaySong {
  return HIGHWAY_SONGS.find((song) => song.id === id) ?? HIGHWAY_SONGS[0];
}

/** Single pill label for each view mode. */
export function highwayNoteLabel(
  note: HighwaySongNote,
  mode: HighwayLabelMode = "fret",
): string {
  switch (mode) {
    case "note":
      return note.noteName;
    case "fret-note":
      return `${note.fret}·${note.noteName}`;
    case "interval":
      return note.degree === "1" ? "R" : note.degree;
    default:
      return String(note.fret);
  }
}

/**
 * Places each note at `beat / loopBeats` of the fixed highway span, so the
 * loop stays seamless and note spacing is exactly proportional to time.
 */
export function songHighwayScene(
  song: HighwaySong,
  labelMode: HighwayLabelMode = "fret",
  colorMode: "degree" | "layers" = "degree",
): MockHighwayScene {
  return {
    attacks: song.notes,
    notes: song.notes.map((note) => ({
      id: note.id,
      layer: colorMode === "layers" ? layerForDegree(note.degree) : undefined,
      label: highwayNoteLabel(note, labelMode),
      interval: note.interval,
      string: note.string,
      z: stringDepth(note.string),
      x: (note.beat / song.loopBeats) * HIGHWAY_TRAVEL_SPAN,
    })),
    chords: [],
  };
}

interface DurationSpec {
  readonly beats: number;
  readonly value: 1 | 2 | 4 | 8 | 16;
  readonly dotted: boolean;
}

const DURATION_SPECS: readonly DurationSpec[] = [
  { beats: 4, value: 1, dotted: false },
  { beats: 3, value: 2, dotted: true },
  { beats: 2, value: 2, dotted: false },
  { beats: 1.5, value: 4, dotted: true },
  { beats: 1, value: 4, dotted: false },
  { beats: 0.75, value: 8, dotted: true },
  { beats: 0.5, value: 8, dotted: false },
  { beats: 0.375, value: 16, dotted: true },
  { beats: 0.25, value: 16, dotted: false },
];

/** A single ordinary figure must describe the duration exactly. */
export function notationValueForBeats(beats: number): {
  readonly value: 1 | 2 | 4 | 8 | 16;
  readonly dotted: boolean;
} {
  const spec = DURATION_SPECS.find((entry) => entry.beats === beats);
  if (!spec)
    throw new RangeError(`Unsupported single figure: ${beats} quarters`);
  return { value: spec.value, dotted: spec.dotted };
}

/**
 * Scroll speed in travel units per second. One loop lasts `loopBeats` beats at
 * `bpm`, so a note crosses the same beat distance in the same amount of time.
 */
export function songScrollSpeed(song: HighwaySong, bpm = song.bpm): number {
  const tempo = Number.isFinite(bpm) && bpm > 0 ? bpm : song.bpm;
  return (HIGHWAY_TRAVEL_SPAN * tempo) / (60 * song.loopBeats);
}

/**
 * Standard-staff events in concert pitch. The aid writes its song tokens as
 * sounding pitches, so the staff and the fretboard agree without a hidden
 * octave transposition.
 */
export function songStaffEvents(song: HighwaySong): NotationEvent[] {
  return song.notes.map((note) => {
    const duration = notationValueForBeats(note.duration);
    const spelling = writtenPitch(note.noteName, note.octave);
    if (
      spelling.midi !== note.midi ||
      guitarPosition({ string: note.string }, note.fret).midi !== note.midi ||
      note.midi % 12 !== note.pitchClass
    )
      throw new RangeError(`Incompatible song pitch at ${note.id}`);
    return {
      kind: "note",
      pitchClass: note.pitchClass,
      octave: note.octave,
      value: duration.value,
      dotted: duration.dotted,
      string: note.string,
      fret: note.fret,
      spelling,
    };
  });
}

/** Every note of one bar, ready for the top-down fretboard. */
export function songBarVoicing(
  song: HighwaySong,
  bar: number,
): HighwayBarVoicing {
  const safeBar = Math.max(0, Math.min(song.bars - 1, Math.floor(bar)));
  const inBar = song.notes.filter((note) => note.bar === safeBar);
  const chord =
    inBar[0]?.chord ?? song.chords[safeBar] ?? song.chords[0] ?? "C";
  const chordRoot = chordRootPitchClass(chord);
  const frettedNotes = inBar.filter(
    (note) => note.fret > 0 && Number.isFinite(note.fret),
  );
  const frets = frettedNotes.map((note) => note.fret);
  const startFret = Math.max(1, frets.length > 0 ? Math.min(...frets) : 1);
  const highestFret = frets.length > 0 ? Math.max(...frets) : startFret;
  const fretCount = Math.max(5, highestFret - startFret + 1);

  return {
    bar: safeBar,
    chord,
    chordRoot,
    startFret,
    fretCount,
    notes: frettedNotes.map((note) => ({
      string: note.string,
      absoluteFret: note.fret,
      fret: note.fret - startFret + 1,
      pitchClass: note.pitchClass,
      noteName: note.noteName,
      interval: note.interval,
    })),
    openStrings: inBar
      .filter((note) => note.fret === 0)
      .map((note) => note.string),
    positionLabel: `Frets ${startFret}–${startFret + fretCount - 1}`,
  };
}

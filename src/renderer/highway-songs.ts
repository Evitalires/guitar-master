import type { Expression } from "../engine/expression";
import { type GridName, chordBar, chordGrids } from "../engine/rhythm-presets";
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
import {
  type NotationEvent,
  midiToNotation,
  writtenPitch,
} from "../engine/notation";
import {
  GESTURE_MIDPOINT,
  STANDARD_TUNING,
  guitarPosition,
} from "../engine/technique";
import {
  ROOT_NAMES,
  buildPassFromQueue,
  createChordEvent,
} from "../engine/theory";
import type {
  ChordEvent,
  ChordQualityId,
  QueueItem,
  ScaffoldingStage,
} from "../engine/types";
import {
  type GuitarGesture,
  INTERVALS,
  type MockHighwayChord,
  type MockHighwayNote,
  type MockHighwayScene,
  type NoteInterval,
  type Strum,
  type StrumShape,
  type TechniquePill,
} from "./highway-mock";
import {
  HIGHWAY_TRAVEL_SPAN,
  songGrid,
  stringDepth,
} from "./highway-projection";
import {
  type RhythmChart,
  notationValueForBeats,
  noteSpans,
  songRhythmChart,
} from "./rhythm-chart";
export { notationValueForBeats };

export type HighwayLabelMode =
  | "interval"
  | "fret"
  | "note"
  | "fret-note"
  | "fret-above";

/** Open-string MIDI notes from low E (index 0) to high e (index 5). */
export const HIGHWAY_OPEN_MIDI = STANDARD_TUNING;

import { type NeckProfile, positionFor } from "../engine/instrument";

const LETTER_SEMITONES: Record<string, number> = {
  A: 9,
  B: 11,
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
};

export interface HighwaySongNote extends Expression {
  readonly group?: number;
  readonly slideToFret?: number;
  /** Written eighths are performed long-short in a swing pair. */
  readonly swing?: boolean;
  readonly pick?: "up" | "down";
  readonly voice?: string;
  readonly chordId?: string;
  readonly continuationId?: string;
  readonly clippedArrival?: boolean;
  readonly finger?: import("../engine/technique").LeftFinger;
  readonly technique?: string;
  readonly strum?: Strum;
  readonly gesture?: GuitarGesture;
  readonly degreeRoot?: number;
  readonly strumMs?: number;
  /** Legacy notation can infer an arrow for a simultaneous attack. */
  readonly implicitStrum?: boolean;
  readonly strumDuration?: number;
  readonly palmMute?: boolean;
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

export interface DeadStrum {
  id: string;
  beat: number;
  duration: number;
  strum: Strum;
}

export function songAttacks(song: HighwaySong) {
  return [...song.notes, ...(song.rakes ?? [])].sort((a, b) => a.beat - b.beat);
}

export interface HighwaySong {
  /** Empty grid cells indicate no new attack. Authored rests remain explicit. */
  readonly generatedGrid?: boolean;
  readonly gridShapes?: readonly (readonly (number | null)[])[];
  /** Source barlines and pickups for independently written playlist entries. */
  readonly sections?: readonly {
    readonly score: HighwaySong;
    readonly startBeat: number;
    readonly prefix: string;
  }[];
  readonly rakes?: readonly DeadStrum[];
  readonly rests?: readonly {
    readonly group?: number;
    readonly swing?: boolean;
    id: string;
    beat: number;
    duration: number;
    voice?: string;
  }[];
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly timeSignature: readonly [number, number];
  readonly bpm: number;
  readonly pickup: number;
  /** Quarter-note beats in one measure (6/8 -> 3). */
  readonly beatsPerBar: number;
  readonly bars: number;
  /** Zero-based source index of the first downbeat after an A/B cut. */
  readonly firstBar?: number;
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

export interface SongSource {
  readonly neck?: NeckProfile;
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly timeSignature: readonly [number, number];
  readonly bpm: number;
  readonly pickup: number;
  readonly chords: readonly string[];
  /** `pitch/duration/lyric` tokens. Use @1–6 for a string, R for a rest and quarter-note beats for duration. */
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

/** Root pitch class of a chord symbol such as `Am`, `G7` or `Cmaj7`. */
export function chordRootPitchClass(symbol: string): number {
  const letter = symbol.charAt(0);
  const accidental = symbol.charAt(1);
  const offset =
    accidental === "#" || accidental === "♯"
      ? 1
      : accidental === "b" || accidental === "♭"
        ? -1
        : 0;
  return ((((LETTER_SEMITONES[letter] ?? 0) + offset) % 12) + 12) % 12;
}

export function songDegree(pitchClass: number, root: number) {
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
      degreeRoot: root,
    })),
  };
}

/** Sorted melody or one physical cell, within the current lap only. */
export function latestAttack<
  T extends { readonly beat: number; readonly attack?: boolean },
>(events: readonly T[], beat: number): T | undefined {
  for (let i = events.length - 1; i >= 0; i--) {
    const event = events[i];
    if (event && event.attack !== false && event.beat <= beat + 1e-9)
      return event;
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

export function buildSong(source: SongSource): HighwaySong {
  const [numerator, denominator] = source.timeSignature;
  const beatsPerBar = Math.max(
    1,
    (Math.max(1, numerator) * 4) / Math.max(1, denominator),
  );
  const rawNotes = source.notes.trim().split(/\s+/).filter(Boolean);

  let beat = 0;
  const notes: HighwaySongNote[] = [];
  const rests: { id: string; beat: number; duration: number }[] = [];
  for (const [i, token] of rawNotes.entries()) {
    const [pitchToken = "", durationToken = "1", syllable = ""] =
      token.split("/");
    const [name = "", physical] = pitchToken.split("@");
    const pitch = parsePitch(name);
    const location = `${source.id} token ${i + 1} (${token})`;

    const duration = Number(durationToken);
    if (
      !/^(?:\d+|\d*\.\d+)$/.test(durationToken) ||
      !(duration > 0) ||
      token.split("/").length > 3
    )
      throw new RangeError(`Invalid duration or fields at ${location}`);
    try {
      notationValueForBeats(duration);
    } catch (cause) {
      throw new RangeError(`Unsupported figure at ${location}`, { cause });
    }
    if (pitchToken === "R" && !syllable) {
      rests.push({ id: `${source.id}-rest-${i}`, beat, duration });
      beat += duration;
      continue;
    }
    if (!pitch) throw new RangeError(`Invalid pitch at ${location}`);
    const position = positionFor(
      pitch.midi,
      source.neck,
      physical === undefined ? undefined : 6 - Number(physical),
      notes.at(-1)?.fret,
    );
    if (
      !position ||
      (physical !== undefined && !/^[1-6]$/.test(physical)) ||
      pitchToken.split("@").length > 2
    )
      throw new RangeError(`Unplayable pitch at ${location}`);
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
    ...(rests.length ? { rests } : {}),
  };
}

export const SONG_SOURCES = [
  {
    id: "ode-to-joy",
    title: "Ode to Joy",
    subtitle: "Beethoven · 4/4 · G major",
    timeSignature: [4, 4],
    bpm: 120,
    pickup: 0,
    chords: [
      "G",
      "D",
      "G",
      "D",
      "G",
      "D",
      "G",
      "G",
      "D",
      "D",
      "D",
      "D",
      "G",
      "D",
      "G",
      "G",
      "C",
      "C",
      "D",
      "G",
    ],
    notes: [
      "B3 B3 C4 D4",
      "D4 C4 B3 A3",
      "G3 G3 A3 B3",
      "B3/1.5 A3/.5 A3/2",
      "B3 B3 C4 D4",
      "D4 C4 B3 A3",
      "G3 G3 A3 B3",
      "A3/1.5 G3/.5 G3 R",
      "A3 A3 B3 G3",
      "A3 B3/.5 C4/.5 B3 G3",
      "A3 B3/.5 C4/.5 B3 A3",
      "G3 A3 D3 B3",
      "B3 B3 C4 D4",
      "D4 C4 B3 A3",
      "G3 G3 A3 B3",
      "A3/1.5 G3/.5 G3 D4",
      "C4/1.5 B3/.5 B3 G4",
      "F4/1.5 E4/.5 E4 C5/.5 A4/.5",
      "G4@2/.5 F#4@2/.5 A4/.5 F#4@2/.5 E4/.5 D4@3/.5 E4/.5 F#4@2/.5",
      "G4@2/.5 B4/.5 A4/.5 F#4@2/.5 G4@2 R",
    ].join(" "),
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

/** Keep the written attacks intact. Only the TAB face is shared. */
function projectTechniques(notes: readonly MockHighwayNote[]) {
  const techniques: TechniquePill[] = [];
  const members = new Map<string, TechniquePill>();
  const written = new Map(notes.map((n) => [n.id, n]));
  function position(n: MockHighwayNote, duration: number) {
    const { id, label, above, interval, layer } = n;
    return { id, label, above, interval, layer, duration };
  }
  for (const note of notes) {
    const g = note.gesture;
    if (!g || !note.duration) continue;
    const source = g.fromId ? written.get(g.fromId) : note;
    if (!source?.duration)
      throw new RangeError(`Missing gesture source at ${note.id}`);
    if (
      source.slabId ||
      note.slabId ||
      (g.fromId && source.gesture && !source.gesture.fromId)
    )
      throw new RangeError(`Conflicting gesture at ${note.id}`);
    let pill = members.get(source.id);
    if (!pill) {
      pill = {
        id: source.id,
        x: source.x,
        z: source.z,
        duration: source.duration,
        positions: [position(source, source.duration)],
        marks: [],
      };
      techniques.push(pill);
      members.set(source.id, pill);
    }
    if (g.fromId) {
      // 0 H 3 P 0 shares one middle fret. Each edge owns its arrival.
      pill.marks.push({ articulation: g.articulation, offset: pill.duration });
      pill.positions.push(position(note, note.duration));
      pill.duration += note.duration;
      members.set(note.id, pill);
    } else {
      const offset = note.duration * (g.arrival ?? GESTURE_MIDPOINT);
      pill.marks.push({ articulation: g.articulation, offset });
      if (note.targetLabel !== undefined && note.targetInterval) {
        pill.positions[0] = position(note, offset);
        pill.positions.push({
          label: note.targetLabel,
          above: note.targetAbove,
          interval: note.targetInterval,
          layer: note.targetLayer,
          duration: note.duration - offset,
        });
      }
    }
  }
  return {
    techniques,
    notes: notes.map((n) =>
      members.has(n.id) ? { ...n, gestureId: members.get(n.id)?.id } : n,
    ),
  };
}

/**
 * Places each note at `beat / loopBeats` of the fixed highway span, so the
 * loop stays seamless and note spacing is exactly proportional to time.
 */
export function songHighwayScene(
  song: HighwaySong,
  labelMode: HighwayLabelMode = "fret",
  colorMode: "degree" | "layers" = "degree",
  chart: RhythmChart = songRhythmChart(song),
  { authoredStrums = false }: { authoredStrums?: boolean } = {},
): MockHighwayScene {
  const positions = new Map(song.notes.map((note) => [note.id, note]));
  const rakes = new Map(song.rakes?.map((rake) => [rake.id, rake.strum]));
  const strumFor = (id: string) => {
    const note = positions.get(id);
    return authoredStrums && note?.implicitStrum
      ? undefined
      : (note?.strum ?? rakes.get(id));
  };
  const spans = noteSpans(chart.events);
  const attacks = song.rakes?.length
    ? [...spans, ...song.rakes].sort((a, b) => a.beat - b.beat)
    : spans;
  const chords: MockHighwayChord[] = [];
  const memberIds = new Map<string, string>();
  let previous: string | undefined;
  const groups = new Map<
    number,
    { strum: Strum; duration: number; ids: string[] }
  >();
  for (const { id, beat, duration } of attacks) {
    const strum = strumFor(id);
    if (!strum) continue;
    const group = groups.get(beat);
    if (group) group.ids.push(id);
    else
      groups.set(beat, {
        strum,
        duration: authoredStrums
          ? Math.min(duration, positions.get(id)?.strumDuration ?? duration)
          : duration,
        ids: [id],
      });
  }
  const interruptions = attacks
    .filter((e) => !strumFor(e.id))
    .map((e) => e.beat);
  for (const [beat, { strum, duration, ids }] of groups) {
    // latestAttack, the staff and the neck report the final written member
    // of a simultaneous attack. The audible pick order is independent.
    const id = ids.at(-1);
    if (!id) continue;
    for (const member of ids) memberIds.set(member, id);
    const key = JSON.stringify([strum.frets, strum.fingers, strum.barre]);
    const diagram = strum.kind !== "dead" && key !== previous;
    if (diagram) previous = key;
    const length = (duration / chart.loopBeats) * HIGHWAY_TRAVEL_SPAN;
    const prior = chords.at(-1);
    const start = prior?.beat;
    const adjacentToPrevious =
      start !== undefined &&
      Math.abs(start + (prior?.duration ?? 0) - beat) < 1e-8 &&
      !interruptions.some((q) => q >= start && q <= beat) &&
      !song.rests?.some((r) => r.beat >= start && r.beat < beat);
    chords.push({
      adjacentToPrevious,
      id,
      label: positions.get(id)?.chord ?? "×",
      beat,
      duration,
      strum,
      members: ids,
      diagram,
      x: (beat / chart.loopBeats) * HIGHWAY_TRAVEL_SPAN + length / 2,
      length,
      z: 0.5,
    });
  }

  return {
    loopBeats: chart.loopBeats,
    grid: songGrid(chart),
    attacks,
    ...projectTechniques(
      spans.map(({ id, beat, duration }) => {
        const note = positions.get(id);
        if (!note) throw new RangeError(`Missing song position at ${id}`);
        const targetFret = note.gesture?.targetFret;
        const targetName =
          targetFret === undefined
            ? undefined
            : midiToNotation(note.midi + targetFret - note.fret).name;
        const target =
          targetFret === undefined
            ? undefined
            : songDegree(
                note.pitchClass + targetFret - note.fret,
                note.degreeRoot ?? note.chordRoot,
              );
        return {
          id,
          duration,
          slabId: memberIds.get(id),
          gesture: memberIds.has(id) ? undefined : note.gesture,
          targetLabel:
            targetFret === undefined || targetName === undefined
              ? undefined
              : highwayNoteLabel(
                  {
                    ...note,
                    fret: targetFret,
                    noteName: targetName,
                    degree: target?.degree ?? note.degree,
                  },
                  labelMode,
                ),
          targetAbove: labelMode === "fret-above" ? targetName : undefined,
          targetInterval: target?.interval,
          targetLayer:
            target && colorMode === "layers"
              ? layerForDegree(target.degree)
              : undefined,
          layer:
            colorMode === "layers" ? layerForDegree(note.degree) : undefined,
          label: highwayNoteLabel(note, labelMode),
          above: labelMode === "fret-above" ? note.noteName : undefined,
          interval: note.interval,
          string: note.string,
          z: stringDepth(note.string),
          x: (beat / chart.loopBeats) * HIGHWAY_TRAVEL_SPAN,
        };
      }),
    ),
    chords,
  };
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

// Original study. Each shape starts on low E. Additional strings have
// independent written voices but share the bass attack's cue.
export const STUDY_SHAPES = {
  Em: {
    kind: "full",
    frets: [0, 2, 2, 0, 0, 0],
    fingers: [null, 2, 3, null, null, null],
  },
  E5: {
    kind: "power",
    frets: [0, 2, 2, null, null, null],
    fingers: [null, 1, 2, null, null, null],
  },
  G5: {
    kind: "power",
    frets: [3, 5, 5, null, null, null],
    fingers: [1, 3, 4, null, null, null],
  },
  C: {
    kind: "full",
    frets: [null, 3, 2, 0, 1, 0],
    fingers: [null, 3, 2, null, 1, null],
  },
  F: {
    kind: "full",
    frets: [1, 3, 3, 2, 1, 1],
    fingers: [1, 3, 4, 2, 1, 1],
    barre: { fret: 1, from: 0, to: 5 },
  },
  dead: { kind: "dead", frets: ["x", "x", "x", "x", "x", "x"] },
} as const satisfies Record<string, StrumShape>;

function studyWriter(id: string, chords: string[], bpm = 80) {
  const rakes: DeadStrum[] = [];
  const notes: HighwaySongNote[] = [];
  const rests: { id: string; beat: number; duration: number }[] = [];
  let beat = 0;
  function rest(duration: number) {
    rests.push({ id: `rest-${beat}`, beat, duration });
    beat += duration;
  }
  function play(
    duration: number,
    shape: readonly (number | null)[],
    technique?: HighwaySongNote["technique"],
    strum?: Strum,
    gesture?: GuitarGesture,
  ) {
    const firstId = `${id}-${notes.length}`;
    const bar = Math.floor(beat / 4);
    const chord = chords[bar] ?? "Em";
    const chordRoot = chordRootPitchClass(chord);
    const strings = shape.filter((f) => f !== null).length;
    let part = 0;
    shape.forEach((fret, string) => {
      if (fret === null) return;
      const { midi } = guitarPosition({ string }, fret);
      if (midi === null) throw new RangeError("Muted position");
      const pitch = midiToNotation(midi);
      const pitchClass = midi % 12;
      notes.push({
        id: `${id}-${notes.length}`,
        beat,
        duration,
        bar,
        chord,
        chordRoot,
        string,
        fret,
        midi,
        pitchClass,
        noteName: pitch.name,
        octave: pitch.octave,
        ...songDegree(pitchClass, chordRoot),
        syllable: "",
        chordId: strings > 1 ? firstId : undefined,
        voice: part ? `chord-${part}` : "melody",
        pick: gesture?.fromId
          ? undefined
          : (strum?.direction ?? (beat % 1 ? "up" : "down")),
        strum,
        gesture,
        technique: part ? undefined : technique,
        palmMute: technique === "PM",
        strumMs: strum
          ? (strum.direction === "down" ? part : strings - 1 - part) * 9
          : 0,
      });
      part++;
    });
    beat += duration;
    return firstId;
  }
  function stroke(
    name: keyof typeof STUDY_SHAPES,
    duration: number,
    direction: Strum["direction"],
    palmMute = false,
  ) {
    const strum = { ...STUDY_SHAPES[name], direction, palmMute };
    if (name === "dead") {
      rakes.push({ id: `${id}-dead-${beat}`, beat, duration, strum });
      beat += duration;
    } else
      play(
        duration,
        STUDY_SHAPES[name].frets,
        palmMute ? "PM" : undefined,
        strum,
      );
  }
  function finish(title: string, subtitle: string): HighwaySong {
    return {
      id,
      title,
      subtitle,
      timeSignature: [4, 4],
      bpm,
      pickup: 0,
      beatsPerBar: 4,
      bars: chords.length,
      loopBeats: beat,
      chords,
      notes,
      rests,
      rakes,
    };
  }
  function strumChord(
    event: ChordEvent,
    direction: Strum["direction"] = "down",
  ) {
    const known = STUDY_SHAPES[event.name as keyof typeof STUDY_SHAPES];
    const shape = known?.frets.every((f, i) => f === event.frets[i])
      ? known
      : undefined;
    play(event.duration, event.frets, undefined, {
      ...shape,
      frets: event.frets,
      kind: event.pitchClasses.length === 2 ? "power" : "full",
      direction,
    });
  }
  return {
    play,
    rest,
    stroke,
    finish,
    strumChord,
    align: (at: number) => {
      beat = at;
    },
  };
}

/** Project an existing exercise onto the same written timeline as the library.
 * A queue chord still counts as one attack, regardless of the number of voices. */
export function exerciseSong(
  item: QueueItem,
  stage: ScaffoldingStage,
): HighwaySong {
  const { events, totalBeats } = buildPassFromQueue([item], stage);
  const first = events[0];
  const root = ROOT_NAMES[item.root] ?? "C";
  const harmony = first?.kind === "chord" ? first.name : root;
  const title = item.type === "scale" ? `${root} ${item.scale}` : harmony;
  const writer = studyWriter(
    `exercise-${title}-${stage}`,
    Array(Math.ceil(totalBeats / 4)).fill(harmony),
    100,
  );
  let cursor = 0;
  for (const event of events) {
    // A sum of thirds can land a fraction of a tick before the next stroke.
    if (event.beat - cursor > 1e-9) writer.rest(event.beat - cursor);
    if (event.kind === "chord") {
      writer.align(event.beat);
      writer.strumChord(event, event.stroke);
    } else {
      const shape = Array<number | null>(6).fill(null);
      shape[5 - event.row] = event.fret;
      writer.play(event.duration, shape);
    }
    cursor = event.beat + event.duration;
  }
  if (totalBeats - cursor > 1e-9) writer.rest(totalBeats - cursor);
  if (item.type === "chord" && item.pattern) writer.align(totalBeats);
  const score = writer.finish(title, item.type === "scale" ? "Scale" : "Chord");
  if (
    item.type === "chord" &&
    (item.pattern === "Blues shuffle" || item.pattern === "Swing comping")
  )
    return {
      ...score,
      notes: score.notes.map((note) => ({ ...note, swing: true })),
    };
  if (item.type === "chord") return score;
  // Keep the exercise spelling, including the raised fourth in Lydian.
  return {
    ...score,
    notes: score.notes.map((note, i) => {
      const source = events[i];
      if (source?.kind !== "note") return note;
      return {
        ...note,
        noteName: source.noteName,
        // B♯ and C♭ cross the octave boundary relative to the MIDI spelling.
        octave:
          note.octave +
          (note.midi - writtenPitch(source.noteName, note.octave).midi) / 12,
        degree: source.intervalLabel.replace("♭", "b").replace("♯", "#"),
        interval: INTERVALS[source.degree - 1] ?? note.interval,
      };
    }),
  };
}

const progression: readonly [number, ChordQualityId][] = [
  [4, "m"],
  [4, "m"],
  [9, "m"],
  [9, "m"],
  [0, "M"],
  [0, "M"],
  [7, "M"],
  [7, "M"],
  [2, "M"],
  [2, "sus2"],
  [2, "sus4"],
  [2, "M"],
  [9, "M"],
  [9, "m"],
  [9, "7"],
  [9, "m"],
  [4, "5"],
  [4, "5"],
  [7, "5"],
  [7, "5"],
  [9, "5"],
  [9, "5"],
  [5, "M"],
  [5, "M"],
  [0, "maj7"],
  [9, "m7"],
  [2, "m7"],
  [7, "7"],
  [0, "M"],
  [5, "M"],
  [7, "7"],
  [0, "M"],
];
/** Identical harmony, length and starting tempo across the six practice patterns. */
const patterns = {
  "One downstroke": [[4, "down"]],
  "Two downstrokes": [
    [2, "down"],
    [2, "down"],
  ],
  "Four downstrokes": [
    [1, "down"],
    [1, "down"],
    [1, "down"],
    [1, "down"],
  ],
  Alternating: [
    [1, "down"],
    [1, "up"],
    [1, "down"],
    [1, "up"],
  ],
  "Muted accents": [
    [1, "down"],
    [1, "up"],
    [1, "down"],
    [1, "up", true],
  ],
  "Full pattern": [
    [1, "down"],
    [0.5, "down", true],
    [1, "up"],
    [0.5, "up", true],
    [1, "down"],
  ],
} as const satisfies Record<
  string,
  readonly [number, Strum["direction"], boolean?][]
>;
export const COMMON_PATTERNS = Object.keys({ ...patterns, ...chordGrids }) as (
  | keyof typeof patterns
  | GridName
)[];
export function commonGround(
  pattern: keyof typeof patterns | GridName = "One downstroke",
) {
  const bars = progression.map(([root, quality], i) =>
    createChordEvent(root, quality, i * 4),
  );
  const writer = studyWriter(
    "common-ground",
    bars.map((c) => c.name),
    60,
  );
  const grid = Object.hasOwn(chordGrids, pattern)
    ? chordBar(pattern as GridName)
    : undefined;
  for (const bar of bars) {
    if (grid) {
      for (const { beat, duration, stroke } of grid) {
        writer.align(bar.beat + beat);
        if (stroke === "rest") writer.rest(duration);
        else if (stroke === "dead") writer.stroke("dead", duration, "down");
        else writer.strumChord({ ...bar, duration }, stroke);
      }
      writer.align(bar.beat + 4);
      continue;
    }
    for (const [duration, direction, muted] of patterns[
      pattern as keyof typeof patterns
    ]) {
      if (muted) writer.stroke("dead", duration, direction);
      else writer.strumChord({ ...bar, duration }, direction);
    }
  }
  const score = writer.finish("Common Ground", `${pattern} · 60 to 100 BPM`);
  if (pattern === "Blues shuffle" || pattern === "Swing comping")
    return {
      ...score,
      notes: score.notes.map((note) => ({ ...note, swing: true })),
    };
  return score;
}
export const COMMON_GROUND = commonGround();

function buildEmStudy() {
  const { play, rest, stroke, finish } = studyWriter("ember", [
    "Em",
    "Em",
    "Em",
    "Em",
    "E5",
    "G5",
    "Em",
    "Em",
  ]);
  const em = STUDY_SHAPES.Em.frets;
  for (const fret of [0, 0, 3, 0, 2, 3, 2, 0]) play(0.5, [fret]);
  const open = play(0.5, [0]);
  const third = play(0.5, [3], "H", undefined, {
    articulation: "hammer",
    fromId: open,
  });
  play(1, [0], "P", undefined, { articulation: "pull", fromId: third });
  rest(1);
  play(1, [null, 2]);
  for (const string of [0, 1, 2, 3, 4, 5, 4, 3])
    play(0.5, [...Array<null>(string).fill(null), em[string] ?? 0]);
  stroke("Em", 2, "down");
  rest(1);
  stroke("Em", 1, "up");
  for (const shape of ["E5", "G5"] as const) {
    for (let i = 0; i < 4; i++) stroke(shape, 0.5, i % 2 ? "up" : "down", true);
    rest(1);
    stroke(shape, 1, "down");
  }
  play(1, [0]);
  play(1, [null, 2]);
  play(1, [null, null, 2]);
  rest(0.5);
  play(1.5, [null, null, null, 0]);
  rest(1);
  stroke("Em", 2, "down");
  return finish(
    "Ember Steps · Em",
    "Alternate picking, articulation and power chords",
  );
}

function buildGestureStudy() {
  const { play, stroke, finish } = studyWriter("gestures", [
    "C",
    "F",
    "C",
    "G5",
    "C",
    "C",
    "C",
    "C",
  ]);
  for (const chord of ["C", "F", "C", "G5"] as const) {
    stroke(chord, 2, "down");
    stroke(chord, 1, "up", chord === "G5");
    stroke("dead", 1, chord === "F" ? "up" : "down");
  }
  function lead(
    articulation: GuitarGesture["articulation"],
    mark: string,
    fret: number,
    targetFret?: number,
    duration = 2,
  ) {
    play(duration, [null, null, null, fret], mark, undefined, {
      articulation,
      targetFret,
    });
  }
  lead("slide", "/", 5, 7);
  lead("hammer", "H", 5, 7, 1);
  lead("pull", "P", 7, 5, 1);
  lead("bend", "b", 7, 9);
  lead("vibrato", "~", 7);
  lead("tap", "T", 7, 12);
  lead("harmonic", "◇", 12);
  lead("palm-mute", "PM", 5, undefined, 1);
  lead("palm-mute", "PM", 7, undefined, 1);
  lead("trill", "tr", 7, 9);
  return finish(
    "Touch & Tone · C",
    "Open chords, barre, muted rakes and nine lead techniques",
  );
}

/** Engraving stress case. F♯ and G♯ are adjacent written steps on B and e.
 * Independent bass and soprano at q8 deliberately have no chord identity. */
function buildVoices() {
  const { play, stroke, rest, finish } = studyWriter("voices", [
    "F♯",
    "Em",
    "Em",
  ]);
  play(1, [null, null, null, null, 7, 4]);
  rest(3);
  stroke("Em", 2, "down");
  stroke("Em", 1, "up");
  rest(1);
  play(2, [0]);
  play(2, [null, null, null, null, null, 0]);
  const song = finish(
    "Seconds & voices",
    "Adjacent sharps, Em strokes and independent voices",
  );
  const soprano = song.notes.at(-1);
  if (!soprano) throw new RangeError("Missing soprano");
  return {
    ...song,
    notes: [
      ...song.notes.slice(0, -1),
      {
        ...soprano,
        id: "upper",
        voice: "upper",
        beat: 8,
        duration: 1,
        pick: "up" as const,
      },
      soprano,
    ],
    rests: [
      ...(song.rests ?? []),
      { id: "upper-rest", beat: 9, duration: 1, voice: "upper" },
    ],
  };
}
export const VOICE_STUDY: HighwaySong = buildVoices();

function buildFretCheck(): HighwaySong {
  const frets = [0, 3, 5, 7, 9, 12, 15];
  const beats = HIGHWAY_OPEN_MIDI.length * frets.length * 2;
  const writer = studyWriter(
    "listener-fret-check",
    Array(beats / 4).fill(""),
    60,
  );
  HIGHWAY_OPEN_MIDI.forEach((_, string) => {
    for (const fret of frets) {
      writer.play(
        2,
        HIGHWAY_OPEN_MIDI.map((_, i) => (i === string ? fret : null)),
      );
    }
  });
  return writer.finish(
    "Six Strings · Fret Check",
    "Low E to high E · 0, 3, 5, 7, 9, 12, 15",
  );
}
export const FRET_CHECK = buildFretCheck();
export const EM_STUDY = buildEmStudy();
export const GESTURE_STUDY = buildGestureStudy();

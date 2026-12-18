import { quarterPosition } from "../engine/timing";
import {
  type HighwaySong,
  type HighwaySongNote,
  chordRootPitchClass,
  songDegree,
} from "../renderer/highway-songs";
import {
  type RhythmChart,
  type WrittenEvent,
  noteSpans,
  projectRhythmEvents,
} from "../renderer/rhythm-chart";

function specimen(
  title: string,
  quarters: number,
  chords: string[],
  source: WrittenEvent[],
): RhythmChart {
  const bars = chords.length;
  const meter = {
    pickup: 0,
    beatsPerBar: quarters,
    mainPulseOffsets: Array.from({ length: quarters }, (_, index) => index),
  };
  return {
    ...meter,
    title,
    badge: "STUDY",
    bpm: 60,
    timeSignature: [quarters, 4],
    bars,
    loopBeats: bars * quarters,
    events: projectRhythmEvents(source, meter),
    chords: chords.map((name, bar) => ({ name, bar })),
    counts: Array.from({ length: bars * quarters }, (_, beat) => ({
      beat,
      text: String((beat % quarters) + 1),
    })),
  };
}

const highE = {
  kind: "note",
  midi: 64,
  noteName: "E",
  octave: 4,
  string: 5,
  fret: 0,
} as const;
const bFive = { ...highE, string: 4, fret: 5 };

export const FIGURES = specimen(
  "Same E · different strings",
  4,
  ["C"],
  [
    { ...highE, id: "open", beat: 0, duration: 0.5, finger: "open" },
    { kind: "rest", id: "eighth", beat: 0.5, duration: 0.5 },
    { ...bFive, id: "stopped", beat: 1, duration: 0.25, finger: 1 },
    { kind: "rest", id: "sixteenth", beat: 1.25, duration: 0.25 },
    { kind: "mute", id: "muted", beat: 1.5, duration: 0.5 },
    { kind: "ghost", id: "air", beat: 2, duration: 0.5 },
    { kind: "rest", id: "dotted", beat: 2.5, duration: 1.5 },
  ],
);

const db = {
  kind: "note",
  midi: 61,
  noteName: "D♭",
  octave: 4,
  string: 4,
  fret: 2,
} as const;
export const PHRASE = specimen(
  "Triplet · syncopation across the bar",
  3,
  ["D♭", "C"],
  [
    {
      ...db,
      id: "flat",
      beat: 0,
      duration: 1 / 3,
      finger: 2,
      syllable: "Downbeat",
    },
    {
      ...db,
      id: "natural",
      beat: quarterPosition(1, 3),
      duration: 1 / 3,
      midi: 62,
      noteName: "D",
      fret: 3,
      finger: 3,
      syllable: "answer",
    },
    {
      ...highE,
      id: "third",
      beat: quarterPosition(2, 3),
      duration: 1 / 3,
      finger: "open",
    },
    { ...highE, id: "first-sixteenth", beat: 1, duration: 0.25 },
    {
      ...highE,
      id: "second-sixteenth",
      beat: 1.25,
      duration: 0.25,
      pick: "up",
    },
    { ...bFive, id: "eighth", beat: 1.5, duration: 0.5, finger: 1 },
    { kind: "rest", id: "space", beat: 2, duration: 0.5 },
    {
      ...bFive,
      id: "hold",
      beat: 2.5,
      duration: 0.5,
      finger: 1,
      syllable: "Hold",
    },
    { ...bFive, id: "continue", beat: 3, duration: 1, tieFrom: "hold" },
    {
      ...bFive,
      id: "again",
      beat: 4,
      duration: 1,
      finger: 1,
      syllable: "again",
    },
    { kind: "rest", id: "quarter", beat: 5, duration: 1 },
  ],
);

/** Sound one span per attack. songRhythmChart re-splits it at the bar. */
function timedPhrase(chart: RhythmChart): HighwaySong {
  const chords = chart.chords.map((c) => c.name);
  const notes = noteSpans(chart.events).map(
    ({ id, beat, duration }): HighwaySongNote => {
      const e = chart.events.find((e) => e.id === id);
      if (
        e?.midi === undefined ||
        e.step === undefined ||
        !e.spelling ||
        e.string === undefined ||
        e.fret === undefined
      )
        throw new RangeError(`Missing written position at ${id}`);
      const bar = Math.floor(beat / chart.beatsPerBar);
      const chord = chords[bar] ?? "C";
      const chordRoot = chordRootPitchClass(chord);
      return {
        id,
        beat,
        duration,
        bar,
        chord,
        chordRoot,
        midi: e.midi,
        continuationId: chart.events.find((c) => c.tieFrom === id)?.id,
        string: e.string,
        fret: e.fret,
        finger: e.finger,
        octave: Math.floor(e.step / 7),
        noteName: e.spelling,
        pitchClass: e.midi % 12,
        ...songDegree(e.midi % 12, chordRoot),
        syllable: e.syllable ?? "",
        pick: e.strum === "up" ? "up" : "down",
      };
    },
  );
  return {
    id: "writing",
    title: chart.title,
    subtitle: "3/4 · Writing study",
    bpm: chart.bpm,
    timeSignature: chart.timeSignature,
    beatsPerBar: chart.beatsPerBar,
    pickup: chart.pickup,
    bars: chart.bars,
    loopBeats: chart.loopBeats,
    chords,
    notes,
    rests: chart.events.filter((e) => e.kind === "rest"),
  };
}
export const WRITING_STUDY = timedPhrase(PHRASE);

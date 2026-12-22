import { describe, expect, it } from "bun:test";
import { noteLabels, writtenPitch } from "../src/engine/notation";
import {
  fingerOptions,
  guitarPosition,
  guitarString,
} from "../src/engine/technique";
import {
  HIGHWAY_SONGS,
  notationValueForBeats,
  songStaffEvents,
} from "../src/renderer/highway-songs";
import {
  type WrittenEvent,
  projectRhythmEvents,
  songRhythmChart,
} from "../src/renderer/rhythm-chart";
import {
  chartBarlineX,
  layoutStaff,
  lyricRows,
  secondaryBeams,
} from "../src/ui/components/staff";
import { FIGURES, PHRASE } from "../src/ui/styleguide-writing";

const meter = { pickup: 0, beatsPerBar: 3, mainPulseOffsets: [0, 1, 2] };
const note = {
  kind: "note",
  id: "a",
  beat: 0,
  duration: 0.5,
  midi: 64,
  string: 5,
  fret: 0,
} as const;
const project = (events: WrittenEvent[]) => projectRhythmEvents(events, meter);

it("links a hammer-on to its original attack across a tied barline", () => {
  const events = project([
    { ...note, beat: 2.5 },
    { ...note, id: "tied", beat: 3, tieFrom: "a" },
    {
      ...note,
      id: "hammer",
      beat: 3.5,
      fret: 3,
      midi: 67,
      gesture: { articulation: "hammer", fromId: "a" },
    },
  ]);
  expect(events.at(-1)?.gestureFrom).toBe("a");
  expect(events[1]?.attack).toBe(false);
});

it("uses only the written string when validating a guitar position", () => {
  const conflicting = { ...note, row: 0, string: 4, fret: 2, midi: 66 };
  expect(() => project([conflicting])).toThrow(/position/i);
});

it("inherits the flat of a tied note with no supplied spelling", () => {
  const flat = { ...note, string: 4, fret: 2, midi: 61 };
  const continuation = { ...flat, id: "b", beat: 0.5, tieFrom: "a" };
  const written = { ...flat, noteName: "Db", octave: 4 };
  expect(project([written, continuation])[1]).toMatchObject({
    spelling: writtenPitch("Db", 4).name,
    attack: false,
  });
  expect(() => project([written, { ...continuation, noteName: "C#" }])).toThrow(
    /tie/i,
  );
});

it("cancels a flat in the static staff and resets at the barline", () => {
  const natural = { kind: "note", pitchClass: 2, octave: 4, value: 4 } as const;
  const flat = { ...natural, pitchClass: 1, spelling: writtenPitch("Db", 4) };
  const layout = layoutStaff([flat, natural, flat, natural], {
    rhythmic: true,
    beatsPerMeasure: 3,
  });
  expect(layout.events.map((event) => event.accidental)).toEqual([
    "♭",
    "♮",
    "♭",
    "",
  ]);
});

describe("Physical position and written pitch", () => {
  it("round trips all six practice rows and a muted/open C chord", () => {
    const chord = [null, 3, 2, 0, 1, 0].map((fret, string) =>
      guitarPosition({ string }, fret),
    );
    expect(chord.map((p) => p.number)).toEqual([6, 5, 4, 3, 2, 1]);
    expect(chord.map((p) => p.midi)).toEqual([null, 48, 52, 55, 60, 64]);
    for (const { row, number, string } of chord)
      expect(guitarString({ row })).toEqual({ row, number, string });
    expect(guitarPosition({ row: 1 }, 5)).toMatchObject({
      number: 2,
      string: 4,
      midi: 64,
    });
    expect(
      guitarPosition({ string: 0 }, 0, [38, 45, 50, 55, 59, 64], 2).midi,
    ).toBe(40);
    for (const row of [-1, 1.5, 6])
      expect(() => guitarString({ row })).toThrow(RangeError);
    expect(() => guitarPosition({ string: 5 }, -1)).toThrow(RangeError);
  });
  it("preserves flats, octave crossings, double accidentals and solfège", () => {
    expect(writtenPitch("B#", 3)).toMatchObject({
      midi: 60,
      step: 27,
      name: "B♯",
    });
    expect(writtenPitch("C♭", 4)).toMatchObject({ midi: 59, step: 28 });
    expect(writtenPitch("F##", 4)).toMatchObject({
      midi: 67,
      step: 31,
      accidental: 2,
    });
    expect(noteLabels(1, 0, undefined, "flat")).toMatchObject({
      letter: "D♭",
      solfege: "Re♭",
    });
    expect(() => writtenPitch("Cb#", 4)).toThrow(RangeError);
    const sharp = {
      ...note,
      midi: 61,
      string: 4,
      fret: 2,
      noteName: "C#",
      octave: 4,
    };
    const flat = {
      ...sharp,
      id: "b",
      beat: 0.5,
      noteName: "Db",
      octave: undefined,
    };
    const [a, b] = project([sharp, flat]);
    expect(a).toMatchObject({
      step: 28,
      accidental: 1,
      inferredSpelling: false,
    });
    expect(b).toMatchObject({
      step: 29,
      accidental: -1,
      inferredSpelling: true,
    });
    expect(project([note])[0]?.inferredSpelling).toBe(true);
  });
  it("puts the same authored flat on the static and scrolling staff", () => {
    const song = HIGHWAY_SONGS[0];
    const first = song.notes[0];
    if (!first) throw new Error("Expected a melody");
    const flatSong = {
      ...song,
      notes: [
        {
          ...first,
          noteName: "Db",
          octave: 4,
          pitchClass: 1,
          midi: 61,
          string: 4,
          fret: 2,
        },
      ],
    };
    expect(layoutStaff(songStaffEvents(flatSong)).events[0]?.step).toBe(29);
    const invalid = { ...song, notes: [{ ...first, pitchClass: 1 }] };
    expect(() => songStaffEvents(invalid)).toThrow(RangeError);
    expect(() => songRhythmChart(invalid)).toThrow(RangeError);
    expect(songRhythmChart(flatSong).events[0]).toMatchObject({
      step: 29,
      spelling: "D♭",
    });
  });
  it("keeps left hand, pick and next-note hints independent", () => {
    expect(fingerOptions(5, 7)).toEqual([1, 2]);
    expect(fingerOptions(5, 3)).toEqual([3, 4]);
    expect(fingerOptions(0, 3)).toEqual([]);
    expect(project([note])[0]?.finger).toBeUndefined();
    expect(
      project([
        { ...note, string: 0, fret: 3, midi: 43, finger: "T", pick: "up" },
      ])[0],
    ).toMatchObject({ finger: "T", strum: "up", stringNumber: 6 });
    expect(() => project([{ ...note, finger: 1 }])).toThrow(RangeError);
    expect(() => project([{ ...note, fret: 1 }])).toThrow(RangeError);
    expect(() => project([{ ...note, noteName: "F", octave: 4 }])).toThrow(
      RangeError,
    );
  });
});

describe("Rhythmic spelling and attacks", () => {
  it("checks the chosen tuning and capo before writing the sounding note", () => {
    const lowE = { ...note, string: 0, midi: 40 };
    const tuning = [38, 45, 50, 55, 59, 64];
    expect(
      projectRhythmEvents([lowE], meter, { tuning, capo: 2 })[0],
    ).toMatchObject({ stringNumber: 6, midi: 40, step: 16 });
    expect(() => projectRhythmEvents([lowE], meter, { tuning })).toThrow(
      RangeError,
    );
    expect(() =>
      projectRhythmEvents([note], { ...meter, mainPulseOffsets: [0, 1, 1] }),
    ).toThrow(RangeError);
  });
  it("regroups 6/8 without moving any attack or changing IDs", () => {
    const sequence = Array.from({ length: 6 }, (_, i) => ({
      ...note,
      id: String(i),
      beat: i / 2,
    }));
    const simple = project(sequence);
    const compound = projectRhythmEvents(sequence, {
      ...meter,
      mainPulseOffsets: [0, 1.5],
    });
    expect(simple.map((e) => e.beam)).toEqual(["0", "0", "2", "2", "4", "4"]);
    expect(compound.map((e) => e.beam)).toEqual(["0", "0", "0", "3", "3", "3"]);
    for (const events of [simple, compound])
      expect(events.map((e) => [e.id, e.beat, e.duration, e.attack])).toEqual(
        sequence.map((e) => [e.id, e.beat, e.duration, true]),
      );
  });
  it("keeps two voices simultaneous and never beams across a rest, gap or pickup", () => {
    const events = project([
      note,
      { ...note, id: "bass", voice: "bass", string: 0, midi: 40 },
      { kind: "rest", id: "space", beat: 0.5, duration: 0.5 },
      { ...note, id: "after", beat: 1 },
      { ...note, id: "later", beat: 2 },
    ]);
    expect(events.map((e) => e.beat)).toEqual([0, 0, 0.5, 1, 2]);
    expect(events.every((e) => !e.beam)).toBe(true);
    const pickup = projectRhythmEvents(
      [note, { ...note, id: "b", beat: 0.5 }],
      { ...meter, pickup: 0.5 },
    );
    expect(pickup.every((e) => !e.beam)).toBe(true);
  });
  it("keeps thirds exact, cancels the flat and ends the beam at beat one", () => {
    const group = PHRASE.events.slice(0, 3);
    expect(group.map((e) => e.beat)).toEqual([0, 1 / 3, 2 / 3]);
    expect(
      group.every(
        (e) =>
          e.duration === 1 / 3 &&
          e.value === 8 &&
          e.beam === "flat" &&
          e.tuplet === "flat",
      ),
    ).toBe(true);
    expect(group[1]?.natural).toBe(true);
    expect(PHRASE.events[3]).toMatchObject({
      beat: 1,
      beam: "first-sixteenth",
    });
    expect(() => project([{ ...note, duration: 1 / 3 }])).toThrow(/triplet/);
    for (const invalid of [0, -1, Number.NaN, 0.2, 1 / 3])
      expect(() => notationValueForBeats(invalid)).toThrow(RangeError);
  });
  it("uses one attack for two written figures across a bar, and reattacks the repeated E", () => {
    const held = PHRASE.events.slice(-4, -1);
    expect(held.map((e) => [e.id, e.beat, e.attack])).toEqual([
      ["hold", 2.5, true],
      ["continue", 3, false],
      ["again", 4, true],
    ]);
    expect(held[1]?.strum).toBeUndefined();
    expect(held[1]?.tieFrom).toBe("hold");
    expect(held.reduce((sum, e) => sum + e.duration, 0)).toBe(2.5);
    const tied = { ...note, id: "b", beat: 0.5, tieFrom: "a" };
    for (const invalid of [
      { ...tied, beat: 1 },
      { ...tied, string: 4, fret: 5 },
      { ...tied, voice: "bass" },
      { ...tied, id: "a" },
      { ...tied, beat: 0.25 },
    ])
      expect(() => project([note, invalid])).toThrow(RangeError);
    expect(() => project([{ ...note, beat: 2.75 }])).toThrow(RangeError);
  });
  it("distinguishes open, stopped, rest, mute and no contact", () => {
    expect(FIGURES.events.map((e) => [e.kind, e.value, e.attack])).toEqual([
      ["note", 8, true],
      ["rest", 8, false],
      ["note", 16, true],
      ["rest", 16, false],
      ["mute", 8, true],
      ["ghost", 8, false],
      ["rest", 4, false],
    ]);
    expect(FIGURES.events.at(-1)?.dotted).toBe(true);
    expect(
      FIGURES.events
        .filter((e) => e.midi)
        .map((e) => [e.midi, e.stringNumber, e.finger]),
    ).toEqual([
      [64, 1, "open"],
      [64, 2, 1],
    ]);
  });
  it("preserves every Mock Loop position and duration", () => {
    for (const song of HIGHWAY_SONGS) {
      const chart = songRhythmChart(song);
      expect(
        chart.events
          .filter((e) => e.attack)
          .map((e) => [
            e.id,
            e.beat,
            e.duration,
            e.string,
            e.fret,
            e.spelling,
            e.attack,
          ]),
      ).toEqual(
        song.notes.map((e) => [
          e.id,
          e.beat,
          e.duration,
          e.string,
          e.fret,
          e.noteName,
          true,
        ]),
      );
    }
  });
});

it("clears accidentals, lyrics and secondary beams without changing attack anchors", () => {
  expect(chartBarlineX(84, PHRASE.events[0])).toBe(60);
  expect(chartBarlineX(84, PHRASE.events[0], 73)).toBe(74);
  expect(chartBarlineX(84, PHRASE.events[2])).toBe(72);
  expect(
    lyricRows(PHRASE.events, 144).map((label) => [label.beat, label.row]),
  ).toEqual([
    [0, 0],
    [1 / 3, 1],
    [2.5, 0],
    [4, 0],
  ]);
  expect(secondaryBeams(PHRASE.events.slice(3, 6), (q) => q * 144)).toEqual([
    { x1: 144, x2: 180 },
  ]);
  expect(secondaryBeams(PHRASE.events.slice(4, 6), (q) => q * 144)).toEqual([
    { x1: 180, x2: 188 },
  ]);
});

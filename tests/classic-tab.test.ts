import { expect, test } from "bun:test";
import { releaseSeconds } from "../src/audio/clean-guitar";
import {
  measureBeat,
  tabArticulations,
  tabBars,
  tabBeams,
  tabChordNames,
  tabColumns,
} from "../src/renderer/classic-tab";
import {
  EM_STUDY,
  GESTURE_STUDY,
  commonGround,
} from "../src/renderer/highway-songs";
import { songRhythmChart } from "../src/renderer/rhythm-chart";

test("Classic TAB announces repeated bars and mid-bar changes once per chord", () => {
  const song = commonGround("Alternating");
  expect(tabChordNames(song).slice(0, 3)).toEqual([
    { beat: 0, name: "Em" },
    { beat: 4, name: "Em" },
    { beat: 8, name: "Am" },
  ]);
  const notes = song.notes.map((n) =>
    n.beat === 2 ? { ...n, chord: "G7" } : n,
  );
  expect(tabChordNames({ ...song, notes }).slice(1, 3)).toEqual([
    { beat: 2, name: "G7" },
    { beat: 3, name: "Em" },
  ]);
  expect(
    tabChordNames({ ...song, notes: notes.map((n) => ({ ...n, chord: "" })) }),
  ).toEqual([]);
});

test("Classic TAB keeps six strings in one time column per chord and preserves rests", () => {
  const { columns } = tabColumns(songRhythmChart(EM_STUDY).events);
  expect(
    columns
      .find((c) => c.beat === 12)
      ?.notes.map((n) => n.string)
      .sort(),
  ).toEqual([0, 1, 2, 3, 4, 5]);
  expect(columns.some((c) => c.rhythm.kind === "rest" && !c.notes.length)).toBe(
    true,
  );
  const notes = columns.flatMap((c) => c.notes);
  expect(
    notes
      .filter((n) => n.attack)
      .map((n) => n.id)
      .sort(),
  ).toEqual(EM_STUDY.notes.map((n) => n.id).sort());
  expect(notes.filter((n) => !n.attack).map((n) => n.tieFrom)).toEqual([
    "ember-65",
  ]);
});
test("dense strokes retain fingerings, beam levels and spacing", () => {
  const { columns, spacing } = tabColumns(
    songRhythmChart(commonGround("Straight sixteenths")).events,
  );
  expect(columns).toHaveLength(512);
  expect(spacing / 4).toBeGreaterThanOrEqual(28);
  const first = columns[0];
  if (!first) throw Error("missing first column");
  expect(tabBeams(first.rhythm, columns[1]?.rhythm)).toBe(2);
  expect(tabBeams(first.rhythm, columns[16]?.rhythm)).toBe(0);
});
test("acoustic releases preserve the pluck and leave the original stop time intact", () => {
  for (const span of [0.02, 0.0625, 0.125, 0.25, 1, 2]) {
    expect(releaseSeconds(span, true)).toBeLessThanOrEqual(0.018);
    expect(releaseSeconds(span, true)).toBeLessThanOrEqual(span / 8);
    expect(releaseSeconds(span, false)).toBe(Math.min(0.065, span / 4));
  }
});

test("mixed meter sessions restart measure positions at the next entry", () => {
  const four = { ...EM_STUDY, bars: 2, loopBeats: 8 };
  const six = { ...four, beatsPerBar: 3, loopBeats: 6 };
  expect(
    tabBars({
      ...four,
      sections: [
        { score: four, startBeat: 0, prefix: "a:" },
        { score: six, startBeat: 8, prefix: "b:" },
      ],
    }).map((b) => b.beat),
  ).toEqual([0, 4, 8, 11]);
});

test("measure lookup uses printed numbers after pickup and playlist offsets", () => {
  const song = { ...EM_STUDY, firstBar: 4, pickup: 1 };
  expect(measureBeat(song, 5, 9)).toBe(10);
  expect(measureBeat(song, 6, 9)).toBe(14);
  for (const invalid of [0, 4, 5.5, 100, Number.NaN])
    expect(measureBeat(song, invalid)).toBeUndefined();
});
test("one physical arrow per strum, including muted strokes, without duplicate text", () => {
  const { strokes, gestures } = tabArticulations(GESTURE_STUDY);
  expect(strokes.slice(0, 3).map((s) => s.arrow)).toEqual(["↑", "↓", "↑"]);
  expect(new Set(strokes.map((s) => s.beat)).size).toBe(strokes.length);
  expect(
    tabColumns(songRhythmChart(GESTURE_STUDY).events)
      .columns.filter((c) => c.rhythm.kind === "mute")
      .every((c) => !c.label),
  ).toBe(true);
  expect(gestures).toHaveLength(10);
  expect(gestures.find((g) => g.kind === "hammer")).toMatchObject({
    inline: true,
    symbol: "H",
    beat: 18,
    end: 18.5,
  });
  expect(
    tabArticulations(EM_STUDY).gestures.find((g) => g.kind === "pull"),
  ).toMatchObject({ inline: false, symbol: "P", beat: 4.5, end: 5 });
});

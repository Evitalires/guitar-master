import { expect, test } from "bun:test";
import { replaceStroke, reviewSong } from "../scripts/song-authoring";
import { pitchOffset, releaseSeconds } from "../src/audio/clean-guitar";
import { expressionGain } from "../src/engine/expression";
import { buildEngraving } from "../src/engraving/engraver";
import { EVALUATION_PROJECTION } from "../src/engraving/temporal";
import { tabArticulations, tabColumns } from "../src/renderer/classic-tab";
import { songRhythmChart } from "../src/renderer/rhythm-chart";
import { compileSong } from "../src/renderer/song-content";
const data = (...tab: unknown[]) => ({
  version: "1.2",
  id: "demo",
  title: "Test",
  root: "C",
  meter: [2, 4],
  bpm: 90,
  bars: [{ rhythm: [6, 6], tab }],
});
const shape = "-----5";
test("nine gestures survive TAB and engraving with a single scheduled source", () => {
  for (const articulation of [
    "hammer",
    "pull",
    "tap",
    "slide",
    "bend",
    "trill",
    "vibrato",
    "harmonic",
    "palm-mute",
  ]) {
    const targetFret = ["vibrato", "harmonic", "palm-mute"].includes(
      articulation,
    )
      ? undefined
      : articulation === "pull"
        ? 3
        : 7;
    const song = compileSong(
      data({ shape, gesture: { articulation, targetFret } }, "rest"),
    );
    expect(song.notes.length).toBe(1);
    expect(tabArticulations(song).gestures[0]).toMatchObject({
      kind: articulation,
      target: targetFret,
    });
    for (const arrivals of [false, true])
      buildEngraving(songRhythmChart(song, undefined, { arrivals }), {
        projection: EVALUATION_PROJECTION,
        staffSpace: 10,
        policy: "full",
      });
    const n = song.notes[0];
    if (!n) throw Error();
    if (targetFret !== undefined)
      expect(pitchOffset(n, 0.65, 0.1)).toBe(targetFret - 5);
    if (articulation === "palm-mute") expect(n.palmMute).toBe(true);
  }
});
test("directed sweeps, independent ends, muted rake and written expression", () => {
  const song = compileSong(
    data(
      {
        shape: "0----0",
        direction: "up",
        accent: true,
        dynamic: "p",
        holds: { "6": 12 },
        releaseMs: 30,
      },
      "rest",
    ),
  );
  expect(song.notes.map((n) => n.strumMs)).toEqual([9, 0]);
  expect(song.notes.map((n) => n.duration)).toEqual([2, 1]);
  expect(tabArticulations(song).strokes[0]?.arrow).toBe("↓");
  expect(tabColumns(songRhythmChart(song).events).columns[0]?.label).toBe(">p");
  expect(expressionGain(song.notes[0] ?? {})).toBeCloseTo(0.69);
  expect(releaseSeconds(1, true, song.notes[0]?.releaseMs)).toBe(0.03);
  expect(releaseSeconds(0.015, true, 120)).toBeCloseTo(0.005);
  const rake = compileSong(
    data("0----0", { shape: "dead", direction: "down" }),
  );
  expect(tabArticulations(rake).strokes.map((s) => s.arrow)).toEqual(["↑"]);
  expect(rake.rakes?.length).toBe(1);
});
test("suggestions are advisory and one linked edit isolates repeated bars", () => {
  const raw = JSON.stringify({
    ...data(shape, "-----7"),
    bars: [...data(shape, "-----7").bars, 1, 2],
  });
  expect(reviewSong(raw, true)[0]).toContain("hammer");
  expect(reviewSong(raw, false)).toEqual([]);
  for (const bar of [1, 2, 3]) {
    const result = compileSong(
      JSON.parse(
        replaceStroke(raw, bar, 2, {
          shape: "-----7",
          gesture: { articulation: "hammer", fromPrevious: true },
        }),
      ),
    );
    expect(tabArticulations(result).gestures.map((g) => g.end)).toEqual([
      2 * bar - 1,
    ]);
  }
});
test("reject incomplete and conflicting instructions, keep v1.1 strict", () => {
  for (const stroke of [
    { shape, gesture: { articulation: "bend", targetFret: 3 } },
    { shape, gesture: { articulation: "tap" } },
    { shape, dynamic: "loud" },
    { shape, releaseMs: 0 },
    { shape: "rest", accent: true },
    { shape, gesture: { articulation: "slide", fromPrevious: true } },
  ])
    expect(() => compileSong(data(stroke, shape))).toThrow();
  expect(() =>
    compileSong({ ...data({ shape, accent: true }, shape), version: "1.1" }),
  ).toThrow();
});

test("a written slide reaches its next attack without repeating the glide", () => {
  const song = compileSong(
    data(shape, {
      shape: "-----9",
      gesture: { articulation: "slide", fromPrevious: true },
    }),
  );
  const [source, end] = song.notes;
  if (!source || !end) throw Error();
  expect(pitchOffset(source, 0.5, 0.3)).toBe(0);
  expect(pitchOffset(source, 1, 0.6)).toBe(4);
  expect(pitchOffset(end, 0.5, 0.3)).toBe(0);
  expect(tabArticulations(song).gestures).toHaveLength(1);
});

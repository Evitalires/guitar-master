import { expect, test } from "bun:test";
import { pitchOffset, samplePosition } from "../src/audio/clean-guitar";
import { buildEngraving } from "../src/engraving/engraver";
import { EVALUATION_PROJECTION } from "../src/engraving/temporal";
import { tabArticulations } from "../src/renderer/classic-tab";
import { songHighwayScene } from "../src/renderer/highway-songs";
import { songRhythmChart } from "../src/renderer/rhythm-chart";
import { compileSong } from "../src/renderer/song-content";
const shape = "-----5";
function score(gesture: unknown, version = "1.3") {
  return compileSong({
    version,
    id: "check",
    title: "Check",
    root: "C",
    meter: [2, 4],
    bpm: 90,
    bars: [{ rhythm: [6, 6], tab: [{ shape, gesture }, "rest"] }],
  });
}
test("timed motion uses the same arrival in sound, tablature and staff", () => {
  for (const articulation of ["slide", "hammer", "tap", "pull"]) {
    const targetFret = articulation === "pull" ? 3 : 7;
    const song = score({
      articulation,
      targetFret,
      arrival: 0.75,
      vibratoAt: 0.8,
      ...(articulation === "slide" ? { start: 0.5 } : {}),
    });
    const n = song.notes[0];
    if (!n) throw Error();
    expect(pitchOffset(n, 0.4, 0.4)).toBe(0);
    expect(pitchOffset(n, 0.75, 0.75)).toBe(targetFret - 5);
    expect(pitchOffset(n, 0.85, 0.85)).not.toBe(targetFret - 5);
    expect(tabArticulations(song).gestures[0]?.end).toBe(0.75);
    const chart = songRhythmChart(song, undefined, { arrivals: true });
    expect(chart.events[1]?.beat).toBe(0.75);
    expect(chart.events[1]?.fret).toBe(targetFret);
    expect(() =>
      buildEngraving(chart, {
        projection: EVALUATION_PROJECTION,
        staffSpace: 10,
        policy: "full",
      }),
    ).not.toThrow();
    expect(() => songHighwayScene(song)).not.toThrow();
    expect(samplePosition(n, 1, 1, 1)).toBeCloseTo(
      samplePosition(n, 1, 0.6, 1) + samplePosition(n, 1, 1, 1, 0.6),
      5,
    );
  }
});
test("bend rise, hold, pre-bend and release are independent of the old default", () => {
  const bend = { articulation: "bend", targetFret: 7 };
  const held = score({ ...bend, start: 0.25, arrival: 0.5 }).notes[0];
  const pre = score({ ...bend, preBend: true, release: 0.75 }).notes[0];
  const old = score(bend, "1.2").notes[0];
  if (!held || !pre || !old) throw Error();
  expect(pitchOffset(held, 0.375, 0.375)).toBe(1);
  expect(pitchOffset(held, 1, 1)).toBe(2);
  expect(pitchOffset(pre, 0, 0)).toBe(2);
  expect(pitchOffset(pre, 0.875, 0.875)).toBe(1);
  expect(pitchOffset(pre, 1, 1)).toBe(0);
  expect(pitchOffset(old, 1, 1)).toBe(0);
  for (const invalid of [
    { arrival: 1 },
    { start: 0.5, arrival: 0.3 },
    { preBend: true, arrival: 0.3 },
    { release: 0.3 },
    { release: 0.8, vibratoAt: 0.9 },
    { harmonicKind: "pinch" },
  ])
    expect(() => score({ ...bend, ...invalid })).toThrow();
  expect(() => score({ ...bend, arrival: 0.3 }, "1.2")).toThrow();
});
test("tremolo expands once and percussion stays unpitched", () => {
  const song = compileSong({
    version: "1.3",
    id: "check",
    title: "Check",
    root: "C",
    meter: [2, 4],
    bpm: 90,
    bars: [
      {
        rhythm: [6, 3, 3],
        tab: [
          { shape, tremolo: 4 },
          { shape: "dead", percussion: "body" },
          { shape: "dead", percussion: "slap" },
        ],
      },
    ],
  });
  expect(song.notes.map((n) => n.beat)).toEqual([0, 0.25, 0.5, 0.75]);
  expect(song.notes.map((n) => n.pick)).toEqual(["down", "up", "down", "up"]);
  expect(song.rakes?.map((r) => r.strum.percussion)).toEqual(["body", "slap"]);
  expect(tabArticulations(song).strokes).toHaveLength(0);
  expect(
    songRhythmChart(song)
      .events.filter((e) => e.kind === "mute")
      .map((e) => e.technique),
  ).toEqual(["Body tap", "Slap"]);
});

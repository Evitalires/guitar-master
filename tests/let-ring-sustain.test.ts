import { expect, test } from "bun:test";
import source from "../src/content/songs/let-ring-68.json";
import { measureBeat, tabArticulations } from "../src/renderer/classic-tab";
import { songRhythmChart } from "../src/renderer/rhythm-chart";
import { compileSong } from "../src/renderer/song-content";

test("Let Ring retains independent releases without retriggering a held string", () => {
  const score = compileSong(source);
  expect(score).toMatchObject({
    bars: 64,
    bpm: 80,
    loopBeats: 192,
    timeSignature: [6, 8],
  });
  expect(score.notes).toHaveLength(1490);
  const times = [...new Set(score.notes.map((n) => n.beat))];
  expect(times).toHaveLength(912);
  const ends = new Map<number, number>();
  const ringing = score.notes.filter((n) => {
    expect(ends.get(n.string) ?? 0).toBeLessThanOrEqual(n.beat + 1e-7);
    ends.set(n.string, n.beat + n.duration);
    return (
      n.beat + n.duration >
      (times.find((t) => t > n.beat + 1e-7) ?? Number.POSITIVE_INFINITY) + 1e-7
    );
  });
  expect(ringing.length).toBeGreaterThanOrEqual(346);
  expect(new Set(ringing.map((n) => n.bar)).size).toBeGreaterThanOrEqual(45);
  expect(
    songRhythmChart(score).events.filter((e) => e.attack && e.kind === "note"),
  ).toHaveLength(score.notes.length);
});

test("bar 50 is a 6/8 measure with picked attacks and no strum arrows", () => {
  const score = compileSong(source);
  expect(measureBeat(score, 50)).toBe(147);
  expect(measureBeat(score, 50, 32)).toBe(179);
  expect(measureBeat(score, 65)).toBeUndefined();
  const cues = tabArticulations(score);
  expect(cues.strokes.some((s) => s.beat >= 147 && s.beat < 150)).toBe(false);
  expect(cues.gestures.find((g) => g.kind === "hammer")).toMatchObject({
    beat: 15,
    end: 15.125,
  });
});

import { expect, test } from "bun:test";
import { performNotes } from "../src/audio/guitar-performance";
import song from "../src/content/songs/let-ring-68.json";
import { compileSong } from "../src/renderer/song-content";
const score = compileSong(song);
const line = Array.from({ length: 5 }, (_, beat) => ({
  beat,
  duration: 1,
  string: 0,
  midi: 40,
  voice: "bass",
}));
test("a sustained line builds and relaxes without moving the clock", () => {
  const played = performNotes(line, 5, "performance");
  expect(played[2]?.performanceGain).toBeGreaterThan(
    played[3]?.performanceGain ?? 0,
  );
  expect(played[3]?.performanceGain).toBeGreaterThan(
    played[4]?.performanceGain ?? 0,
  );
  expect(played[2]?.performanceGain).toBeGreaterThan(
    played[0]?.performanceGain ?? 0,
  );
  expect(played[4]?.pickColor).toBeLessThan(played[0]?.pickColor ?? 0);
  expect(played.map((n) => [n.beat, n.midi, n.directBeats])).toEqual(
    line.map((n) => [n.beat, n.midi, n.duration]),
  );
  expect(played).toEqual(performNotes(line, 5, "performance"));
});
test("a tritone increases tension and its resolution eases pressure", () => {
  function render(midi: number) {
    return performNotes(
      [...line, { beat: 2, duration: 1, midi, string: 3, voice: "upper" }],
      5,
      "performance",
    ).filter((n) => n.string === 0);
  }
  const stable = render(59);
  const tension = render(58);
  expect(tension[2]?.performanceGain).toBeGreaterThan(
    stable[2]?.performanceGain ?? 0,
  );
  expect(tension[3]?.performanceGain).toBeLessThan(
    stable[3]?.performanceGain ?? 0,
  );
});
test("voice rests reset the arc independently and explicit markings override it", () => {
  const marked = line.map((n) => ({ ...n, dynamic: "p" as const }));
  expect(
    performNotes(marked, 5, "performance").every(
      (n) => n.performanceGain === 1,
    ),
  ).toBe(true);
  const split = performNotes(line, 5, "performance", {
    ...score,
    pickup: 0,
    rests: [{ id: "r", beat: 2, duration: 0.5, voice: "bass" }],
  });
  expect(split[2]?.pickColor).toBe(split[0]?.pickColor);
  expect(
    performNotes(line, 5, "natural").every((n) => n.performanceGain === 1),
  ).toBe(true);
});
test("compound meter gives the second dotted quarter its pulse", () => {
  const render = (beat: number) =>
    performNotes(
      [{ beat, midi: 40, duration: 0.5, string: 0 }],
      3,
      "performance",
      { ...score, pickup: 0, timeSignature: [6, 8], beatsPerBar: 3 },
    )[0]?.performanceGain;
  expect(render(1.5)).toBeGreaterThan(render(1) ?? 0);
});

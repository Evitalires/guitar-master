import { expect, test } from "bun:test";
import { performNotes } from "../src/audio/guitar-performance";
import song from "../src/content/songs/let-ring-68.json";
import { compileSong } from "../src/renderer/song-content";

const low = { beat: 0, duration: 0.25, string: 0, fret: 0, midi: 40 };
const high = { ...low, midi: 64, string: 5 };
test("a shared partial rings beyond the pluck until the receiving string is struck", () => {
  const [first] = performNotes([low, { ...high, beat: 0.6 }], 2, "performance");
  expect(first?.directBeats).toBe(0.25);
  const e = first?.responses?.find((r) => r.string === 5);
  expect(e?.hz).toBeCloseTo(329.63, 1);
  expect(e?.beats).toBe(0.6);
  expect(first?.responses?.find((r) => r.string === 4)?.beats).toBe(1);
  expect(first?.duration).toBe(1);
});
test("muting, other fingers, simultaneous strokes and rest boundaries constrain coupling", () => {
  const score = compileSong(song);
  const [rest] = performNotes([low], 2, "performance", {
    ...score,
    rests: [{ id: "rest", beat: 0.4, duration: 1 }],
  });
  expect(rest?.duration).toBe(0.4);
  expect(
    performNotes([{ ...low, palmMute: true }], 2, "performance")[0]?.responses,
  ).toEqual([]);
  expect(
    performNotes([low, high], 2, "performance")[0]?.responses?.some(
      (r) => r.string === 5,
    ),
  ).toBe(false);
  const held = { ...high, fret: 1, midi: 65, duration: 1 };
  expect(
    performNotes(
      [held, { ...low, beat: 0.25 }],
      2,
      "performance",
    )[1]?.responses?.some((r) => r.string === 5),
  ).toBe(false);
  for (const mode of ["precise", "natural"] as const)
    expect(performNotes([low], 2, mode)[0]?.duration).toBe(0.25);
});
test("replucks damp the driver sooner than finger release while the receiver persists", () => {
  const [strike] = performNotes(
    [low, { ...low, beat: 0.125 }],
    2,
    "performance",
  );
  expect(strike?.dampingMs).toBe(9);
  expect(strike?.directBeats).toBe(0.125);
  expect(strike?.duration).toBeGreaterThan(0.125);
  expect(
    performNotes([{ ...low, fret: 1, midi: 41 }], 2, "performance")[0]
      ?.dampingMs,
  ).toBe(32);
});

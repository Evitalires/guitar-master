import { expect, test } from "bun:test";
import { contactGain, pitchOffset } from "../src/audio/clean-guitar";
const base = { beat: 0, duration: 1, midi: 60, fret: 5 };
test("contact follows the written slide window in both directions", () => {
  for (const targetFret of [1, 9]) {
    const note = {
      ...base,
      gesture: {
        articulation: "slide" as const,
        start: 0.2,
        arrival: 0.8,
        targetFret,
      },
    };
    expect(contactGain(note, 0.1, 1)).toBe(0);
    expect(contactGain(note, 0.5, 1)).toBeGreaterThan(0);
    expect(contactGain(note, 0.9, 1)).toBe(0);
    expect(pitchOffset(note, 0.8, 0.8)).toBe(targetFret - 5);
  }
});
test("a linked attack can lead into a slide without repicking on resume", () => {
  const note = {
    ...base,
    gesture: { articulation: "hammer" as const, fromId: "prior" },
    slideToFret: 9,
  };
  expect(contactGain(note, 0, 1)).toBeGreaterThan(0);
  expect(contactGain(note, 0.4, 1)).toBeLessThan(1e-8);
  expect(contactGain(note, 0.8, 1)).toBeGreaterThan(0.01);
  expect(pitchOffset(note, 1, 1)).toBe(4);
});
test("legato contacts honor custom arrival and have independent decay", () => {
  const peaks = new Set<number>();
  for (const articulation of ["hammer", "pull", "tap"] as const) {
    const note = {
      ...base,
      gesture: {
        articulation,
        arrival: 0.3,
        targetFret: articulation === "pull" ? 2 : 8,
      },
    };
    expect(contactGain(note, 0.59, 2)).toBe(0);
    peaks.add(contactGain(note, 0.6, 2));
    expect(contactGain(note, 0.8, 2)).toBeLessThan(0.001);
  }
  expect(peaks.size).toBe(3);
  expect(contactGain({ ...base, palmMute: true }, 0.08, 0.13)).toBeLessThan(
    0.001,
  );
  expect(contactGain(base, 0, 1)).toBe(0);
});

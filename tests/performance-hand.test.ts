import { expect, test } from "bun:test";
import { performNotes, planHand } from "../src/audio/guitar-performance";
import { STANDARD_TUNING } from "../src/engine/instrument";

function note(beat: number, string: number, fret: number, voice?: string) {
  return {
    beat,
    string,
    fret,
    voice,
    midi: (STANDARD_TUNING[string] ?? 40) + fret,
    duration: 1,
  };
}
test("held fingers remain independent and common positions survive chord changes", () => {
  const bass = { ...note(0, 0, 2), duration: 2, finger: 2 };
  const treble = note(0, 4, 2);
  const repeat = note(1, 4, 2);
  const inner = note(1, 3, 2);
  const { fingers } = planHand([bass, treble, inner, repeat], []);
  expect(fingers.get(bass)).toBe(2);
  expect(fingers.get(repeat)).toBe(fingers.get(treble));
  expect(new Set([2, fingers.get(inner), fingers.get(repeat)]).size).toBe(3);
});
test("barre frees the other fingers and explicit thumb is preserved", () => {
  const chord = [1, 3, 3, 2, 1, 1].map((f, i) => note(0, i, f));
  const { fingers } = planHand(chord, []);
  expect(chord.map((n) => fingers.get(n))).toEqual([1, 3, 4, 2, 1, 1]);
  const thumb = { ...note(0, 0, 2), finger: "T" };
  expect(planHand([thumb], []).fingers.get(thumb)).toBe("T");
});
test("separate voices retain their direction through crossings and voice rests", () => {
  const a = note(0, 2, 1, "a");
  const b = note(0, 3, 1, "b");
  const c = note(1, 2, 2, "b");
  const d = note(1, 3, 2, "a");
  const notes = [a, b, c, d];
  const { following } = planHand(notes, []);
  expect(following.get(a)).toBe(d);
  expect(following.get(b)).toBe(c);
  const stopped = planHand(notes, [{ beat: 0.5, voice: "a" }]).following;
  expect(stopped.has(a)).toBe(false);
  expect(stopped.get(b)).toBe(c);
  const played = performNotes(notes, 2, "performance");
  expect(played[0]?.performanceGain).toBeGreaterThan(1.04);
  expect(played[1]?.performanceGain).toBeLessThan(1.04);
  expect(played.map((n) => [n.beat, n.string, n.midi])).toEqual(
    notes.map((n) => [n.beat, n.string, n.midi]),
  );
});
test("unlabelled common tones match once and finger travel controls release", () => {
  const a = note(0, 1, 2);
  const b = note(0, 2, 2);
  const c = note(1, 1, 7);
  const { following } = planHand([a, b, c], []);
  expect(following.get(b)).toBe(c);
  expect(following.has(a)).toBe(false);
  const played = performNotes(
    [
      { ...a, finger: 2 },
      { ...c, finger: 2 },
    ],
    2,
    "performance",
  );
  expect(played[0]?.dampingMs).toBe(43);
  expect(played[0]?.directBeats).toBe(1);
});

test("Performance rotates recorded attacks even for spaced repetitions", () => {
  const notes = [0, 1, 2, 3].map((beat) => note(beat, 0, 0));
  expect(
    performNotes(notes, 4, "performance").map((n) => n.alternatePick),
  ).toEqual([false, true, false, true]);
  expect(performNotes(notes, 4, "natural").every((n) => !n.alternatePick)).toBe(
    true,
  );
});

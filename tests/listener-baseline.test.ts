import { expect, test } from "bun:test";
import { cleanNotes, probe, steelNotes } from "./listener-baseline";

test("all six strings through fret 15 pass the first-attack gate at both rates", () => {
  const cases = cleanNotes();
  expect(cases).toHaveLength(192);
  expect(cases.filter((item) => !item.accepted || item.attacks !== 1)).toEqual(
    [],
  );
});

test("silence and the upper octave alone cannot satisfy low E", () => {
  expect(probe(5, 0, 48000, () => 0).attacks).toBe(0);
  const octave = probe(
    5,
    0,
    48000,
    (t) => 0.1 * Math.sin(2 * Math.PI * 164.814 * t),
  );
  expect(octave.heard).toBe(52);
  expect(octave.accepted).toBe(false);
});

test("preserve each steel sample already recognized at LS.0", async () => {
  const cases = await steelNotes();
  expect(cases).toHaveLength(15);
  // Allow the two documented octave errors to improve independently.
  expect(
    cases.filter((item) => !item.accepted && ![40, 61].includes(item.midi)),
  ).toEqual([]);
});

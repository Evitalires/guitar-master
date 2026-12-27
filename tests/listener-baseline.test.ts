import { expect, test } from "bun:test";
import { cleanNotes, probe, steelNotes } from "./listener-baseline";

for (const rate of [44100, 48000])
  for (let row = 0; row < 6; row++)
    test(`string ${row + 1} through fret 15 passes first-attack gate at ${rate}`, () => {
      const cases = cleanNotes([rate], row);
      expect(cases).toHaveLength(16);
      expect(
        cases.filter((item) => !item.accepted || item.attacks !== 1),
      ).toEqual([]);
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

test("all steel samples including both LS.0 octave errors match on first attack", async () => {
  const cases = await steelNotes();
  expect(cases).toHaveLength(15);
  expect(cases.filter((item) => !item.accepted)).toEqual([]);
});

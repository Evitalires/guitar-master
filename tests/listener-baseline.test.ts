import { expect, test } from "bun:test";
import { capture } from "./capture-diagnostics";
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

for (const rate of [44100, 48000])
  test(`a late bass fundamental preserves the pick time at ${rate}`, () => {
    for (const midi of [40, 45, 47]) {
      const hz = 440 * 2 ** ((midi - 69) / 12);
      for (const onset of [null, 0.055, 0.104]) {
        const { attacks, start } = capture(
          (t) => {
            const a = 2 * Math.PI * hz * t;
            const gain =
              onset === null
                ? 0
                : Math.min(
                    1,
                    Math.max(onset === 0.104 ? 0.075 : 0, (t - onset) * 50),
                  );
            return (
              0.1 *
              (Math.sin(2 * a) + 0.15 * Math.sin(5 * a) + gain * Math.sin(a))
            );
          },
          0.25,
          false,
          rate,
        );
        expect(attacks).toHaveLength(1);
        expect(attacks[0]?.reading?.nearestMidi).toBe(
          onset !== null ? midi : midi + 12,
        );
        expect(attacks[0]?.attackSample).toBe(start + 1);
      }
    }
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

import { expect, test } from "bun:test";
import { bassRecheck } from "../src/engine/practice-input";
import { frequencyToPitchReading, midiToFrequency } from "../src/engine/theory";
import { capture } from "./capture-diagnostics";
import { cleanNotes, probe, steelNotes } from "./listener-baseline";

test("low E fret 5 waits for stable A2 and never assumes the target", () => {
  const frame = (midi: number, i: number) => ({
    type: "analysis" as const,
    attackSample: i === 0 ? 0 : null,
    endFrame: 6144 + i * 1024,
    reading: frequencyToPitchReading(midiToFrequency(midi)),
    frequency: midiToFrequency(midi),
    threshold: 0.0025,
    rms: 0.05,
    clarity: 0.98,
    chroma: null,
  });
  const check = () => bassRecheck(frame(57, 0), 45, 5, 48000);
  expect(bassRecheck(frame(57, 0), 45, 2, 48000)).toBeUndefined();
  for (const midi of [45, 46]) {
    const next = check();
    expect([1, 2, 3].map((i) => next?.(frame(midi, i)))).toEqual([
      "wait",
      "wait",
      "settled",
    ]);
  }
  for (const invalid of [
    frame(45, 2),
    { ...frame(45, 1), attackSample: 6500 },
    { ...frame(45, 1), rms: 0 },
    { ...frame(45, 1), rms: 0.15 },
  ]) {
    expect(check()?.(invalid)).toBe("original");
  }
  const octave = check();
  for (let i = 1; i <= 6; i++) expect(octave?.(frame(57, i))).toBe("wait");
  expect(octave?.(frame(57, 7))).toBe("original");
});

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

import { expect, test } from "bun:test";
import { bassEvidence, reliablePitch } from "../src/engine/practice-input";
import { frequencyToPitchReading, midiToFrequency } from "../src/engine/theory";
import { supportedBass } from "../src/workers/capture";
import { capture } from "./capture-diagnostics";
import g2 from "./listener6-g2.json";

test("G2 first attacks: accept only evidence with a measured fundamental and odd partials", () => {
  expect(
    g2[3]?.peaks.some(
      ([pitch, strength]) => pitch === 60 && (strength ?? 0) >= 0.35,
    ),
  ).toBe(true);
  const matched = g2.map((frame) => {
    const reading = frequencyToPitchReading(frame.frequency);
    if (!reading) throw Error("Invalid report");
    const peaks = frame.peaks.map(([midi, strength]) => ({
      midi: midi ?? -1,
      strength: strength ?? 0,
    }));
    const bassCandidate = supportedBass(reading.nearestMidi, peaks);
    const raw = { ...frame, reading, bassCandidate };
    expect(bassEvidence(raw, 5, 44)).toBeUndefined();
    expect(bassEvidence(raw, 5, 42)).toBeUndefined();
    expect(bassEvidence({ ...raw, clarity: 0.8 }, 5, 43)).toBeUndefined();
    return bassEvidence(raw, 5, 43)?.reading.nearestMidi ?? null;
  });
  // Pass four has a competing C4 above the veto level. Pass five lacks G2.
  expect(matched).toEqual([null, 43, 43, null, null, 43, 43]);
});
test("fourth harmonic evidence generalizes across the bass range, rejects missing and competing peaks", () => {
  for (let bass = 40; bass <= 55; bass++) {
    const peaks = [1, 2, 4, 7, 9, 11].map((n) => ({
      midi: bass + Math.round(12 * Math.log2(n)),
      strength: n === 4 ? 1 : n === 2 ? 0.6 : 0.14,
    }));
    expect(supportedBass(bass + 12, peaks)).toBe(bass);
    for (const drop of peaks)
      expect(
        supportedBass(
          bass + 12,
          peaks.filter((p) => p !== drop),
        ),
      ).toBeUndefined();
    expect(
      supportedBass(bass + 12, [...peaks, { midi: bass + 1, strength: 0.8 }]),
    ).toBeUndefined();
  }
});
test("independent PCM labels across tone color, gain, pitch drift, rates and noise", () => {
  for (const rate of [44100, 48000]) {
    for (const midi of [40, 43, 45, 49, 50, 55, 59, 60, 64, 67, 70, 76, 79]) {
      for (const [level, detune, h2, h3] of [
        [0.04, -20, 0.2, 0.4],
        [0.14, 22, 0.8, 0.15],
        [0.08, 0, 0.1, 0.05],
      ] as const) {
        let seed = 37;
        const f = midiToFrequency(midi) * 2 ** (detune / 1200);
        const frame = capture(
          (t) => {
            seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
            const p = 2 * Math.PI * f * t;
            return (
              level *
                Math.exp(-t * 3) *
                (Math.sin(p) + h2 * Math.sin(2 * p) + h3 * Math.sin(3 * p)) +
              0.001 * (seed / 2 ** 32 - 0.5)
            );
          },
          0.24,
          false,
          rate,
        ).attacks[0];
        if (!frame) throw Error(`missed attack ${midi}`);
        expect(reliablePitch(frame)).toBe(midi);
        expect(bassEvidence(frame, 5, midi - 12)).toBeUndefined();
      }
    }
  }
});

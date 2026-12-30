import { expect, test } from "bun:test";
import {
  bassEvidence,
  noteEvidence,
  sustainedRevision,
} from "../src/engine/practice-input";
import { frequencyToPitchReading, midiToFrequency } from "../src/engine/theory";
import {
  type DspAnalysisMessage,
  octaveSupport,
  supportedBass,
} from "../src/workers/capture";
import { capture } from "./capture-diagnostics";
import evidence from "./listener9-evidence.json";

// The export has attack readings and aggregate sustain statistics, not
// consecutive PCM. Reconstruct the envelope explicitly for this control.
test("open B weak pickup can settle once in pitch-only mode", () => {
  const b = evidence.b;
  const a: DspAnalysisMessage = {
    type: "analysis",
    attackSample: 0,
    endFrame: b.age,
    threshold: b.threshold,
    rms: b.rms,
    frequency: b.frequency,
    reading: frequencyToPitchReading(b.frequency),
    clarity: b.clarity,
    chroma: null,
  };
  const follow = (i: number, midi = 59) => {
    const frequency = midiToFrequency(midi) * 2 ** (b.meanCents / 1200);
    return {
      ...a,
      attackSample: null,
      endFrame: a.endFrame + 1024 * i,
      rms: b.peak,
      frequency,
      reading: frequencyToPitchReading(frequency),
    };
  };
  expect(a.reading?.nearestMidi).toBe(58);
  const next = sustainedRevision(a, 59, 48000);
  expect([1, 2, 3, 4, 5].map((i) => next(follow(i)))).toEqual([
    "wait",
    "wait",
    "wait",
    "wait",
    "confirmed",
  ]);
  expect(sustainedRevision(a, 59)(follow(1))).toBe("stop");
  expect(
    sustainedRevision(a, 59, 48000)({ ...follow(1), attackSample: 2049 }),
  ).toBe("stop");
  expect(sustainedRevision(a, 59, 48000)(follow(2))).toBe("stop");
  expect(sustainedRevision(a, 59, 48000)({ ...follow(1), rms: 1 })).toBe(
    "stop",
  );
  const wrong = sustainedRevision(a, 59, 48000);
  for (let i = 1; i <= b.expectedFrames; i++)
    expect(wrong(follow(i, 58))).toBe("wait");
});
test("Listener 9 A3 spectrum raises doubt without crediting A2 or lowering isolated octaves", () => {
  const { a } = evidence;
  const reading = frequencyToPitchReading(a.frequency);
  const upper = reading?.nearestMidi;
  if (!upper) throw Error("Missing attack");
  expect(upper).toBe(57);
  expect(octaveSupport(upper, a.peaks, true)).toBeGreaterThan(0);
  expect(octaveSupport(upper, a.peaks)).toBe(0);
  expect(
    octaveSupport(
      upper,
      a.peaks.filter((p) => p.midi === upper),
      true,
    ),
  ).toBe(0);
  const signal = {
    ...a,
    reading,
    bassAmbiguity: 45,
    bassCandidate: supportedBass(upper, a.peaks),
  };
  expect(noteEvidence(signal, 45)?.octaveUnclear).toBe(true);
  expect(bassEvidence(signal, 4, 45)).toBeUndefined();
});
test("a rise inside the final refractory block preserves the strum, a later pluck interrupts it", () => {
  const { rate, interruptedAfter } = evidence.em;
  const check = (rise: number) =>
    capture(
      (t) =>
        (Math.round(t * rate) < rise ? 0.025 : 0.15) *
        Math.cos(2 * Math.PI * 110 * t),
      0.5,
      false,
      rate,
      true,
    );
  const early = check(interruptedAfter - 1024);
  expect(early.attacks).toHaveLength(1);
  expect(early.messages.some((f) => f.sustain?.onset === early.start)).toBe(
    true,
  );
  const later = check(interruptedAfter - 592);
  expect(later.attacks).toHaveLength(2);
  expect(
    later.messages.some((f) => f.sustainInterrupted?.onset === later.start),
  ).toBe(true);
});

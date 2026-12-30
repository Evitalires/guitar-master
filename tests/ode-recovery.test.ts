import { expect, test } from "bun:test";
import { LatencyProbe, chirp, probeFrames } from "../src/audio/latency";
import { evaluateTimingFeedback } from "../src/engine/grading";
import { loopPickup, practiceTarget } from "../src/ui/practice";
import {
  CaptureAnalyzer,
  type DspAnalysisMessage,
} from "../src/workers/capture";
import { recordedOde } from "./ode-fixture";

const notes = recordedOde.notes;
test("report 7: early opening E4 belongs to the new loop with its original offset", () => {
  for (const ms of [-24.937, -101.062, -12.167]) {
    const pickup = loopPickup(notes, 0, 16, 16 + ms / 750, 64);
    if (!pickup) throw Error("Expected E4 pickup");
    expect(pickup.index).toBe(0);
    expect(pickup.beat * 750).toBeCloseTo(ms, 5);
    expect(evaluateTimingFeedback(pickup.beat * 750)).toBe(
      ms < -100 ? "A bit early" : "Perfect!",
    );
    expect(
      practiceTarget(
        notes,
        0,
        16,
        0.98,
        new Map([[0, 12000 + ms]]),
        12735,
        64,
        750,
      ),
    ).toBe(1);
  }
});

test("only a reliable nearby opening pitch can cross a loop boundary", () => {
  expect(loopPickup(notes, 0, 16, 15.9, 62)).toBeUndefined();
  expect(loopPickup(notes, 0, 16, 15.9, undefined)).toBeUndefined();
  expect(loopPickup(notes, 0, 16, 15.5, 64)).toBeUndefined();
  expect(loopPickup(notes, 0, 16, 16, 64)).toBeUndefined();
  expect(loopPickup(notes, 2, 8, 7.9, 65)?.index).toBe(2);
  expect(loopPickup(notes, 1.5, 8, 7.9, 65)).toBeUndefined();
  const repeated = [
    { beat: 0, midi: 64 },
    { beat: 3.75, midi: 64 },
  ];
  expect(loopPickup(repeated, 0, 4, 3.8, 64)).toBeUndefined();
  expect(loopPickup(repeated, 0, 4, 3.96, 64)?.index).toBe(0);
});
test("a reliable opening pitch within tolerance survives the count-in boundary", () => {
  const at = (ms: number, midi?: number) =>
    practiceTarget(notes, 0, 16, ms / 750, new Map(), 3000 + ms, midi, 750);
  expect(at(-5, 64)).toBe(0);
  expect(at(-100, 64)).toBe(0);
  expect(at(-101, 64)).toBe(-1);
  expect(at(-5, 65)).toBe(-1);
  expect(at(-5)).toBe(-1);
});
test("Ode report 3: recover next D4 and E4 despite unresolved prior notes", () => {
  const hits = new Map<number, number>();
  for (const [ms, midi, wanted] of [
    [8200.563, 62, 7],
    [11216, 64, 11],
  ] as const) {
    const beat = (ms - 3000) / 750;
    expect(practiceTarget(notes, 0, 16, beat, hits, ms)).toBe(wanted - 1);
    expect(practiceTarget(notes, 0, 16, beat, hits, ms, midi)).toBe(wanted);
  }
  expect(practiceTarget(notes, 0, 16, 0.965, hits, 3723, 64)).toBe(1);
  expect(practiceTarget(notes, 0, 16, 6.93, hits, 8200, 64)).toBe(6);
  expect(practiceTarget(notes, 0, 7, 6.93, hits, 8200, 62)).toBe(6);
  expect(practiceTarget(notes, 0, 16, 6.5, hits, 7875, 62)).toBe(6);
  hits.set(0, 3660);
  expect(practiceTarget(notes, 0, 16, 1.02, hits, 3765, 64)).toBe(-1);
  expect(practiceTarget(notes, 0, 16, 1.1, hits, 3825, 64)).toBe(1);
  expect(practiceTarget(notes, 0, 16, 0.3, hits, 3780, 64)).toBe(-1);
});

test("first report: an unclear high E can settle without moving the attack", () => {
  const rate = 48000;
  const onset = 100 * 1024;
  const a = new CaptureAnalyzer(rate, false);
  let seed = 42;
  const data = Float32Array.from({ length: onset + rate }, (_, i) => {
    if (i < onset) return 0;
    seed = (1664525 * seed + 1013904223) >>> 0;
    const t = (i - onset) / rate;
    return (
      0.018 * Math.cos(t * 2 * Math.PI * 329.63) +
      (i >= onset + 8 && t < 0.045 ? 0.035 * (seed / 4294967296 - 0.5) : 0)
    );
  });
  const attacks: DspAnalysisMessage[] = [];
  a.push(data, 0, (d) => {
    if (d.attackSample !== null) attacks.push(d);
  });
  expect(attacks).toHaveLength(1);
  expect(attacks[0]?.reading?.nearestMidi).toBe(64);
  expect(attacks[0]?.clarity).toBeGreaterThanOrEqual(0.9);
  expect(attacks[0]?.attackSample).toBe(onset);
  expect(attacks[0]?.endFrame).toBeGreaterThan(onset + 2048);
});

function measure(rate: number, delays: number[]) {
  const start = 4051;
  const probe = new LatencyProbe(rate, start);
  const audio = new Float32Array(rate * 4);
  const wave = chirp(rate);
  probeFrames(start, rate).forEach((frame, i) => {
    const delay = delays[i];
    if (delay === undefined) return;
    const at = frame + Math.round((delay * rate) / 1000);
    for (const [j, v] of wave.entries()) audio[at + j] = -v * 0.25;
  });
  for (let i = 0; i < audio.length; i += 1024) {
    const result = probe.push(audio.subarray(i, i + 1024), i);
    if (result !== undefined) return result;
  }
}
test("measure the median of three acoustic returns, rejecting gaps, silence and unstable paths", () => {
  expect(measure(48000, [82, 80, 81])).toBe(81);
  expect(measure(44100, [36, 36, 36])).toBe(36);
  expect(measure(48000, [970, 969, 971])).toBe(970);
  expect(measure(48000, [33, 80, 33])).toBeNull();
  expect(measure(48000, [])).toBeNull();
  expect(
    new LatencyProbe(48000, 10).push(new Float32Array(4096), 20),
  ).toBeNull();
});

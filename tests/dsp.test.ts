import { describe, expect, it } from "bun:test";
import {
  AudioRingBuffer,
  createAudioRingBuffer,
} from "../src/audio/ring-buffer";
import { isChordChromaMatch } from "../src/engine/grading";
import {
  computeChromaFft,
  computeRms,
  detectPitchMpm,
} from "../src/workers/dsp-core";

function synthSine(
  frequencies: readonly number[],
  sampleRate: number,
  length: number,
  amplitude = 0.3,
): Float32Array {
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    let sum = 0;
    for (const f of frequencies) {
      sum += Math.sin((2 * Math.PI * f * i) / sampleRate);
    }
    out[i] = (sum / frequencies.length) * amplitude;
  }
  return out;
}

describe("AudioRingBuffer", () => {
  it("pushes and pops samples across wrap-around", () => {
    const sab = createAudioRingBuffer(1024);
    const ring = new AudioRingBuffer(sab);
    const chunkA = new Float32Array(700).fill(0.5);
    const chunkB = new Float32Array(600).fill(-0.25);

    expect(ring.push(chunkA)).toBe(700);
    expect(ring.availableRead()).toBe(700);

    const outA = new Float32Array(500);
    expect(ring.pop(outA)).toBe(500);
    expect(outA[0]).toBeCloseTo(0.5, 5);
    expect(ring.availableRead()).toBe(200);

    expect(ring.push(chunkB)).toBe(600);
    expect(ring.availableRead()).toBe(800);

    const outB = new Float32Array(800);
    expect(ring.pop(outB)).toBe(800);
    expect(outB[199]).toBeCloseTo(0.5, 5);
    expect(outB[200]).toBeCloseTo(-0.25, 5);
    expect(ring.availableRead()).toBe(0);
  });
});

describe("DSP core (MPM & FFT Chroma)", () => {
  const sr = 48_000;

  it("computes RMS of silence and sine wave", () => {
    expect(computeRms(new Float32Array(512))).toBe(0);
    const sine = synthSine([440], sr, 2048, 0.5);
    expect(computeRms(sine)).toBeCloseTo(0.5 / Math.SQRT2, 2);
  });

  it("detects monophonic guitar frequencies via MPM", () => {
    const lowE = synthSine([82.4069], sr, 2048);
    const a2 = synthSine([110], sr, 2048);
    const highE = synthSine([329.6276], sr, 2048);

    const resLowE = detectPitchMpm(lowE, sr);
    const resA2 = detectPitchMpm(a2, sr);
    const resHighE = detectPitchMpm(highE, sr);

    expect(resLowE).not.toBeNull();
    expect(resLowE?.frequency ?? 0).toBeCloseTo(82.41, 0);
    expect(resA2?.frequency ?? 0).toBeCloseTo(110, 0);
    expect(resHighE?.frequency ?? 0).toBeCloseTo(329.63, 0);
  });

  it("returns null for silence in MPM", () => {
    expect(detectPitchMpm(new Float32Array(2048), sr)).toBeNull();
  });

  it("extracts 12-bin chromagram matching C major triad and rejecting C minor", () => {
    // C4 (261.63 Hz), E4 (329.63 Hz), G4 (392.00 Hz)
    const cMajor = synthSine([261.63, 329.63, 392.0], sr, 4096);
    const chroma = computeChromaFft(cMajor, sr);

    expect(isChordChromaMatch(chroma, [0, 4, 7])).toBe(true);
    expect(isChordChromaMatch(chroma, [0, 3, 7])).toBe(false);
  });
});

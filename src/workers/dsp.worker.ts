import { AudioRingBuffer } from "../audio/ring-buffer";
import { frequencyToPitchReading } from "../engine/theory";
import type { PitchReading } from "../engine/types";
import { computeChromaFft, computeRms, detectPitchMpm } from "./dsp-core";

export type DspWorkerInMessage =
  | {
      type: "init";
      sampleRate: number;
      sab: SharedArrayBuffer | null;
      polyphonic: boolean;
    }
  | { type: "set-mode"; polyphonic: boolean }
  | { type: "samples"; samples: Float32Array }
  | { type: "stop" };

export interface DspAnalysisMessage {
  type: "analysis";
  rms: number;
  frequency: number | null;
  clarity: number;
  reading: PitchReading | null;
  chroma: number[] | null;
  timestamp: number;
}

const WINDOW_SIZE = 4096;
const MPM_SLICE_SIZE = 2048;

let sampleRate = 48000;
let polyphonic = false;
let ring: AudioRingBuffer | null = null;
let pollTimer: ReturnType<typeof setInterval> | null = null;

const rollingWindow = new Float32Array(WINDOW_SIZE);
const scratchRead = new Float32Array(2048);
let tickCount = 0;

function appendToRollingWindow(chunk: Float32Array): void {
  const len = Math.min(chunk.length, WINDOW_SIZE);
  rollingWindow.copyWithin(0, len);
  rollingWindow.set(chunk.subarray(chunk.length - len), WINDOW_SIZE - len);
}

function runAnalysis(): void {
  tickCount++;
  const rms = computeRms(
    rollingWindow.subarray(WINDOW_SIZE - MPM_SLICE_SIZE, WINDOW_SIZE),
  );
  const mpm = detectPitchMpm(
    rollingWindow.subarray(WINDOW_SIZE - MPM_SLICE_SIZE, WINDOW_SIZE),
    sampleRate,
  );
  const reading = mpm ? frequencyToPitchReading(mpm.frequency) : null;
  const chroma =
    polyphonic && tickCount % 2 === 0
      ? computeChromaFft(rollingWindow, sampleRate)
      : null;

  const message: DspAnalysisMessage = {
    type: "analysis",
    rms,
    frequency: mpm?.frequency ?? null,
    clarity: mpm?.clarity ?? 0,
    reading,
    chroma,
    timestamp: performance.now(),
  };

  self.postMessage(message);
}

function drainRingAndAnalyze(): void {
  if (!ring) return;
  let totalRead = 0;
  while (ring.availableRead() >= 128 && totalRead < WINDOW_SIZE) {
    const read = ring.pop(scratchRead);
    if (read <= 0) break;
    appendToRollingWindow(scratchRead.subarray(0, read));
    totalRead += read;
  }
  if (totalRead > 0) {
    runAnalysis();
  }
}

self.onmessage = (event: MessageEvent<DspWorkerInMessage>) => {
  const msg = event.data;
  if (msg.type === "init") {
    sampleRate = msg.sampleRate;
    polyphonic = msg.polyphonic;
    ring = msg.sab ? new AudioRingBuffer(msg.sab) : null;
    if (pollTimer !== null) {
      clearInterval(pollTimer);
    }
    if (ring) {
      pollTimer = setInterval(drainRingAndAnalyze, 25);
    }
  } else if (msg.type === "set-mode") {
    polyphonic = msg.polyphonic;
  } else if (msg.type === "samples") {
    appendToRollingWindow(msg.samples);
    if (tickCount % 8 === 0 || msg.samples.length >= 512) {
      runAnalysis();
    } else {
      tickCount++;
    }
  } else if (msg.type === "stop") {
    if (pollTimer !== null) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
    ring = null;
  }
};

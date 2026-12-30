import { confidentMatch, inputTime } from "../src/engine/practice-input";
import { createChordEvent } from "../src/engine/theory";
import {
  CaptureAnalyzer,
  type DspAnalysisMessage,
} from "../src/workers/capture";

const RATE = 48000;
const STEP = 1024;
const midiHz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const tone = (midi: number, t: number) =>
  Math.sin(2 * Math.PI * midiHz(midi) * t);
type Signal = (t: number) => number;

/** Sample zero, 2 s calibration rounded up to a block, two quiet blocks to rearm. */
export function capture(
  signal: Signal,
  seconds: number,
  polyphonic: boolean,
  rate = RATE,
  study = false,
) {
  const analyzer = new CaptureAnalyzer(rate, polyphonic);
  if (study) analyzer.setStudy(true);
  const start = (Math.ceil((rate * 2) / STEP) + 2) * STEP;
  const messages: DspAnalysisMessage[] = [];
  analyzer.push(new Float32Array(start), 0, () => {});
  const samples = Float32Array.from(
    { length: Math.ceil(seconds * rate) },
    (_, i) => signal(i / rate),
  );
  analyzer.push(samples, start, (m) => messages.push(m));
  return {
    start,
    messages,
    attacks: messages.filter((m) => m.attackSample !== null),
  };
}

export function chordReport() {
  const em = createChordEvent(4, "m", 0);
  const cases: Record<string, number[]> = {
    open: [40, 47, 52, 55, 59, 64],
    inversion: [43, 47, 52, 55, 59, 64],
    partial: [52, 55, 59],
    absent: [40, 47, 52, 59],
    dominant: [40],
    noise: [],
    clipped: [],
  };
  let seed = 42;
  const rows = [];
  for (const [name, notes] of Object.entries(cases)) {
    const signal: Signal =
      name === "noise"
        ? () => {
            seed = (1664525 * seed + 1013904223) >>> 0;
            return 0.18 * (seed / 2 ** 32 - 0.5);
          }
        : name === "clipped"
          ? (t) => Math.sign(tone(40, t))
          : (t) => notes.reduce((x, m) => x + 0.1 * tone(m, t), 0);
    for (const rate of [44100, 48000, 96000]) {
      const { attacks } = capture(signal, 0.25, true, rate);
      const chroma = attacks.filter((a) => a.chroma !== null);
      const accepted = attacks.filter((a) => confidentMatch(em, a)).length;
      rows.push({
        name,
        rate,
        targets: 1,
        attacks: attacks.length,
        chromas: chroma.length,
        accepted,
        abstained: 1 - accepted,
      });
    }
  }
  return rows;
}

type Passage = "connected" | "picked" | "sustain" | "vibrato" | "slide";
export function legatoReport() {
  const rows = [];
  for (const name of [
    "connected",
    "picked",
    "sustain",
    "vibrato",
    "slide",
  ] as Passage[]) {
    // Ember at quarter 80. Keep phase continuous, including both pitch changes.
    const expected =
      name === "connected" || name === "picked" ? [0, 375, 750] : [0];
    const physical = name === "picked" ? expected : [0];
    let phase = 0;
    const { start, messages, attacks } = capture(
      (t) => {
        const midi =
          name === "vibrato"
            ? 40 + 0.32 * Math.sin(2 * Math.PI * 5.6 * t)
            : name === "slide"
              ? 40 + 3 * Math.min(1, Math.max(0, (t - 0.3) / 0.5))
              : expected.length > 1 && t >= 0.375 && t < 0.75
                ? 43
                : 40;
        phase += (2 * Math.PI * midiHz(midi)) / RATE;
        return name === "picked" &&
          ((t > 0.29 && t < 0.375) || (t > 0.665 && t < 0.75))
          ? 0
          : 0.16 * Math.sin(phase);
      },
      1.5,
      false,
    );
    const detected = attacks.map(
      (m) =>
        Math.round(((((m.attackSample ?? 0) - start) * 1000) / RATE) * 100) /
        100,
    );
    const changes: { midi: number; ms: number }[] = [];
    let last: number | undefined;
    let run = 0;
    for (const m of messages) {
      const midi =
        m.clarity >= 0.9 && m.reading && Math.abs(m.reading.cents) <= 35
          ? m.reading.nearestMidi
          : undefined;
      run = midi === last ? run + 1 : 1;
      last = midi;
      if (midi !== undefined && run === 3 && changes.at(-1)?.midi !== midi)
        changes.push({
          midi,
          ms: Math.round(((m.endFrame - start) * 1000) / RATE),
        });
    }
    rows.push({
      name,
      physical,
      expected,
      detected,
      changes,
      missed: expected.filter(
        (t) => !detected.some((ms) => Math.abs(ms - t) < 20),
      ).length,
      extraOnsets: detected.filter(
        (ms) => !physical.some((t) => Math.abs(ms - t) < 20),
      ).length,
    });
  }
  return rows;
}

export function routeReport() {
  const rows = [];
  for (const name of [
    "silence",
    "guitar",
    "click",
    "drums",
    "guide",
    "mixed",
    "mutedLap",
  ]) {
    const backing = name !== "silence" && name !== "guitar";
    const guitar = name === "guitar" || name === "mixed" || name === "mutedLap";
    const targets = guitar ? 4 : 0;
    const offset = 0.02;
    const { start, attacks } = capture(
      (t) => {
        if (t < offset) return 0;
        const q = (t - offset) % 0.5;
        if (q >= 0.24) return 0;
        const guide =
          name === "guide" || name === "mixed" ? 0.1 * tone(55, q) : 0;
        const tick =
          name === "click" || name === "mixed"
            ? 0.2 * Math.sin(2 * Math.PI * 1200 * q) * Math.exp(-q * 25)
            : 0;
        const drum =
          name === "drums" || name === "mixed"
            ? 0.2 * Math.sin(2 * Math.PI * 90 * q) * Math.exp(-q * 16)
            : 0;
        return (guitar ? 0.13 * tone(64, q) : 0) + tick + drum + guide;
      },
      2,
      false,
    );
    const signedMs: number[] = [];
    let accepted = 0;
    for (const m of attacks) {
      if (m.attackSample === null) continue;
      const snapshot = {
        attackSample: m.attackSample - start,
        deliveredMs: ((m.endFrame - start) * 1000) / RATE,
      };
      const at = inputTime(snapshot, RATE, 20, false, 0, -1, backing);
      if (at !== null) {
        signedMs.push(Number((at - Math.round(at / 500) * 500).toFixed(3)));
        if (
          m.reading?.nearestMidi === 64 &&
          m.clarity >= 0.9 &&
          Math.abs(m.reading.cents) <= 35
        )
          accepted++;
      }
    }
    rows.push({
      name,
      targets,
      detected: attacks.length,
      falseBeforeMask: guitar ? 0 : attacks.length,
      missedBeforeMask: Math.max(0, targets - attacks.length),
      excluded: attacks.length - signedMs.length,
      accepted,
      signedMs,
    });
  }
  return rows;
}

if (import.meta.main)
  console.log(
    JSON.stringify(
      { chords: chordReport(), legato: legatoReport(), routes: routeReport() },
      null,
      2,
    ),
  );

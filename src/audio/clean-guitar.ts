import { GESTURE_MIDPOINT } from "../engine/technique";
import type { InstrumentId } from "./instrument-library";
import type { GuitarAttack } from "./lab-backing";

// FreePats Electric Guitar FSBS clean, bridge small, 2026-08-07. CC0 1.0.
// https://github.com/freepats/electric-guitar-FSBS-clean/tree/192cf0d9bf2c4ba6ead8e3524ba3f78818e4fe91
// Original files and dedication in freepats/. Key centers from the SFZ.
export const BRIDGE_SAMPLES = [
  [41, "F2_s1_01"],
  [45, "A2_s2_01"],
  [48, "C3_s2_02"],
  [52, "E3_s3_01"],
  [55, "G3_s4_01"],
  [59, "B3_s5_01"],
  [64, "E4_s6_01"],
  [67, "G4_s6_01"],
  [71, "B4_s6_01"],
] as const;

export type BridgeBank = ReadonlyMap<number, AudioBuffer>;

export async function loadBridge(
  context: BaseAudioContext,
  previous?: BridgeBank,
): Promise<BridgeBank> {
  return loadSampleBank(
    context,
    BRIDGE_SAMPLES.map(([midi, file]) => [
      midi,
      new URL(`./freepats/${file}.flac`, import.meta.url),
    ]),
    previous,
  );
}

export async function loadSampleBank(
  context: BaseAudioContext,
  samples: readonly (readonly [number, URL])[],
  previous?: BridgeBank,
): Promise<BridgeBank> {
  const bank = new Map(previous);
  await Promise.allSettled(
    samples.map(async ([midi, url]) => {
      if (bank.has(midi)) return;
      const response = await fetch(url);
      if (!response.ok) return;
      const buffer = await context.decodeAudioData(
        await response.arrayBuffer(),
      );
      // Equalize peak headroom for up to six simultaneous strings.
      let peak = 0;
      for (let n = 0; n < buffer.numberOfChannels; n++) {
        for (const v of buffer.getChannelData(n))
          peak = Math.max(peak, Math.abs(v));
      }
      if (!peak) return;
      for (let n = 0; n < buffer.numberOfChannels; n++) {
        const channel = buffer.getChannelData(n);
        for (let i = 0; i < channel.length; i++)
          channel[i] = (channel[i] ?? 0) / peak;
      }
      bank.set(midi, buffer);
    }),
  );
  return bank;
}

export function nearestSampleRoot(
  midi: number,
  roots: Iterable<number>,
): number | undefined {
  let root: number | undefined;
  for (const key of roots) {
    if (
      root === undefined ||
      Math.abs(midi - key) < Math.abs(midi - root) ||
      (Math.abs(midi - key) === Math.abs(midi - root) && key < root)
    )
      root = key;
  }
  return root;
}

/** Integrate the detuned playback rate to recover the source sample position. */
export function samplePosition(
  note: GuitarAttack,
  rate: number,
  elapsed: number,
  duration: number,
  from = 0,
) {
  if (elapsed <= from) return 0;
  if (!note.gesture) return (elapsed - from) * rate;
  const steps = Math.ceil((elapsed - from) * 150);
  const dt = (elapsed - from) / steps;
  let position = 0;
  for (let i = 0; i < steps; i++) {
    const time = from + (i + 0.5) * dt;
    position +=
      rate * 2 ** (pitchOffset(note, time / duration, time) / 12) * dt;
  }
  return position;
}

type Sounding = GuitarAttack & {
  durationMs: number;
  elapsedMs: number;
  carry: boolean;
};

/** In semitones from the written note. Seeking preserves the gesture phase. */
export function pitchOffset(
  note: GuitarAttack,
  phase: number,
  seconds: number,
) {
  const target =
    (note.gesture?.targetFret ?? note.fret ?? 0) - (note.fret ?? 0);
  switch (note.gesture?.articulation) {
    case "slide":
      return target * Math.max(0, Math.min(1, (phase - 0.23) / 0.37));
    case "bend":
      return (
        target *
        Math.max(0, Math.min(1, (phase - 0.14) / 0.31, (0.95 - phase) / 0.24))
      );
    case "vibrato":
      return (
        Math.min(1, seconds * 6) * 0.32 * Math.sin(seconds * 2 * Math.PI * 5.6)
      );
    case "trill":
      return Math.floor(seconds * 12) % 2 ? target : 0;
    case "hammer":
    case "pull":
    case "tap":
      return phase >= GESTURE_MIDPOINT ? target : 0;
    default:
      return 0;
  }
}

export function cleanString(
  context: BaseAudioContext,
  bank: BridgeBank,
  note: Sounding,
  start: number,
  instrument: InstrumentId = "electric",
  output: AudioNode = context.destination,
) {
  const kind = note.gesture?.articulation;
  const duration = note.durationMs / 1000;
  const end = start + duration;
  const at =
    start +
    Math.min(
      duration / 3,
      Math.max(0, (note.strumMs ?? 0) - note.elapsedMs) / 1000,
    );
  const span = end - at;
  const elapsed = note.elapsedMs / 1000;
  const acoustic = instrument !== "electric";
  const root = acoustic
    ? (nearestSampleRoot(note.midi, bank.keys()) ?? note.midi)
    : BRIDGE_SAMPLES.reduce((a, b) =>
        Math.abs(note.midi - a[0]) <= Math.abs(note.midi - b[0]) ? a : b,
      )[0];
  const candidate = bank.get(root);
  const rate = 2 ** ((note.midi - root) / 12);
  const sampleStart = samplePosition(note, rate, elapsed, elapsed + span);
  const consumed = samplePosition(
    note,
    rate,
    elapsed + span,
    elapsed + span,
    elapsed,
  );
  // Preserve electric sustain fallback; acoustic recordings decay naturally.
  const buffer =
    candidate && (acoustic || sampleStart + consumed <= candidate.duration)
      ? candidate
      : undefined;
  const hz = 440 * 2 ** ((note.midi - 69) / 12);
  const source = buffer
    ? context.createBufferSource()
    : context.createOscillator();
  if ("buffer" in source) {
    source.buffer = buffer ?? null;
    source.playbackRate.value = rate;
  } else {
    source.type = kind === "harmonic" ? "sine" : "triangle";
    source.frequency.value = hz;
  }
  // A written legato destination sounds at its own onset. Its pitch has
  // already changed, so don't add a second jump inside that note.
  const arrival = note.gesture?.fromId !== undefined;
  const soft = note.carry || arrival;
  const tone = context.createBiquadFilter();
  tone.type = "lowpass";
  tone.Q.value = kind === "harmonic" ? 3 : 0.5;
  tone.frequency.value =
    kind === "harmonic"
      ? hz * 1.12
      : note.palmMute
        ? hz * 5
        : soft
          ? hz * 6
          : instrument === "steel"
            ? 9000
            : 6500;
  const envelope = context.createGain();
  const level =
    (buffer ? 0.21 : 0.105) *
    (note.strum ? 0.68 : 1) *
    (soft ? (arrival && kind === "hammer" ? 0.85 : 0.75) : 1) *
    (note.palmMute ? 1.75 : 1);
  const attack = at + Math.min(soft ? 0.012 : 0.003, span / 6);
  envelope.gain.setValueAtTime(0, at);
  envelope.gain.linearRampToValueAtTime(level, attack);
  if (note.gesture && !arrival) {
    const n = Math.max(2, Math.ceil(span * 150));
    const contour = new Float32Array(n + 1);
    for (let i = 0; i <= n; i++) {
      const time = elapsed + (span * i) / n;
      contour[i] = 100 * pitchOffset(note, time / (elapsed + span), time);
    }
    source.detune.setValueCurveAtTime(contour, at, span);
    const jump = (elapsed + span) * GESTURE_MIDPOINT - elapsed;
    if (
      (kind === "hammer" || kind === "tap" || kind === "pull") &&
      jump > 0.02 &&
      jump < span - 0.03
    ) {
      envelope.gain.linearRampToValueAtTime(
        level * (kind === "tap" ? 0.16 : 0.53),
        at + jump - 0.005,
      );
      envelope.gain.linearRampToValueAtTime(
        level * (kind === "tap" ? 1.5 : kind === "hammer" ? 1.18 : 0.86),
        at + jump + 0.003,
      );
    }
  }
  envelope.gain.exponentialRampToValueAtTime(
    level * (note.palmMute ? 0.2 : buffer ? 0.78 : 0.35),
    end - Math.min(0.065, span / 4),
  );
  envelope.gain.exponentialRampToValueAtTime(0.0001, end);
  source.connect(tone).connect(envelope).connect(output);
  if ("buffer" in source)
    source.start(at, buffer ? Math.min(sampleStart, buffer.duration) : 0);
  else source.start(at);
  source.stop(end);
  return source;
}

/** Six damped broadband transients, ordered by physical string, no MIDI pitch. */
export function deadRake(
  context: BaseAudioContext,
  at: number,
  direction: "up" | "down",
  duration: number,
  output: AudioNode = context.destination,
) {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(
    1,
    Math.max(1, Math.ceil(rate * Math.min(duration, 0.105))),
    rate,
  );
  const channel = buffer.getChannelData(0);
  let seed = 17;
  for (let i = 0; i < 6; i++) {
    const string = direction === "down" ? i : 5 - i;
    let noise = 0;
    const onset = Math.floor(rate * i * 0.009);
    for (let j = onset; j < channel.length; j++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      noise += (seed / 2147483648 - 1 - noise) * (0.12 + string * 0.07);
      channel[j] =
        (channel[j] ?? 0) +
        0.42 * noise * Math.exp(-(j - onset) / (rate * 0.011));
    }
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(output);
  source.start(at);
  return source;
}

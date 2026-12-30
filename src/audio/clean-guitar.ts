import { expressionGain } from "../engine/expression";
import { GESTURE_MIDPOINT } from "../engine/technique";
import type { InstrumentId } from "./instrument-library";
import type { GuitarAttack } from "./lab-backing";
import { loopPosition, prepareSample, sampleProfile } from "./sample-tail";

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
      prepareSample(context, buffer, midi);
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
  if (
    note.graceFret === undefined &&
    !note.gesture &&
    note.slideToFret === undefined
  )
    return (elapsed - from) * rate;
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
  if (
    note.graceFret !== undefined &&
    note.fret !== undefined &&
    phase < 0.2 &&
    seconds < 0.065
  )
    return note.graceFret - note.fret;
  if (note.slideToFret !== undefined && note.fret !== undefined)
    return (
      (note.slideToFret - note.fret) *
      Math.min(1, Math.max(0, (phase - 0.65) / 0.35))
    );
  const target =
    (note.gesture?.targetFret ?? note.fret ?? 0) - (note.fret ?? 0);
  const g = note.gesture;
  if (
    g &&
    (g.arrival !== undefined ||
      g.start !== undefined ||
      g.release !== undefined ||
      g.preBend ||
      g.vibratoAt !== undefined)
  ) {
    const arrival = g.arrival ?? GESTURE_MIDPOINT;
    const start = g.start ?? arrival * 0.4;
    const up = g.preBend
      ? 1
      : g.articulation === "bend" || g.articulation === "slide"
        ? Math.max(0, Math.min(1, (phase - start) / (arrival - start)))
        : Number(phase >= arrival);
    const down =
      g.release === undefined ? 1 : Math.min(1, (1 - phase) / (1 - g.release));
    const wave =
      g.vibratoAt !== undefined && phase > g.vibratoAt
        ? 0.28 *
          Math.sin(
            (2 * Math.PI * 5.6 * seconds * (phase - g.vibratoAt)) / phase,
          )
        : 0;
    return (target * up + wave) * down;
  }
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

/** Keep the sample's natural decay until a short anti-click release.
 * Never extend the authored end or change electric and muted envelopes. */
export function releaseSeconds(
  span: number,
  acousticSample: boolean,
  releaseMs?: number,
) {
  if (releaseMs !== undefined) return Math.min(span / 3, releaseMs / 1000);
  return acousticSample ? Math.min(0.018, span / 8) : Math.min(0.065, span / 4);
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
  // A carried strum has already spent its stagger. Recover source time from
  // the original attack, even when resuming inside the stagger itself.
  const stagger = Math.min(
    (duration + note.elapsedMs / 1000) / 3,
    (note.strumMs ?? 0) / 1000,
  );
  const elapsed = Math.max(0, note.elapsedMs / 1000 - stagger);
  const at = start + Math.max(0, stagger - note.elapsedMs / 1000);
  const span = end - at;
  const acoustic = instrument !== "electric";
  const root = acoustic
    ? (nearestSampleRoot(note.midi, bank.keys()) ?? note.midi)
    : BRIDGE_SAMPLES.reduce((a, b) =>
        Math.abs(note.midi - a[0]) <= Math.abs(note.midi - b[0]) ? a : b,
      )[0];
  const candidate = bank.get(root);
  const rate = 2 ** ((note.midi - root) / 12);
  const profile = candidate && sampleProfile(candidate);
  const arrival = note.gesture?.fromId !== undefined;
  // A linked destination continues the vibrating string. Skip the new pick.
  const offset = (profile?.onset ?? 0) + (arrival && profile?.loop ? 0.045 : 0);
  const sampleStart =
    offset + samplePosition(note, rate, elapsed, elapsed + span);
  const sampleEnd =
    offset + samplePosition(note, rate, elapsed + span, elapsed + span);
  const loop =
    candidate && sampleEnd > candidate.duration && !note.palmMute
      ? profile?.loop
      : undefined;
  const buffer =
    loop?.buffer ??
    (candidate && (acoustic || sampleEnd <= candidate.duration)
      ? candidate
      : undefined);
  const hz = 440 * 2 ** ((note.midi - 69) / 12);
  const source = buffer
    ? context.createBufferSource()
    : context.createOscillator();
  if ("buffer" in source) {
    source.buffer = buffer ?? null;
    if (loop) {
      source.loop = true;
      source.loopStart = loop.start;
      source.loopEnd = loop.end;
    }
    source.playbackRate.value = rate;
  } else {
    source.type = kind === "harmonic" ? "sine" : "triangle";
    source.frequency.value = hz;
  }
  // A written legato destination sounds at its own onset. Its pitch has
  // already changed, so don't add a second jump inside that note.
  const soft = note.carry || arrival;
  const dynamics = expressionGain(note);
  const brightness =
    instrument === "steel" ? 9000 : instrument === "nylon" ? 5900 : 7400;
  const tone = context.createBiquadFilter();
  tone.type = "lowpass";
  const harmonic = note.gesture?.harmonicKind;
  tone.Q.value = kind === "harmonic" ? (harmonic === "pinch" ? 4 : 3) : 0.5;
  tone.frequency.value =
    kind === "harmonic"
      ? hz * (harmonic === "pinch" ? 3 : harmonic === "artificial" ? 2 : 1.12)
      : note.palmMute
        ? hz * 5
        : soft
          ? hz * 6
          : Math.min(
              context.sampleRate * 0.46,
              Math.max(hz * 2, brightness * (0.68 + 0.32 * dynamics)),
            );
  const envelope = context.createGain();
  const level =
    dynamics *
    (buffer ? 0.19 * (profile?.trim ?? 1) : 0.105) *
    (note.midi < 52 ? 0.88 : 1) *
    (note.strum ? 0.68 : 1) *
    (soft ? (arrival && kind === "hammer" ? 0.85 : 0.75) : 1) *
    (note.palmMute ? 1.04 : 1);
  const rise = soft
    ? 0.012
    : instrument === "nylon"
      ? 0.004
      : instrument === "steel"
        ? 0.002
        : 0.003;
  const attack = at + Math.min(rise, span / 6);
  envelope.gain.setValueAtTime(0, at);
  envelope.gain.linearRampToValueAtTime(level, attack);
  if (
    note.graceFret !== undefined ||
    (note.gesture && !arrival) ||
    note.slideToFret !== undefined
  ) {
    const n = Math.max(2, Math.ceil(span * 150));
    const contour = new Float32Array(n + 1);
    for (let i = 0; i <= n; i++) {
      const time = elapsed + (span * i) / n;
      contour[i] = 100 * pitchOffset(note, time / (elapsed + span), time);
    }
    source.detune.setValueCurveAtTime(contour, at, span);
    const jump =
      (elapsed + span) * (note.gesture?.arrival ?? GESTURE_MIDPOINT) - elapsed;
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
    end -
      releaseSeconds(
        span,
        acoustic && !!buffer && !note.palmMute,
        note.releaseMs,
      ),
  );
  // An exponential ramp cannot reach zero. Close the filter tail at the written end.
  envelope.gain.exponentialRampToValueAtTime(
    0.0001,
    end - Math.min(0.001, span / 32),
  );
  envelope.gain.linearRampToValueAtTime(0, end);
  envelope.gain.setValueAtTime(0, end);
  const chain = source.connect(tone).connect(envelope);
  if (loop) {
    // Sustain only to the written release. Keep the decay at its original
    // phase across seek and tempo rescheduling, without repicking the sample.
    const decay = context.createGain();
    const slope =
      instrument === "nylon" ? 0.66 : instrument === "steel" ? 0.88 : 0.6;
    const knee = Math.max(0, (loop.start - offset) / rate);
    const gainAt = (t: number) =>
      Math.max(0.0001, Math.exp(-slope * Math.max(0, t - knee)));
    decay.gain.setValueAtTime(gainAt(elapsed), at);
    if (elapsed < knee && knee < elapsed + span)
      decay.gain.setValueAtTime(1, at + knee - elapsed);
    decay.gain.exponentialRampToValueAtTime(gainAt(elapsed + span), end);
    chain.connect(decay).connect(output);
  } else chain.connect(output);
  if ("buffer" in source)
    source.start(
      at,
      loop
        ? loopPosition(sampleStart, loop.start, loop.end)
        : buffer
          ? Math.min(sampleStart, buffer.duration)
          : 0,
    );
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
  percussion?: "body" | "slap",
) {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(
    1,
    Math.max(1, Math.ceil(rate * Math.min(duration, 0.105))),
    rate,
  );
  const channel = buffer.getChannelData(0);
  let seed = 17;
  if (percussion) {
    for (let i = 0; i < channel.length; i++) {
      const t = i / rate;
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      const noise = seed / 2147483648 - 1;
      channel[i] =
        percussion === "body"
          ? 0.35 * Math.sin(2 * Math.PI * 135 * t) * Math.exp(-t * 48) +
            0.09 * noise * Math.exp(-t * 220)
          : 0.55 * noise * Math.exp(-t * 95);
    }
  } else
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

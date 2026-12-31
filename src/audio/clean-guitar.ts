import { expressionGain } from "../engine/expression";
import { GESTURE_MIDPOINT, STANDARD_TUNING } from "../engine/technique";
import { performanceTrim } from "./guitar-mix";
import type { InstrumentId } from "./instrument-library";
import { instrumentModel } from "./instrument-model";
import type { GuitarAttack } from "./lab-backing";
import {
  loopPosition,
  prepareSample,
  sampleProfile,
  sustainBuffer,
} from "./sample-tail";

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

// Additional takes follow the lifetime of their decoded instrument bank.
const layers = new WeakMap<BridgeBank, Map<string, AudioBuffer>>();
const instruments = new WeakMap<BridgeBank, InstrumentId>();
const classicalRoots = [40, 45, 48, 54, 57, 63, 66, 72, 77, 83];
function sourceRoot(root: number, nylon: boolean, alternate: boolean) {
  if (nylon && alternate && (root === 40 || root === 83))
    return root === 40 ? 41 : 82;
  return root;
}

function classicalAttack(context: BaseAudioContext, decoded: AudioBuffer) {
  const data = decoded.getChannelData(0);
  let peak = 0;
  for (const v of data) peak = Math.max(peak, Math.abs(v));
  if (!peak) throw Error("Silent classical take");
  const rate = decoded.sampleRate;
  const start = Math.max(
    0,
    data.findIndex((v) => Math.abs(v) > 0.02 * peak) - Math.round(rate * 0.003),
  );
  const length = Math.min(data.length - start, Math.round(1.8 * rate));
  const buffer = context.createBuffer(1, length, rate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < length; i++)
    samples[i] = (0.88 * (data[start + i] ?? 0)) / peak;
  return buffer;
}
const archtopRoots = [40, 45, 48, 54, 57, 63, 66, 72, 78, 84];

export async function loadArticulations(
  context: BaseAudioContext,
  bank: BridgeBank,
  id: InstrumentId,
) {
  const takes = new Map<string, AudioBuffer>();
  const channel = id === "electric" ? "electric" : "acoustic";
  const names = [1, 2, 3, 4].map((index) => `${channel}-${index}`);
  const nylon = id === "nylon";
  for (const root of nylon ? classicalRoots : archtopRoots) {
    for (const layer of nylon ? [1, 2, 3] : [2, 4]) {
      for (const take of [1, 2]) names.push(`${root}-${layer}-${take}`);
    }
  }
  // Avoid upsampling 24 kHz archtop files into every device's PCM cache.
  // Mute contacts are indexed in device frames and stay at the output rate.
  const decoder =
    !nylon && context.sampleRate > 24000
      ? new OfflineAudioContext(1, 1, 24000)
      : context;
  async function load(name: string) {
    const root = Number(name.split("-")[0]);
    const pitched = Number.isFinite(root);
    const file = pitched && id === "steel" ? `mic-${name}` : name;
    const url =
      nylon && pitched
        ? new URL(`./samples/classical/${name}.ogg`, import.meta.url)
        : new URL(`./samples/archtop/${file}.wav`, import.meta.url);
    const response = await fetch(url);
    if (!response.ok) return;
    const decoded = await (pitched ? decoder : context).decodeAudioData(
      await response.arrayBuffer(),
    );
    const buffer =
      nylon && pitched ? classicalAttack(context, decoded) : decoded;
    if (pitched)
      prepareSample(buffer, sourceRoot(root, nylon, name.endsWith("-2")));
    takes.set(name, buffer);
  }
  // Bound temporary PCM while decoding longer recordings. Missing optional
  // takes fall back to the original bank at playback.
  for (let i = 0; i < names.length; i += 6)
    await Promise.allSettled(names.slice(i, i + 6).map(load));
  instruments.set(bank, id);
  layers.set(bank, takes);
}

export function bankFootprint(bank: BridgeBank) {
  const takes = layers.get(bank);
  const buffers = new Set([...bank.values(), ...(takes?.values() ?? [])]);
  let bytes = 0;
  for (const buffer of buffers) {
    const loop = sampleProfile(buffer)?.loop?.buffer;
    bytes +=
      (buffer.length + (loop?.length ?? 0)) *
      buffer.numberOfChannels *
      Float32Array.BYTES_PER_ELEMENT;
  }
  return { bytes, takes: takes?.size ?? 0 };
}

export function recordedTake(bank: BridgeBank, note: GuitarAttack) {
  if (note.playbackMode !== "performance" || note.palmMute) return;
  const nylon = instruments.get(bank) === "nylon";
  const center = nearestSampleRoot(
    note.midi,
    nylon ? classicalRoots : archtopRoots,
  );
  if (center === undefined) return;
  const intensity = expressionGain(note) * (note.performanceGain ?? 1);
  const layer = nylon
    ? intensity < 0.82
      ? 1
      : intensity < 1.07
        ? 2
        : 3
    : intensity >= 1
      ? 4
      : 2;
  const takes = layers.get(bank);
  for (const alternate of note.alternatePick ? [true, false] : [false, true]) {
    const root = sourceRoot(center, nylon, alternate);
    if (Math.abs(root - note.midi) > 3) continue;
    const buffer = takes?.get(`${center}-${layer}-${alternate ? 2 : 1}`);
    if (buffer) return { root, buffer };
  }
}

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
      prepareSample(buffer, midi);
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

function slideProgress(fraction: number) {
  const t = Math.max(0, Math.min(1, fraction));
  return t * t * (3 - 2 * t);
}

/** Mechanical contact runs on the original note clock, including after seeks. */
export function contactGain(note: GuitarAttack, time: number, total: number) {
  const g = note.gesture;
  const kind = g?.articulation;
  const linked = g?.fromId !== undefined;
  const phase = time / total;
  let gain = 0;
  if (note.slideToFret !== undefined || (kind === "slide" && !linked)) {
    const edge = note.slideToFret !== undefined;
    const custom =
      g?.start !== undefined ||
      g?.arrival !== undefined ||
      g?.vibratoAt !== undefined;
    const finish = edge ? 1 : custom ? (g?.arrival ?? 0.5) : 0.6;
    const start = edge ? 0.65 : custom ? (g?.start ?? finish * 0.4) : 0.23;
    const progress = (phase - start) / (finish - start);
    if (progress > 0 && progress < 1) {
      const distance = Math.abs(
        (note.slideToFret ?? g?.targetFret ?? 0) - (note.fret ?? 0),
      );
      const crossing = Math.cos(Math.PI * distance * slideProgress(progress));
      gain =
        Math.sin(Math.PI * progress) *
        Math.min(0.38, 0.08 + 0.04 * distance) *
        (0.35 + 0.65 * crossing ** 8);
    }
  }
  if (kind === "hammer" || kind === "tap" || kind === "pull") {
    const since =
      time - (linked ? 0 : total * (g?.arrival ?? GESTURE_MIDPOINT));
    if (since >= 0) {
      const strength = kind === "tap" ? 0.64 : kind === "pull" ? 0.36 : 0.48;
      gain += strength * Math.exp(-since / (kind === "pull" ? 0.018 : 0.009));
    }
  }
  if (note.palmMute) gain += 0.45 * Math.exp(-time / 0.012);
  return gain;
}

// Modulate the existing string with a recorded mute transient. This produces
// a short broadband contact without another scheduled note or a free-running tail.
function addContact(
  context: BaseAudioContext,
  bank: BridgeBank,
  note: GuitarAttack,
  source: AudioNode,
  envelope: GainNode,
  at: number,
  elapsed: number,
  span: number,
  instrument: InstrumentId,
) {
  const kind = note.gesture?.articulation;
  if (
    !note.palmMute &&
    note.slideToFret === undefined &&
    kind !== "slide" &&
    kind !== "hammer" &&
    kind !== "pull" &&
    kind !== "tap"
  )
    return;
  const slide = note.slideToFret !== undefined || kind === "slide";
  const takes = layers.get(bank);
  const sample = takes?.get(
    `${instrument === "electric" ? "electric" : "acoustic"}-${slide ? 2 : kind === "pull" ? 3 : kind === "tap" ? 4 : 1}`,
  );
  const data = sample?.getChannelData(0);
  const total = elapsed + span;
  const length = Math.max(2, Math.min(48000, Math.ceil(span * 12000)));
  const curve = new Float32Array(length);
  const amount =
    instrument === "nylon" ? 0.55 : instrument === "steel" ? 1 : 0.8;
  let active = false;
  for (let i = 0; i < length; i++) {
    const t = elapsed + (span * i) / (length - 1);
    const gain = contactGain(note, t, total);
    if (!gain) continue;
    active = true;
    const frame = Math.floor(t * (sample?.sampleRate ?? 12000));
    const grain =
      data?.[
        frame % Math.max(1, Math.floor((sample?.sampleRate ?? 12000) * 0.045))
      ] ?? Math.sin(frame * frame * 0.013) * 0.25;
    curve[i] = gain * amount * (0.4 + grain * 3);
  }
  if (!active) return;
  const pressure = context.createGain();
  pressure.gain.setValueCurveAtTime(curve, at, span);
  const band = context.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = slide
    ? 2300
    : kind === "pull"
      ? 3100
      : note.palmMute
        ? 600
        : 1400;
  band.Q.value = 0.8;
  source.connect(pressure).connect(band).connect(envelope);
}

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
      (note.slideToFret - note.fret) * slideProgress((phase - 0.65) / 0.35)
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
    return (
      (target * (g.articulation === "slide" ? slideProgress(up) : up) + wave) *
      down
    );
  }
  switch (note.gesture?.articulation) {
    case "slide":
      return target * slideProgress((phase - 0.23) / 0.37);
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
  const lifetime = start + duration;
  const beat =
    note.beatMs !== undefined
      ? note.beatMs / 1000
      : (duration + note.elapsedMs / 1000) / note.duration;
  const direct =
    note.directBeats === undefined
      ? lifetime
      : Math.min(
          lifetime,
          start + note.directBeats * beat - note.elapsedMs / 1000,
        );
  const tailOnly = direct <= start;
  const end = tailOnly ? lifetime : direct;
  // A carried strum has already spent its stagger. Recover source time from
  // the original attack, even when resuming inside the stagger itself.
  const stagger = Math.min(
    (end - start + note.elapsedMs / 1000) / 3,
    (note.strumMs ?? 0) / 1000,
  );
  const elapsed = Math.max(0, note.elapsedMs / 1000 - stagger);
  const at = start + Math.max(0, stagger - note.elapsedMs / 1000);
  const span = end - at;
  const acoustic = instrument !== "electric";
  const precise = note.playbackMode === "precise";
  const expressive = note.playbackMode === "performance";
  const primary = acoustic
    ? (nearestSampleRoot(note.midi, bank.keys()) ?? note.midi)
    : BRIDGE_SAMPLES.reduce((a, b) =>
        Math.abs(note.midi - a[0]) <= Math.abs(note.midi - b[0]) ? a : b,
      )[0];
  // Reuse a nearby recorded attack only within a minor third. The playback
  // rate and seek integral below both use the same selected sample root.
  const take = recordedTake(bank, note);
  const alternate =
    !take && note.alternatePick
      ? nearestSampleRoot(
          note.midi,
          Array.from(bank.keys()).filter(
            (key) => key !== primary && Math.abs(key - note.midi) <= 3,
          ),
        )
      : undefined;
  const root = take?.root ?? alternate ?? primary;
  const candidate = take?.buffer ?? bank.get(root);
  const rate = 2 ** ((note.midi - root) / 12);
  const profile = candidate && sampleProfile(candidate);
  const arrival = note.gesture?.fromId !== undefined;
  // A linked destination continues the vibrating string. Skip the new pick.
  const skip =
    kind === "tap"
      ? 0.012
      : kind === "pull"
        ? 0.028
        : expressive && kind === "slide"
          ? 0.085
          : 0.045;
  const offset = (profile?.onset ?? 0) + (arrival && profile?.loop ? skip : 0);
  const sampleStart =
    offset + samplePosition(note, rate, elapsed, elapsed + span);
  const sampleEnd =
    offset + samplePosition(note, rate, elapsed + span, elapsed + span);
  const loop =
    candidate &&
    sampleEnd + (lifetime - end) * rate > candidate.duration &&
    !note.palmMute
      ? profile?.loop
      : undefined;
  const buffer =
    (loop && candidate ? sustainBuffer(context, candidate) : undefined) ??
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
              Math.max(
                hz * 2,
                brightness * (note.pickColor ?? 1) * (0.68 + 0.32 * dynamics),
              ),
            );
  if (expressive && note.palmMute) {
    const depth = Math.min(0.045, span * 0.6);
    const cutoff = (t: number) =>
      Math.min(
        context.sampleRate * 0.44,
        hz * (1.6 + 5 * Math.exp(-t / 0.016)),
      );
    tone.frequency.setValueAtTime(cutoff(elapsed), at);
    tone.frequency.exponentialRampToValueAtTime(
      cutoff(elapsed + depth),
      at + depth,
    );
  }
  const envelope = context.createGain();
  if (expressive) {
    addContact(
      context,
      bank,
      note,
      source,
      envelope,
      at,
      elapsed,
      span,
      instrument,
    );
    if (kind === "harmonic") {
      // The score already contains the sounding pitch. Isolate its fundamental
      // and bring out the touched partial without transposing the string.
      tone.type = "bandpass";
      tone.frequency.value = hz;
      tone.Q.value = harmonic === "pinch" ? 2 : 5;
      const partial = context.createBiquadFilter();
      partial.type = "bandpass";
      partial.frequency.value = Math.min(
        context.sampleRate * 0.44,
        hz * (harmonic === "pinch" ? 3 : 2),
      );
      partial.Q.value = 7;
      const mix = context.createGain();
      mix.gain.value =
        harmonic === "pinch" ? 0.92 : harmonic === "artificial" ? 0.58 : 0.16;
      source.connect(partial).connect(mix).connect(envelope);
    }
  }
  const level =
    (expressive && buffer ? performanceTrim[instrument] : 1) *
    (note.performanceGain ?? 1) *
    dynamics *
    (buffer ? 0.19 * (profile?.trim ?? 1) : 0.105) *
    (note.midi < 52 ? 0.88 : 1) *
    (note.strum ? 0.68 : 1) *
    (soft
      ? arrival && kind === "hammer"
        ? 0.85
        : expressive && arrival && kind === "pull"
          ? 0.94
          : 0.75
      : 1) *
    (note.palmMute ? 1.04 : 1);
  const rise = soft
    ? arrival && !note.carry
      ? kind === "tap"
        ? 0.003
        : kind === "pull"
          ? 0.006
          : 0.01
      : 0.012
    : instrument === "nylon"
      ? 0.004
      : instrument === "steel"
        ? 0.002
        : 0.003;
  const attack = at + Math.min(rise / (note.pickColor ?? 1), span / 6);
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
        level *
          (kind === "tap" ? 0.16 : expressive && kind === "pull" ? 0.72 : 0.53),
        at + jump - 0.005,
      );
      envelope.gain.linearRampToValueAtTime(
        level * (kind === "tap" ? 1.5 : kind === "hammer" ? 1.18 : 0.86),
        at + jump + 0.003,
      );
    }
  }
  const openStroke =
    note.strum &&
    note.performanceGain !== undefined &&
    !note.palmMute &&
    note.releaseMs === undefined;
  const release =
    expressive && note.dampingMs && note.releaseMs === undefined
      ? Math.min(span / 3, note.dampingMs / 1000)
      : openStroke
        ? Math.min(0.075, span * 0.16)
        : releaseSeconds(
            span,
            acoustic && !!buffer && !note.palmMute,
            note.releaseMs,
          );
  envelope.gain.exponentialRampToValueAtTime(
    level * (note.palmMute ? 0.2 : buffer ? 0.78 : 0.35),
    end - release,
  );
  // An exponential ramp cannot reach zero. Close the filter tail at the acoustic end.
  envelope.gain.exponentialRampToValueAtTime(
    0.0001,
    end - Math.min(0.001, span / 32),
  );
  envelope.gain.linearRampToValueAtTime(0, end);
  envelope.gain.setValueAtTime(0, end);
  source.connect(tone);
  let voice: AudioNode = tone;
  if (expressive) {
    voice = instrumentModel(
      context,
      tone,
      instrument,
      note.string ?? 2,
      dynamics * (note.performanceGain ?? 1),
    );
  } else if (
    !precise &&
    acoustic &&
    buffer &&
    note.performanceGain !== undefined &&
    !note.palmMute
  ) {
    const body = context.createBiquadFilter();
    body.type = "peaking";
    body.frequency.value = instrument === "nylon" ? 185 : 210;
    body.Q.value = 0.85;
    body.gain.value = 1.4;
    voice = tone.connect(body);
  } else if (!precise && !acoustic && buffer && note.string !== undefined) {
    const cabinet = context.createBiquadFilter();
    cabinet.type = "highshelf";
    cabinet.frequency.value = 3600;
    cabinet.gain.value = -3;
    voice = tone.connect(cabinet);
  }
  voice.connect(envelope);
  if (
    !precise &&
    acoustic &&
    buffer &&
    note.performanceGain !== undefined &&
    !note.palmMute &&
    span > 0.12 &&
    note.string !== undefined
  ) {
    const reflection = context.createDelay(0.03);
    reflection.delayTime.value = 0.012 + note.string * 0.001;
    const send = context.createGain();
    send.gain.value = 0.055;
    voice.connect(reflection).connect(send).connect(envelope);
  }
  // The filter stores vibrational energy after contact ends. A separate
  // damper on each receiver closes it at its own reattack or transport cut.
  if (expressive && !note.palmMute && note.responses?.length) {
    for (const response of note.responses) {
      const cut = Math.min(
        lifetime,
        start + beat * response.beats - note.elapsedMs / 1000,
      );
      if (cut <= at + 0.004) continue;
      const tau =
        (instrument === "steel" ? 0.24 : instrument === "nylon" ? 0.17 : 0.13) /
        (1 + response.string * 0.07);
      const mode = context.createBiquadFilter();
      mode.type = "bandpass";
      mode.frequency.value = response.hz;
      // For a lightly damped mode the amplitude time constant is Q / (π f).
      mode.Q.value = Math.PI * response.hz * tau;
      const damper = context.createGain();
      const amount = response.gain * (acoustic ? 0.19 : 0.09);
      damper.gain.setValueAtTime(amount, at);
      damper.gain.setValueAtTime(amount, cut - Math.min(0.018, (cut - at) / 3));
      damper.gain.linearRampToValueAtTime(0, cut);
      mode.connect(damper).connect(output);
      source.addEventListener("ended", () => damper.disconnect(), {
        once: true,
      });
      if (tailOnly) {
        // Re-seed a resumed mode from the sustain, never replay the pick.
        const seed = context.createGain();
        const window = Math.min(0.05, (cut - at) / 2);
        seed.gain.setValueAtTime(0, at);
        seed.gain.linearRampToValueAtTime(
          level * Math.exp((direct - start) / tau),
          at + window / 3,
        );
        seed.gain.linearRampToValueAtTime(0, at + window);
        voice.connect(seed).connect(mode);
      } else envelope.connect(mode);
    }
  }
  let chain: AudioNode = envelope;
  if (!precise && buffer && note.string !== undefined) {
    const pan = context.createStereoPanner();
    pan.pan.value = (note.string - 2.5) * 0.045;
    chain = envelope.connect(pan);
  }
  if (loop && !tailOnly) {
    // Sustain only to the written release. Keep the decay at its original
    // phase across seek and tempo rescheduling, without repicking the sample.
    const decay = context.createGain();
    const slope =
      (instrument === "nylon" ? 0.66 : instrument === "steel" ? 0.88 : 0.6) *
      (0.85 + (note.string ?? 2.5) * 0.06);
    const knee = Math.max(0, (loop.start - offset) / rate);
    const gainAt = (t: number) =>
      Math.max(0.0001, Math.exp(-slope * Math.max(0, t - knee)));
    decay.gain.setValueAtTime(gainAt(elapsed), at);
    if (elapsed < knee && knee < elapsed + span)
      decay.gain.setValueAtTime(1, at + knee - elapsed);
    decay.gain.exponentialRampToValueAtTime(gainAt(elapsed + span), end);
    chain.connect(decay).connect(output);
  } else if (!tailOnly) chain.connect(output);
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
  // Release the voice graph even when a scheduler retains its source handle.
  source.addEventListener(
    "ended",
    () => {
      source.disconnect();
      envelope.disconnect();
    },
    { once: true },
  );
  source.stop(lifetime);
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
  bank?: BridgeBank,
) {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(
    1,
    Math.max(1, Math.ceil(rate * Math.min(duration, 0.105))),
    rate,
  );
  const channel = buffer.getChannelData(0);
  const takes = bank && layers.get(bank);
  const index = direction === "down" ? 1 : 3;
  const hit = index + (duration < 0.15 ? 1 : 0);
  const mute = takes?.get(`acoustic-${hit}`) ?? takes?.get(`electric-${hit}`);
  let seed = 17;
  if (mute && !percussion) {
    const data = mute.getChannelData(0);
    for (let i = 0; i < channel.length; i++) {
      const fade = Math.min(1, (channel.length - i - 1) / (rate * 0.012));
      channel[i] = (data[i] ?? 0) * 0.19 * fade;
    }
    // Retain the recorded brush and stagger six short contacts across it.
    const spacing = Math.min(0.008, duration / 9);
    for (let rank = 0; rank < 6; rank++) {
      const string = direction === "down" ? rank : 5 - rank;
      const onset = Math.floor(rate * rank * spacing);
      const contact =
        takes
          ?.get(
            `${takes.has("electric-1") ? "electric" : "acoustic"}-${1 + (string % 4)}`,
          )
          ?.getChannelData(0) ?? data;
      for (let j = 0; j < rate * 0.024 && onset + j < channel.length; j++) {
        const fade = Math.min(
          1,
          (channel.length - onset - j - 1) / (rate * 0.004),
        );
        const index = Math.floor(j * (0.84 + string * 0.065));
        channel[onset + j] =
          (channel[onset + j] ?? 0) +
          0.11 * (contact[index] ?? 0) * Math.exp(-j / (rate * 0.009)) * fade;
      }
    }
  } else if (percussion) {
    for (let i = 0; i < channel.length; i++) {
      const t = i / rate;
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      const noise = seed / 2147483648 - 1;
      channel[i] =
        percussion === "body"
          ? 0.35 * Math.sin(2 * Math.PI * 135 * t) * Math.exp(-t * 48) +
            0.09 * noise * Math.exp(-t * 220)
          : 0.28 * noise * Math.exp(-t * 105) +
            0.16 * Math.sin(2 * Math.PI * 205 * t) * Math.exp(-t * 72);
    }
  } else
    for (let i = 0; i < 6; i++) {
      const string = direction === "down" ? i : 5 - i;
      const pitch = STANDARD_TUNING[string];
      const root =
        pitch !== undefined && bank
          ? nearestSampleRoot(pitch, bank.keys())
          : undefined;
      const sample = root !== undefined ? bank?.get(root) : undefined;
      const recorded = sample?.getChannelData(0);
      const offset = sample
        ? Math.round((sampleProfile(sample)?.onset ?? 0) * sample.sampleRate)
        : 0;
      const step =
        sample && pitch !== undefined && root !== undefined
          ? (sample.sampleRate / rate) * 2 ** ((pitch - root) / 12)
          : 1;
      let noise = 0;
      const onset = Math.floor(rate * i * 0.009);
      for (let j = onset; j < channel.length; j++) {
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
        noise += (seed / 2147483648 - 1 - noise) * (0.12 + string * 0.07);
        channel[j] =
          (channel[j] ?? 0) +
          (recorded
            ? 0.24 * (recorded[offset + Math.floor((j - onset) * step)] ?? 0) +
              0.07 * noise
            : 0.32 * noise) *
            Math.exp(-(j - onset) / (rate * (0.014 - string * 0.001)));
      }
    }
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(output);
  source.start(at);
  return source;
}

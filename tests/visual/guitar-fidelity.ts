import {
  bankFootprint,
  cleanString,
  deadRake,
  recordedTake,
} from "../../src/audio/clean-guitar";
import { guitarLimiter } from "../../src/audio/guitar-mix";
import {
  guitarPerformance,
  performNotes,
} from "../../src/audio/guitar-performance";
import { InstrumentLibrary } from "../../src/audio/instrument-library";
import { instrumentModel } from "../../src/audio/instrument-model";
import { type GuitarAttack, playCue } from "../../src/audio/lab-backing";
import { sampleProfile } from "../../src/audio/sample-tail";
import ring from "../../src/content/songs/let-ring-68.json";
import { arrangement } from "../../src/renderer/accompaniment";
import { compileSong } from "../../src/renderer/song-content";

const chord = [40, 47, 52, 55, 59, 64];
const loud = { dynamic: "ff", accent: true } as const;
type Case = [string, number[], number, number, Partial<GuitarAttack>];
const cases: Case[] = [
  ["chord", chord, 2, 0, loud],
  ["muted", chord, 0.13, 0, { ...loud, palmMute: true }],
  ["high", [88], 4, 0, {}],
  ["carry", [88], 1, 3, {}],
  ["long", [64], 6, 0, {}],
  [
    "legato",
    [64],
    1,
    0,
    { gesture: { articulation: "hammer", fromId: "source" } },
  ],
  ["pick", [64], 1, 0, {}],
  [
    "repeat",
    [64],
    1,
    0,
    { alternatePick: true, string: 5, performanceGain: 0.94, pickColor: 0.8 },
  ],
  [
    "slide",
    [64],
    1,
    0,
    { fret: 5, gesture: { articulation: "slide", targetFret: 9 } },
  ],
  ["arp", chord, 2, 0, {}],
  ...(["hammer", "pull", "tap", "slide"] as const).map(
    (articulation): Case => [
      `contact-${articulation}`,
      [60],
      0.55,
      0,
      {
        playbackMode: "performance",
        fret: 5,
        string: 3,
        gesture: { articulation, targetFret: articulation === "pull" ? 2 : 9 },
      },
    ],
  ),
  ...(["natural", "artificial", "pinch"] as const).map(
    (harmonicKind): Case => [
      `harmonic-${harmonicKind}`,
      [64],
      0.6,
      0,
      {
        playbackMode: "performance",
        string: 5,
        gesture: { articulation: "harmonic", harmonicKind },
      },
    ],
  ),
  [
    "slide-resume",
    [60],
    0.35,
    0.25,
    {
      playbackMode: "performance",
      string: 3,
      fret: 5,
      slideToFret: 10,
      gesture: { articulation: "hammer", fromId: "prior" },
    },
  ],
  [
    "muted-contact",
    [45],
    0.13,
    0,
    { playbackMode: "performance", palmMute: true, string: 1 },
  ],
];
// Probe the same signal chain with a low-level impulse, independent of the sample banks.
async function modelResponse(
  rate: number,
  id: "steel" | "nylon" | "electric",
  level = 0.01,
) {
  const ctx = new OfflineAudioContext(1, Math.round(rate / 4), rate);
  const source = ctx.createBufferSource();
  const impulse = ctx.createBuffer(1, 1, rate);
  impulse.getChannelData(0)[0] = level;
  source.buffer = impulse;
  instrumentModel(ctx, source, id, 2, 1).connect(ctx.destination);
  source.start();
  const data = (await ctx.startRendering()).getChannelData(0);
  if (
    !data.every(Number.isFinite) ||
    data[0] === 0 ||
    data.subarray(-100).some((v) => Math.abs(v) > 1e-6)
  )
    throw Error(`Invalid model impulse ${id}`);
  return (hz: number) => {
    let real = 0;
    let imag = 0;
    for (const [i, x] of data.entries()) {
      const phase = (2 * Math.PI * hz * i) / rate;
      real += x * Math.cos(phase);
      imag += x * Math.sin(phase);
    }
    return Math.hypot(real, imag) / level;
  };
}

/** Offline only. Measure the same attack and release windows at each sample rate. */
export async function guitarFidelity(rate = 24000) {
  const stress = new OfflineAudioContext(2, rate / 10, rate);
  const pulse = stress.createBuffer(2, rate / 10, rate);
  for (const ch of [0, 1]) pulse.getChannelData(ch).set([0.5, 2, -2, 0]);
  const input = stress.createBufferSource();
  input.buffer = pulse;
  input.connect(guitarLimiter(stress)).connect(stress.destination);
  input.start();
  const limited = await stress.startRendering();
  for (const ch of [0, 1]) {
    const data = limited.getChannelData(ch);
    if (
      data[0] !== 0.5 ||
      (data[1] ?? 0) < 0.85 ||
      (data[2] ?? 0) > -0.85 ||
      data.some((x) => !(Math.abs(x) < 0.96)) ||
      data.subarray(3).some((x) => x !== 0)
    )
      throw Error("Invalid stereo limiter");
  }
  const nylon = await modelResponse(rate, "nylon");
  const steel = await modelResponse(rate, "steel");
  const amp = await modelResponse(rate, "electric");
  const driven = await modelResponse(rate, "electric", 0.9);
  if (
    !(
      nylon(185) > nylon(410) &&
      steel(215) > steel(485) &&
      steel(3100) > nylon(3100) &&
      amp(2400) > amp(570) &&
      amp(8000) < amp(2400) * 0.5 &&
      driven(1000) < amp(1000)
    )
  )
    throw Error(`Instrument response regression at ${rate}`);
  const library = new InstrumentLibrary();
  const results = [];
  const decode = new OfflineAudioContext(1, rate, rate);
  playCue(decode, "count", 0);
  const direct = (await decode.startRendering()).getChannelData(0);
  if (
    !direct.subarray(0, rate / 20).some((x) => x !== 0) ||
    direct.subarray(rate / 20).some((x) => x !== 0)
  )
    throw Error("Unexpected count-in onset or delayed signal");
  for (const id of ["nylon", "steel", "electric"] as const) {
    const { bank } = await library.load(decode, id);
    const [pluck] = performNotes(
      [{ beat: 0, duration: 0.25, string: 0, midi: 40 }],
      2,
      "performance",
    );
    if (!pluck?.responses?.length) throw Error("Missing coupled strings");
    for (const elapsedMs of [0, 300]) {
      const ctx = new OfflineAudioContext(1, rate, rate);
      cleanString(
        ctx,
        bank,
        {
          ...pluck,
          beatMs: 1000,
          durationMs: 700 - elapsedMs,
          elapsedMs,
          carry: elapsedMs > 0,
        },
        0,
        id,
      );
      const signal = (await ctx.startRendering()).getChannelData(0);
      const tail = signal.subarray(
        Math.floor(rate * (elapsedMs ? 0.05 : 0.3)),
        Math.floor(rate * 0.38),
      );
      if (
        !tail.some((x) => Math.abs(x) > 1e-7) ||
        signal
          .subarray(Math.ceil((rate * (700 - elapsedMs)) / 1000) + 1)
          .some((x) => x !== 0)
      )
        throw Error(
          `Invalid sympathetic tail or loop cut ${id} ${rate} ${elapsedMs}`,
        );
    }
    if (bankFootprint(bank).takes !== (id === "nylon" ? 64 : 44))
      throw Error(`Incomplete articulations: ${id}`);
    if (bank.size !== { nylon: 19, steel: 15, electric: 9 }[id])
      throw Error(`Incomplete ${id} bank`);
    for (const [root, buffer] of bank) {
      const profile = sampleProfile(buffer);
      if (!profile?.loop) throw Error(`No sustain for ${id} ${root}`);
      const channel = buffer.getChannelData(0);
      const first = channel.findIndex((v) => Math.abs(v) > 0.015) / rate;
      if (first - profile.onset > 0.0011)
        throw Error(`Late attack for ${id} ${root}`);
    }
    {
      const nylon = id === "nylon";
      for (const midi of [
        40,
        45,
        48,
        54,
        57,
        63,
        66,
        72,
        ...(nylon ? [77, 83] : [78, 84]),
      ]) {
        const distinct = new Set<string>();
        for (const dynamic of nylon
          ? (["p", "mf", "f"] as const)
          : (["p", "f"] as const)) {
          for (const alternatePick of [true, false]) {
            const take = recordedTake(bank, {
              beat: 0,
              duration: 1,
              midi,
              playbackMode: "performance",
              dynamic,
              alternatePick,
            });
            if (!take || !sampleProfile(take.buffer)?.loop)
              throw Error(`Missing layer at ${midi}`);
            const samples = take.buffer.getChannelData(0);
            if (
              Math.abs(take.root - midi) > 1 ||
              !samples.some((v) => Math.abs(v) > 0.1)
            )
              throw Error(`Invalid take ${id} ${midi}`);
            distinct.add(
              samples.subarray(0, Math.round(rate * 0.05)).join(","),
            );
          }
        }
        if (distinct.size !== (nylon ? 6 : 4))
          throw Error("Repeated sample identity");
      }
    }
    const muted = new OfflineAudioContext(1, rate / 4, rate);
    deadRake(muted, 0, "down", 0.1, muted.destination, undefined, bank);
    const transient = (await muted.startRendering()).getChannelData(0);
    if (
      !transient.some((x) => Math.abs(x) > 0.001) ||
      transient.subarray(Math.ceil(rate / 10)).some((x) => x !== 0) ||
      transient.some((x) => !(Math.abs(x) < 1))
    )
      throw Error(`Invalid muted sweep for ${id}`);
    const ballad = arrangement("rhythm-pop", "ballad-1");
    if (!ballad) throw Error("Missing Ballad");
    const render = new OfflineAudioContext(1, rate, rate);
    for (const note of guitarPerformance(ballad)) {
      if (note.beat !== 0) continue;
      cleanString(
        render,
        bank,
        {
          ...note,
          durationMs: note.duration * 750,
          elapsedMs: 0,
          carry: false,
        },
        0,
        id,
      );
    }
    const sweep = (await render.startRendering()).getChannelData(0);
    if (
      !sweep
        .subarray(rate / 2, rate * 0.65)
        .some((value) => Math.abs(value) > 0.0001) ||
      sweep.subarray(rate * 0.75).some((value) => value !== 0) ||
      sweep.some((value) => !(Math.abs(value) < 1))
    ) {
      throw Error(`Invalid Ballad sustain or cutoff for ${id}`);
    }
    const harmonics = new Set<string>();
    for (const [key, midis, seconds, elapsed, opts] of cases) {
      const end = Math.round(rate * seconds);
      const c = new OfflineAudioContext(1, end + rate / 10, rate);
      for (const [i, midi] of midis.entries()) {
        const start = key === "arp" ? i * 0.18 : 0;
        const src = cleanString(
          c,
          bank,
          {
            ...opts,
            beat: 0,
            duration: seconds + elapsed,
            midi,
            durationMs: (seconds - start) * 1000,
            elapsedMs: elapsed * 1000,
            carry: elapsed > 0,
          },
          start,
          id,
        );
        if (!("buffer" in src)) throw Error(`Lost recording ${id} ${key}`);
      }
      const data = (await c.startRendering()).getChannelData(0);
      function rms(a: number, b: number) {
        let sum = 0;
        for (const v of data.subarray(a, b)) sum += v * v;
        return Math.sqrt(sum / (b - a));
      }
      let peak = 0;
      for (const x of data) peak = Math.max(peak, Math.abs(x));
      const attack = rms(0, rate / 20);
      const tail = rms(end - rate / 10, end - rate / 20);
      const after = rms(end, data.length);
      if (key.startsWith("harmonic-"))
        harmonics.add(data.subarray(0, Math.floor(rate * 0.04)).join(","));
      const row = { id, key, peak, attack, tail, after };
      if (!(peak < 1 && attack > 0 && tail > 0.00005 && after === 0))
        throw Error(JSON.stringify(row));
      results.push(row);
    }
    if (harmonics.size !== 3) throw Error("Indistinguishable harmonic renders");
  }
  return results;
}

/** Matched source and performed renders, bars 50–64 at the recorded 80 BPM. */
export async function comparePerformance() {
  const score = compileSong(ring);
  const rate = 44100;
  const start = 147;
  const seconds = 60 / score.bpm;
  const end = Math.ceil((score.loopBeats - start) * seconds * rate);
  const library = new InstrumentLibrary();
  const decode = new OfflineAudioContext(1, rate, rate);
  const results = [];
  const modes = ["precise", "natural", "performance"] as const;
  const expected = score.notes.filter((n) => n.beat >= start).length;
  for (const id of ["nylon", "steel", "electric"] as const) {
    const { bank } = await library.load(decode, id);
    let reference = 0;
    for (const mode of modes) {
      const notes = guitarPerformance(score, mode);
      const before = performance.now();
      const render = new OfflineAudioContext(2, end + rate / 10, rate);
      const mix = guitarLimiter(render);
      mix.connect(render.destination);
      let attacks = 0;
      for (const note of notes) {
        if (note.beat < start) continue;
        cleanString(
          render,
          bank,
          {
            ...note,
            durationMs: note.duration * seconds * 1000,
            elapsedMs: 0,
            carry: false,
          },
          (note.beat - start) * seconds,
          id,
          mix,
        );
        attacks++;
      }
      if (attacks !== expected) throw Error("Attack count changed");
      const scheduled = performance.now();
      const audio = await render.startRendering();
      const rendered = performance.now();
      let energy = 0;
      let peak = 0;
      for (let channel = 0; channel < 2; channel++) {
        const data = audio.getChannelData(channel);
        for (const v of data) {
          peak = Math.max(peak, Math.abs(v));
          energy += v * v;
        }
        if (data.subarray(end + 1).some((v) => v !== 0))
          throw Error(`Tail after stop: ${id}`);
      }
      if (!(peak > 0 && peak < 1)) throw Error(`Invalid peak: ${id} ${peak}`);
      const db = 10 * Math.log10(energy / (2 * audio.length));
      if (mode === "natural") reference = db;
      if (
        mode === "performance" &&
        (Math.abs(db - reference) > 2 || peak > 0.72)
      )
        throw Error(`Unbalanced ${id} mix: ${db} dB vs ${reference} dB`);
      if (bankFootprint(bank).bytes > 32 * 1024 * 1024)
        throw Error(`PCM budget exceeded: ${id}`);
      results.push({
        id,
        mode,
        decodedBytes: bankFootprint(bank).bytes,
        renderMs: Math.round(rendered - before),
        schedulingMs: Math.round(scheduled - before),
        rmsDb: db.toFixed(2),
        realtimeFactor: (
          (audio.duration * 1000) /
          (rendered - scheduled)
        ).toFixed(1),
        attacks,
        peak: peak.toFixed(3),
      });
    }
  }
  return results;
}

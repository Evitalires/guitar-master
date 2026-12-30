import { cleanString } from "../../src/audio/clean-guitar";
import { InstrumentLibrary } from "../../src/audio/instrument-library";
import type { GuitarAttack } from "../../src/audio/lab-backing";
import { sampleProfile } from "../../src/audio/sample-tail";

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
    "slide",
    [64],
    1,
    0,
    { fret: 5, gesture: { articulation: "slide", targetFret: 9 } },
  ],
  ["arp", chord, 2, 0, {}],
];
/** Offline only. Measure the same attack and release windows at each sample rate. */
export async function guitarFidelity(rate = 24000) {
  const library = new InstrumentLibrary();
  const results = [];
  const decode = new OfflineAudioContext(1, rate, rate);
  for (const id of ["nylon", "steel", "electric"] as const) {
    const { bank } = await library.load(decode, id);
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
      const row = { id, key, peak, attack, tail, after };
      if (!(peak < 1 && attack > 0 && tail > 0.00005 && after === 0))
        throw Error(JSON.stringify(row));
      results.push(row);
    }
  }
  return results;
}

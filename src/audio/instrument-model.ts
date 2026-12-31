import type { InstrumentId } from "./instrument-library";

type Band = readonly [BiquadFilterType, number, number, number];

// Broad corrections complement the body already present in the recordings.
// Air cavity, top plate, upper body and string brilliance respectively.
const bodies: Record<Exclude<InstrumentId, "electric">, readonly Band[]> = {
  nylon: [
    ["peaking", 98, 3, 1.35],
    ["peaking", 185, 2, 1.55],
    ["peaking", 410, 1.4, -1.1],
    ["highshelf", 3600, 1, -1.8],
  ],
  steel: [
    ["peaking", 110, 3, 1.05],
    ["peaking", 215, 2, 1.35],
    ["peaking", 485, 1.6, -1.25],
    ["peaking", 3100, 0.8, 1.25],
  ],
};
const driveCurve = Float32Array.from(
  { length: 1025 },
  (_, i) => Math.tanh((i / 512 - 1) * 1.55) / 1.55,
);

function filters(
  context: BaseAudioContext,
  input: AudioNode,
  bands: readonly Band[],
) {
  let out = input;
  for (const [type, hz, q, db] of bands) {
    const node = context.createBiquadFilter();
    node.type = type;
    node.frequency.value = Math.min(context.sampleRate * 0.45, hz);
    node.Q.value = q;
    node.gain.value = db;
    out = out.connect(node);
  }
  return out;
}

/** One voice, upstream of its release gate. No extra attacks or lookahead. */
export function instrumentModel(
  context: BaseAudioContext,
  input: AudioNode,
  id: InstrumentId,
  string: number,
  pressure: number,
) {
  if (id !== "electric") return filters(context, input, bodies[id]);
  const pickup = filters(context, input, [
    ["highpass", 65, -1, 0],
    ["peaking", 2110 + string * 95, 1.15, 2.1],
    ["highshelf", 4200, 1, -2.5],
  ]);
  // Compensate the input trim so light picking retains its written level.
  const trim = Math.max(0.65, Math.min(1.35, pressure));
  const pre = context.createGain();
  pre.gain.value = trim;
  const drive = context.createWaveShaper();
  drive.curve = driveCurve;
  const post = context.createGain();
  post.gain.value = 1 / trim;
  pickup.connect(pre).connect(drive).connect(post);
  // Closed cabinet bass resonance, midrange dip, cone presence and rolloff.
  return filters(context, post, [
    ["peaking", 115, 1.4, 1.6],
    ["peaking", 570, 0.85, -1.4],
    ["peaking", 2850, 1, 1.2],
    ["lowpass", 5300, -1, 0],
  ]);
}

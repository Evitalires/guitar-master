/** Sample-domain preparation, once per decoded recording, outside the scheduler. */
export interface PreparedSample {
  onset: number;
  trim: number;
  loop?: { buffer?: AudioBuffer; start: number; end: number; fade: number };
}
const prepared = new WeakMap<AudioBuffer, PreparedSample>();
export function sampleProfile(buffer: AudioBuffer) {
  return prepared.get(buffer);
}

export function analyzeAttack(data: Float32Array, rate: number) {
  // Leave one millisecond before the first transient. Never seek past a soft attack.
  const limit = Math.min(data.length, Math.floor(0.035 * rate));
  let first = 0;
  while (first < limit && Math.abs(data[first] ?? 0) < 0.015) first++;
  const offset =
    first === limit ? 0 : Math.max(0, first - Math.round(rate * 0.001));
  const count = Math.min(data.length - offset, Math.round(0.2 * rate));
  let power = 0;
  for (let i = 0; i < count; i++) power += (data[i + offset] ?? 0) ** 2;
  const rms = Math.sqrt(power / Math.max(count, 1));
  return {
    onset: offset / rate,
    trim: Math.min(1, Math.max(0.65, 0.29 / Math.max(rms, 0.001))),
  };
}

/** Match a stable sustain cycle to the end of the loop. A short smooth crossfade
 * leads into the samples immediately before the loop start, even for stereo. */
export function tailWindow(data: Float32Array, rate: number, midi: number) {
  const end = Math.floor(Math.min(data.length * 0.65, rate * 2));
  const fade = Math.round(rate * 0.045);
  if (end < fade * 7) return;
  const period = rate / (440 * 2 ** ((midi - 69) / 12));
  const cycles = Math.max(1, Math.round((0.37 * end) / period));
  let start = 0;
  let best = Number.POSITIVE_INFINITY;
  for (let delta = -5; delta <= 5; delta++) {
    const candidate = end - Math.round((cycles + delta) * period);
    if (candidate < fade * 3 || candidate > end - 2 * fade) continue;
    let error = 0;
    for (let j = 1; j <= fade; j += 4)
      error += ((data[end - j] ?? 0) - (data[candidate - j] ?? 0)) ** 2;
    if (error < best) {
      best = error;
      start = candidate;
    }
  }
  if (start) return { start, end, fade };
}
export function blendTail(
  data: Float32Array,
  start: number,
  end: number,
  fade: number,
) {
  for (let j = 0; j < fade; j++) {
    const weight = 0.5 - 0.5 * Math.cos((Math.PI * j) / (fade - 1));
    const index = end - fade + j;
    data[index] =
      (data[index] ?? 0) * (1 - weight) +
      (data[start - fade + j] ?? 0) * weight;
  }
}
export function prepareSample(buffer: AudioBuffer, midi: number) {
  const rate = buffer.sampleRate;
  const data = buffer.getChannelData(0);
  const profile: PreparedSample = analyzeAttack(data, rate);
  const window = tailWindow(data, rate, midi);
  if (window)
    profile.loop = {
      start: window.start / rate,
      end: window.end / rate,
      fade: window.fade,
    };
  prepared.set(buffer, profile);
}

// Only long holds need the crossfaded copy. Keep it with its original bank.
export function sustainBuffer(context: BaseAudioContext, buffer: AudioBuffer) {
  const loop = prepared.get(buffer)?.loop;
  if (!loop) return;
  if (loop.buffer) return loop.buffer;
  const rate = buffer.sampleRate;
  const end = Math.round(loop.end * rate);
  const copy = context.createBuffer(buffer.numberOfChannels, end, rate);
  for (let n = 0; n < buffer.numberOfChannels; n++) {
    const channel = copy.getChannelData(n);
    channel.set(buffer.getChannelData(n).subarray(0, end));
    blendTail(channel, Math.round(loop.start * rate), end, loop.fade);
  }
  loop.buffer = copy;
  return copy;
}
export function loopPosition(offset: number, start: number, end: number) {
  return offset < end ? offset : start + ((offset - end) % (end - start));
}

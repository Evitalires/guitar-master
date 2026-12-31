// Fixed post-model trims keep the layer selector and amplifier drive independent
// of mix level. Leave about 1 dB below Natural on the matched reference passage.
export const performanceTrim = {
  nylon: 10 ** (3 / 20),
  steel: 10 ** (4 / 20),
  electric: 10 ** (5 / 20),
};

// Unity through the normal range. A continuous slope at the knee avoids
// abrupt clipping of simultaneous strings without lookahead or makeup gain.
export function mixLevel(x: number) {
  const excess = Math.abs(x) - 0.72;
  return excess <= 0
    ? x
    : Math.sign(x) * (0.72 + 0.24 * Math.tanh(excess / 0.24));
}
const curve = Float32Array.from({ length: 2049 }, (_, i) =>
  mixLevel(i / 1024 - 1),
);
export function guitarLimiter(context: BaseAudioContext) {
  const limiter = context.createWaveShaper();
  limiter.curve = curve;
  return limiter;
}

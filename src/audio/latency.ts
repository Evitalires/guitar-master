// Times and offsets use the AudioContext frame clock shared with the worklet.
export function probeFrames(start: number, rate: number) {
  return [0, 1.14, 2.43].map((t) => start + Math.round(t * rate));
}

export function chirp(rate: number) {
  const length = Math.round(0.022 * rate);
  return Float32Array.from({ length }, (_, i) => {
    const phase = i / length;
    return (
      0.07 *
      Math.sin(Math.PI * phase) ** 2 *
      Math.sin(((2 * Math.PI * i) / rate) * (700 + 1450 * phase))
    );
  });
}

function findDelay(input: Float32Array, reference: Float32Array, rate: number) {
  // Coarse normalized correlation then sample-level refinement. Polarity
  // may be inverted. Reject weak and uncorrelated signals.
  const stride = Math.max(1, Math.floor(rate / 16000));
  let best = 0;
  let offset = 0;
  function scan(from: number, to: number, step: number) {
    let energy = 0;
    for (let i = 0; i < reference.length; i += step)
      energy += (reference[i] ?? 0) ** 2;
    for (let lag = from; lag <= to; lag += step) {
      let dot = 0;
      let power = 0;
      for (let i = 0; i < reference.length; i += step) {
        const v = input[lag + i] ?? 0;
        dot += v * (reference[i] ?? 0);
        power += v * v;
      }
      if ((power * step) / reference.length < 1e-8) continue;
      const score = Math.abs(dot) / Math.sqrt(power * energy);
      if (score > best) {
        best = score;
        offset = lag;
      }
    }
  }
  scan(0, rate, stride);
  const rough = offset;
  best = 0;
  scan(Math.max(0, rough - stride), Math.min(rate, rough + stride), 1);
  return best >= 0.48 ? (offset * 1000) / rate : null;
}

export class LatencyProbe {
  private readonly reference: Float32Array;
  private readonly input: Float32Array;
  private readonly starts: number[];
  private readonly delays: number[] = [];
  private filled = 0;
  constructor(
    private rate: number,
    start: number,
  ) {
    this.starts = probeFrames(start, rate);
    this.reference = chirp(rate);
    this.input = new Float32Array(rate + this.reference.length);
  }
  // undefined = still measuring, null = invalid. Keep only one response in RAM.
  push(samples: Float32Array, firstFrame: number): number | null | undefined {
    const start = this.starts[this.delays.length];
    if (start === undefined || firstFrame + samples.length <= start) return;
    const skip = Math.max(0, start - firstFrame);
    if (firstFrame + skip !== start + this.filled) return null;
    const count = Math.min(
      samples.length - skip,
      this.input.length - this.filled,
    );
    this.input.set(samples.subarray(skip, skip + count), this.filled);
    this.filled += count;
    if (this.filled !== this.input.length) return;
    const delay = findDelay(this.input, this.reference, this.rate);
    if (delay === null) return null;
    this.delays.push(delay);
    this.filled = 0;
    if (this.delays.length !== this.starts.length) return;
    if (Math.max(...this.delays) - Math.min(...this.delays) > 8) return null;
    return Math.round(this.delays.sort((a, b) => a - b)[1] ?? 0);
  }
}

export interface MpmResult {
  readonly frequency: number;
  readonly clarity: number;
}

/** Computes root-mean-square amplitude of an audio buffer. */
export function computeRms(buffer: Float32Array): number {
  if (buffer.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < buffer.length; i++) {
    const sample = buffer[i] ?? 0;
    sumSq += sample * sample;
  }
  return Math.sqrt(sumSq / buffer.length);
}

/**
 * Monophonic pitch detection using McLeod Pitch Method (NSDF + key maxima + parabolic interpolation).
 */
export function detectPitchMpm(
  buffer: Float32Array,
  sampleRate: number,
  minHz = 70,
  maxHz = 1450,
): MpmResult | null {
  const n = buffer.length;
  if (n < 64 || sampleRate <= 0) return null;

  const minLag = Math.max(2, Math.floor(sampleRate / maxHz));
  const maxLag = Math.min(n >> 1, Math.floor(sampleRate / minHz));
  if (maxLag <= minLag) return null;

  const nsdf = new Float32Array(maxLag + 1);
  let maxNsdf = 0;

  for (let tau = minLag; tau <= maxLag; tau++) {
    let acf = 0;
    let divisor = 0;
    const limit = n - tau;
    for (let i = 0; i < limit; i++) {
      const x0 = buffer[i] ?? 0;
      const x1 = buffer[i + tau] ?? 0;
      acf += x0 * x1;
      divisor += x0 * x0 + x1 * x1;
    }
    const val = divisor > 0 ? (2 * acf) / divisor : 0;
    nsdf[tau] = val;
    if (val > maxNsdf) {
      maxNsdf = val;
    }
  }

  if (maxNsdf < 0.5) {
    return null;
  }

  const threshold = maxNsdf * 0.85;
  let chosenTau = -1;
  for (let tau = minLag + 1; tau < maxLag; tau++) {
    const prev = nsdf[tau - 1] ?? 0;
    const curr = nsdf[tau] ?? 0;
    const next = nsdf[tau + 1] ?? 0;
    if (curr >= threshold && curr > prev && curr >= next) {
      chosenTau = tau;
      break;
    }
  }

  if (chosenTau < 0) {
    return null;
  }

  // Parabolic interpolation for sub-sample frequency precision
  const y0 = nsdf[chosenTau - 1] ?? 0;
  const y1 = nsdf[chosenTau] ?? 0;
  const y2 = nsdf[chosenTau + 1] ?? 0;
  const denom = 2 * (y0 - 2 * y1 + y2);
  const shift = Math.abs(denom) > 1e-9 ? (y0 - y2) / denom : 0;
  const refinedTau = chosenTau + Math.max(-0.5, Math.min(0.5, shift));

  return {
    frequency: sampleRate / refinedTau,
    clarity: maxNsdf,
  };
}

/** In-place radix-2 Cooley-Tukey FFT on power-of-2 real/imag arrays. */
function fftInPlace(real: Float32Array, imag: Float32Array): void {
  const n = real.length;
  let j = 0;
  for (let i = 0; i < n; i++) {
    if (i < j) {
      const tr = real[i] ?? 0;
      const ti = imag[i] ?? 0;
      real[i] = real[j] ?? 0;
      imag[i] = imag[j] ?? 0;
      real[j] = tr;
      imag[j] = ti;
    }
    let m = n >> 1;
    while (m >= 1 && j >= m) {
      j -= m;
      m >>= 1;
    }
    j += m;
  }

  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1;
    const angleStep = (-2 * Math.PI) / size;
    for (let start = 0; start < n; start += size) {
      for (let k = 0; k < half; k++) {
        const angle = k * angleStep;
        const wr = Math.cos(angle);
        const wi = Math.sin(angle);
        const evenIdx = start + k;
        const oddIdx = evenIdx + half;

        const or = real[oddIdx] ?? 0;
        const oi = imag[oddIdx] ?? 0;
        const tr = wr * or - wi * oi;
        const ti = wr * oi + wi * or;

        const er = real[evenIdx] ?? 0;
        const ei = imag[evenIdx] ?? 0;
        real[evenIdx] = er + tr;
        imag[evenIdx] = ei + ti;
        real[oddIdx] = er - tr;
        imag[oddIdx] = ei - ti;
      }
    }
  }
}

/** Estimate simultaneous pitches from local Hann spectrum maxima. Only used
 * on study attacks and their bounded strum recheck. Keep octaves distinct for independent written voices. */
export function studyPitches(
  buffer: Float32Array,
  rate: number,
  toleranceCents = 35,
): number[] {
  return spectralPeaks(buffer, rate, toleranceCents, 0.04).map((p) => p.midi);
}

export type SpectralPeak = { midi: number; strength: number };
export function spectralPeaks(
  buffer: Float32Array,
  rate: number,
  toleranceCents = 35,
  minPower = 0.0025,
): SpectralPeak[] {
  const n = buffer.length * 2;
  const real = new Float32Array(n);
  const imag = new Float32Array(n);
  for (let i = 0; i < buffer.length; i++)
    real[i] =
      (buffer[i] ?? 0) *
      (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (buffer.length - 1)));
  fftInPlace(real, imag);
  const end = Math.min(n / 2 - 1, Math.ceil((1450 * n) / rate));
  let peak = 0;
  for (let i = 0; i <= end; i++) {
    const power = (real[i] ?? 0) ** 2 + (imag[i] ?? 0) ** 2;
    real[i] = power;
    peak = Math.max(peak, power);
  }
  const pitches: SpectralPeak[] = [];
  for (let i = 1; i < end; i++) {
    const a = real[i - 1] ?? 0;
    const b = real[i] ?? 0;
    const c = real[i + 1] ?? 0;
    if (b <= a || b <= c || b < peak * minPower) continue;
    const hz = ((i + (0.5 * (a - c)) / (a - 2 * b + c)) * rate) / n;
    if (hz < 70) continue;
    const midi = 69 + 12 * Math.log2(hz / 440);
    if (Math.abs(midi - Math.round(midi)) <= toleranceCents / 100)
      pitches.push({ midi: Math.round(midi), strength: Math.sqrt(b / peak) });
  }
  return pitches;
}

/**
 * Computes a normalized 12-bin chromagram (C..B) from a power-of-2 time-domain buffer.
 */
export function computeChromaFft(
  buffer: Float32Array,
  sampleRate: number,
): number[] {
  const chroma = new Array<number>(12).fill(0);
  const n = buffer.length;
  if (n < 256 || (n & (n - 1)) !== 0 || sampleRate <= 0) {
    return chroma;
  }

  const real = new Float32Array(n);
  const imag = new Float32Array(n);
  const factor = (2 * Math.PI) / (n - 1);
  for (let i = 0; i < n; i++) {
    const hann = 0.5 * (1 - Math.cos(factor * i));
    real[i] = (buffer[i] ?? 0) * hann;
  }

  fftInPlace(real, imag);

  const half = n >> 1;
  for (let bin = 1; bin < half; bin++) {
    const freq = (bin * sampleRate) / n;
    if (freq < 80 || freq > 1450) continue;

    const midi = 69 + 12 * Math.log2(freq / 440);
    const nearest = Math.round(midi);
    if (Math.abs(midi - nearest) > 0.35) continue;

    const re = real[bin] ?? 0;
    const im = imag[bin] ?? 0;
    const power = re * re + im * im;
    const pc = ((nearest % 12) + 12) % 12;
    chroma[pc] = (chroma[pc] ?? 0) + power;
  }

  const total = chroma.reduce((acc, v) => acc + v, 0);
  if (total <= 0) {
    return chroma;
  }
  return chroma.map((v) => v / total);
}

// Narrow-band measurements on a stable open string. No waveform leaves the worker.
export function stringHarmonics(
  buffer: Float32Array,
  rate: number,
  hz: number,
) {
  function energy(f: number) {
    const coefficient = 2 * Math.cos((2 * Math.PI * f) / rate);
    let prev = 0;
    let older = 0;
    for (const x of buffer) {
      const next = x + coefficient * prev - older;
      older = prev;
      prev = next;
    }
    return Math.max(
      0,
      prev * prev + older * older - coefficient * prev * older,
    );
  }
  const root = energy(hz);
  if (root <= 0) return;
  const ratio = (n: number) => Math.min(10, Math.sqrt(energy(hz * n) / root));
  return { second: ratio(2), third: ratio(3) };
}

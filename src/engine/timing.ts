/** Resolve a written position once, without accumulating rounded subdivisions. */
export function quarterPosition(
  numerator: number,
  denominator: number,
): number {
  if (
    !Number.isSafeInteger(numerator) ||
    !Number.isSafeInteger(denominator) ||
    denominator <= 0
  ) {
    throw new RangeError(
      "Expected integer subdivisions with a positive denominator",
    );
  }
  return numerator / denominator;
}

interface CaptureReference {
  readonly sampleRateHz: number;
  /** Calibrated time of sample zero on the audible output timeline. */
  readonly sampleZeroMs: number;
}

/**
 * Positive means late. Delivery is metadata, independent of attack time.
 * Pass null for an uncertain attack sample or calibration to skip evaluation.
 */
export function attackOffsetMs(
  detection: {
    readonly attackSample: number | null;
    readonly deliveredMs: number;
  },
  audibleTargetMs: number,
  reference: CaptureReference | null,
): number | null {
  const { attackSample } = detection;
  if (
    !reference ||
    !Number.isFinite(reference.sampleRateHz) ||
    reference.sampleRateHz <= 0 ||
    attackSample === null ||
    !Number.isSafeInteger(attackSample) ||
    attackSample < 0
  ) {
    return null;
  }
  const elapsedMs = (attackSample * 1000) / reference.sampleRateHz;
  const offset = reference.sampleZeroMs + elapsedMs - audibleTargetMs;
  return Number.isFinite(offset) ? offset : null;
}

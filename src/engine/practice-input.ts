import { isChordChromaMatch } from "./grading";
import { STANDARD_TUNING_MIDI } from "./theory";
import { attackOffsetMs } from "./timing";
import type { PitchReading, TimelineEvent } from "./types";

export function measuredDelay(value: string): number | null {
  if (!/^\d+(\.\d+)?$/.test(value.trim())) return null;
  const ms = Number(value);
  return ms <= 1000 ? ms : null;
}

/** AudioContext frame zero is the scheduling origin. A measured round trip
 * shifts the detected onset back to the time of the audible target. */
export function inputTime(
  snapshot: { attackSample: number; deliveredMs: number },
  rate: number,
  delay: number | null,
  wait: boolean,
  segmentStart: number,
  maskedUntil: number,
  backing: boolean,
) {
  if (backing || (!wait && (delay === null || delay < 0 || delay > 1000)))
    return null;
  const at = attackOffsetMs(snapshot, 0, {
    sampleRateHz: rate,
    sampleZeroMs: wait ? 0 : -(delay ?? 0),
  });
  if (
    at === null ||
    !Number.isFinite(snapshot.deliveredMs) ||
    at < segmentStart ||
    at <= maskedUntil ||
    at > snapshot.deliveredMs
  )
    return null;
  return at;
}

export function confidentMatch(
  event: TimelineEvent,
  input: {
    clarity: number;
    reading: PitchReading | null;
    chroma: readonly number[] | null;
    rms: number;
  },
) {
  if (!(input.rms > 0 && input.rms < 0.95)) return false;
  if (event.kind === "chord") {
    if (input.reading && input.clarity >= 0.9) return false;
    const bins = input.chroma;
    return (
      !!bins &&
      bins.length === 12 &&
      bins.every((v) => Number.isFinite(v) && v >= 0 && v <= 1) &&
      Math.abs(bins.reduce((a, b) => a + b, 0) - 1) < 0.001 &&
      isChordChromaMatch(bins, event.pitchClasses)
    );
  }
  const open = STANDARD_TUNING_MIDI[event.row];
  return (
    open !== undefined &&
    input.clarity >= 0.9 &&
    input.clarity <= 1 &&
    input.reading !== null &&
    Math.abs(input.reading.cents) <= 35 &&
    input.reading.nearestMidi === open + event.fret
  );
}

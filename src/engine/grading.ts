import type { TimelineEvent } from "./types";

export const TIMING_WINDOW_BEATS = 0.45;
export const ON_TIME_MS = 100;

export type TimingFeedback = "Perfect!" | "A bit early" | "A bit late";

/** Returns the latest beat at which an event can still be hit. */
export function eventEndWindowBeat(event: TimelineEvent): number {
  return event.kind === "note"
    ? event.beat + TIMING_WINDOW_BEATS
    : event.beat + event.duration - 0.25;
}

/** Converts a beat delta (currentBeat - targetBeat) into milliseconds at a given BPM. */
export function beatOffsetToMs(beatDelta: number, bpm: number): number {
  if (!Number.isFinite(bpm) || bpm <= 0) {
    return 0;
  }
  return (beatDelta * 60_000) / bpm;
}

/** Classifies a timing offset in milliseconds into human-readable feedback. */
export function evaluateTimingFeedback(offsetMs: number): TimingFeedback {
  if (Math.abs(offsetMs) <= ON_TIME_MS) {
    return "Perfect!";
  }
  return offsetMs < 0 ? "A bit early" : "A bit late";
}

/** Converts accuracy [0..1] into a 0..3 star rating. */
export function computeStars(accuracy: number | null): 0 | 1 | 2 | 3 {
  if (accuracy === null) return 0;
  if (accuracy >= 0.95) return 3;
  if (accuracy >= 0.8) return 2;
  if (accuracy >= 0.6) return 1;
  return 0;
}

/** Bumps speed by +10% (up to 200%) when pass accuracy >= 80%. */
export function computeNextSpeed(
  currentSpeed: number,
  accuracy: number,
): number {
  if (accuracy >= 0.8 && currentSpeed < 200) {
    return Math.min(200, currentSpeed + 10);
  }
  return currentSpeed;
}

/** Verifies whether a 12-bin chromagram matches all target chord pitch classes. */
export function isChordChromaMatch(
  chroma: readonly number[],
  targetPitchClasses: readonly number[],
): boolean {
  if (chroma.length < 12 || targetPitchClasses.length === 0) {
    return false;
  }
  let totalEnergy = 0;
  for (const pc of targetPitchClasses) {
    const val = chroma[((pc % 12) + 12) % 12] ?? 0;
    if (val < 0.08) {
      return false;
    }
    totalEnergy += val;
  }
  return totalEnergy >= 0.6;
}

/** Verifies whether a detected monophonic pitch class matches the target pitch class. */
export function isMonophonicMatch(
  detectedPitchClass: number | null,
  targetPitchClass: number,
): boolean {
  if (detectedPitchClass === null) {
    return false;
  }
  return (
    ((detectedPitchClass % 12) + 12) % 12 ===
    ((targetPitchClass % 12) + 12) % 12
  );
}

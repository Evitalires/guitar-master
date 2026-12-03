import type { SrsCardState } from "./types";

const HOUR_MS = 3_600_000;
const MIN_EASE = 1.3;
const MAX_INTERVAL_HOURS = 24 * 60; // 60 days cap
const PASS_ACCURACY_THRESHOLD = 0.85;
const HIGH_DRIFT_MS = 120;

/** Creates an initial SRS card state marked immediately due. */
export function createInitialSrsState(
  itemId: string,
  nowMs: number,
): SrsCardState {
  return {
    itemId,
    masteryScore: 0,
    easeFactor: 2.5,
    intervalHours: 0,
    repetitions: 0,
    lastPracticedAt: nowMs,
    dueAt: nowMs,
  };
}

/**
 * Updates spaced-repetition scheduling after a completed pass.
 * Items below 85% accuracy or with >120ms avg timing drift are scheduled for quick review.
 */
export function updateSrsAfterPass(
  card: SrsCardState,
  accuracy: number,
  avgAbsOffsetMs: number,
  nowMs: number,
): SrsCardState {
  const clampedAcc = Math.max(0, Math.min(1, accuracy));
  const driftPenalty = avgAbsOffsetMs > HIGH_DRIFT_MS ? 0.1 : 0;
  const effectiveScore = Math.max(0, clampedAcc - driftPenalty);
  const blendedMastery =
    card.repetitions === 0
      ? effectiveScore
      : Number((card.masteryScore * 0.4 + effectiveScore * 0.6).toFixed(4));

  const passed =
    clampedAcc >= PASS_ACCURACY_THRESHOLD && avgAbsOffsetMs <= HIGH_DRIFT_MS;

  if (!passed) {
    // Re-queue soon (4 hours if near threshold, immediate if low)
    const retryHours = clampedAcc >= 0.7 ? 4 : 0;
    return {
      itemId: card.itemId,
      masteryScore: blendedMastery,
      easeFactor: Math.max(
        MIN_EASE,
        Number((card.easeFactor - 0.2).toFixed(2)),
      ),
      intervalHours: retryHours,
      repetitions: 0,
      lastPracticedAt: nowMs,
      dueAt: nowMs + retryHours * HOUR_MS,
    };
  }

  const nextReps = card.repetitions + 1;
  const nextEase = Math.max(
    MIN_EASE,
    Number((card.easeFactor + (0.1 - (1 - clampedAcc) * 0.5)).toFixed(2)),
  );
  const nextIntervalHours =
    nextReps === 1
      ? 24
      : nextReps === 2
        ? 72
        : Math.min(
            MAX_INTERVAL_HOURS,
            Math.round(card.intervalHours * nextEase),
          );

  return {
    itemId: card.itemId,
    masteryScore: blendedMastery,
    easeFactor: nextEase,
    intervalHours: nextIntervalHours,
    repetitions: nextReps,
    lastPracticedAt: nowMs,
    dueAt: nowMs + nextIntervalHours * HOUR_MS,
  };
}

/** Returns true when an SRS item is currently due for review. */
export function isCardDue(card: SrsCardState, nowMs: number): boolean {
  return card.dueAt <= nowMs;
}

/** Returns all due SRS items sorted by most overdue and lowest mastery first. */
export function getDueItems(
  cards: readonly SrsCardState[],
  nowMs: number,
): SrsCardState[] {
  return cards
    .filter((c) => isCardDue(c, nowMs))
    .sort((a, b) => {
      if (a.masteryScore !== b.masteryScore) {
        return a.masteryScore - b.masteryScore;
      }
      return a.dueAt - b.dueAt;
    });
}

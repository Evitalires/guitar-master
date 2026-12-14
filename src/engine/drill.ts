/** Pure pair-switch drill sequencing for the C <-> G style exercise. */

export type PairSide = "left" | "right";

export interface PairDrillStep {
  /** Zero-based step in the rendered sequence. */
  readonly index: number;
  readonly side: PairSide;
  readonly chord: string;
}

/** Alternating chord steps, starting on the left chord. */
export function pairSequence(
  leftChord: string,
  rightChord: string,
  steps: number,
): PairDrillStep[] {
  const total = Math.max(0, Math.floor(steps));
  return Array.from({ length: total }, (_, index) => ({
    index,
    side: index % 2 === 0 ? "left" : "right",
    chord: index % 2 === 0 ? leftChord : rightChord,
  }));
}

/** The opposite side of the pair. */
export function otherSide(side: PairSide): PairSide {
  return side === "left" ? "right" : "left";
}

/** Progress percentage for completed repetitions against a target. */
export function pairProgress(reps: number, target: number): number {
  const goal = Math.max(1, Math.floor(target));
  const done = Math.min(goal, Math.max(0, Math.floor(reps)));
  return Math.round((done / goal) * 100);
}

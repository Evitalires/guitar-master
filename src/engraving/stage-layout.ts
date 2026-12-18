/** Experimental height-aware plan; not used by the production renderer. */
export interface ReviewStagePlan {
  readonly staffHeight: number;
  readonly tabHeight: number;
  readonly stageHeight: number;
  readonly fits: boolean;
  readonly overflowPx: number;
}

/** Available height is the measured player budget AFTER controls, not viewport height. */
export function planReviewStage(
  mode: "standard" | "standard-tab",
  availableHeight: number,
  compactLandscape: boolean,
): ReviewStagePlan {
  if (!Number.isFinite(availableHeight) || availableHeight < 0) {
    throw new RangeError("Stage budget must be finite and nonnegative");
  }
  // Preserve the approved wide/portrait reference. The compact landscape TAB
  // minimum of 120 CSS px is experimental and requires physical validation.
  const staffHeight = mode === "standard" ? 240 : 120;
  const tabHeight =
    mode === "standard"
      ? 0
      : compactLandscape
        ? Math.max(
            120,
            Math.min(240, Math.floor(availableHeight - staffHeight)),
          )
        : 240;
  const stageHeight = staffHeight + tabHeight;
  const overflowPx = Math.max(0, stageHeight - availableHeight);
  return {
    staffHeight,
    tabHeight,
    stageHeight,
    fits: overflowPx === 0,
    overflowPx,
  };
}

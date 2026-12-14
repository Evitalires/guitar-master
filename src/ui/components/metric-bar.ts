export type MetricTone = "primary" | "secondary" | "tertiary";

/** Maps a numeric value onto a 0–100 percentage, clamped for safe rendering. */
export function clampPercent(value: number, max = 100): number {
  if (!Number.isFinite(value) || max <= 0) {
    return 0;
  }

  const ratio = (value / max) * 100;
  return Math.min(100, Math.max(0, ratio));
}

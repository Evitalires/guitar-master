import { type RhythmChart, measurePulses } from "./rhythm-chart";

export interface Landing {
  beat: number;
  gestureFrom?: string;
  string?: number;
  step?: number;
}

// The highest sounding voice marks a chord once, above the stack.
export function landings(
  chart: RhythmChart,
  follow: "notes" | "beat",
): Landing[] {
  const targets = new Map<number, Landing>();
  for (const e of chart.events) {
    if (!e.attack) continue;
    if (
      (targets.get(e.beat)?.step ?? Number.NEGATIVE_INFINITY) <= (e.step ?? 0)
    )
      targets.set(e.beat, {
        beat: e.beat,
        string: e.string,
        step: e.step,
        gestureFrom: e.gestureFrom,
      });
  }
  return follow === "notes"
    ? [...targets.values()]
    : measurePulses(chart).map(({ beat }) => targets.get(beat) ?? { beat });
}

export function ballAt(
  targets: readonly Landing[],
  beat: number,
  length: number,
  y: (target: Landing) => number,
  reduced: boolean,
) {
  const first = targets[0];
  const last = targets.at(-1);
  if (!first || !last || beat < 0) return;
  let lo = 0;
  let hi = targets.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if ((targets[mid]?.beat ?? Number.POSITIVE_INFINITY) <= beat) lo = mid + 1;
    else hi = mid;
  }
  const a = targets[lo - 1] ?? last;
  const b = targets[lo] ?? first;
  const from = a.beat - (lo === 0 ? length : 0);
  const to = b.beat + (lo === targets.length ? length : 0);
  const phase = (beat - from) / (to - from);
  // A five-pixel radius and one pixel of stroke must stay in the slot.
  const clearance = 6;
  const start = Math.max(clearance, y(a));
  const end = Math.max(clearance, y(b));
  const apex = Math.min(start, end) - 24;
  // This lower bound keeps the entire quadratic at or below the top edge.
  const control = Math.max(
    2 * apex - (start + end) / 2,
    clearance - Math.sqrt((start - clearance) * (end - clearance)),
  );
  const remaining = 1 - phase;
  return {
    beat: a.beat,
    phase,
    y: reduced
      ? start
      : Math.max(
          clearance,
          remaining * remaining * start +
            2 * phase * remaining * control +
            phase * phase * end,
        ),
  };
}

import { latestAttack } from "../../renderer/highway-songs";
import type { LoopPosition } from "../../renderer/playback-clock";

/** Inspect the projected occurrence without updating any component state. */
export function markProjection(
  element: Pick<HTMLElement, "dataset">,
  events: readonly { id: string; beat: number }[],
  position: LoopPosition,
) {
  const { absoluteBeat, beat, lap, traversal } = position;
  const id = absoluteBeat < 0 ? "" : (latestAttack(events, beat)?.id ?? "");
  const data = element.dataset;
  if (
    data.eventId === id &&
    data.lap === String(lap) &&
    data.traversal === String(traversal)
  )
    return;
  data.eventId = id;
  data.lap = String(lap);
  data.traversal = String(traversal);
}

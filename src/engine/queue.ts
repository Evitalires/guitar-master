import type { QueueItem } from "./types";

export interface QueueAppendResult {
  readonly queue: QueueItem[];
  readonly selectedIndex: number;
}

/** Preserve user edits made before asynchronous saved-state hydration finishes. */
export function resolveQueueAfterHydration(
  restoredQueue: readonly QueueItem[],
  currentQueue: readonly QueueItem[],
  hasPendingEdits: boolean,
): QueueItem[] {
  return [...(hasPendingEdits ? currentQueue : restoredQueue)];
}

/** Append an exercise and return the queue item that should remain active. */
export function appendQueueItem(
  queue: readonly QueueItem[],
  selectedIndex: number,
  item: QueueItem,
): QueueAppendResult {
  return appendQueueItems(queue, selectedIndex, [item]);
}

export function appendQueueItems(
  queue: readonly QueueItem[],
  selectedIndex: number,
  items: readonly QueueItem[],
): QueueAppendResult {
  const nextQueue = [...queue, ...items];
  return {
    queue: nextQueue,
    selectedIndex:
      queue.length === 0
        ? 0
        : Math.min(Math.max(selectedIndex, 0), queue.length - 1),
  };
}

/** Returns the next items after Now for the inline queue preview. */
export function getUpcomingExercises(
  queue: readonly QueueItem[],
  selectedIndex: number,
  limit = 5,
): QueueItem[] {
  const start = Math.max(0, selectedIndex + 1);
  return queue.slice(start, start + Math.max(0, limit));
}

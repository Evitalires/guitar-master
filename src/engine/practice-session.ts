import type { QueueItem } from "./types";

/** One source of truth for the editable routine, current exercise, and preview. */
export interface PracticeSessionState {
  readonly queue: QueueItem[];
  readonly selectedIndex: number;
}

export function createPracticeSessionState(
  queue: readonly QueueItem[] = [],
): PracticeSessionState {
  return { queue: [...queue], selectedIndex: 0 };
}

export function appendPracticeExercises(
  session: PracticeSessionState,
  additions: readonly QueueItem[],
): PracticeSessionState {
  if (additions.length === 0) return session;
  return {
    queue: [...session.queue, ...additions],
    selectedIndex: session.queue.length === 0 ? 0 : session.selectedIndex,
  };
}

export function selectPracticeExercise(
  session: PracticeSessionState,
  index: number,
): PracticeSessionState {
  if (index < 0 || index >= session.queue.length) return session;
  return { ...session, selectedIndex: index };
}

export function removePracticeExercise(
  session: PracticeSessionState,
  index: number,
): PracticeSessionState {
  if (index < 0 || index >= session.queue.length) return session;
  const queue = session.queue.filter((_, itemIndex) => itemIndex !== index);
  const removingSelected = index === session.selectedIndex;
  const selectedIndex =
    queue.length === 0
      ? 0
      : index < session.selectedIndex
        ? session.selectedIndex - 1
        : removingSelected
          ? Math.min(index, queue.length - 1)
          : session.selectedIndex;
  return { queue, selectedIndex };
}

export function movePracticeExercise(
  session: PracticeSessionState,
  index: number,
  direction: -1 | 1,
): PracticeSessionState {
  const target = index + direction;
  if (index < 0 || target < 0 || index >= session.queue.length) return session;
  const queue = [...session.queue];
  const currentItem = queue[index];
  const targetItem = queue[target];
  if (!currentItem || !targetItem) return session;
  queue[index] = targetItem;
  queue[target] = currentItem;
  const selectedIndex =
    session.selectedIndex === index
      ? target
      : session.selectedIndex === target
        ? index
        : session.selectedIndex;
  return { queue, selectedIndex };
}

export function replacePracticeQueue(
  queue: readonly QueueItem[],
): PracticeSessionState {
  return { queue: [...queue], selectedIndex: 0 };
}

export function resolvePracticeSessionAfterHydration(
  restoredQueue: readonly QueueItem[],
  currentSession: PracticeSessionState,
  hasPendingEdits: boolean,
): PracticeSessionState {
  return hasPendingEdits ? currentSession : replacePracticeQueue(restoredQueue);
}

export function getCurrentPracticeExercise(
  session: PracticeSessionState,
): QueueItem | undefined {
  return session.queue[session.selectedIndex] ?? session.queue[0];
}

export function getUpcomingPracticeExercises(
  session: PracticeSessionState,
  limit = 5,
): QueueItem[] {
  const start = Math.max(0, session.selectedIndex + 1);
  return session.queue.slice(start, start + Math.max(0, limit));
}

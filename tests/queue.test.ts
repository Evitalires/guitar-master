import { describe, expect, it } from "bun:test";
import {
  appendQueueItem,
  appendQueueItems,
  getUpcomingExercises,
  resolveQueueAfterHydration,
} from "../src/engine/queue";
import type { QueueItem } from "../src/engine/types";
import {
  clearLegacyStarterQueue,
  defaultAppState,
  migratePersistedQueue,
} from "../src/storage/db";
const current: QueueItem = {
  id: "current_c_major",
  type: "scale",
  root: 0,
  scale: "Major (Ionian)",
};

const added: QueueItem = {
  id: "added_a7",
  type: "chord",
  root: 9,
  quality: "7",
};

describe("practice queue updates", () => {
  it("starts empty until the learner adds an exercise", () => {
    expect(defaultAppState().queue).toEqual([]);
  });

  it("clears the old built-in queue without clearing a custom queue", () => {
    const starter: QueueItem = {
      id: "default_c_major",
      type: "scale",
      root: 0,
      scale: "Major (Ionian)",
    };
    expect(clearLegacyStarterQueue([starter])).toEqual([]);
    expect(clearLegacyStarterQueue([current])).toEqual([current]);
  });

  it("clears the eight-item starter routine shown in the routine modal", () => {
    const oldRoutine: QueueItem[] = [
      { id: "old-1", type: "scale", root: 7, scale: "Mixolydian" },
      { id: "old-2", type: "scale", root: 0, scale: "Major (Ionian)" },
      { id: "old-3", type: "scale", root: 2, scale: "Dorian" },
      { id: "old-4", type: "scale", root: 9, scale: "Natural minor (Aeolian)" },
      { id: "old-5", type: "scale", root: 4, scale: "Minor pentatonic" },
      { id: "old-6", type: "chord", root: 9, quality: "7" },
      { id: "old-7", type: "chord", root: 2, quality: "m7" },
      { id: "old-8", type: "chord", root: 7, quality: "7" },
    ];

    expect(migratePersistedQueue(oldRoutine, 0)).toEqual([]);
    expect(migratePersistedQueue(oldRoutine, 1)).toEqual(oldRoutine);
  });

  it("does not let saved state overwrite exercises added before hydration", () => {
    const persisted: QueueItem[] = [current];
    const pending = [added];

    expect(resolveQueueAfterHydration(persisted, pending, true)).toEqual(
      pending,
    );
    expect(resolveQueueAfterHydration(persisted, pending, false)).toEqual(
      persisted,
    );
  });

  it("keeps Now active and shows each added exercise in Up Next", () => {
    const first = appendQueueItem([], 0, current);
    expect(first.selectedIndex).toBe(0);
    expect(getUpcomingExercises(first.queue, first.selectedIndex)).toEqual([]);

    const second = appendQueueItem(first.queue, first.selectedIndex, added);
    expect(second.selectedIndex).toBe(0);
    expect(second.queue).toEqual([current, added]);
    expect(getUpcomingExercises(second.queue, second.selectedIndex)).toEqual([
      added,
    ]);
  });

  it("keeps the current exercise when an elective adds multiple items", () => {
    const elective: QueueItem = {
      id: "elective_d_dorian",
      type: "scale",
      root: 2,
      scale: "Dorian",
    };
    const first = appendQueueItem([], 0, current);
    const next = appendQueueItems(first.queue, first.selectedIndex, [
      added,
      elective,
    ]);

    expect(next.selectedIndex).toBe(0);
    expect(getUpcomingExercises(next.queue, next.selectedIndex)).toEqual([
      added,
      elective,
    ]);
  });
});

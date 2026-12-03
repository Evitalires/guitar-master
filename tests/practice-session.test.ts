import { describe, expect, it } from "bun:test";
import {
  appendPracticeExercises,
  createPracticeSessionState,
  getCurrentPracticeExercise,
  getUpcomingPracticeExercises,
  removePracticeExercise,
  resolvePracticeSessionAfterHydration,
  selectPracticeExercise,
} from "../src/engine/practice-session";
import type { QueueItem } from "../src/engine/types";

const cMajor: QueueItem = {
  id: "scale-c-major",
  type: "scale",
  root: 0,
  scale: "Major (Ionian)",
};

const aMinor: QueueItem = {
  id: "chord-a-minor",
  type: "chord",
  root: 9,
  quality: "m",
};

const dDorian: QueueItem = {
  id: "elective-d-dorian",
  type: "scale",
  root: 2,
  scale: "Dorian",
};

describe("shared practice session state", () => {
  it("starts with an empty routine and no Now or Up Next exercise", () => {
    const session = createPracticeSessionState();

    expect(session.queue).toEqual([]);
    expect(getCurrentPracticeExercise(session)).toBeUndefined();
    expect(getUpcomingPracticeExercises(session)).toEqual([]);
  });

  it("keeps a newly added exercise when saved state finishes loading", () => {
    const pending = appendPracticeExercises(createPracticeSessionState(), [
      dDorian,
    ]);
    const hydrated = resolvePracticeSessionAfterHydration(
      [cMajor, aMinor],
      pending,
      true,
    );

    expect(hydrated.queue).toEqual([dDorian]);
    expect(getCurrentPracticeExercise(hydrated)).toEqual(dDorian);
    expect(getUpcomingPracticeExercises(hydrated)).toEqual([]);
  });

  it("adds exercises to one queue while deriving Now and Up Next from it", () => {
    const empty = createPracticeSessionState();
    const withFirst = appendPracticeExercises(empty, [cMajor]);

    expect(withFirst.queue).toEqual([cMajor]);
    expect(getCurrentPracticeExercise(withFirst)).toEqual(cMajor);
    expect(getUpcomingPracticeExercises(withFirst)).toEqual([]);

    const withMore = appendPracticeExercises(withFirst, [aMinor, dDorian]);

    expect(withMore.queue).toEqual([cMajor, aMinor, dDorian]);
    expect(getCurrentPracticeExercise(withMore)).toEqual(cMajor);
    expect(getUpcomingPracticeExercises(withMore)).toEqual([aMinor, dDorian]);

    const onChord = selectPracticeExercise(withMore, 1);
    expect(getCurrentPracticeExercise(onChord)).toEqual(aMinor);
    expect(getUpcomingPracticeExercises(onChord)).toEqual([dDorian]);
  });

  it("updates the current and upcoming exercises when a queue item is removed", () => {
    const withExercises = appendPracticeExercises(
      createPracticeSessionState(),
      [cMajor, aMinor, dDorian],
    );
    const afterRemovingNow = removePracticeExercise(
      selectPracticeExercise(withExercises, 1),
      1,
    );

    expect(afterRemovingNow.queue).toEqual([cMajor, dDorian]);
    expect(getCurrentPracticeExercise(afterRemovingNow)).toEqual(dDorian);
    expect(getUpcomingPracticeExercises(afterRemovingNow)).toEqual([]);

    const remaining = removePracticeExercise(afterRemovingNow, 1);
    expect(remaining.queue).toEqual([cMajor]);
    expect(getCurrentPracticeExercise(remaining)).toEqual(cMajor);

    const empty = removePracticeExercise(remaining, 0);
    expect(empty.queue).toEqual([]);
    expect(getCurrentPracticeExercise(empty)).toBeUndefined();
    expect(getUpcomingPracticeExercises(empty)).toEqual([]);
  });
});

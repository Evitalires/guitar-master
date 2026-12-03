import { describe, expect, it } from "bun:test";
import {
  createInitialSrsState,
  getDueItems,
  isCardDue,
  updateSrsAfterPass,
} from "../src/engine/srs";

describe("spaced repetition scheduler", () => {
  const t0 = 1_700_000_000_000;

  it("initializes cards as immediately due", () => {
    const card = createInitialSrsState("c-major", t0);
    expect(isCardDue(card, t0)).toBe(true);
    expect(card.repetitions).toBe(0);
  });

  it("grows interval on passing accuracy (>= 85%) and low drift", () => {
    let card = createInitialSrsState("c-major", t0);
    card = updateSrsAfterPass(card, 0.92, 40, t0);
    expect(card.repetitions).toBe(1);
    expect(card.intervalHours).toBe(24);
    expect(isCardDue(card, t0 + 3_600_000)).toBe(false);

    card = updateSrsAfterPass(card, 0.95, 30, t0 + 24 * 3_600_000);
    expect(card.repetitions).toBe(2);
    expect(card.intervalHours).toBe(72);
  });

  it("resets repetitions and schedules quick retry when accuracy < 85% or drift > 120ms", () => {
    let card = createInitialSrsState("a-blues", t0);
    card = updateSrsAfterPass(card, 0.95, 30, t0);
    expect(card.repetitions).toBe(1);

    const failedLowAcc = updateSrsAfterPass(card, 0.65, 50, t0 + 1000);
    expect(failedLowAcc.repetitions).toBe(0);
    expect(failedLowAcc.intervalHours).toBe(0);
    expect(isCardDue(failedLowAcc, t0 + 1000)).toBe(true);

    const failedHighDrift = updateSrsAfterPass(card, 0.9, 150, t0 + 1000);
    expect(failedHighDrift.repetitions).toBe(0);
    expect(failedHighDrift.intervalHours).toBe(4);
  });

  it("sorts due items by lowest masteryScore first", () => {
    const a = { ...createInitialSrsState("a", t0), masteryScore: 0.7 };
    const b = { ...createInitialSrsState("b", t0), masteryScore: 0.3 };
    const future = {
      ...createInitialSrsState("future", t0),
      masteryScore: 0.9,
      dueAt: t0 + 86_400_000,
    };

    const due = getDueItems([a, future, b], t0);
    expect(due.map((c) => c.itemId)).toEqual(["b", "a"]);
  });
});

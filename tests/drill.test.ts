import { describe, expect, it } from "bun:test";
import { otherSide, pairProgress, pairSequence } from "../src/engine/drill";

describe("pair-switch drill", () => {
  it("alternates the two chords from the left side", () => {
    expect(pairSequence("C", "G", 5)).toEqual([
      { index: 0, side: "left", chord: "C" },
      { index: 1, side: "right", chord: "G" },
      { index: 2, side: "left", chord: "C" },
      { index: 3, side: "right", chord: "G" },
      { index: 4, side: "left", chord: "C" },
    ]);
  });

  it("guards empty and fractional step counts", () => {
    expect(pairSequence("C", "G", 0)).toEqual([]);
    expect(pairSequence("C", "G", -4)).toEqual([]);
    expect(pairSequence("C", "G", 3.8)).toHaveLength(3);
  });

  it("flips sides", () => {
    expect(otherSide("left")).toBe("right");
    expect(otherSide("right")).toBe("left");
  });

  it("reports bounded progress", () => {
    expect(pairProgress(0, 8)).toBe(0);
    expect(pairProgress(2, 8)).toBe(25);
    expect(pairProgress(8, 8)).toBe(100);
    expect(pairProgress(99, 8)).toBe(100);
    expect(pairProgress(-3, 8)).toBe(0);
    expect(pairProgress(1, 0)).toBe(100);
  });
});

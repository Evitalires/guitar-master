import { describe, expect, it } from "bun:test";
import {
  beatOffsetToMs,
  computeNextSpeed,
  computeStars,
  evaluateTimingFeedback,
  eventEndWindowBeat,
  isChordChromaMatch,
  isMonophonicMatch,
} from "../src/engine/grading";
import { createChordEvent, generateScaleEvents } from "../src/engine/theory";

describe("timing & star grading", () => {
  it("calculates event end windows for notes and chords", () => {
    const note = generateScaleEvents(0, "Major (Ionian)", 1).events[0];
    expect(note).toBeDefined();
    if (note) {
      expect(eventEndWindowBeat(note)).toBeCloseTo(0.45, 5);
    }
    const chord = createChordEvent(0, "M", 4, 4);
    expect(eventEndWindowBeat(chord)).toBeCloseTo(7.75, 5);
  });

  it("converts beat delta to ms and classifies feedback", () => {
    expect(beatOffsetToMs(0.05, 60)).toBeCloseTo(50, 5);
    expect(evaluateTimingFeedback(50)).toBe("Perfect!");
    expect(evaluateTimingFeedback(-140)).toBe("A bit early");
    expect(evaluateTimingFeedback(150)).toBe("A bit late");
  });

  it("computes star ratings and auto speed level-up", () => {
    expect(computeStars(null)).toBe(0);
    expect(computeStars(0.55)).toBe(0);
    expect(computeStars(0.6)).toBe(1);
    expect(computeStars(0.85)).toBe(2);
    expect(computeStars(0.95)).toBe(3);

    expect(computeNextSpeed(100, 0.85)).toBe(110);
    expect(computeNextSpeed(100, 0.79)).toBe(100);
    expect(computeNextSpeed(195, 0.9)).toBe(200);
  });
});

describe("pitch & chroma matching", () => {
  it("matches monophonic pitch classes with modulo 12 safety", () => {
    expect(isMonophonicMatch(4, 4)).toBe(true);
    expect(isMonophonicMatch(16, 4)).toBe(true);
    expect(isMonophonicMatch(null, 4)).toBe(false);
    expect(isMonophonicMatch(5, 4)).toBe(false);
  });

  it("accepts chord when all target pitch classes >= 0.08 and sum >= 0.6", () => {
    const chroma = new Array(12).fill(0.01);
    chroma[0] = 0.25; // C
    chroma[4] = 0.22; // E
    chroma[7] = 0.2; // G
    expect(isChordChromaMatch(chroma, [0, 4, 7])).toBe(true);
  });

  it("rejects chord when a required tone is below 0.08 or sum < 0.6", () => {
    const missingThird = new Array(12).fill(0.01);
    missingThird[0] = 0.45;
    missingThird[4] = 0.04;
    missingThird[7] = 0.35;
    expect(isChordChromaMatch(missingThird, [0, 4, 7])).toBe(false);

    const lowTotal = new Array(12).fill(0.01);
    lowTotal[0] = 0.15;
    lowTotal[4] = 0.15;
    lowTotal[7] = 0.15;
    expect(isChordChromaMatch(lowTotal, [0, 4, 7])).toBe(false);
  });
});

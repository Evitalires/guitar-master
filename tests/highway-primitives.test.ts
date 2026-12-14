import { describe, expect, it } from "bun:test";
import {
  hitLinePress,
  hitPressAmount,
} from "../src/renderer/highway-primitives";
import { HIGHWAY_HIT_LATERAL } from "../src/renderer/highway-projection";

describe("hit press animation", () => {
  it("pushes quickly, holds, releases and rests", () => {
    expect(hitPressAmount(0)).toBe(0);
    expect(hitPressAmount(45)).toBeCloseTo(0.5, 5);
    expect(hitPressAmount(90)).toBe(1);
    expect(hitPressAmount(300)).toBe(1);
    expect(hitPressAmount(520)).toBe(1);
    expect(hitPressAmount(660)).toBeCloseTo(0.5, 5);
    expect(hitPressAmount(800)).toBe(0);
    expect(hitPressAmount(1200)).toBe(0);
  });

  it("loops and stays inside the 0..1 range", () => {
    expect(hitPressAmount(1500)).toBe(0);
    expect(hitPressAmount(1590)).toBe(1);
    expect(hitPressAmount(1590 + 1500)).toBe(1);
    expect(hitPressAmount(-1455)).toBeCloseTo(0.5, 5);

    for (let ms = 0; ms <= 3000; ms += 10) {
      const press = hitPressAmount(ms);
      expect(press).toBeGreaterThanOrEqual(0);
      expect(press).toBeLessThanOrEqual(1);
    }
  });

  it("ramps down after the hold instead of snapping", () => {
    const release = [520, 560, 600, 640, 680, 720, 760, 800].map((ms) =>
      hitPressAmount(ms),
    );
    for (let index = 1; index < release.length; index += 1) {
      const previous = release[index - 1] ?? 0;
      const current = release[index] ?? 0;
      expect(current).toBeLessThanOrEqual(previous);
    }
  });
});

describe("hit line press", () => {
  it("presses fully on the line and releases at the window edge", () => {
    expect(hitLinePress(HIGHWAY_HIT_LATERAL)).toBe(1);
    expect(hitLinePress(HIGHWAY_HIT_LATERAL + 0.04)).toBeCloseTo(0.5, 5);
    expect(hitLinePress(HIGHWAY_HIT_LATERAL - 0.04)).toBeCloseTo(0.5, 5);
    expect(hitLinePress(HIGHWAY_HIT_LATERAL + 0.08)).toBeCloseTo(0, 10);
    expect(hitLinePress(HIGHWAY_HIT_LATERAL - 0.08)).toBeCloseTo(0, 10);
    expect(hitLinePress(HIGHWAY_HIT_LATERAL + 0.5)).toBe(0);
  });

  it("rises monotonically as a note approaches the line", () => {
    const approach = [0.08, 0.06, 0.04, 0.02, 0].map((distance) =>
      hitLinePress(HIGHWAY_HIT_LATERAL - distance),
    );
    for (let index = 1; index < approach.length; index += 1) {
      const previous = approach[index - 1] ?? 0;
      const current = approach[index] ?? 0;
      expect(current).toBeGreaterThanOrEqual(previous);
      expect(current).toBeGreaterThanOrEqual(0);
      expect(current).toBeLessThanOrEqual(1);
    }
  });
});

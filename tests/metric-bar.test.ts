import { describe, expect, it } from "bun:test";
import { clampPercent } from "../src/ui/components/metric-bar";

describe("clampPercent", () => {
  it("maps a value onto a 0–100 percentage", () => {
    expect(clampPercent(25)).toBe(25);
    expect(clampPercent(400, 500)).toBe(80);
  });

  it("clamps out-of-range values", () => {
    expect(clampPercent(-10)).toBe(0);
    expect(clampPercent(150)).toBe(100);
  });

  it("returns 0 for invalid input or non-positive maximum", () => {
    expect(clampPercent(Number.NaN)).toBe(0);
    expect(clampPercent(Number.POSITIVE_INFINITY)).toBe(0);
    expect(clampPercent(50, 0)).toBe(0);
    expect(clampPercent(50, -1)).toBe(0);
  });
});

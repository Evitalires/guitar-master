import { expect, test } from "bun:test";
import { mixLevel } from "../src/audio/guitar-mix";
test("the stereo limiter keeps quiet passages linear and compresses overloads symmetrically", () => {
  let prior = 0;
  for (let i = 1; i <= 400; i++) {
    const x = i / 100;
    const level = mixLevel(x);
    if (x <= 0.72) expect(level).toBe(x);
    expect(mixLevel(-x)).toBe(-level);
    expect(level).toBeGreaterThanOrEqual(prior);
    expect(level).toBeLessThanOrEqual(0.96);
    prior = level;
  }
});

import { expect, test } from "bun:test";
import {
  analyzeAttack,
  blendTail,
  loopPosition,
  tailWindow,
} from "../src/audio/sample-tail";
test("trim leading silence with a one millisecond guard and never boost a quiet root", () => {
  const d = new Float32Array(48000);
  d.fill(0.1, 960);
  expect(analyzeAttack(d, 48000)).toEqual({ onset: 0.019, trim: 1 });
  d.fill(1);
  expect(analyzeAttack(d, 48000).trim).toBe(0.65);
  d.fill(0);
  expect(analyzeAttack(d, 48000).onset).toBe(0);
});
test("crossfade stays outside the attack and rejoins the original cycle", () => {
  for (const rate of [24000, 44100, 48000]) {
    const d = Float32Array.from(
      { length: rate },
      (_, i) => Math.sin((i * 2 * Math.PI * 440) / rate) * Math.exp(-i / rate),
    );
    const w = tailWindow(d, rate, 69);
    if (!w) throw Error();
    const { start, end, fade } = w;
    const original = d.slice();
    blendTail(d, start, end, fade);
    expect(d.slice(0, end - fade + 1)).toEqual(
      original.slice(0, end - fade + 1),
    );
    expect(d[end - 1]).toBe(original[start - 1]);
    expect(d.slice(end)).toEqual(original.slice(end));
    expect(loopPosition(end + 3 * (end - start) + 19, start, end)).toBe(
      start + 19,
    );
    expect(loopPosition(start - 1, start, end)).toBe(start - 1);
  }
  expect(tailWindow(new Float32Array(512), 48000, 64)).toBeUndefined();
});

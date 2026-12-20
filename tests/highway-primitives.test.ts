import { describe, expect, it } from "bun:test";
import {
  CHORD_CHEVRON_CYCLE_MS,
  chordChevronDirection,
  chordChevronPhase,
  highwayBadge,
  highwayMark,
  hitLinePress,
  hitPressAmount,
  recordHighwayMark,
} from "../src/renderer/highway-primitives";
import { HIGHWAY_HIT_LATERAL } from "../src/renderer/highway-projection";

describe("hit press animation", () => {
  it("labels timing with actual offsets and keeps on-time hits green without a badge", () => {
    expect(highwayBadge("perfect", 12)).toBeUndefined();
    expect(highwayBadge("early", -152.4)).toEqual({
      tone: "early",
      label: "EARLY · -152ms",
    });
    expect(highwayBadge("late", 218.6)).toEqual({
      tone: "late",
      label: "LATE · +219ms",
    });
    expect(highwayBadge("miss")).toEqual({ tone: "miss", label: "MISS" });
    const late = recordHighwayMark(undefined, 0, "A", "hit", 320);
    expect(recordHighwayMark(late, 0, "A", "ghost", 500)).toBe(late);
  });
  it("fades an unanswered note without overwriting a hit or wrong pitch", () => {
    const ghost = recordHighwayMark(undefined, 0, "A", "ghost", 100);
    expect(highwayMark(ghost, "A", 0, 100, false)?.ghostOpacity).toBe(1);
    expect(highwayMark(ghost, "A", 0, 190, false)?.ghostOpacity).toBeCloseTo(
      0.725,
    );
    expect(highwayMark(ghost, "A", 0, 280, false)?.ghostOpacity).toBe(0.45);
    expect(highwayMark(ghost, "A", 0, 100, true)?.ghostOpacity).toBe(0.45);
    expect(highwayMark(ghost, "A", 1, 300, false)).toBeUndefined();
    for (const state of ["hit", "missed"] as const) {
      const judged = recordHighwayMark(ghost, 0, "A", state, 150);
      expect(recordHighwayMark(judged, 0, "A", "ghost", 300)).toBe(judged);
      expect(highwayMark(judged, "A", 0, 300, false)?.state).toBe(state);
    }
  });
  it("uses one styleguide press per performed note, including when paused", () => {
    const marks = recordHighwayMark(undefined, 2, "e", "hit", 100);
    for (const ms of [0, 45, 90, 520, 660, 800]) {
      expect(highwayMark(marks, "e", 2, 100 + ms, false)).toEqual({
        state: "hit",
        press: hitPressAmount(ms),
      });
    }
    expect(highwayMark(marks, "e", 2, 1690, false)?.press).toBe(0);
    expect(highwayMark(marks, "e", 2, 100, true)?.press).toBe(1);
    expect(highwayMark(marks, "e", 3, 190, false)).toBeUndefined();
    expect(highwayMark(marks, "other", 2, 190, false)).toBeUndefined();
    expect(recordHighwayMark(marks, 2, "e", "hit", 360)).toBe(marks);
    expect(recordHighwayMark(marks, 2, "e", "missed", 450)).toBe(marks);
  });

  it("keeps misses unpressed, accepts a correction and resets on wrap", () => {
    const missed = recordHighwayMark(undefined, 0, "a", "missed", 10);
    expect(highwayMark(missed, "a", 0, 100, false)).toEqual({
      state: "missed",
      press: undefined,
    });
    const fixed = recordHighwayMark(missed, 0, "a", "hit", 120);
    expect(highwayMark(fixed, "a", 0, 210, false)?.press).toBe(1);
    const next = recordHighwayMark(fixed, 1, "b", "missed", 300);
    expect(highwayMark(next, "a", 1, 310, false)).toBeUndefined();
    expect(next.events.size).toBe(1);
  });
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

describe("chord slab chevrons", () => {
  it("points opposite to the strum label", () => {
    expect(chordChevronDirection("up")).toBe("down");
    expect(chordChevronDirection("down")).toBe("up");
    expect(chordChevronDirection()).toBe("down");
  });

  it("reuses the ChordSlab visual language for Mock Loop strum slabs", async () => {
    const primitives = await Bun.file(
      new URL("../src/renderer/highway-primitives.ts", import.meta.url),
    ).text();
    const start = primitives.indexOf("function drawStrumFace");
    const end = primitives.indexOf("export function drawChordSlab");
    const face = primitives.slice(start, end);

    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    expect(face).toContain("slabDepth(strum)");
    expect(face).toContain("CHORD_SLAB_TONES");
    expect(face).toContain("chordLabelBox");
    expect(face).toContain("pointsUp ? mirrorZ - z : z");
    expect(face).not.toContain("fillText(String(fret)");
    expect(face).toContain('ctx.fillText("PM"');
    expect(face).not.toContain('"down" ?');
  });

  it("loops a soft normalized flow phase", () => {
    expect(chordChevronPhase(0)).toBe(0);
    expect(chordChevronPhase(CHORD_CHEVRON_CYCLE_MS / 2)).toBeCloseTo(0.5, 6);
    expect(chordChevronPhase(CHORD_CHEVRON_CYCLE_MS)).toBe(0);
    expect(chordChevronPhase(-CHORD_CHEVRON_CYCLE_MS / 4)).toBeCloseTo(0.75, 6);
    for (let ms = 0; ms <= CHORD_CHEVRON_CYCLE_MS; ms += 120) {
      const phase = chordChevronPhase(ms);
      expect(phase).toBeGreaterThanOrEqual(0);
      expect(phase).toBeLessThan(1);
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

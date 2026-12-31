import { describe, expect, it } from "bun:test";
import {
  CHORD_CHEVRON_CYCLE_MS,
  PRACTICE_PILL_APPEARANCE,
  chordChevronDirection,
  chordChevronPhase,
  drawChordSlab,
  drawNotePill,
  drawPerformanceLabel,
  feedbackCenter,
  highwayBadge,
  highwayMark,
  hitLinePress,
  hitPressAmount,
  performanceText,
  recordHighwayMark,
  recordVerdict,
} from "../src/renderer/highway-primitives";
import {
  HIGHWAY_HIT_LATERAL,
  STAFF_TAB_SIZE_SCALE,
  resolveHighwayProjection,
} from "../src/renderer/highway-projection";

it("keeps Staff + TAB pill and chord bounds and type the same at either depth", () => {
  const labels: string[] = [];
  const fonts: number[] = [];
  const heights: number[] = [];
  const labelRows: number[] = [];
  const pillTops: number[] = [];
  let fills = 0;
  let gradients = 0;
  let shadows = 0;
  const noop = () => {};
  const canvas = {
    save: noop,
    restore: noop,
    beginPath: noop,
    moveTo: noop,
    lineTo: noop,
    roundRect: (_x: number, y: number, _width: number, height: number) => {
      pillTops.push(y);
      heights.push(height);
    },
    arc: noop,
    ellipse: () => shadows++,
    createLinearGradient: () => {
      gradients++;
      return { addColorStop: noop };
    },
    closePath: noop,
    clip: noop,
    fillRect: noop,
    stroke: noop,
    fill: () => fills++,
    measureText: (label: string) => ({ width: label.length * 8 }),
    font: "",
    fillText(this: { font: string }, label: string, _x: number, y: number) {
      labels.push(label);
      fonts.push(Number.parseFloat(this.font.split(" ")[1] ?? ""));
      labelRows.push(y);
    },
  } as unknown as CanvasRenderingContext2D;
  const projection = resolveHighwayProjection({ songLoopBeats: 4 });
  const note = {
    projection,
    extrusion: 0,
    durationWidth: 80,
    screenX: 100,
    travel: 0,
    z: 0.5,
    label: "3",
    above: "H",
    interval: "root",
  } as const;
  drawNotePill(canvas, note);
  const scaled = { ...note, sizeScale: STAFF_TAB_SIZE_SCALE, insetDepth: true };
  drawNotePill(canvas, scaled);
  expect(fills).toBe(2);
  expect(shadows).toBe(0);
  expect(heights[1]).toBeCloseTo((heights[0] ?? 0) * 1.1, 8);
  expect(fonts[2]).toBeCloseTo((fonts[0] ?? 0) * 1.1, 8);
  expect(fonts[3]).toBeCloseTo((fonts[1] ?? 0) * 1.1, 8);
  drawNotePill(canvas, { ...scaled, extrusion: 7 });
  expect(shadows).toBe(0);
  expect(heights[2]).toBe(heights[1]);
  expect(fonts.slice(4, 6)).toEqual(fonts.slice(2, 4));
  const chord = {
    projection,
    thickness: 0,
    screenX: 100,
    onsetX: 110,
    durationWidth: 80,
    label: "Em",
    showLabel: false,
    slab: {
      state: "upcoming",
      strum: {
        kind: "full",
        direction: "down",
        frets: [0, 2, 2, 0, 0, 0],
      },
    },
  } as const;
  drawChordSlab(canvas, chord);
  expect(gradients).toBe(0);
  const flatFace = heights[4];
  heights.length = 0;
  drawChordSlab(canvas, { ...chord, thickness: 7 });
  expect(gradients).toBeGreaterThan(0);
  expect(Math.max(...heights)).toBe(flatFace ?? 0);
  expect(fonts.slice(12)).toEqual(fonts.slice(6, 12));
  expect(labels.slice(12)).toEqual(labels.slice(6, 12));

  heights.length = 0;
  fonts.length = 0;
  const appearance = PRACTICE_PILL_APPEARANCE;
  drawNotePill(canvas, { ...scaled, above: undefined });
  drawNotePill(canvas, {
    ...scaled,
    above: undefined,
    appearance,
    extrusion: appearance.extrusion,
  });
  expect(heights[1]).toBeCloseTo((heights[0] ?? 0) * 1.7);
  expect(fonts[1]).toBeCloseTo(12 * STAFF_TAB_SIZE_SCALE * 1.3);
  expect(shadows).toBe(0);
  const noteFont = fonts[1];
  fonts.length = 0;
  drawChordSlab(canvas, {
    ...chord,
    appearance,
    projection: resolveHighwayProjection({ height: 320, songLoopBeats: 4 }),
    strumAtOnset: true,
    durationWidth: 120,
  });
  expect(fonts).toHaveLength(6);
  for (const font of fonts) expect(font).toBeCloseTo(noteFont ?? 0, 8);

  const combined = {
    ...scaled,
    above: undefined,
    appearance,
    label: "6·C♯",
    attack: {
      onset: 100,
      left: 90,
      right: 175,
      sustainEnd: 175,
      compact: false,
      simultaneous: false,
      noteStack: 0,
      noteCount: 1,
    },
  };
  drawNotePill(canvas, combined);
  expect(labels.at(-1)).toBe("6 · C♯");
  expect(fonts.at(-1)).toBeCloseTo(noteFont ?? 0, 8);
  drawNotePill(canvas, {
    ...combined,
    attack: { ...combined.attack, right: 120, sustainEnd: 120 },
  });
  expect(labels.slice(-2)).toEqual(["6", "C♯"]);
  expect(fonts.at(-2)).toBeCloseTo(noteFont ?? 0, 8);
  expect(fonts.at(-1) ?? 0).toBeLessThan(noteFont ?? 0);
  expect(labelRows.at(-2) ?? 0).toBeGreaterThan(pillTops.at(-1) ?? 0);
  expect(labelRows.at(-1) ?? 0).toBeLessThan(pillTops.at(-1) ?? 0);
});

describe("detected pitch feedback", () => {
  it("clears trailing labels at the hit line and reserves the text width", () => {
    expect(feedbackCenter(40, 40, 45, 80, 320)).toBeUndefined();
    expect(feedbackCenter(41, 40, 45, 80, 320)).toBe(129);
    expect(feedbackCenter(300, 40, 45, 80, 320)).toBe(275);
    expect(feedbackCenter(0, 110, 45, 80, 159)).toBeUndefined();
  });
  it("keeps uncertain pitch unscored and replaceable", () => {
    const heard = recordVerdict(undefined, 1, ["a"], "Heard", "A3");
    expect(heard.events.size).toBe(0);
    expect(performanceText("Heard", heard.heardPitches?.get("a"))).toBe(
      "Heard · A3",
    );
    const fixed = recordVerdict(heard, 1, ["a"], "Perfect!", "A2");
    expect(fixed.labels?.get("a")).toBe("Perfect!");
    expect(fixed.heardPitches?.get("a")).toBe("A2");
  });
  it("updates the pitch with its verdict and clears it on a new lap or tap", () => {
    const wrong = recordVerdict(undefined, 0, ["n"], "Wrong", "G4");
    expect(wrong.heardPitches?.get("n")).toBe("G4");
    const hit = recordHighwayMark(wrong, 0, "n", "hit", 10);
    const corrected = recordVerdict(hit, 0, ["n"], "Perfect!", "G3");
    expect(
      recordVerdict(corrected, 0, ["n"], "Wrong", "A3").heardPitches?.get("n"),
    ).toBe("G3");
    expect(recordVerdict(corrected, 1, ["n"], "Late").heardPitches?.size).toBe(
      0,
    );
    expect(
      recordHighwayMark(wrong, 0, "n", "hit", 10, "Perfect!").heardPitches
        ?.size,
    ).toBe(0);
  });
  it("keeps the octave and leaves chords without an inferred pitch", () => {
    expect(performanceText("Perfect!", "G3")).toBe("Perfect! · G3");
    expect(performanceText("Wrong", "G4")).toBe("Wrong · G4");
    expect(performanceText("Early")).toBe("Early");
  });
  it("draws only larger text without a box, outline or fill behind it", () => {
    const calls: string[] = [];
    const canvas = {
      font: "",
      save() {},
      restore() {},
      fillText(value: string) {
        calls.push(value);
      },
    };
    drawPerformanceLabel(
      canvas as unknown as CanvasRenderingContext2D,
      "Wrong",
      60,
      45,
      "C4",
    );
    expect(canvas.font).toContain("15.6px");
    expect(calls).toEqual(["Wrong · C4"]);
  });
});

describe("hit press animation", () => {
  it("labels a chord together without creating hits or carrying verdicts across laps", () => {
    const ids = ["bass", "middle", "slab"];
    for (const label of ["Early", "Late"] as const) {
      const marks = recordVerdict(undefined, 2, ids, label);
      expect(marks.events.size).toBe(0);
      expect(ids.map((id) => marks.labels?.get(id))).toEqual([
        label,
        label,
        label,
      ]);
      expect(recordVerdict(marks, 2, ids, "Wrong").labels?.get("slab")).toBe(
        label,
      );
      expect(
        recordVerdict(marks, 3, ["next"], "Perfect!").labels?.has("slab"),
      ).toBe(false);
    }
  });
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
    const missed = recordHighwayMark(undefined, 0, "a", "missed", 10, "Wrong");
    expect(missed.labels?.get("a")).toBe("Wrong");
    expect(highwayMark(missed, "a", 0, 100, false)).toEqual({
      state: "missed",
      press: undefined,
    });
    const fixed = recordHighwayMark(missed, 0, "a", "hit", 120, "Perfect!");
    expect(fixed.labels?.get("a")).toBe("Perfect!");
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
  it("maps physical strokes onto bass-bottom strings and defaults to a downstroke", () => {
    expect(chordChevronDirection("up")).toBe("down");
    expect(chordChevronDirection("down")).toBe("up");
    expect(chordChevronDirection()).toBe("up");
  });

  it("funnels every chord slab through one shared liquid chevron face", async () => {
    const primitives = await Bun.file(
      new URL("../src/renderer/highway-primitives.ts", import.meta.url),
    ).text();
    const faceStart = primitives.indexOf("function paintChordSlabFace");
    const faceEnd = primitives.indexOf("const CHORD_SPECIMEN_WIDTH", faceStart);
    const face = primitives.slice(faceStart, faceEnd);
    const slabStart = primitives.indexOf("export function drawChordSlab");
    const slabEnd = primitives.indexOf(
      "export function drawHitLine",
      slabStart,
    );
    const slab = primitives.slice(slabStart, slabEnd);

    expect(faceStart).toBeGreaterThan(-1);
    expect(faceEnd).toBeGreaterThan(faceStart);
    expect(face).toContain("paintLiquidChevrons");
    expect(face).toContain("chordStringSpan");
    expect(face).toContain("chordSlabScreenLayout");
    expect(face).toContain("fitChordLabel");
    expect(face).toContain("GHOST_SLAB_OPACITY");
    expect(face).toContain('state === "ghosted"');
    expect(face).toContain("PALETTE.highwayChordExcluded");
    expect(face).toContain("chordStringSpan");
    expect(face).toContain("ctx.fillText(String(fret)");
    expect(face).toContain('ctx.fillText("PM"');

    // Specimen/fixed-width mode and travelling non-song slabs share the face.
    expect(slab.match(/paintChordSlabFace\(/g)?.length ?? 0).toBe(2);
    expect(slab).toContain("chordWidth");
    expect(slab).toContain("durationWidth");
    expect(slab).not.toContain("drawPillText");

    // Song-loop slabs (Practice Lab and Mock Loop) map ghost to a static
    // ghosted slab and never apply a second opacity layer.
    const sceneStart = primitives.indexOf("if (length && options.scene) {");
    const sceneEnd = primitives.indexOf(
      "for (const note of tab?.notes",
      sceneStart,
    );
    expect(sceneEnd).toBeGreaterThan(sceneStart);
    const scene = primitives.slice(sceneStart, sceneEnd);
    expect(scene).toContain('result?.state === "ghost" ? "ghosted"');
    expect(scene).toContain("screenX: left");
    expect(scene).toContain("durationWidth: right - left");
    expect(scene).toContain("slab: { strum: chord.strum, state }");
    expect(scene).not.toContain("ghostOpacity");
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

import { describe, expect, it } from "bun:test";
import {
  CHORD_CHEVRON_CYCLE_BEATS,
  CHORD_SLAB_CAPSULE_RATIO,
  CHORD_SLAB_CHEVRON_FADE,
  CHORD_SLAB_EDGE_RATIO,
  CHORD_SLAB_MAX_Z,
  CHORD_SLAB_MIN_Z,
  CHORD_SLAB_PROPORTIONS,
  type ChordChevronPoint,
  type ChordFret,
  chordChevronBandPath,
  chordChevronBeatPhase,
  chordChevronPeriod,
  chordChevronTopEdgePath,
  chordSlabChevronVisibility,
  chordSlabDepthRange,
  chordSlabEdgeZ,
  chordSlabLocalSpacing,
  chordSlabScreenLayout,
  chordSlabVariant,
  chordStringSpacingZ,
  chordStringSpan,
  fitChordLabel,
  hasChordContext,
  parseChordLabel,
} from "../src/renderer/chord-slab";
import {
  type SlabState,
  drawChordSlab,
} from "../src/renderer/highway-primitives";
import {
  projectFretboardRow,
  resolveHighwayProjection,
} from "../src/renderer/highway-projection";
import { PALETTE } from "../src/renderer/palette";

const measureByLength = (text: string): number => text.length * 60;

describe("chord slab proportions", () => {
  it("matches the approved Liquid Chevron prototype fractions", () => {
    expect(CHORD_SLAB_PROPORTIONS.markerRadius).toBeCloseTo(9.5 / 31, 12);
    expect(CHORD_SLAB_PROPORTIONS.capsulePadding).toBeCloseTo(3.5 / 31, 12);
    expect(CHORD_SLAB_PROPORTIONS.capsuleClearance).toBeCloseTo(4 / 31, 12);
    expect(CHORD_SLAB_PROPORTIONS.chevronBands).toBe(4);
    expect(CHORD_SLAB_EDGE_RATIO).toBeCloseTo(17 / 31, 12);
    expect(CHORD_SLAB_CAPSULE_RATIO).toBeCloseTo(26 / 31, 12);
  });

  it("scales depth clearance uniformly for any string count", () => {
    expect(chordStringSpacingZ(6)).toBeCloseTo(0.2, 12);
    expect(chordStringSpacingZ(4)).toBeCloseTo(1 / 3, 12);
    expect(chordStringSpacingZ(1)).toBe(0);
    expect(chordStringSpacingZ(0)).toBe(0);
    expect(chordSlabEdgeZ(6)).toBeCloseTo(17 / 155, 12);
    expect(chordSlabEdgeZ(4)).toBeCloseTo(17 / 93, 12);
  });
});

describe("chord string span", () => {
  it("measures six, five, four and three-string voicings from first to last played string", () => {
    expect(chordStringSpan([0, 2, 2, 0, 0, 0])).toEqual({
      first: 0,
      last: 5,
      span: 6,
    });
    expect(chordStringSpan([null, 3, 2, 0, 1, 0])).toEqual({
      first: 1,
      last: 5,
      span: 5,
    });
    expect(chordStringSpan([3, 5, 5, null, null, null])).toEqual({
      first: 0,
      last: 2,
      span: 3,
    });
    expect(chordStringSpan([null, null, null, 5, 5, 3])).toEqual({
      first: 3,
      last: 5,
      span: 3,
    });
  });

  it("keeps external exclusions out of the span and internal exclusions inside it", () => {
    expect(chordStringSpan(["x", null, null, null, null, null])).toEqual({
      first: 0,
      last: 0,
      span: 1,
    });
    expect(chordStringSpan(["x", 3, 2, 0, 1, 0])).toEqual({
      first: 1,
      last: 5,
      span: 5,
    });
    expect(chordStringSpan([3, 5, 5, "x", null, null])).toEqual({
      first: 0,
      last: 2,
      span: 3,
    });
    expect(chordStringSpan([3, "x", 5, 5, null, null])).toEqual({
      first: 0,
      last: 3,
      span: 4,
    });
    expect(chordStringSpan([3, null, 5, 5, null, null])).toEqual({
      first: 0,
      last: 3,
      span: 4,
    });
  });

  it("spans the strings of a pure dead rake and reports empty voicings as null", () => {
    expect(chordStringSpan(["x", "x", "x", "x", "x", "x"])).toEqual({
      first: 0,
      last: 5,
      span: 6,
    });
    expect(chordStringSpan([null, null, "x", null, null, null])).toEqual({
      first: 2,
      last: 2,
      span: 1,
    });
    expect(chordStringSpan([null, null, null, null, null, null])).toBeNull();
    expect(chordStringSpan([])).toBeNull();
  });
});

describe("chord slab depth range", () => {
  it("derives symmetric vertical bounds from active strings only", () => {
    const spacing = chordStringSpacingZ(6);
    const edge = CHORD_SLAB_EDGE_RATIO * spacing;

    const full = chordSlabDepthRange([0, 2, 2, 0, 0, 0]);
    expect(full.nearZ).toBeCloseTo(CHORD_SLAB_MIN_Z, 12);
    expect(full.farZ).toBeCloseTo(CHORD_SLAB_MAX_Z, 12);

    const five = chordSlabDepthRange([null, 3, 2, 0, 1, 0]);
    expect(five.nearZ).toBeCloseTo(spacing - edge, 12);
    expect(five.farZ).toBeCloseTo(CHORD_SLAB_MAX_Z, 12);

    const four = chordSlabDepthRange([null, 3, 5, 5, null, null]);
    expect(four.nearZ).toBeCloseTo(spacing - edge, 12);
    expect(four.farZ).toBeCloseTo(3 * spacing + edge, 12);

    const three = chordSlabDepthRange([3, 5, 5, null, null, null]);
    expect(three.nearZ).toBeCloseTo(CHORD_SLAB_MIN_Z, 12);
    expect(three.farZ).toBeCloseTo(2 * spacing + edge, 12);

    // Symmetric clearance around the outer string centers.
    expect(spacing - four.nearZ).toBeCloseTo(edge, 12);
    expect(four.farZ - 3 * spacing).toBeCloseTo(edge, 12);
    expect(three.farZ - 2 * spacing).toBeCloseTo(edge, 12);
    expect(five.farZ).toBe(CHORD_SLAB_MAX_Z);
  });

  it("never lets external exclusions or nulls expand the slab", () => {
    const power = chordSlabDepthRange([3, 5, 5, null, null, null]);
    expect(chordSlabDepthRange([3, 5, 5, "x", null, null])).toEqual(power);
    expect(chordSlabDepthRange([3, 5, 5, null, "x", null])).toEqual(power);
    expect(chordSlabDepthRange(["x", 3, 5, 5, null, null])).toEqual(
      chordSlabDepthRange([null, 3, 5, 5, null, null]),
    );
    expect(chordSlabDepthRange([3, "x", 5, 5, null, null])).toEqual(
      chordSlabDepthRange([3, null, 5, 5, null, null]),
    );
  });

  it("works for non-six-string instruments and clamps to the board", () => {
    const six = chordStringSpacingZ(4);
    const edge = CHORD_SLAB_EDGE_RATIO * six;
    const fourString = chordSlabDepthRange([null, 3, 2, 0], 4);
    expect(fourString.nearZ).toBeCloseTo(six - edge, 12);
    expect(fourString.farZ).toBeCloseTo(CHORD_SLAB_MAX_Z, 12);

    const partial = chordSlabDepthRange([null, 2, null, null], 4);
    expect(partial.nearZ).toBeCloseTo(six - edge, 12);
    expect(partial.farZ).toBeCloseTo(six + edge, 12);

    const dead = chordSlabDepthRange(["x", "x", "x", "x", "x", "x"]);
    expect(dead).toEqual({ nearZ: CHORD_SLAB_MIN_Z, farZ: CHORD_SLAB_MAX_Z });
    expect(chordSlabDepthRange([null, null, null])).toEqual(dead);
  });
});

describe("liquid chevron reading-zone mask", () => {
  it("keeps the approved fade stops and clears the central reading zone", () => {
    expect(CHORD_SLAB_CHEVRON_FADE).toEqual([
      [0, 0],
      [0.12, 1],
      [0.27, 1],
      [0.39, 0],
      [0.61, 0],
      [0.73, 1],
      [0.88, 1],
      [1, 0],
    ]);
    expect(chordSlabChevronVisibility(0)).toBeCloseTo(0, 12);
    expect(chordSlabChevronVisibility(0.12)).toBeCloseTo(1, 12);
    expect(chordSlabChevronVisibility(0.27)).toBeCloseTo(1, 12);
    expect(chordSlabChevronVisibility(0.33)).toBeCloseTo(0.5, 12);
    expect(chordSlabChevronVisibility(0.39)).toBeCloseTo(0, 12);
    expect(chordSlabChevronVisibility(0.5)).toBe(0);
    expect(chordSlabChevronVisibility(0.61)).toBeCloseTo(0, 12);
    expect(chordSlabChevronVisibility(0.67)).toBeCloseTo(0.5, 12);
    expect(chordSlabChevronVisibility(0.73)).toBeCloseTo(1, 12);
    expect(chordSlabChevronVisibility(0.88)).toBeCloseTo(1, 12);
    expect(chordSlabChevronVisibility(0.94)).toBeCloseTo(0.5, 12);
    expect(chordSlabChevronVisibility(1)).toBeCloseTo(0, 12);
    expect(chordSlabChevronVisibility(-1)).toBe(0);
    expect(chordSlabChevronVisibility(2)).toBe(0);
  });
});

describe("playback-beat chevron phase", () => {
  it("derives a deterministic loop phase from beats and wraps negatives", () => {
    expect(CHORD_CHEVRON_CYCLE_BEATS).toBe(2);
    expect(chordChevronBeatPhase(0)).toBe(0);
    expect(chordChevronBeatPhase(1)).toBeCloseTo(0.5, 12);
    expect(chordChevronBeatPhase(2)).toBe(0);
    expect(chordChevronBeatPhase(2.5)).toBeCloseTo(0.25, 12);
    expect(chordChevronBeatPhase(7)).toBeCloseTo(0.5, 12);
    expect(chordChevronBeatPhase(-0.5)).toBeCloseTo(0.75, 12);
    expect(chordChevronBeatPhase(-2)).toBe(0);
    expect(chordChevronBeatPhase(1, 4)).toBeCloseTo(0.25, 12);
    expect(chordChevronBeatPhase(0, 0)).toBe(0);
    for (const beat of [0, 0.25, 1, 1.999, 4, 9.75]) {
      const phase = chordChevronBeatPhase(beat);
      expect(phase).toBeGreaterThanOrEqual(0);
      expect(phase).toBeLessThan(1);
    }
  });
});

describe("adaptive chord typography", () => {
  it("parses root, accidental and harmonic suffix without dropping information", () => {
    expect(parseChordLabel("Em")).toEqual({
      root: "E",
      suffix: "m",
      singleLine: true,
    });
    expect(parseChordLabel("C")).toEqual({
      root: "C",
      suffix: "",
      singleLine: true,
    });
    expect(parseChordLabel("Cmaj7")).toEqual({
      root: "C",
      suffix: "maj7",
      singleLine: false,
    });
    expect(parseChordLabel("F#m7b5")).toEqual({
      root: "F#",
      suffix: "m7b5",
      singleLine: false,
    });
    expect(parseChordLabel("B♭13(♭9)")).toEqual({
      root: "B♭",
      suffix: "13(♭9)",
      singleLine: false,
    });
    expect(parseChordLabel("Cmaj7(♯11)")).toEqual({
      root: "C",
      suffix: "maj7(♯11)",
      singleLine: false,
    });
    expect(parseChordLabel("G5")).toEqual({
      root: "G",
      suffix: "5",
      singleLine: true,
    });
    expect(parseChordLabel("  Am  ")).toEqual({
      root: "A",
      suffix: "m",
      singleLine: true,
    });
    expect(parseChordLabel("N.C.")).toEqual({
      root: "N.C.",
      suffix: "",
      singleLine: true,
    });
  });

  it("fits single-line names to the available width without distorting glyphs", () => {
    const roomy = fitChordLabel("C", 100, 60, measureByLength);
    expect(roomy.mode).toBe("single");
    expect(roomy.singleSize).toBe(35);
    expect(roomy.root + roomy.suffix).toBe("C");

    const clamped = fitChordLabel("Em", 30, 60, measureByLength);
    expect(clamped.mode).toBe("single");
    expect(clamped.singleSize).toBeCloseTo(25, 12);
    expect(clamped.singleSize * (2 * 0.6)).toBeCloseTo(30, 12);

    const narrow = fitChordLabel("Em", 8, 60, measureByLength);
    expect(narrow.mode).toBe("compact");
    expect(narrow.root + narrow.suffix).toBe("Em");
    // Compact text fits the 8px budget without distortion or rounding up.
    expect(narrow.compactSize).toBeCloseTo(6.6666666667, 6);
    expect(narrow.singleSize).toBeLessThan(9);
  });

  it("stacks long root+suffix names and falls back to compact when unreadable", () => {
    const stacked = fitChordLabel("Cmaj7", 100, 60, measureByLength);
    expect(stacked.mode).toBe("stacked");
    expect(stacked.root).toBe("C");
    expect(stacked.suffix).toBe("maj7");
    expect(stacked.rootSize).toBe(30);
    expect(stacked.suffixSize).toBe(18);
    expect(stacked.rootSize * 0.6).toBeLessThanOrEqual(100);
    expect(stacked.suffixSize * (4 * 0.6)).toBeLessThanOrEqual(100);

    const heightLimited = fitChordLabel("Cmaj7", 100, 20, measureByLength);
    expect(heightLimited.mode).toBe("compact");
    expect(heightLimited.root + heightLimited.suffix).toBe("Cmaj7");
    expect(heightLimited.rootSize + heightLimited.suffixSize).toBeLessThan(20);
    // Fitted stacked height (root + suffix at .95 line factor) respects 90%.
    expect(
      (heightLimited.rootSize + heightLimited.suffixSize) * 0.95,
    ).toBeLessThanOrEqual(20 * 0.9 + 1e-9);

    const narrow = fitChordLabel("Cmaj7(♯11)", 30, 60, measureByLength, 90);
    expect(narrow.mode).toBe("compact");
    expect(narrow.root).toBe("C");
    expect(narrow.suffix).toBe("maj7(♯11)");
    expect(narrow.compactSize).toBe(11);
    // Complete name (10 chars) at 0.6 em/char fits the 90px compact budget.
    expect(narrow.compactSize * (10 * 0.6)).toBeLessThanOrEqual(90);
  });
});

describe("liquid chevron bands", () => {
  const width = 164;
  const top = 10;
  const spacing = 31;

  function bounds(points: readonly ChordChevronPoint[]) {
    let minX = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (const point of points) {
      minX = Math.min(minX, point.x);
      maxX = Math.max(maxX, point.x);
      minY = Math.min(minY, point.y);
      maxY = Math.max(maxY, point.y);
    }
    return { minX, maxX, minY, maxY };
  }

  it("tiles chevron bands by the 48/31 staff period", () => {
    expect(chordChevronPeriod(31)).toBeCloseTo(48, 12);
    expect(chordChevronPeriod(62)).toBeCloseTo(96, 12);
    expect(chordChevronPeriod(0)).toBe(0);
  });

  it("closes the band with its vertical return edge and keeps every sample inside the band", () => {
    const band = chordChevronBandPath(width, top, spacing, false);
    const first = band[0];
    const last = band.at(-1);
    expect(first).toBeDefined();
    expect(last).toEqual(first);
    expect(band).toHaveLength(35);

    const { minX, maxX, minY, maxY } = bounds(band);
    expect(minX).toBeCloseTo(-5, 12);
    expect(maxX).toBeCloseTo(width + 5, 12);
    // Upper edge peaks near top - 6, lower return sweeps to top + 41.
    expect(minY).toBeGreaterThanOrEqual(top - 6 - 1e-9);
    expect(maxY).toBeLessThanOrEqual(top + 41 + 1e-9);
    expect(maxY - minY).toBeGreaterThan(30);
    for (const point of band) {
      expect(Number.isFinite(point.x)).toBe(true);
      expect(Number.isFinite(point.y)).toBe(true);
    }

    // The band traces the thin top edge and then a straight vertical drop
    // from (r, yTop) to (r, yApex) before the thicker return sweep.
    const vertical: ChordChevronPoint[] = [];
    for (let index = 1; index < band.length; index += 1) {
      const previous = band[index - 1];
      const current = band[index];
      if (
        previous &&
        current &&
        Math.abs(previous.x - (width + 5)) < 1e-9 &&
        Math.abs(current.x - (width + 5)) < 1e-9
      ) {
        vertical.push(previous, current);
      }
    }
    expect(vertical.length).toBeGreaterThanOrEqual(2);
    expect(vertical[0]?.y).toBeCloseTo(top + 3, 9);
    const lastVertical = vertical.at(-1);
    expect(lastVertical?.y).toBeGreaterThanOrEqual(top + 3);
    expect(vertical.some((p) => Math.abs(p.y - (top + 22)) < 1e-9)).toBe(true);
  });

  it("mirrors the chevron vertically for upward screen motion around the band center", () => {
    const down = chordChevronBandPath(width, top, spacing, false);
    const up = chordChevronBandPath(width, top, spacing, true);
    const period = chordChevronPeriod(spacing);
    expect(up).toHaveLength(down.length);
    for (let index = 0; index < down.length; index += 1) {
      const d = down[index];
      const u = up[index];
      expect(u).toBeDefined();
      if (!d || !u) continue;
      expect(u.x).toBeCloseTo(d.x, 9);
      expect(u.y).toBeCloseTo(2 * top + period - d.y, 6);
    }
  });

  it("shares the same upper-edge stroke path at every width and spacing", () => {
    const edge = chordChevronTopEdgePath(width, top, spacing, false);
    const band = chordChevronBandPath(width, top, spacing, false);
    expect(edge).toHaveLength(17);
    expect(Array.from(band.slice(0, edge.length))).toEqual(Array.from(edge));
    const edgeUp = chordChevronTopEdgePath(width, top, spacing, true);
    expect(edgeUp).toHaveLength(edge.length);
    expect(edgeUp[0]?.x).toBeCloseTo(edge[0]?.x ?? 0, 12);

    const scaled = chordChevronBandPath(120, -20, 62, false);
    const scaledBounds = bounds(scaled);
    expect(scaledBounds.maxY - scaledBounds.minY).toBeGreaterThan(60);
    expect(
      scaled.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)),
    ).toBe(true);
  });
});

describe("screen-space slab layout", () => {
  // Low E (index 0) is nearest the camera at the bottom; high e is farthest.
  const rowYs = [160, 148, 136, 124, 112, 100];
  const spacing = 12;
  const edge = CHORD_SLAB_EDGE_RATIO * spacing;
  const rowY = (index: number): number => rowYs[index] ?? 0;
  const slabBounds = (first: number, last: number) => ({
    slabTop: Math.min(rowY(first), rowY(last)) - edge,
    slabBottom: Math.max(rowY(first), rowY(last)) + edge,
  });

  it("centers the capsule left of the slab and every marker on its string row", () => {
    const first = 1;
    const last = 5;
    const slabLeft = 20;
    const slabWidth = 144;
    const { slabTop, slabBottom } = slabBounds(first, last);
    const layout = chordSlabScreenLayout({
      rowYs,
      first,
      last,
      slabLeft,
      slabRight: slabLeft + slabWidth,
      slabTop,
      slabBottom,
    });

    expect(layout.spacing).toBeCloseTo(spacing, 12);
    expect(layout.slabClearance).toBeCloseTo((4 / 31) * spacing, 12);
    expect(layout.capsule.x).toBeCloseTo(slabLeft + (4 / 31) * spacing, 12);
    expect(layout.capsule.width).toBeCloseTo((26 / 31) * spacing, 12);
    expect(layout.markerX).toBeCloseTo(
      layout.capsule.x + layout.capsule.width / 2,
      12,
    );
    expect(layout.markerRadius).toBeCloseTo((9.5 / 31) * spacing, 12);

    const capsule = layout.capsule;
    expect(capsule.y).toBeGreaterThanOrEqual(slabTop - 1e-9);
    expect(capsule.y + capsule.height).toBeLessThanOrEqual(slabBottom + 1e-9);
    expect(capsule.x).toBeGreaterThanOrEqual(slabLeft - 1e-9);
    expect(capsule.x + capsule.width).toBeLessThanOrEqual(
      slabLeft + slabWidth + 1e-9,
    );
    expect(capsule.radius).toBeCloseTo(capsule.width / 2, 12);

    for (const marker of layout.markers) {
      expect(marker.x).toBeCloseTo(layout.markerX, 12);
      expect(marker.y).toBe(rowY(marker.index));
      expect(marker.insideCapsule).toBe(
        marker.index >= first && marker.index <= last,
      );
      if (marker.insideCapsule) {
        // Marker circle stays fully inside the capsule and the capsule inside the slab.
        expect(marker.y - layout.markerRadius).toBeGreaterThanOrEqual(
          capsule.y - 1e-9,
        );
        expect(marker.y + layout.markerRadius).toBeLessThanOrEqual(
          capsule.y + capsule.height + 1e-9,
        );
        expect(layout.markerX - layout.markerRadius).toBeGreaterThanOrEqual(
          capsule.x - 1e-9,
        );
        expect(layout.markerX + layout.markerRadius).toBeLessThanOrEqual(
          capsule.x + capsule.width + 1e-9,
        );
        expect(marker.y).toBeGreaterThanOrEqual(slabTop);
        expect(marker.y).toBeLessThanOrEqual(slabBottom);
      } else {
        // External excluded strings sit outside the capsule.
        expect(marker.index < first || marker.index > last).toBe(true);
      }
    }
  });

  it("keeps marker size constant for a given staff scale across voicing widths", () => {
    const radii: number[] = [];
    for (const width of [164, 124, 96, 64, 32]) {
      const layout = chordSlabScreenLayout({
        rowYs,
        first: 1,
        last: 4,
        slabLeft: 0,
        slabRight: width,
        ...slabBounds(1, 4),
      });
      radii.push(layout.markerRadius);
      expect(
        layout.capsule.width + 2 * layout.slabClearance,
      ).toBeLessThanOrEqual(width + 1e-9);
    }
    for (const radius of radii) {
      expect(radius).toBeCloseTo(radii[0] ?? 0, 12);
    }
  });

  it("contains a single-string capsule and scales down only on overly narrow slabs", () => {
    const single = chordSlabScreenLayout({
      rowYs,
      first: 3,
      last: 3,
      slabLeft: 0,
      slabRight: 96,
      ...slabBounds(3, 3),
    });
    const singleCapsule = single.capsule;
    expect(singleCapsule.height).toBeCloseTo(singleCapsule.width + 0, 9);
    expect(singleCapsule.radius).toBeCloseTo(singleCapsule.width / 2, 12);
    expect(single.markers[3]?.insideCapsule).toBe(true);
    expect(single.markers[2]?.insideCapsule).toBe(false);

    const narrow = chordSlabScreenLayout({
      rowYs,
      first: 0,
      last: 5,
      slabLeft: 0,
      slabRight: 6,
      ...slabBounds(0, 5),
    });
    expect(narrow.capsule.x).toBeGreaterThanOrEqual(0);
    expect(narrow.capsule.x + narrow.capsule.width).toBeLessThanOrEqual(6);
    expect(narrow.markerRadius).toBeLessThan(single.markerRadius);
    expect(narrow.markers[0]?.x).toBeCloseTo(
      narrow.capsule.x + narrow.capsule.width / 2,
      12,
    );
    expect(narrow.markers[0]?.y).toBe(rowY(0));
  });

  it("handles degenerate rows and non-uniform spacing deterministically", () => {
    expect(chordSlabLocalSpacing([])).toBe(0);
    expect(chordSlabLocalSpacing([50])).toBe(0);
    expect(chordSlabLocalSpacing([10, 30, 44, 100])).toBe(14);

    const fallback = chordSlabScreenLayout({
      rowYs: [],
      first: 0,
      last: 0,
      slabLeft: 0,
      slabRight: 100,
      slabTop: 20,
      slabBottom: 60,
    });
    expect(fallback.spacing).toBe(20);
    expect(fallback.markers).toHaveLength(0);
    expect(Number.isFinite(fallback.capsule.y)).toBe(true);
    expect(Number.isFinite(fallback.capsule.height)).toBe(true);
  });
});

describe("shared ChordSlab integration contracts", () => {
  it("has no raw hex colors and serves styleguide, Mock Loop and Practice Lab from one engine", async () => {
    const slab = await Bun.file(
      new URL("../src/renderer/chord-slab.ts", import.meta.url),
    ).text();
    const primitives = await Bun.file(
      new URL("../src/renderer/highway-primitives.ts", import.meta.url),
    ).text();
    const styleguide = await Bun.file(
      new URL("../src/ui/StyleguideView.svelte", import.meta.url),
    ).text();
    const highway = await Bun.file(
      new URL("../src/ui/components/HighwayCanvas.svelte", import.meta.url),
    ).text();

    expect(slab).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(primitives).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    // One face painter serves fixed-width specimens and exact-pixel song slabs.
    expect(primitives.match(/function paintChordSlabFace\(/g)).toHaveLength(1);
    expect(primitives).toContain("paintLiquidChevrons");
    expect(primitives).toContain("chordChevronBandPath");
    expect(primitives).toContain("chordChevronTopEdgePath");
    expect(primitives).toContain("CHORD_SLAB_CHEVRON_FADE");
    // Styleguide specimen mode.
    expect(primitives).toContain('if (options.mode === "chord")');
    // Song-loop slabs for both Practice Lab and Mock Loop.
    expect(primitives).toContain('result?.state === "ghost" ? "ghosted"');
    expect(primitives).toContain("slab: { strum: chord.strum, state }");

    // Styleguide demonstrates directions, all five states and all voicing families.
    for (const expected of [
      "slabDirections",
      '"down", "up"',
      "slabStates",
      'state: "upcoming"',
      'state: "active"',
      'state: "hit"',
      'state: "missed"',
      'state: "ghosted"',
      "slabVoicings",
      "slabWidths",
      "6-string · open Em",
      "5-string · open C",
      "4-string · Cmaj7",
      "3-string · power G5",
      "Double-digit frets · E5",
      "Dead rake · ×",
      "Palm mute · E5 PM",
      "palmMute",
      'chordLabel="Em"',
      'label: "F♯m7♭5"',
      'label: "Cmaj7(♯11)"',
      'label: "B♭13(♭9)"',
      'label: "C"',
      "chordWidth={voicing.width}",
    ]) {
      expect(styleguide).toContain(expected);
    }
    for (const pattern of [
      /\["x",\s*"x",\s*"x",\s*"x",\s*"x",\s*"x"\]/,
      /12,\s*14,\s*14/,
      /\[0,\s*2,\s*2,\s*0,\s*0,\s*0\]/,
      /\[3,\s*5,\s*5,\s*null,\s*null,\s*null\]/,
    ]) {
      expect(styleguide).toMatch(pattern);
    }

    // The shared clock drives scene chevron phase; reduced motion disables flow.
    expect(highway).toContain("chordChevronBeatPhase(clock.beatAt(timestamp))");
    expect(highway).toContain("reducedMotion");
    expect(highway).toContain("chordWidth");
  });
});

describe("semantic chord compression", () => {
  const c = [null, 3, 2, 0, 1, 0];
  const f = [1, 3, 3, 2, 1, 1];
  const g = [3, 5, 5, null, null, null];
  const a = [5, 7, 7, null, null, null];
  const dead = Array<ChordFret>(6).fill("x");
  const sequence = (...shapes: ChordFret[][]) =>
    shapes.map((shape, i) => chordSlabVariant(shape, shapes[i - 1]));
  const full = "FullChordSlab";
  const repeat = "ContinuationChordSlab";
  const mute = "MutedStrumSlab";
  it("keys C, F and power chords by their sounding positions, including open strings", () => {
    expect(sequence(c, c, f, f, g, g, g, a)).toEqual([
      full,
      repeat,
      full,
      repeat,
      full,
      repeat,
      repeat,
      full,
    ]);
    expect(sequence(c, [null, 3, 5, 5, 5, 3], c, dead, dead, c)).toEqual([
      full,
      full,
      full,
      mute,
      mute,
      full,
    ]);
    expect(chordSlabVariant([3, 5, 5, null, null, null], g)).toBe(repeat);
    expect(chordSlabVariant([null, 3, 2, 0, 1, null], c)).toBe(full);
  });
  it("requires visible context since the playback entry point", () => {
    expect(hasChordContext(-1, 2, 0)).toBe(false);
    expect(hasChordContext(10, 2, 3)).toBe(false);
    expect(hasChordContext(0, 2, 2)).toBe(true);
  });
});

it("keeps strokes, capsule, crosses and directions on the same rows across feedback states", () => {
  for (const width of [160, 80, 40]) {
    const projection = resolveHighwayProjection({
      width: 240,
      height: 180,
      nearY: 0.88,
      songLoopBeats: 16,
    });
    const rows = Array.from(
      { length: 6 },
      (_, i) => projectFretboardRow(i / 5, projection).y,
    );
    for (const variant of [
      "FullChordSlab",
      "ContinuationChordSlab",
      "MutedStrumSlab",
    ] as const) {
      for (const direction of ["up", "down"] as const) {
        const muted = variant === "MutedStrumSlab";
        const render = (state: SlabState) => {
          const markers: number[][] = [];
          const rects: number[][] = [];
          const texts: string[] = [];
          const paths: number[][][] = [];
          let path: number[][] = [];
          const ctx = {
            strokeStyle: "",
            globalAlpha: 1,
            save() {},
            restore() {},
            clip() {},
            fill() {},
            fillRect() {},
            strokeText() {},
            createLinearGradient: () => ({ addColorStop() {} }),
            measureText: (s: string) => ({ width: 60 * s.length }),
            fillText: (s: string) => texts.push(s),
            beginPath() {
              path = [];
            },
            closePath() {},
            moveTo: (x: number, y: number) => path.push([x, y]),
            lineTo: (x: number, y: number) => path.push([x, y]),
            stroke() {
              if (
                this.strokeStyle === PALETTE.highwayChordArrow ||
                this.strokeStyle === PALETTE.highwayChordMutedInk
              )
                paths.push(path);
            },
            roundRect: (...args: number[]) => rects.push(args),
            arc: (x: number, y: number, r: number) => markers.push([x, y, r]),
          };
          drawChordSlab(ctx as unknown as CanvasRenderingContext2D, {
            projection,
            variant,
            label: muted ? "×" : "F",
            screenX: 0,
            durationWidth: width,
            slab: {
              state,
              strum: {
                frets: muted
                  ? ["x", "x", "x", "x", "x", "x"]
                  : [1, 3, 3, 2, 1, 1],
                kind: muted ? "dead" : "full",
                direction,
                palmMute: !muted,
              },
            },
          });
          const arrow = paths[0] ?? [];
          expect(arrow).toHaveLength(5);
          expect(Number(arrow[0]?.[1]) > Number(arrow[1]?.[1])).toBe(
            direction === "down",
          );
          if (variant === "ContinuationChordSlab") {
            // Repeat strokes sit in the left arrow column, never past centre.
            expect(Number(arrow[0]?.[0])).toBeLessThanOrEqual(width / 2);
            expect(texts).toEqual(["PM"]);
          }
          if (muted) {
            expect(texts).toEqual([]);
            expect(paths).toHaveLength(7);
            paths.slice(1).forEach((cross, i) => {
              expect(
                (Number(cross[0]?.[0]) + Number(cross[1]?.[0])) / 2,
              ).toBeCloseTo(width / 2);
              expect(
                (Number(cross[0]?.[1]) + Number(cross[1]?.[1])) / 2,
              ).toBeCloseTo(rows[i] ?? -1);
            });
          }
          if (variant === "FullChordSlab") {
            const [x = 0, y = 0, w = 0, h = 0] = rects.at(-1) ?? [];
            expect(markers.map((m) => m[1])).toEqual(rows);
            expect(x + w).toBeLessThan(Number(arrow[0]?.[0]));
            for (const [cx = 0, cy = 0, r = 0] of markers) {
              expect(
                Math.min(cx - x, x + w - cx, cy - y, y + h - cy),
              ).toBeGreaterThan(r);
            }
          } else expect(markers).toHaveLength(0);
          return { markers, texts, paths, face: rects[0] };
        };
        const expected = render("upcoming");
        for (const state of ["active", "hit", "missed", "ghosted"] as const)
          expect(render(state)).toEqual(expected);
      }
    }
  }
});

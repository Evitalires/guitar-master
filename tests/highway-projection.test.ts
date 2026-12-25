import { describe, expect, it } from "bun:test";
import {
  CHORD_SLAB_MAX_Z,
  CHORD_SLAB_MIN_Z,
  chordSlabDepthRange,
  chordSlabEdgeZ,
} from "../src/renderer/chord-slab";
import {
  HIGHWAY_FRET_COUNT,
  HIGHWAY_HIT_LATERAL,
  HIGHWAY_PROJECTION_DEFAULTS,
  HIGHWAY_TRAVEL_SPAN,
  SONG_GUTTER,
  chordLabelBox,
  chordShapeDepthRange,
  depthProgress,
  depthScale,
  fretWireTravel,
  practiceStartX,
  projectFretboardRow,
  projectParabolicArc,
  projectTravelPoint,
  projectTravelRange,
  projectWorldPoint,
  resolveHighwayProjection,
  songPillX,
  sortFarToNear,
  stringDepth,
  stringOffset,
  wrapLateral,
  wrapTravel,
} from "../src/renderer/highway-projection";

function valueAt(values: readonly number[], index: number): number {
  const value = values[index];
  if (value === undefined) {
    throw new Error(`Missing projection value at index ${index}`);
  }
  return value;
}

describe("highway projection", () => {
  it("anchors notes and the full hit line one quarter across Practice Lab, including the gutter", () => {
    for (const width of [320, 390, 667, 1107, 1440]) {
      const songStartX = practiceStartX(width);
      expect(songStartX).toBe(width / 4);
      for (const songLoopBeats of [1, 4, 16, 64]) {
        const config = resolveHighwayProjection({
          width: width - SONG_GUTTER,
          songLoopBeats,
          songStartX,
        });
        for (const z of [0, 1]) {
          expect(
            projectTravelPoint(HIGHWAY_HIT_LATERAL, z, 0, config).x +
              SONG_GUTTER,
          ).toBeCloseTo(width / 4);
        }
        expect(
          songPillX(0, -HIGHWAY_HIT_LATERAL, songLoopBeats, 0, songStartX) +
            SONG_GUTTER,
        ).toBeCloseTo(width / 4);
      }
    }
  });
  const projection = resolveHighwayProjection({ width: 960, height: 320 });

  it("uses the tuned fretboard values as shared defaults", () => {
    const defaults = resolveHighwayProjection();

    expect(HIGHWAY_PROJECTION_DEFAULTS.pitch).toBe(0.18);
    expect(HIGHWAY_PROJECTION_DEFAULTS.vanishingY).toBe(0.17);
    expect(defaults.pitch).toBe(0.18);
    expect(defaults.vanishingY).toBe(0.17);
  });

  it("overscans every fretboard row past the canvas edges", () => {
    for (let step = 0; step <= 10; step += 1) {
      const z = step / 10;
      const row = projectFretboardRow(z, projection);

      expect(row.left).toBeLessThan(0);
      expect(row.right).toBeGreaterThan(projection.width);
      expect(row.left).toBeLessThan(row.right);
      expect(row.centerX).toBeCloseTo(projection.width / 2, 6);
      expect(row.y).toBeGreaterThanOrEqual(0);
      expect(row.y).toBeLessThanOrEqual(projection.height);

      for (const x of [-1, -0.5, 0, 0.5, 1]) {
        const point = projectWorldPoint({ x, z }, projection);
        expect(point.x).toBeGreaterThanOrEqual(row.left - 1e-6);
        expect(point.x).toBeLessThanOrEqual(row.right + 1e-6);
        expect(point.y).toBeCloseTo(row.y, 6);
      }
    }
  });

  it("scales depth monotonically from the near plane to the horizon", () => {
    const scales = [0, 0.2, 0.4, 0.6, 0.8, 1].map((z) =>
      depthScale(z, projection),
    );

    expect(valueAt(scales, 0)).toBeCloseTo(1, 6);
    expect(valueAt(scales, scales.length - 1)).toBeCloseTo(
      projection.farHalfWidth / projection.nearHalfWidth,
      6,
    );

    for (let index = 1; index < scales.length; index += 1) {
      expect(valueAt(scales, index)).toBeLessThan(valueAt(scales, index - 1));
    }
  });

  it("spreads near lanes and compresses far lanes as pitch increases", () => {
    const nearGap = (pitch: number): number =>
      depthProgress(0.2, pitch) - depthProgress(0, pitch);
    const farGap = (pitch: number): number =>
      depthProgress(1, pitch) - depthProgress(0.8, pitch);

    expect(nearGap(1)).toBeGreaterThan(nearGap(0));
    expect(farGap(1)).toBeLessThan(farGap(0));
    expect(farGap(0.6)).toBeLessThan(nearGap(0.6));
    expect(depthProgress(0, 0.6)).toBe(0);
    expect(depthProgress(1, 0.6)).toBe(1);
  });

  it("lands exactly on the configured vanishing point", () => {
    const config = resolveHighwayProjection({
      width: 800,
      height: 400,
      vanishingX: 0.3,
      vanishingY: 0.2,
    });
    const point = projectWorldPoint({ x: 0, z: 1 }, config);

    expect(point.x).toBeCloseTo(240, 6);
    expect(point.y).toBeCloseTo(80, 6);
    expect(point.halfWidth).toBeCloseTo(800 * config.farHalfWidth, 6);
  });

  it("clamps out-of-range world coordinates", () => {
    const rightEdge = projectFretboardRow(1, projection).right;
    const point = projectWorldPoint({ x: 5, z: 2 }, projection);

    expect(point.x).toBeCloseTo(rightEdge, 6);
    expect(point.depth).toBe(1);
  });

  it("sorts far items before near items without mutating the input", () => {
    const items = [
      { id: "near", z: 0.1 },
      { id: "far", z: 0.9 },
      { id: "mid", z: 0.5 },
    ];
    const sorted = sortFarToNear(items);

    expect(sorted.map((item) => item.id)).toEqual(["far", "mid", "near"]);
    expect(items.map((item) => item.id)).toEqual(["near", "far", "mid"]);
  });

  it("spreads strings inside the fretboard and keeps them ordered", () => {
    const offsets = Array.from({ length: 6 }, (_, index) =>
      stringOffset(index, 6),
    );

    expect(valueAt(offsets, 0)).toBeLessThan(valueAt(offsets, 5));
    for (let index = 1; index < offsets.length; index += 1) {
      expect(valueAt(offsets, index)).toBeGreaterThan(
        valueAt(offsets, index - 1),
      );
    }
    for (const offset of offsets) {
      expect(offset).toBeGreaterThanOrEqual(-1);
      expect(offset).toBeLessThanOrEqual(1);
    }
  });

  it("centers the chord label with 3/5 height and 10% padding", () => {
    const box = chordLabelBox(projection);
    const planeHeight =
      projection.height * (projection.nearY - projection.vanishingY);

    expect(box.centerX).toBe(projection.width / 2);
    expect(box.centerY).toBeCloseTo(
      (projection.height * projection.nearY +
        projection.height * projection.vanishingY) /
        2,
      6,
    );
    expect(box.maxWidth).toBeCloseTo(projection.width * 0.8, 6);
    expect(box.fontSize).toBeCloseTo(planeHeight * 0.6, 6);
    expect(box.maxFontSize).toBeCloseTo(planeHeight * 0.8, 6);

    const custom = chordLabelBox(projection, 200, 320);
    expect(custom.centerX).toBe(320);
    expect(custom.maxWidth).toBeCloseTo(160, 6);
  });

  it("fits chord slab depth to the played strings", () => {
    const edge = chordSlabEdgeZ(6);
    expect(edge).toBeCloseTo(17 / 155, 10);

    // G5 is a low-string power chord: low E, A and D only, with symmetric room
    // for the marker capsule on the far side and a clamped near edge.
    const power = chordShapeDepthRange([3, 5, 5, null, null, null]);
    expect(power.nearZ).toBeCloseTo(CHORD_SLAB_MIN_Z, 6);
    expect(power.farZ).toBeCloseTo(0.4 + edge, 6);

    // Open C spans A through high e, leaving the low E out.
    const full = chordShapeDepthRange([null, 3, 2, 0, 1, 0]);
    expect(full.nearZ).toBeCloseTo(0.2 - edge, 6);
    expect(full.farZ).toBeCloseTo(CHORD_SLAB_MAX_Z, 6);

    // Omitted and external dead strings never expand the slab; an internal
    // omission sits between the active bounds.
    expect(chordShapeDepthRange([3, 5, 5, "x", null, null])).toEqual(power);
    expect(chordShapeDepthRange([3, 5, 5, null, "x", null])).toEqual(power);
    expect(chordShapeDepthRange([null, 3, null, 0, 0, 0])).toEqual(full);
    expect(chordShapeDepthRange(["x", 3, 2, 0, 1, 0])).toEqual(full);
    const withInternal = chordShapeDepthRange([3, null, 5, 5, null, null]);
    const fourStrings = chordShapeDepthRange([3, 5, 5, 5, null, null]);
    expect(withInternal).toEqual(fourStrings);
    expect(withInternal.nearZ).toBeCloseTo(CHORD_SLAB_MIN_Z, 6);
    expect(withInternal.farZ).toBeCloseTo(0.6 + edge, 6);

    // A dead rake brushes all six damped strings.
    const dead = chordShapeDepthRange(["x", "x", "x", "x", "x", "x"]);
    expect(dead).toEqual({ nearZ: 0.015, farZ: 0.985 });

    // Empty shapes fall back to the full slab range.
    expect(chordShapeDepthRange([null, null, null])).toEqual({
      nearZ: 0.015,
      farZ: 0.985,
    });
    expect(chordSlabDepthRange([null, null, null])).toEqual(dead);
  });

  it("aligns fret wires with note cell boundaries", () => {
    const step = HIGHWAY_TRAVEL_SPAN / HIGHWAY_FRET_COUNT;

    expect(fretWireTravel(0)).toBe(0);
    expect(fretWireTravel(3)).toBeCloseTo(3 * step, 6);
    expect(fretWireTravel(HIGHWAY_FRET_COUNT)).toBeCloseTo(
      HIGHWAY_TRAVEL_SPAN,
      6,
    );
  });

  it("wraps travel into the horizontal loop in both directions", () => {
    expect(wrapTravel(0)).toBe(0);
    expect(wrapTravel(HIGHWAY_TRAVEL_SPAN)).toBe(0);
    expect(wrapTravel(-0.1)).toBeCloseTo(HIGHWAY_TRAVEL_SPAN - 0.1, 6);
    expect(wrapTravel(3.7, 2)).toBeCloseTo(1.7, 6);
  });

  it("moves scrolling objects to the left and wraps them to the right", () => {
    const start = wrapLateral(0.2, 0);
    const later = wrapLateral(0.2, 0.4);

    expect(later).toBeCloseTo(start - 0.4, 6);
    expect(wrapLateral(0.2, 1.3)).toBeCloseTo(-1.1, 6);
    expect(wrapLateral(0, 0)).toBe(0);
  });

  it("projects travel along x without ever using z as a travel axis", () => {
    const config = resolveHighwayProjection({ width: 960, height: 320 });
    const base = projectTravelPoint(0.3, 0.4, 0, config);
    const shifted = projectTravelPoint(0.3, 0.4, 0.2, config);

    expect(shifted.x).toBeCloseTo(base.x - 0.2 * base.halfWidth, 6);
    expect(shifted.y).toBeCloseTo(base.y, 6);
    expect(shifted.scale).toBeCloseTo(depthScale(0.4, config), 6);

    const stringPoint = projectWorldPoint({ x: 0, z: 0.4 }, config);
    expect(base.x).toBeCloseTo(stringPoint.x + 0.3 * stringPoint.halfWidth, 6);
  });

  it("splits chord spans that cross the loop seam", () => {
    const config = resolveHighwayProjection();
    const half = config.travelSpan / 2;

    const single = projectTravelRange(0, 0.5, 0.2, config);
    expect(single).toHaveLength(1);
    expect(single[0]?.from).toBeCloseTo(-0.2, 6);
    expect(single[0]?.to).toBeCloseTo(0.3, 6);

    const split = projectTravelRange(half - 0.1, 0.3, 0, config);
    expect(split).toHaveLength(2);
    expect(split[0]?.from).toBeCloseTo(half - 0.1, 6);
    expect(split[0]?.to).toBeCloseTo(half, 6);
    expect(split[1]?.from).toBeCloseTo(-half, 6);
    expect(split[1]?.to).toBeCloseTo(-half + 0.2, 6);
  });

  it("maps string indices to stable lane depths", () => {
    expect(stringDepth(0)).toBe(0);
    expect(stringDepth(5)).toBe(1);
    expect(stringDepth(2)).toBeCloseTo(0.4, 6);
    expect(stringDepth(-3)).toBe(0);
    expect(stringDepth(99)).toBe(1);
  });

  it("computes parabolic jump arc endpoints and elevated midpoint", () => {
    const start = { x: 200, y: 180 };
    const end = { x: 400, y: 140 };
    const atStart = projectParabolicArc(start, end, 0, 40);
    const atMid = projectParabolicArc(start, end, 0.5, 40);
    const atEnd = projectParabolicArc(start, end, 1, 40);

    expect(atStart.x).toBeCloseTo(start.x, 6);
    expect(atStart.y).toBeCloseTo(start.y, 6);
    expect(atEnd.x).toBeCloseTo(end.x, 6);
    expect(atEnd.y).toBeCloseTo(end.y, 6);
    expect(atMid.x).toBeCloseTo(300, 6);
    expect(atMid.y).toBeCloseTo(100, 6);
    expect(HIGHWAY_HIT_LATERAL).toBeLessThan(0);
  });
});

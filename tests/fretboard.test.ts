import { describe, expect, it } from "bun:test";
import {
  barreRect,
  computeFretboardGeometry,
  fretCenterY,
  fretLineY,
  isVisibleFret,
  stringCenterX,
} from "../src/ui/components/fretboard";

describe("fretboard geometry", () => {
  const geometry = computeFretboardGeometry(5, 6);

  it("lays out six strings between the padded edges", () => {
    expect(stringCenterX(geometry, 0, 6)).toBe(geometry.left);
    expect(stringCenterX(geometry, 5, 6)).toBe(geometry.right);
    expect(stringCenterX(geometry, 2, 6)).toBeCloseTo(
      geometry.left + (2 * geometry.boardWidth) / 5,
      5,
    );
  });

  it("clamps out-of-range string indexes", () => {
    expect(stringCenterX(geometry, -3, 6)).toBe(geometry.left);
    expect(stringCenterX(geometry, 99, 6)).toBe(geometry.right);
  });

  it("centers fret cells and clamps out-of-range frets", () => {
    expect(fretCenterY(geometry, 1, 5)).toBeCloseTo(
      geometry.top + geometry.fretHeight / 2,
      5,
    );
    expect(fretCenterY(geometry, 5, 5)).toBeCloseTo(
      geometry.bottom - geometry.fretHeight / 2,
      5,
    );
    expect(fretCenterY(geometry, 0, 5)).toBe(fretCenterY(geometry, 1, 5));
    expect(fretCenterY(geometry, 9, 5)).toBe(fretCenterY(geometry, 5, 5));
  });

  it("maps fret lines from the nut to the last fret", () => {
    expect(fretLineY(geometry, 0, 5)).toBe(geometry.top);
    expect(fretLineY(geometry, 5, 5)).toBe(geometry.bottom);
  });

  it("validates only visible one-based frets", () => {
    expect(isVisibleFret(1, 5)).toBe(true);
    expect(isVisibleFret(5, 5)).toBe(true);
    expect(isVisibleFret(0, 5)).toBe(false);
    expect(isVisibleFret(6, 5)).toBe(false);
    expect(isVisibleFret(Number.NaN, 5)).toBe(false);
  });

  it("guards degenerate fret counts", () => {
    const single = computeFretboardGeometry(0, 6);
    expect(single.fretHeight).toBe(single.boardHeight);
  });

  it("spans a barre across the outer string centers with a cap", () => {
    const barre = barreRect(geometry, 1, 0, 5, 5, 6);
    expect(barre.x).toBe(geometry.left - 11);
    expect(barre.width).toBe(geometry.boardWidth + 22);
    expect(barre.centerX).toBeCloseTo((geometry.left + geometry.right) / 2, 5);
    expect(barre.y).toBeCloseTo(
      fretCenterY(geometry, 1, 5) - barre.height / 2,
      5,
    );
  });

  it("orders reversed barre endpoints and caps it at one string", () => {
    const reversed = barreRect(geometry, 2, 5, 0, 5, 6);
    expect(reversed.x).toBe(geometry.left - 11);
    const single = barreRect(geometry, 2, 2, 2, 5, 6);
    expect(single.width).toBe(22);
    expect(single.centerX).toBeCloseTo(stringCenterX(geometry, 2, 6), 5);
  });
});

/** Pure geometry helpers for the SVG fretboard renderer. */

export interface FretboardGeometry {
  width: number;
  height: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
  boardWidth: number;
  boardHeight: number;
  fretHeight: number;
}

export interface FretboardPoint {
  x: number;
  y: number;
}

const VIEW_WIDTH = 260;
const VIEW_HEIGHT = 300;
const PAD_LEFT = 38;
const PAD_RIGHT = 28;
const PAD_TOP = 56;
const PAD_BOTTOM = 44;

export function computeFretboardGeometry(
  fretCount: number,
  _stringCount = 6,
): FretboardGeometry {
  const frets = Math.max(1, Math.floor(fretCount));
  const boardWidth = VIEW_WIDTH - PAD_LEFT - PAD_RIGHT;
  const baseBoardHeight = VIEW_HEIGHT - PAD_TOP - PAD_BOTTOM;
  // Long 12-fret maps need taller cells so dots and fret numbers stay legible.
  const boardHeight = Math.max(baseBoardHeight, frets * 22);
  const height = PAD_TOP + boardHeight + PAD_BOTTOM;

  return {
    width: VIEW_WIDTH,
    height,
    left: PAD_LEFT,
    right: VIEW_WIDTH - PAD_RIGHT,
    top: PAD_TOP,
    bottom: PAD_TOP + boardHeight,
    boardWidth,
    boardHeight,
    fretHeight: boardHeight / frets,
  };
}

/** Horizontal position of a string, 0-based from the thickest string. */
export function stringCenterX(
  geometry: FretboardGeometry,
  stringIndex: number,
  stringCount = 6,
): number {
  const count = Math.max(2, Math.floor(stringCount));
  const safeIndex = Math.min(count - 1, Math.max(0, Math.floor(stringIndex)));
  return geometry.left + (safeIndex * geometry.boardWidth) / (count - 1);
}

/** Vertical position of a fret line, 0 is the nut/start line. */
export function fretLineY(
  geometry: FretboardGeometry,
  fretIndex: number,
  fretCount: number,
): number {
  const frets = Math.max(1, Math.floor(fretCount));
  const safeIndex = Math.min(frets, Math.max(0, Math.floor(fretIndex)));
  return geometry.top + (safeIndex * geometry.boardHeight) / frets;
}

/** Vertical center of a one-based fret cell. */
export function fretCenterY(
  geometry: FretboardGeometry,
  fret: number,
  fretCount: number,
): number {
  const frets = Math.max(1, Math.floor(fretCount));
  const safeFret = Math.min(frets, Math.max(1, Math.floor(fret)));
  return geometry.top + ((safeFret - 0.5) * geometry.boardHeight) / frets;
}

/** Whether a one-based fret is visible in the current diagram window. */
export function isVisibleFret(fret: number, fretCount: number): boolean {
  return Number.isFinite(fret) && fret >= 1 && fret <= Math.floor(fretCount);
}

export interface BarreRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly centerX: number;
}

/**
 * Rounded rectangle for a barre. `from`/`to` are string indexes, so the rect
 * spans the outer string centers plus a small cap on each side.
 */
export function barreRect(
  geometry: FretboardGeometry,
  fret: number,
  from: number,
  to: number,
  fretCount: number,
  stringCount = 6,
): BarreRect {
  const low = Math.min(from, to);
  const high = Math.max(from, to);
  const startX = stringCenterX(geometry, low, stringCount);
  const endX = stringCenterX(geometry, high, stringCount);
  const centerY = fretCenterY(geometry, fret, fretCount);
  const width = Math.abs(endX - startX) + 22;
  const height = 20;
  return {
    x: Math.min(startX, endX) - 11,
    y: centerY - height / 2,
    width,
    height,
    centerX: (startX + endX) / 2,
  };
}

import { BravuraFont } from "./bravura/bravura-glyphs";
/**
 * Bravura/SMuFL glyph outline access for the isolated B2 engraving candidate.
 *
 * Outlines and metrics are vendored under the SIL Open Font License 1.1
 * (see `./bravura/OFL.txt`). No music font is loaded at runtime and no VexFlow
 * dependency is introduced; VexFlow remains an evaluation-only reference.
 */
import { BRAVURA_METRICS } from "./bravura/bravura-metrics";

export interface GlyphInfo {
  readonly x_min: number;
  readonly x_max: number;
  readonly y_min: number;
  readonly y_max: number;
  readonly ha: number;
  readonly o: string;
}

export interface GlyphBox {
  readonly bBoxNE: readonly [number, number];
  readonly bBoxSW: readonly [number, number];
}

export type AnchorMap = Record<string, readonly [number, number]>;

export interface Box {
  readonly swx: number;
  readonly swy: number;
  readonly nex: number;
  readonly ney: number;
  readonly w: number;
  readonly h: number;
}

/** SMuFL design units per staff space. */
export const PATH_UNITS_PER_SPACE = 360;

const GLYPHS = (BravuraFont as unknown as { glyphs: Record<string, GlyphInfo> })
  .glyphs;
const BOXES = BRAVURA_METRICS.glyphBBoxes as unknown as Record<
  string,
  GlyphBox
>;
const ANCHORS = BRAVURA_METRICS.glyphsWithAnchors as unknown as Record<
  string,
  AnchorMap
>;

export function hasGlyph(name: string): boolean {
  return Boolean(GLYPHS[name]);
}

/** SMuFL metadata units per staff space (1000 units/em, 1 space = 0.25em). */
const METRIC_UNITS_PER_SPACE = 250;

export function glyphBox(name: string): Box {
  const b = BOXES[name];
  if (b) {
    const [nex, ney] = b.bBoxNE;
    const [swx, swy] = b.bBoxSW;
    return { swx, swy, nex, ney, w: nex - swx, h: ney - swy };
  }
  // Fallback to the vendored SMuFL glyph metadata (x_min..y_max) for glyphs
  // that are not in the trimmed metrics subset.
  const glyph = GLYPHS[name];
  if (!glyph) throw new RangeError(`Missing Bravura bbox: ${name}`);
  const swx = glyph.x_min / METRIC_UNITS_PER_SPACE;
  const nex = glyph.x_max / METRIC_UNITS_PER_SPACE;
  const swy = glyph.y_min / METRIC_UNITS_PER_SPACE;
  const ney = glyph.y_max / METRIC_UNITS_PER_SPACE;
  return { swx, swy, nex, ney, w: nex - swx, h: ney - swy };
}

export function glyphAnchor(
  name: string,
  key: string,
): readonly [number, number] {
  const value = ANCHORS[name]?.[key];
  if (!value) throw new RangeError(`Missing Bravura anchor ${name}.${key}`);
  return value;
}

/**
 * Convert a SMuFL outline into an SVG path in design coordinates.
 * `space` is the staff-space size in design pixels.
 */
export function glyphPath(
  name: string,
  originX: number,
  originY: number,
  space: number,
): string {
  const glyph = GLYPHS[name];
  if (!glyph) throw new RangeError(`Missing Bravura glyph: ${name}`);
  const scale = space / PATH_UNITS_PER_SPACE;
  const parts = glyph.o.split(" ");
  let index = 0;
  let d = "";
  const X = (token: string | undefined): string =>
    (originX + Number(token) * scale).toFixed(2);
  const Y = (token: string | undefined): string =>
    (originY - Number(token) * scale).toFixed(2);
  while (index < parts.length) {
    const cmd = parts[index++];
    if (cmd === "m" || cmd === "l") {
      const x = parts[index++];
      const y = parts[index++];
      d += `${cmd === "m" ? "M" : "L"} ${X(x)} ${Y(y)} `;
    } else if (cmd === "q") {
      const dx = parts[index++];
      const dy = parts[index++];
      const cx = parts[index++];
      const cy = parts[index++];
      d += `Q ${X(cx)} ${Y(cy)} ${X(dx)} ${Y(dy)} `;
    } else if (cmd === "b") {
      const dx = parts[index++];
      const dy = parts[index++];
      const c1x = parts[index++];
      const c1y = parts[index++];
      const c2x = parts[index++];
      const c2y = parts[index++];
      d += `C ${X(c1x)} ${Y(c1y)} ${X(c2x)} ${Y(c2y)} ${X(dx)} ${Y(dy)} `;
    } else if (cmd === "s" || cmd === "t") {
      // Not present in the vendored subset; fail loudly instead of misdrawing.
      throw new RangeError(`Unsupported Bravura path command: ${cmd}`);
    }
  }
  return d.trim();
}

export function glyphNames(): readonly string[] {
  return Object.keys(GLYPHS);
}

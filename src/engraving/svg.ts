/**
 * SVG serializer for the B2 engraving layout. Keeps markup generation separate
 * from layout so geometry and collision tests run without a DOM.
 *
 * The viewBox always uses uniform scaling (`preserveAspectRatio="xMinYMin meet"`);
 * non-uniform stretching is never emitted.
 */
import type { EngravingLayout } from "./engraver";
import { escapeXml } from "./engraver";

export interface SvgRenderOptions {
  /** Uniform minimum staff space in CSS pixels when the sheet is scaled down. */
  readonly minStaffGap?: number;
  /** Loop copies used by a scrolling stage (defaults to the single loop). */
  readonly laps?: readonly number[];
  /** Emit transparent interactive hit boxes (off by default). */
  readonly interactive?: boolean;
  /** Extra class on the root SVG. */
  readonly className?: string;
  /** Accessible label override. */
  readonly ariaLabel?: string;
  /**
   * Emit the intrinsic design size without the fluid min/max width hints.
   * Used by the clocked stage, where the sheet is translated in design pixels.
   */
  readonly fixedSize?: boolean;
  /** Exclude contextual header; mount renderEngravingHeader separately. */
  readonly scrolling?: boolean;
}

function pitchLabel(pitch: EngravingLayout["pitch"]): string {
  return pitch === "guitar"
    ? "guitar notation, written one octave above sounding pitch"
    : "concert pitch, sounding octaves";
}

export function engravingDescription(layout: EngravingLayout): string {
  const { chart, policy, staffSpace } = layout;
  return `${chart.title}: ${chart.bars} bars in ${chart.timeSignature[0]}/${chart.timeSignature[1]}, ${chart.events.length} written events in treble clef (${pitchLabel(layout.pitch)}), ${chart.loopBeats}-beat loop, Bravura/SMuFL outlines, staff space ${staffSpace}px, ${policy} annotation policy, uniform scale.`;
}

export function renderEngravingSvg(
  layout: EngravingLayout,
  options: SvgRenderOptions = {},
): string {
  const { viewBox } = layout;
  const minStaffGap = options.minStaffGap ?? 6;
  const minScale = Math.min(1, minStaffGap / layout.staffSpace);
  const laps = options.laps && options.laps.length > 0 ? options.laps : [0];
  const loopShift = layout.chart.loopBeats * layout.projection.beatWidth;
  const lastLap = laps.reduce((max, lap) => Math.max(max, lap), 0);
  const renderedWidth = viewBox.width + lastLap * loopShift;
  const minWidth = Math.round(renderedWidth * minScale);

  const layers = [
    ["staff", layout.layers.staff],
    ["bars", layout.layers.bars],
    ["ledgers", layout.layers.ledgers],
    ["stems", layout.layers.stems],
    ["beams", layout.layers.beams],
    ["clef", layout.layers.clef],
    ["glyphs", layout.layers.glyphs],
    ["ties", layout.layers.ties],
    ["annotations", layout.layers.annotations],
  ] as const;
  const visibleLayers = options.scrolling
    ? layers.filter(([name]) => name !== "clef")
    : layers;

  const body =
    laps.length === 1
      ? visibleLayers
          .map(([name, markup]) => `<g data-layer="${name}">${markup}</g>`)
          .join("")
      : laps
          .map((lap) => {
            const inner = visibleLayers
              .filter(([name]) => name !== "clef" || lap === laps[0])
              .map(([name, markup]) => `<g data-layer="${name}">${markup}</g>`)
              .join("");
            return `<g data-lap-offset="${lap}" transform="translate(${(lap * loopShift).toFixed(2)}, 0)">${inner}</g>`;
          })
          .join("");

  const hits = options.interactive
    ? `<g data-layer="hits">${layout.layers.hits}</g>`
    : "";
  const className = options.className
    ? `b2-svg ${options.className}`
    : "b2-svg";
  const ariaLabel =
    options.ariaLabel ?? `${layout.chart.title} — Bravura engraving candidate`;
  const sizeStyle = options.fixedSize
    ? ""
    : `\n  style="max-width:${renderedWidth.toFixed(2)}px;min-width:${minWidth}px"`;

  return `<svg
  class="${escapeXml(className)}"
  xmlns="http://www.w3.org/2000/svg"
  viewBox="${viewBox.x} ${viewBox.y.toFixed(2)} ${renderedWidth.toFixed(2)} ${viewBox.height.toFixed(2)}"
  width="${renderedWidth.toFixed(2)}"
  height="${viewBox.height.toFixed(2)}"
  preserveAspectRatio="xMinYMin meet"${sizeStyle}
  role="img"
  aria-label="${escapeXml(ariaLabel)}"
  data-engraver="b2"
  data-design-width="${layout.width.toFixed(2)}"
  data-rendered-width="${renderedWidth.toFixed(2)}"
  data-design-height="${layout.height.toFixed(2)}"
  data-staff-gap="${layout.staffSpace}"
  data-annotation-policy="${layout.policy}"
  data-beat-width="${layout.projection.beatWidth}"
  data-start-x="${layout.projection.startX}"
  data-loop-beats="${layout.chart.loopBeats}"
  data-pitch="${layout.pitch}"
  data-view-top="${viewBox.y.toFixed(2)}"
>
  <title>${escapeXml(layout.chart.title)}</title>
  <desc>${escapeXml(engravingDescription(layout))}</desc>
  ${body}
  ${hits}
</svg>`;
}

/** Fixed contextual header, with the same coordinate system as the track. */
export function renderEngravingHeader(layout: EngravingLayout): string {
  const width =
    layout.headerBounds.right + Math.max(1.5, layout.staffSpace * 0.15);
  const { y, height } = layout.viewBox;
  const lines = Array.from({ length: 5 }, (_, i) => {
    const lineY = i * layout.staffSpace;
    return `<line class="b2-staff-line" x1="0" x2="${width}" y1="${lineY}" y2="${lineY}" stroke-width="${(0.13 * layout.staffSpace).toFixed(2)}" />`;
  }).join("");
  return `<svg class="b2-fixed-header" xmlns="http://www.w3.org/2000/svg" viewBox="0 ${y.toFixed(2)} ${width} ${height.toFixed(2)}" width="${width}" height="${height.toFixed(2)}" preserveAspectRatio="xMinYMin meet" aria-hidden="true">${lines}<g data-layer="clef">${layout.layers.clef}</g></svg>`;
}

export interface SheetMarkupOptions extends SvgRenderOptions {
  readonly scrollable?: boolean;
}

/** Complete scrollable sheet wrapper for the isolated evaluation page. */
export function renderEngravingSheet(
  layout: EngravingLayout,
  options: SheetMarkupOptions = {},
): string {
  const svg = renderEngravingSvg(layout, options);
  const className =
    options.scrollable === false ? "b2-sheet b2-sheet-static" : "b2-sheet";
  return `<div class="${className}" data-engraver-sheet="b2">${svg}</div>`;
}

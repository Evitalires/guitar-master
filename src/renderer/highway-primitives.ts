/**
 * Canvas 2D primitives for the 3D highway prototype.
 *
 * Every color comes from `PALETTE`; projection math comes from
 * `highway-projection.ts` so these functions stay deterministic and testable.
 * The highway scrolls horizontally (right to left) along the string lanes;
 * `z` is only the perspective depth of a lane, never a travel axis.
 */

import type { DegreeLayer } from "../engine/degrees";
import {
  HIGHWAY_FRET_STEP,
  HIGHWAY_MOCK_SCENE,
  HIGHWAY_NOTE_IN_CELL,
  type MockHighwayScene,
  type NoteInterval,
  collectHighwayJumpTargets,
  scrollHighwayScene,
} from "./highway-mock";
import {
  HIGHWAY_FRET_COUNT,
  HIGHWAY_HIT_LATERAL,
  HIGHWAY_TRAVEL_SPAN,
  type HighwayProjectionConfig,
  type ScreenPoint,
  chordLabelBox,
  fretWireTravel,
  previewLaps,
  projectFretboardRow,
  projectParabolicArc,
  projectTravelPoint,
  projectTravelRange,
  projectWorldPoint,
  resolveHighwayProjection,
  songPillX,
  sortFarToNear,
  stringDepth,
} from "./highway-projection";
import { type HexColor, PALETTE } from "./palette";

export type HighwaySceneMode =
  | "fretboard"
  | "chord"
  | "pill"
  | "tricks"
  | "scene";

export type NotePillInterval = NoteInterval | "neutral";
export type NotePillState = "default" | "hit" | "missed" | "ghost";
export type TimingFeedbackTone = "perfect" | "early" | "late" | "miss";

/** Multi-character label whose fitted size caps shorter chord names. */
const CHORD_LABEL_REFERENCE = "Cmaj7";

export interface FretboardPlaneOptions {
  readonly projection: HighwayProjectionConfig;
  readonly stringCount?: number;
  readonly fretCount?: number;
  /** Shared horizontal offset so fret wires travel with notes and chords. */
  readonly scroll?: number;
  /** Hide the grid when an isolated note supplies its own framing wires. */
  readonly showFretWires?: boolean;
  /** Render fretboard inlay dots using `PALETTE.highwayFretMarker`. */
  readonly showInlays?: boolean;
}

export interface ChordSlabOptions {
  readonly projection: HighwayProjectionConfig;
  readonly label: string;
  /** Horizontal travel position of the slab center. */
  readonly travel: number;
  /** Horizontal travel length of the slab. */
  readonly length: number;
  readonly scroll?: number;
  readonly chevrons?: number;
  /** Bevel thickness in pixels at the near plane. */
  readonly thickness?: number;
  /** Set to false when drawing a separate centered label per frame. */
  readonly showLabel?: boolean;
}

export interface NotePillOptions {
  readonly screenX?: number;
  readonly projection: HighwayProjectionConfig;
  readonly label: string;
  readonly interval: NotePillInterval;
  readonly layer?: DegreeLayer;
  readonly state?: NotePillState;
  /** Horizontal travel position of the note. */
  readonly travel: number;
  /** Lane depth of the string (0 near .. 1 far). */
  readonly z: number;
  readonly scroll?: number;
  /** Extrusion depth in pixels at the near plane. */
  readonly extrusion?: number;
  readonly width?: number;
  readonly height?: number;
  /**
   * Press amount (0 raised .. 1 fully pressed) for the `hit` state. The
   * capsule keeps its planted base and only loses depth while pressed.
   */
  readonly press?: number;
}

export interface HighwaySceneOptions {
  readonly width: number;
  readonly height: number;
  readonly mode: HighwaySceneMode;
  readonly songLoopBeats?: number;
  readonly pitch?: number;
  readonly farHalfWidth?: number;
  readonly vanishingY?: number;
  readonly extrusion?: number;
  /** Horizontal scroll offset in travel units. */
  readonly scroll?: number;
  /** Scene to draw in `scene` mode; defaults to the deterministic mock loop. */
  readonly scene?: MockHighwayScene;
  /** Press amount (0..1) used by the isolated `pill` hit specimen. */
  readonly press?: number;
  readonly interval?: NotePillInterval;
  readonly pillState?: NotePillState;
  readonly stringIndex?: number;
  readonly pillLabel?: string;
  readonly chordLabel?: string;
  readonly feedbackTone?: TimingFeedbackTone;
  readonly showHitLine?: boolean;
  readonly showJumpArc?: boolean;
  readonly showTimingBadge?: boolean;
  readonly showInlays?: boolean;
  /** Hide the scrolling fret grid for a bare TAB highway. */
  readonly showFretWires?: boolean;
}

interface PillTone {
  readonly top: HexColor;
  readonly extrusion: HexColor;
  readonly text: HexColor;
}

const PILL_TONES: Record<NotePillInterval, PillTone> = {
  second: {
    top: PALETTE.highwayNoteSecondTop,
    extrusion: PALETTE.highwayChordBevel,
    text: PALETTE.bgCanvas,
  },
  fourth: {
    top: PALETTE.highwayNoteFourthTop,
    extrusion: PALETTE.borderSubtle,
    text: PALETTE.bgCanvas,
  },
  sixth: {
    top: PALETTE.highwayNoteSixthTop,
    extrusion: PALETTE.highwayNoteFifthExtrusion,
    text: PALETTE.textPrimary,
  },
  root: {
    top: PALETTE.highwayNoteRootTop,
    extrusion: PALETTE.highwayNoteRootExtrusion,
    text: PALETTE.highwayNoteRootText,
  },
  third: {
    top: PALETTE.highwayNoteThirdTop,
    extrusion: PALETTE.highwayNoteThirdExtrusion,
    text: PALETTE.highwayNoteThirdText,
  },
  fifth: {
    top: PALETTE.highwayNoteFifthTop,
    extrusion: PALETTE.highwayNoteFifthExtrusion,
    text: PALETTE.highwayNoteFifthText,
  },
  seventh: {
    top: PALETTE.highwayNoteSeventhTop,
    extrusion: PALETTE.highwayNoteSeventhExtrusion,
    text: PALETTE.highwayNoteSeventhText,
  },
  neutral: {
    top: PALETTE.colorNeutral,
    extrusion: PALETTE.borderSubtle,
    text: PALETTE.textPrimary,
  },
};

const LAYER_TONES: Record<DegreeLayer, PillTone> = {
  triad: { ...PILL_TONES.second, top: PALETTE.colorPrimary },
  pentatonic: { ...PILL_TONES.fourth, top: PALETTE.colorSecondary },
  scale: { ...PILL_TONES.seventh, top: PALETTE.colorTertiary },
};

export const TIMING_FEEDBACK_COPY: Record<
  TimingFeedbackTone,
  { readonly label: string; readonly color: HexColor }
> = {
  perfect: { label: "ON TIME · +4ms", color: PALETTE.colorSecondary },
  early: { label: "EARLY · -28ms", color: PALETTE.colorPrimary },
  late: { label: "LATE · +35ms", color: PALETTE.colorPrimary },
  miss: { label: "MISS · --", color: PALETTE.colorDanger },
};

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));

  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function fillPolygon(
  ctx: CanvasRenderingContext2D,
  points: readonly ScreenPoint[],
): void {
  if (points.length < 3) {
    return;
  }
  const [first, ...rest] = points;
  if (!first) {
    return;
  }
  ctx.beginPath();
  ctx.moveTo(first.x, first.y);
  for (const point of rest) {
    ctx.lineTo(point.x, point.y);
  }
  ctx.closePath();
  ctx.fill();
}

function clampLateral(lateral: number): number {
  return Math.min(1, Math.max(-1, lateral));
}

/** Draws the vertical fret wires and returns their travel positions. */
function drawFretWires(
  ctx: CanvasRenderingContext2D,
  projection: HighwayProjectionConfig,
  alpha: number,
  fretCount = HIGHWAY_FRET_COUNT,
  scroll = 0,
): number[] {
  const { travelSpan } = projection;
  const positions: number[] = [];

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = PALETTE.highwayFretWire;
  ctx.lineWidth = 1.1;

  for (let index = 0; index <= fretCount; index += 1) {
    const travel = fretWireTravel(index, fretCount, travelSpan);
    const near = projectTravelPoint(travel, 0, scroll, projection);
    if (!projection.songLoopBeats && Math.abs(near.lateral) > 1.02) {
      continue;
    }
    positions.push(travel);
    const far = projectTravelPoint(travel, 1, scroll, projection);
    ctx.beginPath();
    ctx.moveTo(near.x, near.y);
    ctx.lineTo(far.x, far.y);
    ctx.stroke();
  }

  ctx.restore();
  return positions;
}

/** Draws the perspective fretboard surface, fret wires, and tapered strings. */
export function drawFretboardPlane(
  ctx: CanvasRenderingContext2D,
  options: FretboardPlaneOptions,
): void {
  const { projection } = options;
  const stringCount = Math.max(2, Math.floor(options.stringCount ?? 6));
  const fretCount = Math.max(
    1,
    Math.floor(options.fretCount ?? HIGHWAY_FRET_COUNT),
  );
  const nearRow = projectFretboardRow(0, projection);
  const farRow = projectFretboardRow(1, projection);

  ctx.save();

  ctx.fillStyle = PALETTE.highwaySurface;
  fillPolygon(ctx, [
    { x: nearRow.left, y: nearRow.y },
    { x: nearRow.right, y: nearRow.y },
    { x: farRow.right, y: farRow.y },
    { x: farRow.left, y: farRow.y },
  ]);
  ctx.strokeStyle = PALETTE.highwayEdge;
  ctx.lineWidth = 2;
  ctx.stroke();

  const scroll = options.scroll ?? 0;
  const gridTravel =
    options.showFretWires === false
      ? []
      : drawFretWires(ctx, projection, 1, fretCount, scroll);

  if (options.showFretWires !== false && options.showInlays !== false) {
    const cellStep = projection.travelSpan / fretCount;
    const singleCells = [2, 4, 6];
    const drawInlay = (travel: number, z: number): void => {
      const point = projectTravelPoint(travel, z, scroll, projection);
      if (!projection.songLoopBeats && Math.abs(point.lateral) > 1.02) {
        return;
      }
      const radius = Math.max(2.6, 5.2 * point.scale);
      ctx.beginPath();
      ctx.ellipse(point.x, point.y, radius, radius * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
    };

    ctx.globalAlpha = 0.55;
    ctx.fillStyle = PALETTE.highwayFretMarker;
    for (const cell of singleCells) {
      drawInlay((cell + 0.5) * cellStep, 0.5);
    }
    const octaveTravel = (8 + 0.5) * cellStep;
    drawInlay(octaveTravel, 0.32);
    drawInlay(octaveTravel, 0.68);
    ctx.globalAlpha = 1;
  }

  const woundCount = Math.ceil(stringCount / 2);
  for (let index = 0; index < stringCount; index += 1) {
    const z = stringDepth(index, stringCount);
    const row = projectFretboardRow(z, projection);
    const isWound = index < woundCount;
    const baseWidth = isWound
      ? 3.6 - index * 0.42
      : 2.2 - (index - woundCount) * 0.12;
    const thickness = Math.max(1.2, baseWidth);
    const top = row.y - thickness / 2;
    const bottom = row.y + thickness / 2;
    const span = row.right - row.left;

    ctx.globalAlpha = 0.34;
    ctx.fillStyle = PALETTE.bgCanvas;
    ctx.fillRect(row.left, bottom, span, thickness * 0.9);
    ctx.globalAlpha = 1;

    const material = ctx.createLinearGradient(0, top, 0, bottom);
    if (isWound) {
      material.addColorStop(0, PALETTE.highwayStringWound);
      material.addColorStop(0.5, PALETTE.highwayStringPlain);
      material.addColorStop(1, PALETTE.highwayStringWound);
    } else {
      material.addColorStop(0, PALETTE.highwayStringPlain);
      material.addColorStop(0.45, PALETTE.textPrimary);
      material.addColorStop(1, PALETTE.highwayStringPlain);
    }
    ctx.globalAlpha = isWound ? 0.92 : 0.86;
    ctx.fillStyle = material;
    ctx.fillRect(row.left, top, span, thickness);
    ctx.globalAlpha = 1;

    ctx.globalAlpha = isWound ? 0.24 : 0.52;
    ctx.fillStyle = PALETTE.textPrimary;
    ctx.fillRect(
      row.left,
      top + thickness * 0.2,
      span,
      Math.max(0.5, thickness * 0.14),
    );
    ctx.globalAlpha = 1;

    if (isWound) {
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = PALETTE.highwayStringPlain;
      ctx.lineWidth = 0.8;
      for (const travel of gridTravel) {
        const point = projectTravelPoint(travel, z, scroll, projection);
        ctx.beginPath();
        ctx.moveTo(point.x - 2.4, top + 0.5);
        ctx.lineTo(point.x + 2.4, bottom - 0.5);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }

  ctx.restore();
}

/** Draws a scrolling chord slab with chevrons, a center label and a bevel. */
export function drawChordSlab(
  ctx: CanvasRenderingContext2D,
  options: ChordSlabOptions,
): void {
  const { projection } = options;
  const travel = Number.isFinite(options.travel) ? options.travel : 0;
  const length = Math.max(0, options.length);
  if (length < 0.005) {
    return;
  }

  const scroll = options.scroll ?? 0;
  const chevronCount = Math.max(1, Math.floor(options.chevrons ?? 5));
  const nearZ = 0.015;
  const farZ = 0.985;
  const nearScale = projectFretboardRow(0, projection).scale;
  const bevel = Math.max(2, (options.thickness ?? 9) * nearScale);

  ctx.save();

  // `travel` is the slab center; the visible block must begin on the fret
  // wire at its left edge, not half a length later.
  for (const span of projectTravelRange(
    travel - length / 2,
    length,
    scroll,
    projection,
  )) {
    const left = clampLateral(span.from);
    const right = clampLateral(span.to);
    if (right - left < 0.005) {
      continue;
    }
    const center = (left + right) / 2;
    const nearLeft = projectWorldPoint({ x: left, z: nearZ }, projection);
    const nearRight = projectWorldPoint({ x: right, z: nearZ }, projection);
    const farRight = projectWorldPoint({ x: right, z: farZ }, projection);
    const farLeft = projectWorldPoint({ x: left, z: farZ }, projection);

    ctx.globalAlpha = 0.32;
    ctx.fillStyle = PALETTE.bgCanvas;
    ctx.fillRect(nearLeft.x, nearLeft.y, nearRight.x - nearLeft.x, bevel * 1.6);
    ctx.globalAlpha = 1;

    ctx.fillStyle = PALETTE.highwayChordBevel;
    fillPolygon(ctx, [
      { x: nearLeft.x, y: nearLeft.y },
      { x: nearRight.x, y: nearRight.y },
      { x: nearRight.x, y: nearRight.y + bevel },
      { x: nearLeft.x, y: nearLeft.y + bevel },
    ]);

    ctx.globalAlpha = 0.9;
    ctx.fillStyle = PALETTE.highwayChordFill;
    fillPolygon(ctx, [nearLeft, nearRight, farRight, farLeft]);

    const bandHeight = (farZ - nearZ) / chevronCount;
    const apexOffset = bandHeight * 0.36;
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = PALETTE.highwayChordChevron;
    const point = (lateral: number, z: number): ScreenPoint =>
      projectWorldPoint({ x: lateral, z }, projection);

    for (let index = 0; index < chevronCount; index += 2) {
      const upperZ = farZ - index * bandHeight;
      const lowerZ = Math.max(nearZ, upperZ - bandHeight);
      const upperApexZ = Math.max(lowerZ, upperZ - apexOffset);
      const lowerApexZ = Math.max(nearZ, lowerZ - apexOffset);

      fillPolygon(ctx, [
        point(left, upperZ),
        point(center, upperApexZ),
        point(right, upperZ),
        point(right, lowerZ),
        point(center, lowerApexZ),
        point(left, lowerZ),
      ]);
    }
    ctx.globalAlpha = 1;

    ctx.strokeStyle = PALETTE.highwayChordBevel;
    ctx.lineWidth = Math.max(1.2, 2.4 * nearScale);
    ctx.beginPath();
    ctx.moveTo(nearLeft.x, nearLeft.y);
    ctx.lineTo(nearRight.x, nearRight.y);
    ctx.lineTo(farRight.x, farRight.y);
    ctx.lineTo(farLeft.x, farLeft.y);
    ctx.closePath();
    ctx.stroke();

    if (options.showLabel !== false) {
      const midLeft = projectWorldPoint({ x: left, z: 0.5 }, projection);
      const midRight = projectWorldPoint({ x: right, z: 0.5 }, projection);
      const slabWidth = Math.max(0, midRight.x - midLeft.x);
      const slabCenterX = (midLeft.x + midRight.x) / 2;
      if (slabWidth >= 24) {
        const box = chordLabelBox(projection, slabWidth, slabCenterX);
        const baseFontSize = box.fontSize;
        ctx.font = `700 ${baseFontSize}px "Space Grotesk", system-ui, sans-serif`;
        const measured = ctx.measureText(options.label).width;
        let fontSize =
          measured > box.maxWidth && measured > 0
            ? baseFontSize * (box.maxWidth / measured)
            : baseFontSize;
        // A single-letter label never hits the width clamp, so cap it at the
        // size a reference chord name would get inside the same slab. Without
        // this, "C" and "D" balloon next to multi-character labels like Cmaj7.
        if (options.label.length < CHORD_LABEL_REFERENCE.length) {
          const referenceWidth = ctx.measureText(CHORD_LABEL_REFERENCE).width;
          if (referenceWidth > 0) {
            fontSize = Math.min(
              fontSize,
              baseFontSize * Math.min(1, box.maxWidth / referenceWidth),
            );
          }
        }
        fontSize = Math.max(11, Math.min(fontSize, box.maxFontSize));
        ctx.font = `700 ${fontSize}px "Space Grotesk", system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.lineWidth = Math.max(1.5, fontSize * 0.045);
        ctx.strokeStyle = PALETTE.highwayChordBevel;
        ctx.strokeText(options.label, box.centerX, box.centerY);
        ctx.fillStyle = PALETTE.highwayChordText;
        ctx.fillText(options.label, box.centerX, box.centerY);
      }
    }
  }

  ctx.restore();
}

/** Draws the perspective playhead hit-line from near to far string lanes. */
export function drawHitLine(
  ctx: CanvasRenderingContext2D,
  projection: HighwayProjectionConfig,
  lateral = HIGHWAY_HIT_LATERAL,
  active = false,
): void {
  const near = projectTravelPoint(lateral, 0, 0, projection);
  const far = projectTravelPoint(lateral, 1, 0, projection);
  const color = projection.songLoopBeats
    ? PALETTE.colorPrimary
    : PALETTE.colorSecondary;

  ctx.save();
  ctx.lineCap = "round";

  ctx.globalAlpha = active ? 0.36 : 0.2;
  ctx.strokeStyle = color;
  ctx.lineWidth = active ? 8 : 5;
  ctx.beginPath();
  ctx.moveTo(near.x, near.y);
  ctx.lineTo(far.x, far.y);
  ctx.stroke();

  ctx.globalAlpha = 0.95;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(near.x, near.y);
  ctx.lineTo(far.x, far.y);
  ctx.stroke();

  ctx.fillStyle = color;
  for (const cap of [near, far]) {
    ctx.beginPath();
    ctx.arc(cap.x, cap.y, cap === near ? 4 : 2.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Styling hooks for `drawJumpArc`; the defaults keep the static specimen. */
export interface JumpArcOptions {
  /** Multiplier applied to the dashed guide line (0..1). */
  readonly opacity?: number;
  /** Draw only the traveled portion, ending at the guide ball. */
  readonly partial?: boolean;
  /** Draw the guide ball at the arc tip (defaults to true). */
  readonly showBall?: boolean;
}

/** Draws a dashed 3D parabolic jump arc and guide ball between two points. */
export function drawJumpArc(
  ctx: CanvasRenderingContext2D,
  start: ScreenPoint,
  end: ScreenPoint,
  progress: number,
  scale = 1,
  liftPx = 36,
  options: JumpArcOptions = {},
): void {
  const p = Math.min(1, Math.max(0, progress));
  const opacity = Math.min(1, Math.max(0, options.opacity ?? 1));
  const sample = projectParabolicArc(start, end, p, liftPx);
  const partial = options.partial ?? false;
  const curveEndX = partial ? sample.x : end.x;
  const curveEndY = partial ? sample.y : end.y;
  const controlX = partial
    ? start.x + (sample.controlX - start.x) * p
    : sample.controlX;
  const controlY = partial
    ? start.y + (sample.controlY - start.y) * p
    : sample.controlY;

  ctx.save();
  ctx.strokeStyle = PALETTE.textPrimary;
  ctx.globalAlpha = 0.6 * opacity;
  ctx.lineWidth = Math.max(1.5, 2.4 * scale);
  ctx.lineCap = "round";
  ctx.setLineDash([1.5, 6]);
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  ctx.quadraticCurveTo(controlX, controlY, curveEndX, curveEndY);
  ctx.stroke();
  ctx.setLineDash([]);

  if (options.showBall ?? true) {
    ctx.globalAlpha = 1;
    ctx.fillStyle = PALETTE.textPrimary;
    ctx.strokeStyle = PALETTE.colorSecondary;
    ctx.lineWidth = Math.max(1.5, 2.2 * scale);
    ctx.beginPath();
    ctx.arc(sample.x, sample.y, Math.max(4, 7 * scale), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** Draws a floating timing feedback badge above the playhead hit-line. */
export function drawTimingFeedback(
  ctx: CanvasRenderingContext2D,
  projection: HighwayProjectionConfig,
  tone: TimingFeedbackTone,
  label?: string,
  lateral = HIGHWAY_HIT_LATERAL,
): void {
  const anchor = projectWorldPoint({ x: lateral, z: 1 }, projection);
  const spec = TIMING_FEEDBACK_COPY[tone];
  const text = label ?? spec.label;

  ctx.save();
  ctx.font = '600 11px "JetBrains Mono", ui-monospace, monospace';
  const textWidth = ctx.measureText(text).width;
  const badgeWidth = textWidth + 18;
  const badgeHeight = 22;
  const badgeX = Math.max(
    8,
    Math.min(projection.width - badgeWidth - 8, anchor.x - badgeWidth / 2),
  );
  const badgeY = Math.max(8, anchor.y - badgeHeight - 10);

  roundRectPath(ctx, badgeX, badgeY, badgeWidth, badgeHeight, 7);
  ctx.fillStyle = PALETTE.bgElevated;
  ctx.fill();
  ctx.strokeStyle = spec.color;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.fillStyle = spec.color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, badgeX + badgeWidth / 2, badgeY + badgeHeight / 2 + 0.5);
  ctx.restore();
}

/**
 * Draws the chord name once, anchored to the canvas center, so it stays still
 * while the slab scrolls right to left. Size is 3/5 of the fretboard height,
 * clamped by 10% padding on both axes.
 */
export function drawCenteredChordLabel(
  ctx: CanvasRenderingContext2D,
  projection: HighwayProjectionConfig,
  label: string,
): void {
  const box = chordLabelBox(projection);
  let fontSize = box.fontSize;
  ctx.font = `700 ${fontSize}px "Space Grotesk", system-ui, sans-serif`;
  const measured = ctx.measureText(label).width;
  if (measured > box.maxWidth) {
    fontSize *= box.maxWidth / measured;
  }
  fontSize = Math.min(fontSize, box.maxFontSize);

  ctx.save();
  ctx.font = `700 ${fontSize}px "Space Grotesk", system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = Math.max(2, fontSize * 0.035);
  ctx.strokeStyle = PALETTE.highwayChordBevel;
  ctx.strokeText(label, box.centerX, box.centerY);
  ctx.fillStyle = PALETTE.highwayChordText;
  ctx.fillText(label, box.centerX, box.centerY);
  ctx.restore();
}

/**
 * Repeating press curve for the `hit` state, in milliseconds: a quick push,
 * a short hold, a softer release, then a rest so the loop reads as a tap.
 */
export function hitPressAmount(timeMs: number): number {
  const cycle = 1500;
  const t = ((timeMs % cycle) + cycle) % cycle;
  if (t < 90) {
    return t / 90;
  }
  if (t < 520) {
    return 1;
  }
  if (t < 800) {
    return 1 - (t - 520) / 280;
  }
  return 0;
}

/** Lateral distance from the hit line where the press starts to engage. */
const HIT_PRESS_WINDOW = 0.08;

/**
 * Press amount (0..1) for a scrolling note based on how close it sits to the
 * hit line. Notes sink smoothly as they cross the line instead of snapping,
 * even when the hit-line overlay is hidden.
 */
export function hitLinePress(lateral: number): number {
  const distance = Math.abs(lateral - HIGHWAY_HIT_LATERAL);
  if (distance >= HIT_PRESS_WINDOW) {
    return 0;
  }
  const t = 1 - distance / HIT_PRESS_WINDOW;
  return t * t * (3 - 2 * t);
}

/** Draws an interval pill with a 3D extrusion and token-driven text. */
export function drawNotePill(
  ctx: CanvasRenderingContext2D,
  options: NotePillOptions,
): void {
  const { projection } = options;
  const point = projectTravelPoint(
    options.travel,
    options.z,
    options.scroll ?? 0,
    projection,
  );
  if (!projection.songLoopBeats && Math.abs(point.lateral) > 1.12) {
    return;
  }

  const scale = Math.max(0.08, point.scale);
  const width = Math.max(12, (options.width ?? 62) * scale);
  const height = Math.max(9, (options.height ?? 30) * scale);
  const extrusion = Math.max(0, (options.extrusion ?? 7) * scale);
  // Full capsule, matching the articulation & technique pills (height / 2).
  const radius = height / 2;
  const state = options.state ?? "default";
  const isHit = state === "hit";
  // A pressed button loses most of its depth but keeps its base planted.
  const press = isHit ? Math.min(1, Math.max(0, options.press ?? 1)) : 0;
  const depth = extrusion * (1 - 0.72 * press);
  const tone =
    state === "missed"
      ? {
          top: PALETTE.colorDanger,
          extrusion: PALETTE.highwayChordBevel,
          text: PALETTE.textPrimary,
        }
      : options.layer
        ? LAYER_TONES[options.layer]
        : PILL_TONES[options.interval];
  const centerX = options.screenX ?? point.x;
  const topX = centerX - width / 2;
  // The extruded capsule is centered on the string lane; its base stays put
  // while the top face sinks as the press grows.
  const raisedTopY = point.y - extrusion / 2 - height / 2;
  const baseY = raisedTopY + height + extrusion;
  const topY = baseY - height - depth;

  ctx.save();
  if (state === "ghost") {
    ctx.globalAlpha = 0.45;
  } else if (state === "missed") {
    ctx.globalAlpha = 0.85;
  }

  ctx.globalAlpha *= 0.32;
  ctx.fillStyle = PALETTE.bgCanvas;
  ctx.beginPath();
  ctx.ellipse(
    centerX,
    baseY + height * 0.12,
    width * 0.46,
    Math.max(2, height * 0.18),
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();
  ctx.globalAlpha = state === "ghost" ? 0.45 : state === "missed" ? 0.85 : 1;

  if (isHit) {
    roundRectPath(ctx, topX - 2, topY - 2, width + 4, height + 4, radius + 2);
    ctx.globalAlpha = 0.35 + 0.25 * press;
    ctx.strokeStyle = PALETTE.colorSecondary;
    ctx.lineWidth = Math.max(3, 5 * scale);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  roundRectPath(ctx, topX, topY + depth, width, height, radius);
  ctx.fillStyle = tone.extrusion;
  ctx.fill();

  roundRectPath(ctx, topX, topY, width, height, radius);
  ctx.fillStyle = tone.top;
  ctx.fill();
  ctx.strokeStyle = isHit ? PALETTE.textPrimary : tone.extrusion;
  ctx.lineWidth = Math.max(1, (isHit ? 2 : 1.4) * scale);
  ctx.stroke();

  // The pressed face swallows most of the top glint, just like a button.
  ctx.globalAlpha = 0.22 * (1 - 0.6 * press);
  ctx.strokeStyle = PALETTE.textPrimary;
  ctx.lineWidth = Math.max(0.8, 1.4 * scale);
  ctx.beginPath();
  ctx.moveTo(topX + radius, topY + 1.5);
  ctx.lineTo(topX + width - radius, topY + 1.5);
  ctx.stroke();
  ctx.globalAlpha = 1;

  const fontSize = Math.max(8, Math.min(24, Math.round(height * 0.54)));
  ctx.fillStyle = tone.text;
  ctx.font = `700 ${fontSize}px "Space Grotesk", system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(options.label, centerX, topY + height / 2 + 1);

  ctx.restore();
}

/**
 * Assembles the styleguide specimens and the animated mock highway. The
 * caller owns the animation clock so this function stays frame-agnostic.
 */
export function drawHighwayScene(
  ctx: CanvasRenderingContext2D,
  options: HighwaySceneOptions,
): void {
  const projection = resolveHighwayProjection({
    width: options.width,
    height: options.height,
    pitch: options.pitch,
    farHalfWidth: options.farHalfWidth,
    songLoopBeats: options.songLoopBeats,
    vanishingY: options.vanishingY,
  });
  const { width, height } = projection;

  ctx.clearRect(0, 0, width, height);
  const backdrop = ctx.createLinearGradient(0, 0, 0, height);
  backdrop.addColorStop(0, PALETTE.bgSurface);
  backdrop.addColorStop(1, PALETTE.bgCanvas);
  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, width, height);

  const glow = ctx.createRadialGradient(
    width * 0.5,
    0,
    0,
    width * 0.5,
    0,
    width * 0.55,
  );
  glow.addColorStop(0, PALETTE.colorSecondary);
  glow.addColorStop(1, PALETTE.bgCanvas);
  ctx.globalAlpha = 0.07;
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
  ctx.globalAlpha = 1;

  ctx.strokeStyle = PALETTE.highwayEdge;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, height * projection.vanishingY);
  ctx.lineTo(width, height * projection.vanishingY);
  ctx.stroke();
  ctx.globalAlpha = 1;

  const scroll = options.scroll ?? 0;
  drawFretboardPlane(ctx, {
    projection,
    scroll,
    showFretWires: options.showFretWires ?? options.mode !== "pill",
    showInlays: options.showInlays ?? true,
  });

  if (options.mode === "chord") {
    drawChordSlab(ctx, {
      projection,
      label: options.chordLabel ?? "Cmaj7",
      travel: 0,
      length: (HIGHWAY_TRAVEL_SPAN / HIGHWAY_FRET_COUNT) * 2.2,
      chevrons: 4,
      showLabel: true,
    });
    return;
  }

  if (options.mode === "pill") {
    // One wide cell around the note: `[fret] [space] [note] [small space]
    // [fret]`. The background grid is hidden so no wires overlap it. Keep the
    // specimen at 2.25 normal cells so a longer loop does not widen it.
    const cell = (HIGHWAY_TRAVEL_SPAN / HIGHWAY_FRET_COUNT) * 2.25;
    const cellWires = [
      -HIGHWAY_NOTE_IN_CELL * cell,
      (1 - HIGHWAY_NOTE_IN_CELL) * cell,
    ];
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = PALETTE.highwayFretWire;
    ctx.lineWidth = 1.3;
    for (const wire of cellWires) {
      const near = projectTravelPoint(wire, 0, 0, projection);
      const far = projectTravelPoint(wire, 1, 0, projection);
      ctx.beginPath();
      ctx.moveTo(near.x, near.y);
      ctx.lineTo(far.x, far.y);
      ctx.stroke();
    }
    ctx.restore();

    drawNotePill(ctx, {
      projection,
      label: options.pillLabel ?? "R",
      interval: options.interval ?? "root",
      state: options.pillState,
      travel: 0,
      z: stringDepth(options.stringIndex ?? 2),
      extrusion: options.extrusion ?? 7,
      press: options.press,
    });
    return;
  }

  if (options.mode === "tricks") {
    const hitZ = stringDepth(1);
    const nextZ = stringDepth(3);
    const hitTravel = HIGHWAY_HIT_LATERAL;
    const nextTravel = 0.24;
    const hitPoint = projectTravelPoint(hitTravel, hitZ, 0, projection);
    const nextPoint = projectTravelPoint(nextTravel, nextZ, 0, projection);

    drawHitLine(ctx, projection, HIGHWAY_HIT_LATERAL, true);
    drawNotePill(ctx, {
      projection,
      label: "R",
      interval: "root",
      state: "hit",
      travel: hitTravel,
      z: hitZ,
      extrusion: options.extrusion ?? 7,
    });
    drawNotePill(ctx, {
      projection,
      label: "5",
      interval: "fifth",
      travel: nextTravel,
      z: nextZ,
      extrusion: options.extrusion ?? 7,
    });
    drawJumpArc(
      ctx,
      hitPoint,
      nextPoint,
      0.56,
      hitPoint.scale,
      Math.max(24, height * 0.14),
    );
    drawTimingFeedback(
      ctx,
      projection,
      options.feedbackTone ?? "perfect",
      undefined,
      HIGHWAY_HIT_LATERAL,
    );
    return;
  }

  if (options.mode !== "scene") {
    return;
  }

  const scene = scrollHighwayScene(
    options.scene ?? HIGHWAY_MOCK_SCENE,
    options.scroll ?? 0,
  );
  for (const chord of sortFarToNear(scene.chords)) {
    drawChordSlab(ctx, {
      projection,
      label: chord.label,
      travel: chord.x,
      length: chord.length,
      scroll: 0,
      chevrons: 4,
      showLabel: true,
    });
  }

  // Re-stroke the wires over the slabs so each note stays visibly framed
  // between `[fret] [space] [note] [small space] [fret]`.
  drawFretWires(ctx, projection, 0.45, HIGHWAY_FRET_COUNT, scroll);

  const showHitLine = options.showHitLine ?? true;
  if (showHitLine) {
    const anyAtHit =
      !options.songLoopBeats &&
      scene.notes.some((note) => hitLinePress(note.x) > 0);
    drawHitLine(ctx, projection, HIGHWAY_HIT_LATERAL, anyAtHit);
  }

  if (options.showJumpArc ?? true) {
    const targets = collectHighwayJumpTargets(scene);
    if (targets.length > 1) {
      const count = targets.length;
      const at = (index: number): (typeof targets)[number] | undefined => {
        const target = targets[((index % count) + count) % count];
        if (!target) {
          return undefined;
        }
        const turn = Math.floor(index / count);
        const shift = turn * HIGHWAY_TRAVEL_SPAN;
        return {
          ...target,
          x: target.x + shift,
          startX: target.startX + shift,
        };
      };

      // Walk the periodic endpoint list so the loop hand-off is just another
      // consecutive pair instead of a special case that snaps the ball.
      let currentIndex = -1;
      for (let index = 0; index < count; index += 1) {
        const target = targets[index];
        if (target && target.startX <= HIGHWAY_HIT_LATERAL) {
          currentIndex = index;
        }
      }

      const previous = at(currentIndex - 1);
      const current = at(currentIndex);
      const next = at(currentIndex + 1);
      if (previous && current && next) {
        const lift = Math.max(24, height * 0.13);
        const fadeDistance = HIGHWAY_FRET_STEP * 1.6;
        const settled = HIGHWAY_HIT_LATERAL - current.startX;
        const incomingOpacity =
          Math.min(1, Math.max(0, 1 - settled / fadeDistance)) * 0.55;
        if (incomingOpacity > 0.02) {
          const start = projectTravelPoint(
            previous.x,
            previous.z,
            0,
            projection,
          );
          const end = projectTravelPoint(current.x, current.z, 0, projection);
          drawJumpArc(ctx, start, end, 1, start.scale, lift, {
            opacity: incomingOpacity,
            showBall: false,
          });
        }

        // The outgoing arc grows from the middle of the current target to the
        // next one, and hands the ball over exactly at the next landing point.
        // Progress follows the event starts so a chord's leading edge crossing
        // the line is what lands the ball on that chord's middle.
        const span = Math.max(0.02, next.startX - current.startX);
        const progress = Math.min(
          1,
          Math.max(0, (HIGHWAY_HIT_LATERAL - current.startX) / span),
        );
        const start = projectTravelPoint(current.x, current.z, 0, projection);
        const end = projectTravelPoint(next.x, next.z, 0, projection);
        drawJumpArc(ctx, start, end, progress, start.scale, lift, {
          opacity: 0.55 * Math.min(1, progress / 0.25),
          partial: true,
        });
      }
    }
  }

  const length = options.songLoopBeats;
  const notes = length && options.scene ? options.scene.notes : scene.notes;
  const laps = length ? previewLaps(length) : [0];
  for (const note of sortFarToNear(notes)) {
    for (const lap of laps) {
      const screenX = length
        ? songPillX(note.x, scroll, length, lap)
        : undefined;
      if (screenX !== undefined && (screenX < -32 || screenX > width + 32))
        continue;
      const press = options.songLoopBeats ? 0 : hitLinePress(note.x);
      const isHit = press > 0;
      drawNotePill(ctx, {
        screenX,
        projection,
        label: note.label,
        interval: note.interval,
        layer: note.layer,
        state: isHit ? "hit" : "default",
        travel: note.x,
        z: note.z,
        scroll: 0,
        extrusion: options.extrusion ?? 7,
        // Wider pills keep `fret·note` labels legible at the near plane.
        width: options.songLoopBeats
          ? note.label.length > 1
            ? 40
            : 34
          : Math.max(62, 34 + note.label.length * 11),
        height: options.songLoopBeats ? 24 : undefined,
        press: isHit ? press : undefined,
      });
    }
  }

  if (options.showTimingBadge ?? true) {
    drawTimingFeedback(
      ctx,
      projection,
      options.feedbackTone ?? "perfect",
      undefined,
      HIGHWAY_HIT_LATERAL,
    );
  }
}

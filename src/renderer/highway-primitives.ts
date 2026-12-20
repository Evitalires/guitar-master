import { type Landing, ballAt } from "./tempo-ball";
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
  type Strum,
  collectHighwayJumpTargets,
  scrollHighwayScene,
} from "./highway-mock";
import {
  HIGHWAY_FRET_COUNT,
  HIGHWAY_HIT_LATERAL,
  HIGHWAY_TRAVEL_SPAN,
  type HighwayProjectionConfig,
  SONG_BEAT_WIDTH,
  SONG_GUTTER,
  SONG_START_X,
  type ScreenPoint,
  chordLabelBox,
  chordShapeDepthRange,
  extrusionLimit,
  fretWireTravel,
  previewLaps,
  projectFretboardRow,
  projectParabolicArc,
  projectTravelPoint,
  projectTravelRange,
  projectWorldPoint,
  resolveHighwayProjection,
  songPillSize,
  songPillX,
  sortFarToNear,
  stringDepth,
  techniqueLane,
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
  readonly grid?: MockHighwayScene["grid"];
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

export type SlabState = "upcoming" | "active" | "hit" | "missed";
export type SlabChevronDirection = "up" | "down";
export interface SlabSpecimen {
  strum: Strum;
  state: SlabState;
}

/** One full chevron-flow cycle, in milliseconds. */
export const CHORD_CHEVRON_CYCLE_MS = 1800;

/**
 * Chevron direction for a slab's strum badge. Up strums point down the neck
 * and down strums point up, matching the styleguide's directional mapping.
 */
export function chordChevronDirection(
  direction?: Strum["direction"],
): SlabChevronDirection {
  return direction === "down" ? "up" : "down";
}

/** Normalized 0..1 phase for the seamless chord chevron flow loop. */
export function chordChevronPhase(timeMs: number): number {
  const cycle = CHORD_CHEVRON_CYCLE_MS;
  return (((timeMs % cycle) + cycle) % cycle) / cycle;
}

interface ChordSlabTone {
  readonly fill: HexColor;
  readonly chevron: HexColor;
  readonly bevel: HexColor;
  readonly text: HexColor;
}

const CHORD_SLAB_DEFAULT_TONE: ChordSlabTone = {
  fill: PALETTE.highwayChordFill,
  chevron: PALETTE.highwayChordChevron,
  bevel: PALETTE.highwayChordBevel,
  text: PALETTE.highwayChordText,
};

const CHORD_SLAB_TONES: Record<SlabState, ChordSlabTone> = {
  upcoming: CHORD_SLAB_DEFAULT_TONE,
  active: CHORD_SLAB_DEFAULT_TONE,
  hit: {
    fill: PALETTE.highwayChordHitFill,
    chevron: PALETTE.highwayChordHitChevron,
    bevel: PALETTE.highwayChordHitBevel,
    text: PALETTE.highwayChordText,
  },
  missed: {
    fill: PALETTE.highwayChordMissFill,
    chevron: PALETTE.highwayChordMissChevron,
    bevel: PALETTE.highwayChordMissBevel,
    text: PALETTE.highwayChordText,
  },
};

export interface ChordSlabOptions {
  readonly slab?: SlabSpecimen;
  readonly screenX?: number;
  readonly durationWidth?: number;
  readonly projection: HighwayProjectionConfig;
  readonly label: string;
  /** Horizontal travel position of the slab center. */
  readonly travel: number;
  /** Horizontal travel length of the slab. */
  readonly length: number;
  readonly scroll?: number;
  readonly chevrons?: number;
  /** Normalized 0..1 phase for the animated chevron flow. */
  readonly chevronPhase?: number;
  /** Bevel thickness in pixels at the near plane. */
  readonly thickness?: number;
  /** Set to false when drawing a separate centered label per frame. */
  readonly showLabel?: boolean;
}

export interface NotePillOptions {
  readonly above?: string;
  /** Exact time span in CSS pixels, independent of lane perspective. */
  readonly durationWidth?: number;
  readonly screenX?: number;
  readonly anchorAtStart?: boolean;
  readonly projection: HighwayProjectionConfig;
  readonly label: string;
  readonly interval: NotePillInterval;
  readonly layer?: DegreeLayer;
  readonly state?: NotePillState;
  readonly ghostOpacity?: number;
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

export type AttackState = "hit" | "missed" | "ghost";
const GHOST_FADE_MS = 180;
export interface HighwayMarks {
  readonly lap: number;
  readonly events: ReadonlyMap<string, { state: AttackState; start: number }>;
  readonly animateUntil: number;
}

export function recordHighwayMark(
  previous: HighwayMarks | undefined,
  lap: number,
  id: string,
  state: AttackState,
  now: number,
): HighwayMarks {
  const current = previous?.lap === lap ? previous : undefined;
  const prior = current?.events.get(id);
  // Do not retrigger a held note or downgrade a confirmed hit.
  if (
    current &&
    prior &&
    (prior.state === state || prior.state === "hit" || state === "ghost")
  )
    return current;
  const events = new Map(current?.events);
  events.set(id, { state, start: now });
  return {
    lap,
    events,
    animateUntil: Math.max(
      current?.animateUntil ?? 0,
      now + (state === "hit" ? 800 : state === "ghost" ? GHOST_FADE_MS : 0),
    ),
  };
}

export function highwayMark(
  marks: HighwayMarks | undefined,
  id: string,
  lap: number,
  now: number,
  reduced: boolean,
) {
  const mark = marks?.lap === lap ? marks.events.get(id) : undefined;
  if (!mark) return;
  const elapsed = Math.max(0, now - mark.start);
  // The styleguide repeats for demonstration. A performed attack presses once.
  return {
    state: mark.state,
    ...(mark.state === "ghost"
      ? {
          ghostOpacity:
            reduced || elapsed >= GHOST_FADE_MS
              ? 0.45
              : 1 - 0.55 * (elapsed / GHOST_FADE_MS),
        }
      : {}),
    press:
      mark.state !== "hit"
        ? undefined
        : reduced
          ? 1
          : elapsed >= 800
            ? 0
            : hitPressAmount(elapsed),
  };
}

export type HighwayBadge = {
  tone: "early" | "late" | "miss";
  label: string;
};

export function highwayBadge(
  tone: TimingFeedbackTone,
  offsetMs = 0,
): HighwayBadge | undefined {
  if (tone === "perfect") return;
  if (tone === "miss") return { tone, label: "MISS" };
  const ms = Math.round(Math.abs(offsetMs));
  return {
    tone,
    label: `${tone.toUpperCase()} · ${tone === "early" ? "-" : "+"}${ms}ms`,
  };
}

export interface HighwaySceneOptions {
  readonly foreground?: CanvasRenderingContext2D;
  readonly badge?: HighwayBadge;
  readonly performanceFrame?: {
    marks: HighwayMarks;
    lap: number;
    now: number;
    reduced: boolean;
  };
  overlayGestures?: boolean;
  nearY?: number;
  ball?: { targets: readonly Landing[]; beat: number; reduced: boolean };
  readonly width: number;
  readonly height: number;
  readonly mode: HighwaySceneMode;
  readonly songLoopBeats?: number;
  readonly songStartX?: number;
  readonly anchorTabAtStart?: boolean;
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
  readonly slab?: SlabSpecimen;
  /** Normalized 0..1 phase for the animated chord chevron flow. */
  readonly chevronPhase?: number;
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
    extrusion: PALETTE.highwayNoteSecondExtrusion,
    text: PALETTE.bgCanvas,
  },
  fourth: {
    top: PALETTE.highwayNoteFourthTop,
    extrusion: PALETTE.highwayNoteFourthExtrusion,
    text: PALETTE.bgCanvas,
  },
  sixth: {
    top: PALETTE.highwayNoteSixthTop,
    extrusion: PALETTE.highwayNoteSixthExtrusion,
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
  ctx.roundRect(x, y, w, h, r);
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

/** Use the same untranslated lap as the SVG, including its optical clearance. */
function drawSongGrid(
  ctx: CanvasRenderingContext2D,
  grid: NonNullable<MockHighwayScene["grid"]>,
  projection: HighwayProjectionConfig,
  scroll: number,
  inlays: boolean,
): void {
  const { width, songLoopBeats: length } = projection;
  if (!length) return;
  const top = projectFretboardRow(1, projection).y;
  const bottom = projectFretboardRow(0, projection).y;
  const line = (x: number) => {
    if (x < -2 || x > width + 2) return;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
    ctx.stroke();
  };
  ctx.save();
  for (const lap of previewLaps(length)) {
    const offset =
      songPillX(0, scroll, length, lap, projection.songStartX) - SONG_START_X;
    ctx.strokeStyle = PALETTE.textMuted;
    ctx.globalAlpha = 0.36;
    ctx.lineWidth = 1;
    for (const pulse of grid.pulses) line(offset + pulse.x);
    ctx.strokeStyle = PALETTE.textPrimary;
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = 2;
    for (const bar of grid.bars) line(offset + bar.x);
    if (inlays) {
      ctx.fillStyle = PALETTE.highwayFretMarker;
      ctx.globalAlpha = 0.55;
      for (const middle of grid.inlays) {
        const x = offset + middle;
        if (x < -5 || x > width + 5) continue;
        ctx.beginPath();
        ctx.ellipse(x, (top + bottom) / 2, 5, 3.6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const seam = offset + grid.seamX;
    if (grid.section && seam >= -16 && seam <= width + 16) {
      ctx.globalAlpha = 1;
      ctx.strokeStyle = PALETTE.colorPrimary;
      ctx.setLineDash([4, 3]);
      line(seam);
      ctx.setLineDash([]);
      ctx.fillStyle = PALETTE.colorPrimary;
      ctx.font = "700 10px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(lap ? "B│A" : "A", seam, 2);
    }
  }
  ctx.restore();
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
    options.showFretWires === false || projection.songLoopBeats
      ? []
      : drawFretWires(ctx, projection, 1, fretCount, scroll);

  if (options.grid && options.showFretWires !== false) {
    drawSongGrid(
      ctx,
      options.grid,
      projection,
      scroll,
      options.showInlays !== false,
    );
  }
  if (gridTravel.length && options.showInlays !== false) {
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

/**
 * Draws a timed song-loop chord slab using the same ChordSlab language as the
 * static specimens: perspective trapezoid, bevel, wide direction chevrons and
 * a fitted centered label. The timing slot (`screenX` + `durationWidth`) stays
 * exact at the near edge.
 */
/** Round the projected corners without changing the slab's musical bounds. */
function chordPillPath(
  ctx: CanvasRenderingContext2D,
  corners: readonly [ScreenPoint, ScreenPoint, ScreenPoint, ScreenPoint],
  depth = 0,
) {
  const toward = (from: ScreenPoint, to: ScreenPoint) => {
    const distance = Math.hypot(to.x - from.x, to.y - from.y);
    const fraction = distance > 0 ? Math.min(0.24, 19 / distance) : 0;
    return {
      x: from.x + (to.x - from.x) * fraction,
      y: from.y + (to.y - from.y) * fraction + depth,
    };
  };
  ctx.beginPath();
  for (const [index, corner] of corners.entries()) {
    const previous = corners[(index + 3) % 4] ?? corner;
    const next = corners[(index + 1) % 4] ?? corner;
    const entry = toward(corner, previous);
    const exit = toward(corner, next);
    if (index === 0) ctx.moveTo(entry.x, entry.y);
    else ctx.lineTo(entry.x, entry.y);
    ctx.quadraticCurveTo(corner.x, corner.y + depth, exit.x, exit.y);
  }
  ctx.closePath();
}

function paintChordPill(
  ctx: CanvasRenderingContext2D,
  corners: readonly [ScreenPoint, ScreenPoint, ScreenPoint, ScreenPoint],
  bevel: number,
  tone: ChordSlabTone,
) {
  const [near, , , far] = corners;
  if (bevel > 0) {
    chordPillPath(ctx, corners, bevel);
    ctx.fillStyle = tone.bevel;
    ctx.fill();
  }
  const face = ctx.createLinearGradient(0, far.y, 0, near.y);
  face.addColorStop(0, tone.chevron);
  face.addColorStop(0.17, tone.fill);
  face.addColorStop(0.8, tone.fill);
  face.addColorStop(1, tone.bevel);
  chordPillPath(ctx, corners);
  ctx.fillStyle = face;
  ctx.fill();
}

function slabDepth(strum?: Strum) {
  return strum?.kind === "power"
    ? chordShapeDepthRange(strum.frets)
    : { nearZ: 0, farZ: 1 };
}

function drawPillText(
  ctx: CanvasRenderingContext2D,
  label: string,
  x: number,
  y: number,
  maxWidth?: number,
) {
  ctx.strokeStyle = PALETTE.highwayPillOutline;
  ctx.fillStyle = PALETTE.highwayPillInk;
  ctx.lineWidth = 2;
  ctx.lineJoin = "round";
  ctx.strokeText(label, x, y, maxWidth);
  ctx.fillText(label, x, y, maxWidth);
}

function drawStrumFace(
  ctx: CanvasRenderingContext2D,
  options: ChordSlabOptions,
  { strum, state }: SlabSpecimen,
) {
  const { projection } = options;
  const width = options.durationWidth ?? Math.min(138, projection.width * 0.56);
  const x = options.screenX ?? (projection.width - width) / 2;
  const { nearZ, farZ } = slabDepth(strum);
  const nearRow = projectFretboardRow(nearZ, projection);
  const nearScale = Math.max(1e-6, nearRow.scale);
  const bevel = extrusionLimit(options.thickness ?? 7) * nearScale;
  const tone = CHORD_SLAB_TONES[state];
  const pointsUp = chordChevronDirection(strum.direction) === "up";
  const rawPhase = options.chevronPhase ?? 0;
  const phase = Math.min(1, Math.max(0, rawPhase));
  const point = (u: number, z: number): ScreenPoint => {
    const row = projectFretboardRow(z, projection);
    return {
      x: x + u * width,
      y: row.y,
    };
  };

  const nearLeft = point(0, nearZ);
  const nearRight = point(1, nearZ);
  const farLeft = point(0, farZ);
  const farRight = point(1, farZ);
  const chevronCount = Math.max(1, Math.floor(options.chevrons ?? 4));

  ctx.save();

  const corners = [nearLeft, nearRight, farRight, farLeft] as const;
  paintChordPill(ctx, corners, bevel, tone);

  ctx.save();
  chordPillPath(ctx, corners);
  ctx.clip();

  const bandHeight = (farZ - nearZ) / chevronCount;
  const apexOffset = bandHeight * 0.36;
  const period = bandHeight * 2;
  const zShift = phase * period * (pointsUp ? 1 : -1);
  ctx.globalAlpha = 0.8;
  ctx.fillStyle = tone.chevron;
  for (let index = -2; index <= chevronCount + 4; index += 2) {
    const upperZ = farZ - index * bandHeight + zShift;
    const lowerZ = upperZ - bandHeight;
    const upperApexZ = upperZ - apexOffset;
    const lowerApexZ = lowerZ - apexOffset;
    const mirrorZ = upperZ + lowerApexZ;
    const at = (u: number, z: number): ScreenPoint =>
      point(u, pointsUp ? mirrorZ - z : z);

    fillPolygon(ctx, [
      at(0, upperZ),
      at(0.5, upperApexZ),
      at(1, upperZ),
      at(1, lowerZ),
      at(0.5, lowerApexZ),
      at(0, lowerZ),
    ]);
  }
  ctx.restore();
  ctx.globalAlpha = 1;

  ctx.strokeStyle = tone.chevron;
  ctx.lineWidth = Math.max(1.2, 2.4 * nearScale);
  chordPillPath(ctx, corners);
  ctx.stroke();

  if (options.showLabel !== false) {
    const midZ = (nearZ + farZ) / 2;
    const midLeft = point(0, midZ);
    const midRight = point(1, midZ);
    const slabWidth = Math.max(0, midRight.x - midLeft.x);
    const slabCenterX = (midLeft.x + midRight.x) / 2;
    const slabHeight = Math.max(1, nearLeft.y - farLeft.y);
    const slabCenterY = (nearLeft.y + farLeft.y) / 2;
    if (slabWidth >= 24) {
      const box = chordLabelBox(projection, slabWidth, slabCenterX);
      const baseFontSize = box.fontSize;
      ctx.font = `700 ${baseFontSize}px "Space Grotesk", system-ui, sans-serif`;
      const measured = ctx.measureText(options.label).width;
      let fontSize =
        measured > box.maxWidth && measured > 0
          ? baseFontSize * (box.maxWidth / measured)
          : baseFontSize;
      if (options.label.length < CHORD_LABEL_REFERENCE.length) {
        const referenceWidth = ctx.measureText(CHORD_LABEL_REFERENCE).width;
        if (referenceWidth > 0) {
          fontSize = Math.min(
            fontSize,
            baseFontSize * Math.min(1, box.maxWidth / referenceWidth),
          );
        }
      }
      fontSize = Math.max(
        11,
        Math.min(fontSize, box.maxFontSize, slabHeight * 0.65),
      );
      ctx.font = `700 ${fontSize}px "Space Grotesk", system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      drawPillText(ctx, options.label, slabCenterX, slabCenterY);
    }
    if (strum.palmMute) {
      ctx.textAlign = "center";
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.fillText("PM", slabCenterX, farLeft.y - 6);
    }
  }

  ctx.restore();
}

export function drawChordSlab(
  ctx: CanvasRenderingContext2D,
  options: ChordSlabOptions,
): void {
  const { projection } = options;
  // Song-loop slabs keep their timing-width layout; static specimens use the
  // same perspective geometry as the Cmaj7 ChordSlab example.
  if (
    options.slab &&
    (options.screenX !== undefined || options.durationWidth !== undefined)
  ) {
    drawStrumFace(ctx, options, options.slab);
    return;
  }
  const travel = Number.isFinite(options.travel) ? options.travel : 0;
  const length = Math.max(0, options.length);
  if (length < 0.005) {
    return;
  }

  const scroll = options.scroll ?? 0;
  const chevronCount = Math.max(1, Math.floor(options.chevrons ?? 4));
  const { nearZ, farZ } = slabDepth(options.slab?.strum);
  const nearScale = projectFretboardRow(0, projection).scale;
  const bevel = extrusionLimit(options.thickness ?? 7) * nearScale;
  const tone = CHORD_SLAB_TONES[options.slab?.state ?? "upcoming"];
  const pointsUp =
    chordChevronDirection(options.slab?.strum.direction) === "up";
  const phase = Math.min(1, Math.max(0, options.chevronPhase ?? 0));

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

    const corners = [nearLeft, nearRight, farRight, farLeft] as const;
    paintChordPill(ctx, corners, bevel, tone);

    const bandHeight = (farZ - nearZ) / chevronCount;
    const apexOffset = bandHeight * 0.36;
    const period = bandHeight * 2;
    const zShift = phase * period * (pointsUp ? 1 : -1);
    const point = (lateral: number, z: number): ScreenPoint =>
      projectWorldPoint({ x: lateral, z }, projection);

    ctx.save();
    chordPillPath(ctx, corners);
    ctx.clip();
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = tone.chevron;
    for (let index = -2; index <= chevronCount + 4; index += 2) {
      const upperZ = farZ - index * bandHeight + zShift;
      const lowerZ = upperZ - bandHeight;
      const upperApexZ = upperZ - apexOffset;
      const lowerApexZ = lowerZ - apexOffset;
      // Flipping within the band keeps upward chevrons inside the same depth
      // strip, so the flow loop stays seamless in either direction.
      const mirrorZ = upperZ + lowerApexZ;
      const at = (lateral: number, z: number): ScreenPoint =>
        point(lateral, pointsUp ? mirrorZ - z : z);

      fillPolygon(ctx, [
        at(left, upperZ),
        at(center, upperApexZ),
        at(right, upperZ),
        at(right, lowerZ),
        at(center, lowerApexZ),
        at(left, lowerZ),
      ]);
    }
    ctx.restore();
    ctx.globalAlpha = 1;

    ctx.strokeStyle = tone.chevron;
    ctx.lineWidth = Math.max(1.2, 2.4 * nearScale);
    chordPillPath(ctx, corners);
    ctx.stroke();

    if (options.showLabel !== false) {
      const midZ = (nearZ + farZ) / 2;
      const midLeft = projectWorldPoint({ x: left, z: midZ }, projection);
      const midRight = projectWorldPoint({ x: right, z: midZ }, projection);
      const slabWidth = Math.max(0, midRight.x - midLeft.x);
      const slabCenterX = (midLeft.x + midRight.x) / 2;
      const slabHeight = Math.max(1, nearLeft.y - farLeft.y);
      const slabCenterY = (nearLeft.y + farLeft.y) / 2;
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
        fontSize = Math.max(
          11,
          Math.min(fontSize, box.maxFontSize, slabHeight * 0.65),
        );
        ctx.font = `700 ${fontSize}px "Space Grotesk", system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        drawPillText(ctx, options.label, slabCenterX, slabCenterY);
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
  const anchor = projection.songLoopBeats
    ? projectTravelPoint(lateral, 1, 0, projection)
    : projectWorldPoint({ x: lateral, z: 1 }, projection);
  const spec = TIMING_FEEDBACK_COPY[tone];
  const text = label ?? spec.label;

  ctx.save();
  ctx.font = '600 11px "JetBrains Mono", ui-monospace, monospace';
  const textWidth = ctx.measureText(text).width;
  const badgeWidth = textWidth + 18;
  const badgeHeight = 22;
  // Prefer the played side so the badge doesn't cover upcoming notes.
  const preferredX = projection.songLoopBeats
    ? anchor.x >= badgeWidth + 20
      ? anchor.x - badgeWidth - 40
      : anchor.x + 12
    : anchor.x - badgeWidth / 2;
  const badgeX = Math.max(
    8,
    Math.min(projection.width - badgeWidth - 8, preferredX),
  );
  const badgeY = projection.songLoopBeats
    ? 3
    : Math.max(8, anchor.y - badgeHeight - 10);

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
  drawPillText(ctx, label, box.centerX, box.centerY);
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
  const width =
    options.durationWidth ?? Math.max(12, (options.width ?? 62) * scale);
  const height = Math.max(9, (options.height ?? 30) * scale);
  const extrusion = extrusionLimit(options.extrusion ?? 7) * scale;
  // Full capsule, matching the articulation & technique pills (height / 2).
  const radius = height / 2;
  const state = options.state ?? "default";
  const isHit = state === "hit";
  // A pressed button loses most of its depth but keeps its base planted.
  const press = isHit ? Math.min(1, Math.max(0, options.press ?? 1)) : 0;
  const depth = extrusion * (1 - 0.72 * press);
  const tone = isHit
    ? {
        top: PALETTE.colorSecondary,
        extrusion: PALETTE.highwayChordHitBevel,
        text: PALETTE.bgCanvas,
      }
    : state === "missed"
      ? {
          top: PALETTE.colorDanger,
          extrusion: PALETTE.highwayChordBevel,
          text: PALETTE.textPrimary,
        }
      : options.layer
        ? LAYER_TONES[options.layer]
        : PILL_TONES[options.interval];
  const anchorX = options.screenX ?? point.x;
  const topX =
    options.anchorAtStart || options.durationWidth !== undefined
      ? anchorX
      : anchorX - width / 2;
  const centerX = topX + width / 2;
  // The extruded capsule is centered on the string lane; its base stays put
  // while the top face sinks as the press grows.
  const raisedTopY = point.y - extrusion / 2 - height / 2;
  const baseY = raisedTopY + height + extrusion;
  const topY = baseY - height - depth;

  ctx.save();
  if (state === "ghost") {
    ctx.globalAlpha = options.ghostOpacity ?? 0.45;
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
  ctx.globalAlpha =
    state === "ghost"
      ? (options.ghostOpacity ?? 0.45)
      : state === "missed"
        ? 0.85
        : 1;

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

  const fontSize = Math.max(8, Math.min(24, Math.round(height * 0.54)));
  ctx.font = `700 ${fontSize}px "Space Grotesk", system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const labelY = topY + height / 2 + 1;
  if (options.above) {
    ctx.save();
    ctx.font = '700 10px "Space Grotesk", system-ui, sans-serif';
    drawPillText(
      ctx,
      options.above,
      topX + Math.min(width / 2, 14),
      topY - 6,
      width - 2,
    );
    ctx.restore();
  }
  if (options.durationWidth === undefined) {
    drawPillText(ctx, options.label, centerX, labelY);
  } else {
    const labelWidth = Math.min(width, options.label.length > 1 ? 40 : 28);
    const labelX = topX + labelWidth / 2;
    if (width < 32 && options.label.includes("·")) {
      ctx.font = '700 10px "Space Grotesk", system-ui, sans-serif';
      const [fret, pitch] = options.label.split("·");
      drawPillText(ctx, fret ?? "", labelX, labelY - 5, width - 4);
      drawPillText(ctx, pitch ?? "", labelX, labelY + 5, width - 4);
    } else {
      drawPillText(ctx, options.label, labelX, labelY, labelWidth - 6);
    }
  }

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
    nearY: options.nearY,
    songLoopBeats: options.songLoopBeats,
    songStartX: options.songStartX,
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
    grid: options.scene?.grid,
    scroll,
    showFretWires: options.showFretWires ?? options.mode !== "pill",
    showInlays: options.showInlays ?? true,
  });

  if (options.mode === "chord") {
    drawChordSlab(ctx, {
      projection,
      label: options.chordLabel ?? "Cmaj7",
      slab: options.slab,
      chevronPhase: options.chevronPhase,
      thickness: options.extrusion,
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
      state:
        options.pillState === "hit" && options.press === 0
          ? "default"
          : options.pillState,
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
    if (chord.strum) continue;
    drawChordSlab(ctx, {
      projection,
      label: chord.label,
      thickness: options.extrusion,
      travel: chord.x,
      length: chord.length,
      scroll: 0,
      chevrons: 4,
      chevronPhase: options.chevronPhase,
      showLabel: true,
    });
  }

  // Re-stroke the wires over the slabs so each note stays visibly framed
  // between `[fret] [space] [note] [small space] [fret]`.
  if (!options.songLoopBeats && options.showFretWires !== false)
    drawFretWires(ctx, projection, 0.45, HIGHWAY_FRET_COUNT, scroll);

  const showHitLine = options.showHitLine ?? true;
  if (showHitLine && !options.songLoopBeats) {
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
  const frame = options.performanceFrame;
  const notes = length && options.scene ? options.scene.notes : scene.notes;
  const size = length
    ? songPillSize(projection, options.extrusion ?? 7, Boolean(notes[0]?.above))
    : undefined;
  const laps = length ? previewLaps(length) : [0];
  if (length && options.scene) {
    for (const chord of options.scene.chords) {
      if (!chord.strum || !chord.duration) continue;
      const onset = chord.x - chord.length / 2;
      const durationWidth = chord.duration * SONG_BEAT_WIDTH;
      for (const lap of laps) {
        const screenX = songPillX(
          onset,
          scroll,
          length,
          lap,
          projection.songStartX,
        );
        if (screenX + durationWidth < 0 || screenX >= width) continue;
        const delta =
          (projection.songStartX ?? SONG_START_X) - SONG_GUTTER - screenX;
        const result =
          frame &&
          highwayMark(
            frame.marks,
            chord.id,
            frame.lap + lap,
            frame.now,
            frame.reduced,
          );
        const state: SlabState =
          (result?.state === "ghost" ? "upcoming" : result?.state) ??
          (delta >= -1e-6 && delta < durationWidth - 1e-6
            ? "active"
            : "upcoming");
        if (result?.ghostOpacity !== undefined) {
          ctx.save();
          ctx.globalAlpha = result.ghostOpacity;
        }
        drawChordSlab(ctx, {
          projection,
          travel: chord.x,
          length: chord.length,
          screenX,
          durationWidth,
          thickness: options.extrusion,
          label: chord.label,
          slab: { strum: chord.strum, state },
          chevronPhase: options.chevronPhase,
        });
        if (result?.ghostOpacity !== undefined) ctx.restore();
      }
    }
  }
  for (const note of sortFarToNear(notes)) {
    if (note.slabId || (note.gestureId && options.overlayGestures)) continue;
    for (const lap of laps) {
      const screenX = length
        ? songPillX(note.x, scroll, length, lap, projection.songStartX)
        : undefined;
      const durationWidth =
        length && note.duration !== undefined
          ? note.duration * SONG_BEAT_WIDTH
          : undefined;
      if (
        screenX !== undefined &&
        (screenX + (durationWidth ?? 32) < -1 || screenX > width + 32)
      )
        continue;
      const mark =
        frame &&
        highwayMark(
          frame.marks,
          note.id,
          frame.lap + lap,
          frame.now,
          frame.reduced,
        );
      const press =
        mark?.press ?? (options.songLoopBeats ? 0 : hitLinePress(note.x));
      const isHit = press > 0;
      drawNotePill(ctx, {
        screenX,
        durationWidth,
        anchorAtStart: options.anchorTabAtStart,
        projection,
        label: note.label,
        above: note.above,
        interval: note.interval,
        layer: note.layer,
        ghostOpacity: mark?.ghostOpacity,
        state: mark?.state ?? (isHit ? "hit" : "default"),
        travel: note.x,
        z: note.z,
        scroll: 0,
        extrusion: size?.extrusion ?? options.extrusion ?? 7,
        // Wider pills keep `fret·note` labels legible at the near plane.
        width: options.songLoopBeats
          ? note.label.length > 1
            ? 40
            : 34
          : Math.max(62, 34 + note.label.length * 11),
        height: size?.height,
        press: mark?.press ?? (isHit ? press : undefined),
      });
    }
  }

  // The transparent layer also sits above the DOM technique pills.
  const front = options.foreground ?? ctx;
  if (front !== ctx) front.clearRect(0, 0, width, height);
  if (length && showHitLine) drawHitLine(front, projection);
  const ball = options.ball;
  if (ball && length && size) {
    const point = ballAt(
      ball.targets,
      ball.beat,
      length,
      ({ string, beat }) => {
        const slab = options.scene?.chords.find((chord) => chord.beat === beat);
        if (slab?.strum) {
          const { farZ } = slabDepth(slab.strum);
          return Math.max(
            7,
            projectFretboardRow(farZ, projection).y -
              extrusionLimit(options.extrusion ?? 7) -
              4,
          );
        }
        if (string === undefined) return 22;
        const row = projectFretboardRow(stringDepth(string), projection);
        const normal =
          Math.max(9, size.height * row.scale) + size.extrusion * row.scale;
        const technique =
          options.overlayGestures &&
          options.scene?.techniques?.some((pill) => {
            const offset = beat - (pill.x / HIGHWAY_TRAVEL_SPAN) * length;
            return (
              pill.z === row.depth &&
              offset >= -1e-6 &&
              offset < pill.duration - 1e-6
            );
          });
        const height = technique
          ? techniqueLane(projection, row.depth).height
          : normal;
        return Math.max(7, row.y - height / 2 - 5);
      },
      ball.reduced,
    );
    if (point) {
      front.save();
      front.beginPath();
      front.arc(
        (projection.songStartX ?? SONG_START_X) - SONG_GUTTER,
        point.y,
        5,
        0,
        Math.PI * 2,
      );
      front.fillStyle = PALETTE.colorPrimary;
      front.strokeStyle = PALETTE.bgCanvas;
      front.lineWidth = 2;
      front.fill();
      front.stroke();
      front.restore();
    }
  }

  if (options.badge) {
    drawTimingFeedback(
      front,
      projection,
      options.badge.tone,
      options.badge.label,
    );
  } else if (options.showTimingBadge ?? true) {
    drawTimingFeedback(
      front,
      projection,
      options.feedbackTone ?? "perfect",
      undefined,
      HIGHWAY_HIT_LATERAL,
    );
  }
}

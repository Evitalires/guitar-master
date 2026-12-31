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
import { articulationGlyph } from "../engine/technique";
import {
  CHORD_SLAB_CHEVRON_FADE,
  CHORD_SLAB_EDGE_RATIO,
  CHORD_SLAB_PROPORTIONS,
  type ChordFret,
  type ChordSlabVariant,
  chordChevronBandPath,
  chordChevronPeriod,
  chordChevronTopEdgePath,
  chordSlabLocalSpacing,
  chordSlabScreenLayout,
  chordSlabVariant,
  chordStringSpan,
  fitChordLabel,
  hasChordContext,
} from "./chord-slab";
import {
  HIGHWAY_FRET_STEP,
  HIGHWAY_MOCK_SCENE,
  HIGHWAY_NOTE_IN_CELL,
  type MockHighwayNote,
  type MockHighwayScene,
  type NoteInterval,
  type Strum,
  collectHighwayJumpTargets,
  scrollHighwayScene,
  songPaintLayers,
} from "./highway-mock";
import {
  HIGHWAY_FRET_COUNT,
  HIGHWAY_HIT_LATERAL,
  HIGHWAY_TRAVEL_SPAN,
  type HighwayProjectionConfig,
  SONG_BEAT_WIDTH,
  SONG_GUTTER,
  SONG_START_X,
  STAFF_TAB_SIZE_SCALE,
  type ScreenPoint,
  type TabAttack,
  type TabAttackGeometry,
  type TabStrumFace,
  chordLabelBox,
  chordShapeDepthRange,
  extrusionLimit,
  fretWireTravel,
  joinedTabStrums,
  layoutTabAttacks,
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
import { HIGHWAY_GRID, type HexColor, PALETTE, withAlpha } from "./palette";

export type HighwaySceneMode =
  | "fretboard"
  | "chord"
  | "pill"
  | "tricks"
  | "scene";

export type NotePillInterval = NoteInterval | "neutral";
export type NotePillState = "default" | "hit" | "missed" | "ghost";
export type TimingFeedbackTone = "perfect" | "early" | "late" | "miss";

export interface MusicalGridStyle {
  /** Existing chart subdivision positions in quarter notes from loop A. */
  readonly subdivisionBeats: readonly number[];
}

export interface FretboardPlaneOptions {
  readonly textScale?: number;
  readonly musicalGrid?: MusicalGridStyle;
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

export type SlabState = "upcoming" | "active" | "hit" | "missed" | "ghosted";
export type SlabChevronDirection = "up" | "down";
export interface SlabSpecimen {
  variant?: ChordSlabVariant;
  strum: Strum;
  state: SlabState;
}

/** One full chevron-flow cycle, in milliseconds (styleguide demo clock). */
export const CHORD_CHEVRON_CYCLE_MS = 1800;

/**
 * The thickest string sits at the bottom of the Highway. A physical
 * downstroke travels from bass to treble, upward on this screen.
 */
export function chordChevronDirection(
  direction?: Strum["direction"],
): SlabChevronDirection {
  return direction === "up" ? "down" : "up";
}

/** Normalized 0..1 phase for the seamless chord chevron flow loop. */
export function chordChevronPhase(timeMs: number): number {
  const cycle = CHORD_CHEVRON_CYCLE_MS;
  return (((timeMs % cycle) + cycle) % cycle) / cycle;
}

interface ChordSlabTone {
  readonly faceLight: HexColor;
  readonly fill: HexColor;
  readonly chevron: HexColor;
  readonly bevel: HexColor;
  readonly marker: HexColor;
  readonly edge: HexColor;
  readonly text: HexColor;
}

const CHORD_SLAB_TONES: Record<SlabState, ChordSlabTone> = {
  upcoming: {
    faceLight: PALETTE.highwayChordFaceLight,
    fill: PALETTE.highwayChordFill,
    chevron: PALETTE.highwayChordChevron,
    bevel: PALETTE.highwayChordBevel,
    marker: PALETTE.highwayChordMarker,
    edge: PALETTE.highwayChordEdge,
    text: PALETTE.highwayChordText,
  },
  active: {
    faceLight: PALETTE.highwayChordActiveFaceLight,
    fill: PALETTE.highwayChordActiveFill,
    chevron: PALETTE.highwayChordActiveChevron,
    bevel: PALETTE.highwayChordActiveBevel,
    marker: PALETTE.highwayChordActiveMarker,
    edge: PALETTE.highwayChordActiveEdge,
    text: PALETTE.highwayChordText,
  },
  hit: {
    faceLight: PALETTE.highwayChordHitFaceLight,
    fill: PALETTE.highwayChordHitFill,
    chevron: PALETTE.highwayChordHitChevron,
    bevel: PALETTE.highwayChordHitBevel,
    marker: PALETTE.highwayChordHitMarker,
    edge: PALETTE.highwayChordHitEdge,
    text: PALETTE.highwayChordText,
  },
  missed: {
    faceLight: PALETTE.highwayChordMissFaceLight,
    fill: PALETTE.highwayChordMissFill,
    chevron: PALETTE.highwayChordMissChevron,
    bevel: PALETTE.highwayChordMissBevel,
    marker: PALETTE.highwayChordMissMarker,
    edge: PALETTE.highwayChordMissEdge,
    text: PALETTE.highwayChordText,
  },
  ghosted: {
    faceLight: PALETTE.highwayChordGhostFaceLight,
    fill: PALETTE.highwayChordGhostFill,
    chevron: PALETTE.highwayChordGhostChevron,
    bevel: PALETTE.highwayChordGhostBevel,
    marker: PALETTE.highwayChordGhostMarker,
    edge: PALETTE.highwayChordGhostEdge,
    text: PALETTE.highwayChordText,
  },
};

/** Ghosted slabs stay readable as desaturated slate. */
const GHOST_SLAB_OPACITY = 0.58;

export interface ChordSlabOptions {
  readonly onsetX?: number;
  readonly strumAtOnset?: boolean;
  readonly symbolsOnly?: boolean;
  readonly variant?: ChordSlabVariant;
  readonly slab?: SlabSpecimen;
  readonly screenX?: number;
  readonly durationWidth?: number;
  /** Fixed pixel width for a centered chord specimen. */
  readonly chordWidth?: number;
  readonly projection: HighwayProjectionConfig;
  readonly label: string;
  /** Horizontal travel position of the slab center. */
  readonly travel?: number;
  /** Horizontal travel length of the slab. */
  readonly length?: number;
  readonly scroll?: number;
  readonly chevrons?: number;
  /** Normalized 0..1 phase for the animated chevron flow. */
  readonly chevronPhase?: number;
  /** Bevel thickness in pixels at the near plane. */
  readonly thickness?: number;
  readonly appearance?: NotePillAppearance;
  /** Set to false when drawing a separate centered label per frame. */
  readonly showLabel?: boolean;
}

export interface NotePillOptions {
  readonly sizeScale?: number;
  readonly appearance?: NotePillAppearance;
  readonly insetDepth?: boolean;
  readonly attack?: TabAttackGeometry;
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
export type PerformanceLabel =
  | "Heard"
  | "Early"
  | "Late"
  | "Wrong"
  | "Perfect!";
const PITCH_FONT = "700 15.6px system-ui, sans-serif";
export function feedbackCenter(
  x: number,
  span: number,
  half: number,
  line: number,
  width: number,
  slab = false,
) {
  if (x + span <= line || x >= width || width - line < 2 * half + 4) return;
  return Math.min(
    width - half,
    Math.max(line + half + 4, x + Math.min(span / 2, slab ? 72 : 40)),
  );
}
export function performanceText(label: PerformanceLabel, heard?: string) {
  return heard ? `${label} · ${heard}` : label;
}
export function drawPerformanceLabel(
  ctx: CanvasRenderingContext2D,
  label: PerformanceLabel,
  x: number,
  bottom: number,
  heard?: string,
) {
  const tone =
    label === "Heard"
      ? PALETTE.textPrimary
      : label === "Perfect!"
        ? PALETTE.colorSecondary
        : label === "Wrong"
          ? PALETTE.colorDanger
          : PALETTE.colorPrimary;
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = PITCH_FONT;
  ctx.fillStyle = tone;
  ctx.fillText(performanceText(label, heard), x, Math.max(11, bottom - 10));
  ctx.restore();
}
const GHOST_FADE_MS = 180;
export interface HighwayMarks {
  readonly lap: number;
  readonly events: ReadonlyMap<string, { state: AttackState; start: number }>;
  readonly heardPitches?: ReadonlyMap<string, string>;
  readonly labels?: ReadonlyMap<string, PerformanceLabel>;
  readonly animateUntil: number;
}

// A timing verdict can exist without a scored hit (e.g. a late strum).
export function recordVerdict(
  previous: HighwayMarks | undefined,
  lap: number,
  ids: readonly string[],
  label: PerformanceLabel,
  heard?: string,
): HighwayMarks {
  const current: HighwayMarks =
    previous?.lap === lap
      ? previous
      : { lap, events: new Map(), animateUntil: 0 };
  const labels = new Map(current.labels);
  const heardPitches = new Map(current.heardPitches);
  for (const id of ids) {
    const prior = labels.get(id);
    if (prior && prior !== "Wrong" && prior !== "Heard") continue;
    labels.set(id, label);
    if (heard && ids.length === 1) heardPitches.set(id, heard);
    else heardPitches.delete(id);
  }
  return { ...current, labels, heardPitches };
}

export function recordHighwayMark(
  previous: HighwayMarks | undefined,
  lap: number,
  id: string,
  state: AttackState,
  now: number,
  label?: PerformanceLabel,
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
  const next = {
    lap,
    events,
    labels: current?.labels,
    heardPitches: current?.heardPitches,
    animateUntil: Math.max(
      current?.animateUntil ?? 0,
      now + (state === "hit" ? 800 : state === "ghost" ? GHOST_FADE_MS : 0),
    ),
  };
  return label && state !== "ghost"
    ? recordVerdict(next, lap, [id], label)
    : next;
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

export interface NotePillAppearance {
  readonly heightScale: number;
  readonly fontScale: number;
  readonly padding: number;
  readonly extrusion: number;
}

export const PRACTICE_PILL_APPEARANCE: NotePillAppearance = {
  heightScale: 1.7,
  fontScale: 1.3,
  padding: 0,
  extrusion: 2,
};

const PRACTICE_FRET_FONT_SIZE = 12;

export interface HighwaySceneOptions {
  readonly notePillAppearance?: NotePillAppearance;
  readonly chordAppearance?: NotePillAppearance;
  readonly musicalGrid?: MusicalGridStyle;
  readonly chordEntryBeat?: number;
  /** Live scenes freeze viewport context at entry. Still images use their current crop. */
  readonly chordViewportBeat?: number;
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
  readonly layout?: {
    readonly chordNames: boolean;
    readonly continuous?: boolean;
    readonly beatWidth?: number;
  };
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
  /** Fixed width of the centered `chord` specimen; scene slabs use time. */
  readonly chordWidth?: number;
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
  musicalGrid?: MusicalGridStyle,
  textScale = 1,
): void {
  const { width, songLoopBeats: length } = projection;
  if (!length) return;
  const beatWidth = projection.songBeatWidth ?? SONG_BEAT_WIDTH;
  const gridScale = beatWidth / SONG_BEAT_WIDTH;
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
  for (const lap of previewLaps(length, beatWidth)) {
    const offset = songPillX(
      0,
      scroll,
      length,
      lap,
      projection.songStartX,
      beatWidth,
    );
    const at = (x: number) => offset + (x - SONG_START_X) * gridScale;
    ctx.lineWidth = 1;
    if (musicalGrid) {
      ctx.globalAlpha = 1;
      ctx.strokeStyle = HIGHWAY_GRID.subdivision;
      for (const beat of musicalGrid.subdivisionBeats) {
        line(offset + beat * beatWidth);
      }
    }
    ctx.strokeStyle = musicalGrid ? HIGHWAY_GRID.beat : PALETTE.textMuted;
    ctx.globalAlpha = musicalGrid ? 1 : 0.36;
    for (const pulse of grid.pulses) line(at(pulse.x));
    ctx.strokeStyle = musicalGrid ? HIGHWAY_GRID.measure : PALETTE.textPrimary;
    ctx.globalAlpha = musicalGrid ? 1 : 0.8;
    ctx.lineWidth = 2;
    for (const bar of grid.bars) line(at(bar.x));
    if (inlays) {
      ctx.fillStyle = PALETTE.highwayFretMarker;
      ctx.globalAlpha = 0.55;
      for (const middle of grid.inlays) {
        const x = at(middle);
        if (x < -5 || x > width + 5) continue;
        ctx.beginPath();
        ctx.ellipse(x, (top + bottom) / 2, 5, 3.6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const seam = at(grid.seamX);
    if ((grid.section || lap > 0) && seam >= -16 && seam <= width + 16) {
      ctx.globalAlpha = 1;
      ctx.strokeStyle = PALETTE.colorPrimary;
      ctx.setLineDash([4, 3]);
      line(seam);
      ctx.setLineDash([]);
      ctx.fillStyle = PALETTE.colorPrimary;
      ctx.font = `700 ${10 * textScale}px monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(grid.section ? (lap ? "B│A" : "A") : "Loop", seam, 2);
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
      options.musicalGrid,
      options.textScale,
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

    if (options.musicalGrid) {
      ctx.fillStyle = HIGHWAY_GRID.string;
      ctx.fillRect(row.left, top, span, thickness);
      continue;
    }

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
 * Shared Liquid Chevron ChordSlab geometry. Both the scrolling song-loop
 * slabs (Practice Lab / Mock Loop) and the styleguide specimens paint through
 * this screen-space rounded slab: active-string height, bevel, masked liquid
 * chevrons, recessed fret capsule, string markers and fitted chord label.
 */
function slabDepth(strum?: Strum) {
  if (strum && strum.frets.length > 0) {
    return chordShapeDepthRange(strum.frets, strum.frets.length);
  }
  return { nearZ: 0, farZ: 1 };
}

function drawPillText(
  ctx: CanvasRenderingContext2D,
  label: string,
  x: number,
  y: number,
  maxWidth?: number,
) {
  ctx.fillStyle = PALETTE.highwayPillInk;
  ctx.fillText(label, x, y, maxWidth);
}

function drawCombinedPillText(
  ctx: CanvasRenderingContext2D,
  label: string,
  anchorX: number,
  y: number,
  left: number,
  right: number,
  padding: number,
  fontScale: number,
  top: number,
): number {
  const [fret = "", pitch = ""] = label.split("·");
  const inline = `${fret} · ${pitch}`;
  const fretWidth = ctx.measureText(fret).width;
  const inlineWidth = ctx.measureText(inline).width;
  const textLeft = Math.max(left + padding + 1, anchorX - fretWidth / 2);
  if (textLeft + inlineWidth + padding <= right) {
    drawPillText(ctx, inline, textLeft + inlineWidth / 2, y);
    return 0;
  }
  const available = Math.max(
    1,
    2 * (Math.min(anchorX - left, right - anchorX) - padding),
  );
  drawPillText(ctx, fret, anchorX, y, available);
  const pitchSize = 10 * fontScale;
  ctx.font = `700 ${pitchSize}px "Space Grotesk", system-ui, sans-serif`;
  ctx.fillStyle = PALETTE.textPrimary;
  ctx.fillText(
    pitch,
    anchorX,
    top - pitchSize / 2 - 2,
    Math.max(1, right - left),
  );
  return pitchSize + 2;
}

interface ChordSlabFaceContext {
  readonly flat?: boolean;
  readonly appearance?: NotePillAppearance;
  readonly onsetX?: number;
  readonly strumAtOnset?: boolean;
  readonly symbolsOnly?: boolean;
  readonly variant?: ChordSlabVariant;
  readonly projection: HighwayProjectionConfig;
  readonly left: number;
  readonly width: number;
  readonly frets?: readonly ChordFret[];
  readonly label: string;
  readonly state: SlabState;
  readonly direction?: Strum["direction"];
  readonly palmMute?: boolean;
  readonly chevronPhase?: number;
  readonly showLabel?: boolean;
}

function sampleStringRows(
  projection: HighwayProjectionConfig,
  stringCount: number,
): number[] {
  const count = Math.max(1, Math.floor(stringCount));
  const rows: number[] = [];
  for (let index = 0; index < count; index += 1) {
    rows.push(projectFretboardRow(stringDepth(index, count), projection).y);
  }
  return rows;
}

function traceChordPoints(
  ctx: CanvasRenderingContext2D,
  points: readonly { readonly x: number; readonly y: number }[],
  left: number,
  top: number,
  close: boolean,
): boolean {
  const first = points[0];
  if (!first) return false;
  ctx.beginPath();
  ctx.moveTo(left + first.x, top + first.y);
  for (let index = 1; index < points.length; index += 1) {
    const point = points[index];
    if (point) ctx.lineTo(left + point.x, top + point.y);
  }
  if (close) ctx.closePath();
  return true;
}

function strumArrow(
  ctx: CanvasRenderingContext2D,
  x: number,
  top: number,
  bottom: number,
  half: number,
  up: boolean,
  halo: boolean,
) {
  const end = up ? top : bottom;
  const shoulder =
    end + (up ? 1 : -1) * Math.min(half * 1.35, (bottom - top) * 0.4);
  ctx.beginPath();
  ctx.moveTo(x, up ? bottom : top);
  ctx.lineTo(x, end);
  ctx.moveTo(x - half, shoulder);
  ctx.lineTo(x, end);
  ctx.lineTo(x + half, shoulder);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (halo) {
    ctx.strokeStyle = PALETTE.highwayChordOpenInk;
    ctx.lineWidth = Math.max(1, half * 0.66) + 2;
    ctx.stroke();
    ctx.strokeStyle = PALETTE.highwayChordArrow;
  }
  ctx.lineWidth = Math.max(1, half * 0.66);
  ctx.stroke();
}

interface ChevronPaint {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
  readonly spacing: number;
  readonly pointsUp: boolean;
  readonly phase: number;
  readonly tone: ChordSlabTone;
  readonly radius: number;
}

function paintLiquidChevrons(
  ctx: CanvasRenderingContext2D,
  paint: ChevronPaint,
): void {
  const { left, top, width, height, spacing, pointsUp, phase, tone, radius } =
    paint;
  const period = chordChevronPeriod(spacing);
  if (period <= 0.01 || height <= 0.01) return;
  const unit = Math.max(0.01, spacing) / 31;
  // One vertical gradient carries the reading-zone fade mask for both the
  // liquid band fill and its thin top edge.
  const fill = ctx.createLinearGradient(0, top, 0, top + height);
  const edge = ctx.createLinearGradient(0, top, 0, top + height);
  for (const [stop, visibility] of CHORD_SLAB_CHEVRON_FADE) {
    fill.addColorStop(stop, withAlpha(tone.chevron, 0.28 * visibility));
    edge.addColorStop(stop, withAlpha(tone.edge, 0.13 * visibility));
  }
  const shift = (pointsUp ? -1 : 1) * phase * period;
  const start = Math.floor(-shift / period) - 1;
  const end = Math.ceil((height - shift) / period) + 1;

  ctx.save();
  roundRectPath(ctx, left, top, width, height, radius);
  ctx.clip();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (let band = start; band <= end; band += 1) {
    const bandTop = band * period + shift;
    if (
      traceChordPoints(
        ctx,
        chordChevronBandPath(width, bandTop, spacing, pointsUp),
        left,
        top,
        true,
      )
    ) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (
      traceChordPoints(
        ctx,
        chordChevronTopEdgePath(width, bandTop, spacing, pointsUp),
        left,
        top,
        false,
      )
    ) {
      ctx.strokeStyle = edge;
      ctx.lineWidth = Math.max(0.8, 1.4 * unit);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function paintChordSlabFace(
  ctx: CanvasRenderingContext2D,
  options: ChordSlabFaceContext,
): void {
  const { projection, label, state, left } = options;
  const width = Math.max(1, options.width);
  const frets =
    options.frets && options.frets.length > 0 ? options.frets : undefined;
  const stringCount = frets ? frets.length : 6;
  const span = frets ? chordStringSpan(frets) : null;
  if (frets && !span) return;
  const variant = options.variant ?? chordSlabVariant(frets ?? []);
  const muted = variant === "MutedStrumSlab";
  const full = variant === "FullChordSlab";
  const mutedInk =
    state === "hit" || state === "missed"
      ? PALETTE.highwayChordArrow
      : PALETTE.highwayChordMutedInk;
  const first = span?.first ?? 0;
  const last = span?.last ?? stringCount - 1;
  // Vertical bounds come from the authoritative projected string rows. The
  // smallest adjacent gap is the local staff unit `s`, keeping marker size
  // constant for a given staff scale across every voicing width.
  const rowYs = sampleStringRows(projection, stringCount);
  const localSpacing = chordSlabLocalSpacing(rowYs);
  const margin = Math.min(
    projection.height - (rowYs[0] ?? 0),
    rowYs.at(-1) ?? 0,
  );
  const spacing = Math.max(
    1,
    Math.min(
      localSpacing || 8,
      (margin - 1) / (CHORD_SLAB_EDGE_RATIO + 4 / 31),
    ),
  );
  const aligned = options.onsetX !== undefined;
  const railRoom = left + width - (options.onsetX ?? left);
  const legacyMarkerSpacing = aligned
    ? Math.min(
        spacing,
        22,
        options.strumAtOnset ? Math.max(14, railRoom - 8) : 22,
      )
    : Math.min(spacing, width * (width < 56 ? 0.36 : 0.41));
  const fretScale =
    (aligned ? STAFF_TAB_SIZE_SCALE : 1) * (options.appearance?.fontScale ?? 1);
  const fretFont = PRACTICE_FRET_FONT_SIZE * fretScale;
  const markerSpacing = options.appearance
    ? Math.max(
        legacyMarkerSpacing,
        Math.min(
          spacing,
          (fretFont / 2 + 1) / CHORD_SLAB_PROPORTIONS.markerRadius,
          options.strumAtOnset && options.onsetX !== undefined
            ? Math.max(0, railRoom - 6) /
                (2 *
                  (CHORD_SLAB_PROPORTIONS.markerRadius +
                    CHORD_SLAB_PROPORTIONS.capsulePadding))
            : width * 0.65,
        ),
      )
    : legacyMarkerSpacing;
  const rowTop = Math.min(rowYs[first] ?? 0, rowYs[last] ?? 0);
  const rowBottom = Math.max(rowYs[first] ?? 0, rowYs[last] ?? 0);
  const edge = chordEdge(
    spacing,
    margin,
    options.appearance,
    CHORD_SLAB_EDGE_RATIO,
  );
  const slabTop = rowTop - edge;
  const slabBottom = rowBottom + edge;
  const slabHeight = Math.max(1, slabBottom - slabTop);
  const layout = chordSlabScreenLayout({
    markerSpacing,
    rowYs,
    first,
    last,
    slabLeft: left,
    slabRight: left + width,
    slabTop,
    slabBottom,
  });
  const markerX =
    options.strumAtOnset && options.onsetX !== undefined
      ? options.onsetX + 6 + layout.capsule.width / 2
      : (options.onsetX ?? layout.markerX);
  const baseTone = CHORD_SLAB_TONES[state];
  const tone =
    muted && (state === "upcoming" || state === "active")
      ? {
          ...baseTone,
          fill: PALETTE.highwayChordMuted,
          faceLight: PALETTE.highwayChordMuted,
          bevel: PALETTE.highwayChordMuted,
          edge:
            state === "active" ? baseTone.edge : PALETTE.highwayChordMutedEdge,
        }
      : baseTone;
  const unit = spacing / 31;
  const radius = Math.max(
    0.5,
    Math.min(17 * unit, slabHeight / 2, width * 0.24),
  );
  const bevel = options.flat
    ? 0
    : Math.min(options.appearance?.extrusion ?? 4 * unit, width * 0.12);

  ctx.save();
  if (state === "ghosted") {
    ctx.globalAlpha *= GHOST_SLAB_OPACITY;
  }

  const pointsUp = chordChevronDirection(options.direction) === "up";
  const gap = aligned ? 0 : Math.min(3, width * 0.045);
  if (!options.symbolsOnly) {
    // Raised bevel peeks below the face; evaluation states never shift it.
    if (bevel > 0.01) {
      roundRectPath(
        ctx,
        left,
        slabTop + bevel,
        width,
        aligned ? slabHeight - bevel : slabHeight,
        radius,
      );
      ctx.fillStyle = tone.bevel;
      ctx.fill();
    }

    ctx.fillStyle = tone.fill;
    if (!options.flat) {
      const face = ctx.createLinearGradient(
        0,
        slabTop,
        0,
        slabTop + slabHeight,
      );
      face.addColorStop(0, tone.faceLight);
      face.addColorStop(0.8, tone.fill);
      face.addColorStop(1, tone.bevel);
      ctx.fillStyle = face;
    }
    roundRectPath(
      ctx,
      left,
      slabTop,
      width,
      aligned ? slabHeight - bevel : slabHeight,
      radius,
    );
    ctx.fill();

    // Ghosted slabs are a static slate record; they never flow.
    const phase =
      state === "ghosted"
        ? 0
        : Math.min(1, Math.max(0, options.chevronPhase ?? 0));
    if (!muted && !options.flat)
      paintLiquidChevrons(ctx, {
        left,
        top: slabTop,
        width,
        height: slabHeight,
        spacing,
        pointsUp,
        phase,
        tone,
        radius,
      });

    ctx.lineJoin = "round";
    roundRectPath(ctx, left, slabTop, width, slabHeight, radius);
    ctx.strokeStyle = tone.edge;
    ctx.lineWidth = Math.max(1, unit);
    ctx.stroke();

    // A recessed trailing edge separates adjacent events without shortening them.
    ctx.save();
    ctx.clip();
    ctx.fillStyle = PALETTE.highwaySurface;
    ctx.fillRect(left + width - gap, slabTop, gap, slabHeight);
    ctx.restore();
  }
  const capsule = layout.capsule;
  const capsuleLeft = markerX - capsule.width / 2;
  const capsuleEnd = capsuleLeft + capsule.width;
  const arrowX =
    options.strumAtOnset && options.onsetX !== undefined
      ? options.onsetX
      : aligned && !full
        ? left + width / 2
        : muted
          ? left + width * 0.82
          : full
            ? capsuleEnd + markerSpacing * 0.33
            : Math.min(markerX, left + width / 2);
  if (frets && span) {
    const arm = aligned
      ? Math.min(spacing, 22) * 0.18
      : muted
        ? Math.min(width * 0.064, spacing * 0.16)
        : full
          ? markerSpacing * 0.18
          : Math.min(width * 0.16, spacing * 0.26);
    const pad = Math.min(
      slabHeight * 0.24,
      Math.max(2, spacing * 0.23, arm * 0.8),
    );
    ctx.strokeStyle = muted ? mutedInk : PALETTE.highwayChordArrow;
    strumArrow(
      ctx,
      arrowX,
      slabTop + pad,
      slabBottom - pad,
      arm,
      pointsUp,
      state === "ghosted" && !muted,
    );
  }
  const railFits = !options.strumAtOnset || capsuleEnd <= left + width + 1e-6;
  if (frets && span && full && railFits) {
    roundRectPath(
      ctx,
      capsuleLeft,
      capsule.y,
      capsule.width,
      capsule.height,
      capsule.radius,
    );
    ctx.fillStyle = PALETTE.highwayChordCapsule;
    ctx.fill();
  }
  if (frets && span && (full || muted) && railFits) {
    const cross = aligned
      ? markerSpacing * 0.145
      : muted
        ? Math.min(width * 0.13, spacing * 0.14)
        : markerSpacing * 0.145;
    const crossWidth = Math.max(1, cross * 0.42);
    const markerSize = options.appearance
      ? Math.min(fretFont, layout.markerRadius * 2.5)
      : layout.markerRadius * 1.32 * fretScale;
    const doubleSize = options.appearance
      ? markerSize
      : layout.markerRadius * 1.07 * fretScale;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (let index = 0; index < frets.length; index += 1) {
      const fret = frets[index] ?? null;
      if (options.strumAtOnset && fret === null) continue;
      const marker = layout.markers[index];
      if (!marker) continue;
      const x = aligned || !muted ? markerX : left + width / 2;
      const y = marker.y;
      if (fret === null || fret === "x") {
        // Excluded strings are a bare neutral cross aligned with the marker
        // column. Outside the active span the string line is cut behind it;
        // between active strings it sits directly on the capsule.
        if (!marker.insideCapsule) {
          ctx.fillStyle = PALETTE.highwaySurface;
          ctx.fillRect(
            x - (7 / 31) * markerSpacing,
            y - (9 / 31) * markerSpacing,
            (14 / 31) * markerSpacing,
            (18 / 31) * markerSpacing,
          );
        }
        ctx.beginPath();
        ctx.strokeStyle = muted ? mutedInk : PALETTE.highwayChordExcluded;
        ctx.lineWidth = crossWidth;
        ctx.moveTo(x - cross, y - cross);
        ctx.lineTo(x + cross, y + cross);
        ctx.moveTo(x + cross, y - cross);
        ctx.lineTo(x - cross, y + cross);
        ctx.stroke();
        continue;
      }
      const open = fret === 0;
      ctx.beginPath();
      ctx.arc(x, y, layout.markerRadius, 0, Math.PI * 2);
      ctx.fillStyle = open ? PALETTE.highwayChordCapsule : tone.marker;
      ctx.fill();
      ctx.strokeStyle = open ? PALETTE.highwayChordOpenStroke : tone.edge;
      ctx.lineWidth = Math.max(0.6, markerSpacing / 31);
      ctx.stroke();
      ctx.fillStyle = open
        ? PALETTE.highwayChordOpenInk
        : PALETTE.highwayChordMarkerInk;
      ctx.font = `700 ${fret >= 10 ? doubleSize : markerSize}px "Space Grotesk", system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const fretWidth = options.appearance
        ? Math.max(1, 2 * (layout.markerRadius - options.appearance.padding))
        : undefined;
      ctx.fillText(String(fret), x, y + Math.max(0.4, 0.3 * unit), fretWidth);
    }
  }

  if (full && options.showLabel !== false) {
    const capsuleRight = arrowX + markerSpacing * 0.25;
    const inset = Math.min(width * 0.025, 3);
    const textLeft = frets && span ? capsuleRight : left;
    const textRight = left + width - gap;
    const available = Math.max(1, textRight - textLeft - inset * 2);
    const centerX = (textLeft + textRight) / 2;
    const fit = fitChordLabel(
      label,
      available,
      slabHeight,
      (text) => {
        ctx.font = '700 100px "Space Grotesk", system-ui, sans-serif';
        return ctx.measureText(text).width;
      },
      available,
    );
    const fontFamily = '"Space Grotesk", system-ui, sans-serif';
    const drawLabelText = (
      text: string,
      x: number,
      y: number,
      size: number,
    ): void => {
      if (!(size > 0) || !text) return;
      ctx.font = `700 ${size}px ${fontFamily}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      ctx.strokeStyle = tone.bevel;
      ctx.lineWidth = Math.max(0.6, 0.5 * unit);
      ctx.strokeText(text, x, y, available);
      ctx.fillStyle = tone.text;
      ctx.fillText(text, x, y, available);
    };
    const mid = slabTop + slabHeight / 2;
    if (
      fit.mode === "stacked" &&
      slabHeight > fit.rootSize + fit.suffixSize + 8
    ) {
      drawLabelText(
        fit.root,
        centerX,
        mid - fit.suffixSize * 0.62,
        fit.rootSize,
      );
      drawLabelText(
        fit.suffix,
        centerX,
        mid + fit.rootSize * 0.56,
        fit.suffixSize,
      );
    } else {
      drawLabelText(
        fit.root + fit.suffix,
        centerX,
        mid,
        Math.min(fit.singleSize, slabHeight * 0.65),
      );
    }
  }
  if (options.showLabel !== false && options.palmMute) {
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = PALETTE.textPrimary;
    const palmX = left + width / 2;
    const palmY = Math.max(6, slabTop - Math.max(6, 5 * unit));
    ctx.fillText("PM", palmX, palmY, width * 0.9);
  }

  ctx.restore();
}

const CHORD_SPECIMEN_WIDTH = 164;

export function drawChordSlab(
  ctx: CanvasRenderingContext2D,
  options: ChordSlabOptions,
): void {
  const { projection } = options;
  const slab = options.slab;
  const strum = slab?.strum;
  const base = {
    flat: options.thickness === 0,
    appearance: options.appearance,
    onsetX: options.onsetX,
    strumAtOnset: options.strumAtOnset,
    symbolsOnly: options.symbolsOnly,
    projection,
    variant: options.variant ?? slab?.variant,
    frets: strum?.frets,
    label: options.label,
    state: slab?.state ?? "upcoming",
    direction: strum?.direction,
    palmMute: strum?.palmMute,
    chevronPhase: options.chevronPhase,
    showLabel: options.showLabel,
  } as const;
  const explicit =
    options.screenX !== undefined ||
    options.durationWidth !== undefined ||
    options.chordWidth !== undefined;
  if (explicit) {
    const width =
      options.durationWidth !== undefined
        ? Math.max(1, options.durationWidth)
        : Math.max(
            1,
            Math.min(
              options.chordWidth ?? CHORD_SPECIMEN_WIDTH,
              Math.max(1, projection.width - 16),
            ),
          );
    const left = options.screenX ?? (projection.width - width) / 2;
    if (left + width <= 0 || left >= projection.width) return;
    paintChordSlabFace(ctx, { ...base, left, width });
    return;
  }
  const travel = Number.isFinite(options.travel) ? (options.travel ?? 0) : 0;
  const length = Math.max(0, options.length ?? 0);
  if (length < 0.005) return;
  const scroll = options.scroll ?? 0;
  // Non-song scenes still travel along the horizontal loop axis; the face is
  // projected at mid-depth so its rounded rectangle stays vertical.
  for (const span of projectTravelRange(
    travel - length / 2,
    length,
    scroll,
    projection,
  )) {
    const from = clampLateral(span.from);
    const to = clampLateral(span.to);
    if (to - from < 0.005) continue;
    const row = projectFretboardRow(0.5, projection);
    const left = row.centerX + from * row.halfWidth;
    const right = row.centerX + to * row.halfWidth;
    if (right <= 0 || left >= projection.width) continue;
    paintChordSlabFace(ctx, {
      ...base,
      left,
      width: Math.max(1, right - left),
    });
  }
}

function chordEdge(
  spacing: number,
  margin: number,
  appearance: NotePillAppearance | undefined,
  ratio: number,
): number {
  return appearance
    ? Math.max(
        1,
        Math.min(
          ratio * spacing * appearance.heightScale,
          spacing * 0.48,
          margin - 1,
        ),
      )
    : ratio * spacing;
}

function compactTabChord(
  ctx: CanvasRenderingContext2D,
  projection: HighwayProjectionConfig,
  attack: TabAttackGeometry,
  x: number,
  strum: Strum,
  variant: ChordSlabVariant,
  state: SlabState,
  textScale: number,
  appearance?: NotePillAppearance,
) {
  const span = chordStringSpan(strum.frets);
  const width = attack.right - attack.left;
  if (!span || width <= 0) return;
  const left = x + attack.left - attack.onset;
  const rows = sampleStringRows(projection, strum.frets.length);
  const first = rows[span.last] ?? 0;
  const last = rows[span.first] ?? first;
  const tone = CHORD_SLAB_TONES[state];
  const spacing = Math.min(22, chordSlabLocalSpacing(rows));
  const edge = Math.max(
    2,
    chordEdge(
      spacing,
      Math.min(first, projection.height - last),
      appearance,
      0.37,
    ),
  );
  const top = first - edge;
  const bottom = last + edge;
  const muted = variant === "MutedStrumSlab";
  ctx.save();
  if (state === "ghosted") ctx.globalAlpha *= GHOST_SLAB_OPACITY;
  ctx.beginPath();
  ctx.rect(left, 0, width, projection.height);
  ctx.clip();
  ctx.fillStyle =
    muted && state === "upcoming" ? PALETTE.highwayChordMuted : tone.fill;
  roundRectPath(ctx, left, top, width, bottom - top, Math.min(5, width / 2));
  ctx.fill();
  const full = variant === "FullChordSlab";
  const arrowHalf = spacing * 0.18;
  const arrowClearance = arrowHalf + 2;
  const fullArrowRoom = attack.right - attack.onset >= 7 + 2 * arrowClearance;
  if (width >= 11 && (!full || fullArrowRoom)) {
    ctx.strokeStyle = muted
      ? PALETTE.highwayChordMutedInk
      : PALETTE.highwayChordArrow;
    strumArrow(
      ctx,
      full ? x + 7 + arrowClearance : left + width / 2,
      top + 2,
      bottom - 2,
      arrowHalf,
      chordChevronDirection(strum.direction) === "up",
      false,
    );
  }
  if (full || muted) {
    const readable =
      Math.min(attack.onset - attack.left, attack.right - attack.onset) >= 7;
    for (const [string, fret] of strum.frets.entries()) {
      const y = rows[string];
      if (y === undefined) continue;
      const excluded = typeof fret !== "number";
      ctx.fillStyle = excluded
        ? PALETTE.highwayChordExcluded
        : fret === 0
          ? PALETTE.highwayChordCapsule
          : tone.marker;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const markerFont = appearance
        ? Math.min(
            PRACTICE_FRET_FONT_SIZE * textScale * appearance.fontScale,
            15,
          )
        : 11 * textScale;
      ctx.font = `700 ${markerFont}px "Space Grotesk", system-ui, sans-serif`;
      if (excluded) {
        if (readable) ctx.fillText("×", x, y);
        else ctx.fillRect(x - 1, y - 1, 2, 2);
      } else {
        ctx.beginPath();
        ctx.arc(x, y, readable ? 6 : 2, 0, Math.PI * 2);
        ctx.fill();
        if (readable) {
          ctx.fillStyle =
            fret === 0
              ? PALETTE.highwayChordOpenInk
              : PALETTE.highwayChordMarkerInk;
          ctx.fillText(String(fret), x, y, readable ? 11 : undefined);
        }
      }
    }
  }
  ctx.restore();
}

const tabLayouts = new WeakMap<
  MockHighwayScene,
  ReturnType<typeof buildTabLayout>
>();

function buildTabLayout(
  scene: MockHighwayScene,
  length: number,
  beatWidth: number,
  continuous: boolean,
) {
  const notes: MockHighwayNote[] = [];
  const gestures = new Map(scene.techniques?.map((pill) => [pill.id, pill]));
  for (const note of scene.notes) {
    if (note.slabId) continue;
    const gesture = note.gesture;
    const pill = note.gestureId ? gestures.get(note.gestureId) : undefined;
    const internal =
      pill?.id === note.id && !gesture?.fromId ? pill.positions[1] : undefined;
    const first = internal ? pill?.positions[0] : undefined;
    notes.push({
      ...note,
      duration: first?.duration ?? note.duration,
      above:
        gesture && !internal
          ? articulationGlyph(gesture.articulation)
          : note.above,
    });
    if (internal && first && gesture) {
      notes.push({
        ...note,
        id: `${note.id}:arrival`,
        x: note.x + (first.duration / length) * HIGHWAY_TRAVEL_SPAN,
        label: internal.label,
        layer: internal.layer,
        interval: internal.interval,
        duration: internal.duration,
        above: articulationGlyph(gesture.articulation),
      });
    }
  }
  const period = length * beatWidth;
  const attacks: TabAttack[] = notes.map((note) => ({
    id: note.id,
    x: (note.x / HIGHWAY_TRAVEL_SPAN) * period,
    durationWidth: (note.duration ?? 0) * beatWidth,
    strings: 1 << note.string,
    kind: "note",
  }));
  const variants = new Map<string, ChordSlabVariant>();
  const spans = new Map<string, { first: number; last: number }>();
  const memberSustains = new Map<string, Map<number, number>>();
  if (continuous) {
    for (const note of scene.notes) {
      if (!note.slabId || note.duration === undefined) continue;
      const strings =
        memberSustains.get(note.slabId) ?? new Map<number, number>();
      strings.set(note.string, note.duration * beatWidth);
      memberSustains.set(note.slabId, strings);
    }
  }
  for (const [index, chord] of scene.chords.entries()) {
    if (
      !chord.strum ||
      chord.beat === undefined ||
      chord.duration === undefined
    )
      continue;
    const prior = scene.chords[index - 1];
    const contiguous =
      continuous && prior?.beat !== undefined && prior.duration !== undefined
        ? Math.abs(prior.beat + prior.duration - chord.beat) < 1e-7
        : chord.adjacentToPrevious;
    const sameFingering =
      !continuous ||
      (JSON.stringify(chord.strum.fingers) ===
        JSON.stringify(prior?.strum?.fingers) &&
        JSON.stringify(chord.strum.barre) ===
          JSON.stringify(prior?.strum?.barre));
    const variant = chordSlabVariant(
      chord.strum.frets,
      contiguous && sameFingering ? prior?.strum?.frets : undefined,
    );
    const span = chordStringSpan(chord.strum.frets);
    if (!span) continue;
    variants.set(chord.id, variant);
    if (variant !== "MutedStrumSlab") spans.set(chord.id, span);
    // A full slab paints excluded Xs outside its body as well.
    const strings =
      variant === "FullChordSlab" && !continuous
        ? (1 << chord.strum.frets.length) - 1
        : (((1 << span.span) - 1) << span.first) |
          (continuous
            ? chord.strum.frets.reduce<number>(
                (bits, fret, string) =>
                  fret === "x" ? bits | (1 << string) : bits,
                0,
              )
            : 0);
    attacks.push({
      id: chord.id,
      x: chord.beat * beatWidth,
      durationWidth: chord.duration * beatWidth,
      strings,
      kind:
        variant === "FullChordSlab"
          ? "chord"
          : variant === "MutedStrumSlab"
            ? "muted"
            : "repeat",
    });
  }
  const geometry = layoutTabAttacks(attacks, period);
  const faces: TabStrumFace[] = [];
  for (const [id, span] of spans) {
    const face = geometry.get(id);
    if (face) faces.push({ id, ...span, geometry: face });
  }
  const runs = continuous ? joinedTabStrums(faces) : [];
  const joined = new Set(runs.flatMap((run) => run.map(({ id }) => id)));
  const rail = new Map<string, number>();
  let railFits = true;
  const railEnds = [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY];
  if (continuous) {
    for (const [index, chord] of scene.chords.entries()) {
      const face = geometry.get(chord.id);
      const prior = scene.chords[index - 1];
      const previousFace = prior && geometry.get(prior.id);
      if (
        !face ||
        (previousFace &&
          prior?.label === chord.label &&
          Math.abs(previousFace.sustainEnd - face.onset) < 1e-6)
      )
        continue;
      const row = railEnds.findIndex((end) => end <= face.onset);
      if (row < 0) {
        railFits = false;
        continue;
      }
      rail.set(chord.id, row);
      railEnds[row] = face.onset + chord.label.length * 9 + 4;
    }
  }
  return {
    length,
    beatWidth,
    continuous,
    notes,
    variants,
    attacks: geometry,
    runs,
    joined,
    memberSustains,
    rail,
    railFits,
  };
}

function tabLayout(
  scene: MockHighwayScene,
  length: number,
  beatWidth: number,
  continuous: boolean,
) {
  const cached = tabLayouts.get(scene);
  if (
    cached?.length === length &&
    cached.beatWidth === beatWidth &&
    cached.continuous === continuous
  )
    return cached;
  const layout = buildTabLayout(scene, length, beatWidth, continuous);
  tabLayouts.set(scene, layout);
  return layout;
}

function compactNoteLabelWidth(attack: TabAttackGeometry): number {
  return 2 * Math.min(attack.onset - attack.left, attack.right - attack.onset);
}

const MIN_COMPACT_NOTE_LABEL_WIDTH = 14;

/** Find the lowest shared scale with room for both note and chord fingering. */
export function unifiedTabBeatWidth(scene: MockHighwayScene) {
  const length = scene.loopBeats;
  if (!length) return SONG_BEAT_WIDTH;
  for (const scale of [1, 1.5, 2, 3]) {
    const width = SONG_BEAT_WIDTH * scale;
    const layout = tabLayout(scene, length, width, true);
    const readable = scene.chords.every(({ id }) => {
      const face = layout.attacks.get(id);
      return (
        !face ||
        layout.variants.get(id) !== "FullChordSlab" ||
        face.right - face.onset >= 21
      );
    });
    const notesReadable = layout.notes.every(({ id }) => {
      const face = layout.attacks.get(id);
      return (
        !face?.compact ||
        compactNoteLabelWidth(face) >= MIN_COMPACT_NOTE_LABEL_WIDTH
      );
    });
    if ((readable && notesReadable && layout.railFits) || scale === 3)
      return width;
  }
  return SONG_BEAT_WIDTH;
}

function drawTabChordRun(
  ctx: CanvasRenderingContext2D,
  run: readonly TabStrumFace[],
  origin: number,
  projection: HighwayProjectionConfig,
  flat: boolean,
  appearance: NotePillAppearance | undefined,
  stateFor: (face: TabStrumFace) => SlabState,
) {
  const first = run[0];
  const last = run.at(-1);
  if (
    !first ||
    !last ||
    origin + last.geometry.right < 0 ||
    origin + first.geometry.left >= projection.width
  )
    return;
  const rows = sampleStringRows(projection, 6);
  const margin = Math.min(projection.height - (rows[0] ?? 0), rows.at(-1) ?? 0);
  const spacing = Math.max(
    1,
    Math.min(
      chordSlabLocalSpacing(rows),
      (margin - 1) / (CHORD_SLAB_EDGE_RATIO + 4 / 31),
    ),
  );
  const edge = chordEdge(spacing, margin, appearance, CHORD_SLAB_EDGE_RATIO);
  const parts = run.map(({ geometry, first, last }) => ({
    left: origin + geometry.left,
    right: origin + geometry.right,
    top: (rows[last] ?? 0) - edge,
    bottom: (rows[first] ?? 0) + edge,
  }));
  const points = [
    ...parts.flatMap(
      ({ left, right, top }) =>
        [
          [left, top],
          [right, top],
        ] as const,
    ),
    ...[...parts].reverse().flatMap(
      ({ left, right, bottom }) =>
        [
          [right, bottom],
          [left, bottom],
        ] as const,
    ),
  ];
  const outline = new Path2D();
  for (const [i, point] of points.entries()) {
    const previous = points[(i + points.length - 1) % points.length] ?? point;
    const next = points[(i + 1) % points.length] ?? point;
    const [x, y] = point;
    const radius = Math.min(
      8,
      Math.hypot(x - previous[0], y - previous[1]) / 2,
      Math.hypot(next[0] - x, next[1] - y) / 2,
    );
    const middleX = (previous[0] + x) / 2;
    const middleY = (previous[1] + y) / 2;
    if (i === 0) outline.moveTo(middleX, middleY);
    else outline.lineTo(middleX, middleY);
    outline.arcTo(x, y, next[0], next[1], radius);
  }
  outline.closePath();
  const top = Math.min(...parts.map((part) => part.top));
  const bottom = Math.max(...parts.map((part) => part.bottom));
  const tone = CHORD_SLAB_TONES.upcoming;
  ctx.fillStyle = tone.fill;
  if (!flat) {
    ctx.fillStyle = tone.bevel;
    ctx.fill(outline);
    ctx.save();
    ctx.clip(outline);
    ctx.translate(
      0,
      -(appearance?.extrusion ?? Math.min(4, (spacing * 4) / 31)),
    );
    const fill = ctx.createLinearGradient(0, top, 0, bottom);
    fill.addColorStop(0, tone.faceLight);
    fill.addColorStop(1, tone.fill);
    ctx.fillStyle = fill;
    ctx.fill(outline);
    ctx.restore();
  } else {
    ctx.fill(outline);
  }
  ctx.save();
  ctx.clip(outline);
  for (const [index, face] of run.entries()) {
    const part = parts[index];
    const state = stateFor(face);
    if (!part || state === "upcoming") continue;
    ctx.fillStyle = CHORD_SLAB_TONES[state].fill;
    ctx.fillRect(part.left, top, part.right - part.left, bottom - top);
  }
  ctx.restore();
  ctx.strokeStyle = tone.edge;
  ctx.lineWidth = 1;
  ctx.stroke(outline);
}

function drawTabSustain(
  ctx: CanvasRenderingContext2D,
  attack: TabAttackGeometry,
  x: number,
  y: number,
  color: HexColor,
  durationWidth = attack.sustainEnd - attack.onset,
) {
  const start = x + attack.right - attack.onset;
  const end = x + durationWidth;
  if (end <= start) return;
  ctx.fillStyle = color;
  ctx.fillRect(start, y - 1, end - start, 2);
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
  const color = PALETTE.colorSecondary;
  // Song scenes run the line edge to edge, so it continues from the staff above.
  const song = Boolean(projection.songLoopBeats);
  const top = song ? { x: far.x, y: 0 } : far;
  const bottom = song ? { x: near.x, y: projection.height } : near;

  ctx.save();
  ctx.lineCap = "round";

  ctx.globalAlpha = active ? 0.36 : 0.2;
  ctx.strokeStyle = color;
  ctx.lineWidth = active ? 8 : 5;
  ctx.beginPath();
  ctx.moveTo(bottom.x, bottom.y);
  ctx.lineTo(top.x, top.y);
  ctx.stroke();

  ctx.globalAlpha = 0.95;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(bottom.x, bottom.y);
  ctx.lineTo(top.x, top.y);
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
  const attack = options.attack;
  const width = attack
    ? attack.right - attack.left
    : (options.durationWidth ?? Math.max(12, (options.width ?? 62) * scale));
  const noteHeight = Math.max(9, (options.height ?? 30) * scale);
  const baseHeight = attack ? Math.min(noteHeight, 15, width) : noteHeight;
  const sizeScale = options.sizeScale ?? 1;
  const height =
    baseHeight * sizeScale * (options.appearance?.heightScale ?? 1);
  const fontScale = sizeScale * (options.appearance?.fontScale ?? 1);
  const padding = options.appearance?.padding ?? 3;
  const extrusion = extrusionLimit(options.extrusion ?? 7) * scale;
  // Full capsule, matching the articulation & technique pills (height / 2).
  const radius = height / 2;
  const state = options.state ?? "default";
  const inset = options.insetDepth ?? false;
  const isHit = state === "hit";
  // A pressed button loses most of its depth but keeps its base planted.
  const press = isHit ? Math.min(1, Math.max(0, options.press ?? 1)) : 0;
  const depth =
    (inset ? Math.min(extrusion, height * 0.22) : extrusion) *
    (1 - 0.72 * press);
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
  if (attack?.compact) {
    const stackStep = Math.min(6, noteHeight / Math.max(2, attack.noteCount));
    const y =
      point.y - (attack.simultaneous ? stackStep * (attack.noteStack + 1) : 0);
    const left = anchorX + attack.left - attack.onset;
    if (width <= 0) return;
    const compactHeight =
      attack.noteCount > 1 ? Math.min(stackStep, height) : height;
    ctx.save();
    ctx.globalAlpha = state === "ghost" ? (options.ghostOpacity ?? 0.45) : 1;
    ctx.fillStyle = tone.top;
    roundRectPath(
      ctx,
      left,
      y - compactHeight / 2,
      width,
      compactHeight,
      compactHeight / 2,
    );
    ctx.fill();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `700 ${(options.appearance ? PRACTICE_FRET_FONT_SIZE : 11) * fontScale}px "Space Grotesk", system-ui, sans-serif`;
    ctx.fillStyle = tone.text;
    const labelWidth = compactNoteLabelWidth(attack);
    let pitchOffset = 0;
    if (
      labelWidth >= MIN_COMPACT_NOTE_LABEL_WIDTH &&
      labelWidth > 2 * padding - 4
    ) {
      if (options.label.includes("·")) {
        pitchOffset = drawCombinedPillText(
          ctx,
          options.label,
          anchorX,
          y,
          left,
          left + width,
          padding,
          fontScale,
          y - compactHeight / 2,
        );
      } else {
        ctx.fillText(options.label, anchorX, y, labelWidth - 2 * padding + 4);
      }
    }
    if (options.above && width >= 10) {
      ctx.font = `700 ${10 * fontScale}px "Space Grotesk", system-ui, sans-serif`;
      ctx.fillStyle = PALETTE.textPrimary;
      ctx.fillText(
        options.above,
        anchorX,
        y - compactHeight / 2 - 5 - pitchOffset,
        width,
      );
    }
    ctx.restore();
    return;
  }
  const topX = attack
    ? anchorX + attack.left - attack.onset
    : options.anchorAtStart || options.durationWidth !== undefined
      ? anchorX
      : anchorX - width / 2;
  const centerX = topX + width / 2;
  // The extruded capsule is centered on the string lane; its base stays put
  // while the top face sinks as the press grows.
  const raisedTopY = point.y - (inset ? 0 : extrusion / 2) - height / 2;
  const baseY = raisedTopY + height + (inset ? 0 : extrusion);
  const topY = inset ? raisedTopY : baseY - height - depth;
  const faceHeight = inset ? height - depth : height;

  ctx.save();
  if (state === "ghost") {
    ctx.globalAlpha = options.ghostOpacity ?? 0.45;
  } else if (state === "missed") {
    ctx.globalAlpha = 0.85;
  }

  if (extrusion > 0 && !inset && !options.appearance) {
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
  }

  if (isHit) {
    roundRectPath(ctx, topX - 2, topY - 2, width + 4, height + 4, radius + 2);
    ctx.globalAlpha = 0.35 + 0.25 * press;
    ctx.strokeStyle = PALETTE.colorSecondary;
    ctx.lineWidth = Math.max(3, 5 * scale);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  if (extrusion > 0) {
    roundRectPath(ctx, topX, topY + (inset ? 0 : depth), width, height, radius);
    ctx.fillStyle = tone.extrusion;
    ctx.fill();
  }

  roundRectPath(ctx, topX, topY, width, faceHeight, radius);
  ctx.fillStyle = tone.top;
  ctx.fill();
  ctx.strokeStyle = isHit ? PALETTE.textPrimary : tone.extrusion;
  ctx.lineWidth = Math.max(1, (isHit ? 2 : 1.4) * scale);
  ctx.stroke();

  // Standard pill label: 0.79 of the face, shared with the technique pills.
  const fontSize =
    (options.appearance
      ? PRACTICE_FRET_FONT_SIZE
      : Math.max(11, Math.min(35, Math.round(baseHeight * 0.79)))) * fontScale;
  ctx.font = `700 ${fontSize}px "Space Grotesk", system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const labelY = topY + height / 2 + 1;
  const combined =
    options.durationWidth !== undefined &&
    (attack || width < 32) &&
    options.label.includes("·");
  const labelWidth = attack
    ? 20
    : Math.min(width, options.label.length > 1 ? 40 : 28);
  const labelX = attack ? anchorX : topX + labelWidth / 2;
  const pitchOffset = combined
    ? drawCombinedPillText(
        ctx,
        options.label,
        labelX,
        labelY,
        topX,
        topX + width,
        padding,
        fontScale,
        topY,
      )
    : 0;
  if (options.above) {
    ctx.save();
    ctx.font = `700 ${10 * fontScale}px "Space Grotesk", system-ui, sans-serif`;
    drawPillText(
      ctx,
      options.above,
      topX + Math.min(width / 2, 14),
      topY - 6 * sizeScale - pitchOffset,
      width - 2,
    );
    ctx.restore();
  }
  if (options.durationWidth === undefined) {
    drawPillText(ctx, options.label, centerX, labelY);
  } else if (!combined) {
    drawPillText(
      ctx,
      options.label,
      labelX,
      labelY,
      Math.max(1, labelWidth - 2 * padding),
    );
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
  const beatWidth = options.layout?.beatWidth ?? SONG_BEAT_WIDTH;
  const sizeScale = options.layout ? STAFF_TAB_SIZE_SCALE : 1;
  const projection = resolveHighwayProjection({
    width: options.width,
    height: options.height,
    pitch: options.pitch,
    farHalfWidth: options.farHalfWidth,
    nearY: options.nearY ?? (options.mode === "chord" ? 0.89 : undefined),
    songLoopBeats: options.songLoopBeats,
    songStartX: options.songStartX,
    songBeatWidth: options.layout?.beatWidth,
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
    musicalGrid: options.musicalGrid,
    textScale: sizeScale,
    scroll,
    showFretWires: options.showFretWires ?? options.mode !== "pill",
    showInlays: options.showInlays ?? true,
  });

  if (options.mode === "chord") {
    drawChordSlab(ctx, {
      projection,
      label: options.chordLabel ?? "Cmaj7",
      slab: options.slab,
      chordWidth: options.chordWidth ?? CHORD_SPECIMEN_WIDTH,
      chevronPhase: options.chevronPhase,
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

  const layers =
    options.songLoopBeats && options.scene && options.showJumpArc === false
      ? songPaintLayers(options.scene, options.scroll ?? 0)
      : undefined;
  const scene =
    layers ??
    scrollHighwayScene(
      options.scene ?? HIGHWAY_MOCK_SCENE,
      options.scroll ?? 0,
    );
  for (const chord of layers?.chords ?? sortFarToNear(scene.chords)) {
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
  const tab =
    options.layout && length && options.scene
      ? tabLayout(
          options.scene,
          length,
          beatWidth,
          options.layout.continuous === true,
        )
      : undefined;
  const notes =
    tab?.notes ?? (length && options.scene ? options.scene.notes : scene.notes);
  const size = length
    ? songPillSize(
        projection,
        options.layout ? 7 : (options.extrusion ?? 7),
        Boolean(notes[0]?.above),
      )
    : undefined;
  const laps = length ? previewLaps(length, beatWidth) : [0];
  if (tab && length && options.scene) {
    // Sounding tails are a separate layer. Later attacks can cover the ink on
    // their own string without shortening either event's musical sustain.
    ctx.save();
    ctx.globalAlpha *= 0.4;
    for (const chord of options.scene.chords) {
      const attack = tab.attacks.get(chord.id);
      if (!attack || !chord.strum) continue;
      for (const lap of laps) {
        const x = songPillX(
          chord.x - chord.length / 2,
          scroll,
          length,
          lap,
          projection.songStartX,
          beatWidth,
        );
        if (x >= width) continue;
        for (const [string, fret] of chord.strum.frets.entries()) {
          if (typeof fret !== "number") continue;
          const duration =
            tab.memberSustains.get(chord.id)?.get(string) ??
            attack.sustainEnd - attack.onset;
          if (x + duration < 0) continue;
          drawTabSustain(
            ctx,
            attack,
            x,
            projectFretboardRow(stringDepth(string), projection).y + 2,
            PALETTE.highwayChordFill,
            duration,
          );
        }
      }
    }
    for (const note of notes) {
      const attack = tab.attacks.get(note.id);
      if (!attack) continue;
      const tone = note.layer
        ? LAYER_TONES[note.layer]
        : PILL_TONES[note.interval];
      const y = projectFretboardRow(note.z, projection).y - 2;
      for (const lap of laps) {
        const x = songPillX(
          note.x,
          scroll,
          length,
          lap,
          projection.songStartX,
          beatWidth,
        );
        if (x >= width || x + attack.sustainEnd - attack.onset < 0) continue;
        drawTabSustain(ctx, attack, x, y, tone.top);
      }
    }
    ctx.restore();
    for (const lap of laps) {
      const origin = songPillX(
        0,
        scroll,
        length,
        lap,
        projection.songStartX,
        beatWidth,
      );
      for (const run of tab.runs) {
        drawTabChordRun(
          ctx,
          run,
          origin,
          projection,
          options.extrusion === 0,
          options.chordAppearance,
          ({ id }) => {
            const recognized =
              frame &&
              highwayMark(
                frame.marks,
                id,
                frame.lap + lap,
                frame.now,
                frame.reduced,
              );
            if (recognized?.state === "ghost") return "ghosted";
            if (recognized) return recognized.state;
            return "upcoming";
          },
        );
      }
    }
  }
  const verdicts: {
    x: number;
    bottom: number;
    label: PerformanceLabel;
    heard?: string;
    half: number;
  }[] = [];
  function queueVerdict(
    id: string,
    lap: number,
    x: number,
    span: number,
    z: number,
    slab = false,
  ) {
    if (!frame || frame.lap + lap !== frame.marks.lap) return;
    const label = frame.marks.labels?.get(id);
    if (!label || x >= width) return;
    const line = projectTravelPoint(HIGHWAY_HIT_LATERAL, z, 0, projection).x;
    if (x + span <= line) return;
    const row = projectFretboardRow(z, projection);
    const clearance = slab
      ? Math.max(18, options.extrusion ?? 7)
      : (((size?.height ?? 30) + (size?.extrusion ?? 7)) * row.scale) / 2;
    const heard = slab ? undefined : frame.marks.heardPitches?.get(id);
    ctx.save();
    ctx.font = PITCH_FONT;
    const half =
      Math.ceil(ctx.measureText(performanceText(label, heard)).width / 2) + 4;
    ctx.restore();
    const center = feedbackCenter(x, span, half, line, width, slab);
    if (center === undefined) return;
    const gap = slab ? 11 : 0;
    let bottom = Math.max(21, row.y - clearance - gap);
    while (
      verdicts.some(
        (prior) =>
          Math.abs(prior.x - center) < half + prior.half + 2 &&
          Math.abs(prior.bottom - bottom) < 21,
      )
    ) {
      bottom -= 22;
      if (bottom < 21) return;
    }
    verdicts.push({ x: center, bottom, label, heard, half });
  }
  if (length && options.scene) {
    for (const [index, chord] of options.scene.chords.entries()) {
      if (!chord.strum || !chord.duration) continue;
      const onset = chord.x - chord.length / 2;
      const durationWidth = chord.duration * beatWidth;
      const attack = tab?.attacks.get(chord.id);
      for (const lap of laps) {
        const screenX = songPillX(
          onset,
          scroll,
          length,
          lap,
          projection.songStartX,
          beatWidth,
        );
        const left = attack ? screenX + attack.left - attack.onset : screenX;
        const right = attack
          ? screenX + attack.right - attack.onset
          : screenX + durationWidth;
        if (Math.max(right, screenX + durationWidth) < 0 || left >= width)
          continue;
        if (frame)
          queueVerdict(
            chord.id,
            lap,
            screenX,
            durationWidth,
            slabDepth(chord.strum).farZ,
            true,
          );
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
          (result?.state === "ghost" ? "ghosted" : result?.state) ??
          (delta >= -1e-6 && delta < durationWidth - 1e-6
            ? "active"
            : "upcoming");
        // Ghosted slabs render as a static desaturated slate record through
        // their own state tone/opacity; feedback never shifts their geometry.
        const prior = options.scene.chords[index - 1];
        const context =
          !tab &&
          chord.adjacentToPrevious &&
          prior?.strum &&
          prior.beat !== undefined &&
          prior.duration !== undefined &&
          hasChordContext(
            options.chordViewportBeat === undefined
              ? screenX - prior.duration * SONG_BEAT_WIDTH
              : (projection.songStartX ?? SONG_START_X) -
                  SONG_GUTTER +
                  (prior.beat + lap * length - options.chordViewportBeat) *
                    SONG_BEAT_WIDTH,
            prior.beat,
            lap === 0 ? (options.chordEntryBeat ?? 0) : 0,
          );
        // The preview's voicing and fallback are decided in lap-local space.
        const variant =
          tab?.variants.get(chord.id) ??
          chordSlabVariant(
            chord.strum.frets,
            context ? prior.strum.frets : undefined,
          );
        if (attack?.compact && !tab?.continuous) {
          compactTabChord(
            ctx,
            projection,
            attack,
            screenX,
            chord.strum,
            variant,
            state,
            sizeScale,
            options.chordAppearance,
          );
        } else {
          if (attack) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(left, 0, right - left, height);
            ctx.clip();
          }
          drawChordSlab(ctx, {
            variant,
            projection,
            travel: chord.x,
            length: chord.length,
            screenX: left,
            durationWidth: right - left,
            onsetX: attack ? screenX : undefined,
            strumAtOnset: tab?.continuous,
            symbolsOnly: tab?.joined.has(chord.id),
            thickness: options.extrusion,
            appearance: options.chordAppearance,
            label: chord.label,
            showLabel: options.layout === undefined,
            slab: { strum: chord.strum, state },
            chevronPhase: options.chevronPhase,
          });
          if (attack) ctx.restore();
        }
        const railRow = tab?.continuous ? tab.rail.get(chord.id) : 0;
        if (
          options.layout?.chordNames &&
          railRow !== undefined &&
          (tab?.continuous ||
            variant !== "ContinuationChordSlab" ||
            chord.label !== prior?.label)
        ) {
          ctx.save();
          ctx.font = `700 ${13 * sizeScale}px "Space Grotesk", system-ui, sans-serif`;
          ctx.fillStyle = PALETTE.textPrimary;
          ctx.textAlign = "left";
          ctx.textBaseline = "top";
          ctx.fillText(chord.label, screenX, 3 + railRow * 13 * sizeScale);
          ctx.restore();
        }
      }
    }
  }
  for (const note of tab?.notes ?? layers?.notes ?? sortFarToNear(notes)) {
    if (note.slabId) continue;
    for (const lap of laps) {
      const screenX = length
        ? songPillX(
            note.x,
            scroll,
            length,
            lap,
            projection.songStartX,
            beatWidth,
          )
        : undefined;
      const durationWidth =
        length && note.duration !== undefined
          ? note.duration * beatWidth
          : undefined;
      if (
        screenX !== undefined &&
        (screenX + (durationWidth ?? 32) < -1 || screenX > width + 32)
      )
        continue;
      if (frame && screenX !== undefined)
        queueVerdict(note.id, lap, screenX, durationWidth ?? 32, note.z);
      if (note.gestureId && options.overlayGestures) continue;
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
        appearance: options.notePillAppearance,
        screenX,
        durationWidth,
        anchorAtStart: options.anchorTabAtStart,
        attack: tab?.attacks.get(note.id),
        projection,
        label: note.label,
        above: note.above,
        sizeScale,
        insetDepth: Boolean(tab || options.notePillAppearance),
        interval: note.interval,
        layer: note.layer,
        ghostOpacity: mark?.ghostOpacity,
        state: mark?.state ?? (isHit ? "hit" : "default"),
        travel: note.x,
        z: note.z,
        scroll: 0,
        extrusion:
          options.extrusion === 0
            ? 0
            : (options.notePillAppearance?.extrusion ??
              size?.extrusion ??
              options.extrusion ??
              7),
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
  for (const { x, bottom, label, heard } of verdicts)
    drawPerformanceLabel(front, label, x, bottom, heard);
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
        Math.max(10, point.y),
        8,
        0,
        Math.PI * 2,
      );
      front.fillStyle = PALETTE.colorPrimary;
      front.strokeStyle = PALETTE.ballRing;
      front.lineWidth = 2.5;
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

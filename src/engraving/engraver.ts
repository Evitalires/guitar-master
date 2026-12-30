import { previewLaps } from "../renderer/highway-projection";
/**
 * Isolated B2 engraving candidate: deterministic Bravura/SMuFL outline layout.
 *
 * This module is renderer-independent and DOM-free: it turns a canonical
 * RhythmChart into explicit layout data (temporal anchors, glyph anchors, ink
 * bounds, interactive bounds, annotation boxes and SVG layer markup). It is
 * NOT wired into the production renderer until explicit visual approval.
 *
 * Coordinates are design pixels. `temporalAnchorX` always comes from the
 * shared TemporalProjection so the PlaybackClock, staff and TAB stay on one
 * musical grid; ink layout never moves the temporal anchor.
 */
import type { RhythmChart, RhythmChartEvent } from "../renderer/rhythm-chart";
import {
  type TechniqueRange,
  techniqueRanges,
} from "../ui/components/engraving";
import {
  type StaffPitch,
  lyricRows,
  secondaryBeams,
  writtenStep,
} from "../ui/components/staff";
import {
  type Box,
  glyphAnchor,
  glyphBox,
  glyphPath,
  hasGlyph,
} from "./bravura";
import {
  EVALUATION_PROJECTION,
  type TemporalProjection,
  createTemporalProjection,
} from "./temporal";

export type AnnotationPolicyId = "full" | "compact" | "minimal";

export interface AnnotationPolicyFlags {
  readonly measure: boolean;
  readonly chords: boolean;
  readonly techniques: boolean;
  readonly tuplets: boolean;
  readonly accents: boolean;
  readonly counts: boolean;
  readonly strums: boolean;
  readonly lyrics: boolean;
}

export const ANNOTATION_POLICIES: Record<
  AnnotationPolicyId,
  AnnotationPolicyFlags
> = {
  full: {
    measure: true,
    chords: true,
    techniques: true,
    tuplets: true,
    accents: true,
    counts: true,
    strums: true,
    lyrics: true,
  },
  compact: {
    measure: true,
    chords: false,
    techniques: true,
    tuplets: true,
    accents: true,
    counts: false,
    strums: false,
    lyrics: false,
  },
  minimal: {
    measure: false,
    chords: false,
    techniques: true,
    tuplets: true,
    accents: true,
    counts: false,
    strums: false,
    lyrics: false,
  },
};

export interface Bounds {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export interface EngravedEvent {
  readonly id: string;
  readonly beat: number;
  readonly duration: number;
  readonly voice: string;
  readonly kind: RhythmChartEvent["kind"];
  readonly attack: boolean;
  /** Timeline position. Never modified by ink collision resolution. */
  readonly temporalAnchorX: number;
  /** Head/rest glyph origin anchor in design pixels. */
  readonly glyphAnchor: { readonly x: number; readonly y: number };
  /** Ink extent of everything drawn for this event. */
  readonly ink: Bounds;
  /** Interactive bounds are owned by the onset, referenced by event id. */
  readonly interactive: Bounds;
  readonly lowWrittenStep?: number;
  readonly highWrittenStep?: number;
}

export interface EngravedOnset {
  readonly anchorBeat: number;
  readonly temporalAnchorX: number;
  readonly eventIds: string[];
  readonly interactive: Bounds;
}

export interface EngravedAnnotation {
  readonly kind:
    | "accent"
    | "tuplet"
    | "technique"
    | "measure"
    | "chord"
    | "count"
    | "strum"
    | "lyric";
  readonly text: string;
  readonly x: number;
  readonly baseline: number;
  readonly bounds: Bounds;
  readonly lane: number;
  readonly optional: boolean;
}

export type AssistanceLayer = "chords" | "counts" | "strums" | "lyrics";

export type AnnotationTextMeasurer = (
  kind: EngravedAnnotation["kind"],
  text: string,
  fontSize: number,
  anchor: "start" | "middle" | "end",
) => Bounds | undefined;

export interface EngravingOptions {
  /** Set false to drop the bar-number row. */
  readonly measureNumbers?: boolean;
  /** Stem length in staff spaces (default 3). */
  readonly stemSpaces?: number;
  /** Optional browser-provided ink metrics relative to x=0, baseline=0. */
  readonly measureAnnotationText?: AnnotationTextMeasurer;
  /** Explicit active learning aids survive compact/minimal composition. */
  readonly requiredAssistance?: readonly AssistanceLayer[];
  /** Optional allowed aids; omitted means retain the existing policy defaults. */
  readonly visibleAssistance?: readonly AssistanceLayer[];
  readonly projection?: TemporalProjection;
  /** Staff-space size in design pixels. Minimum legible value is 6. */
  readonly staffSpace?: number;
  readonly pitch?: StaffPitch;
  readonly policy?: AnnotationPolicyId;
}

export interface EngravingLayout {
  readonly chart: RhythmChart;
  readonly projection: TemporalProjection;
  readonly staffSpace: number;
  readonly pitch: StaffPitch;
  readonly policy: AnnotationPolicyId;
  readonly width: number;
  readonly height: number;
  readonly viewBox: {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
  };
  readonly staffBand: { readonly top: number; readonly bottom: number };
  readonly coreBounds: Bounds;
  /** Header ink and clearance are independent of the temporal anchor. */
  readonly headerBounds: Bounds;
  readonly headerClearance: number;
  readonly layers: {
    readonly staff: string;
    readonly clef: string;
    readonly bars: string;
    readonly ledgers: string;
    readonly stems: string;
    readonly beams: string;
    readonly glyphs: string;
    readonly ties: string;
    readonly annotations: string;
    readonly hits: string;
  };
  readonly events: readonly EngravedEvent[];
  readonly onsets: readonly EngravedOnset[];
  readonly annotations: readonly EngravedAnnotation[];
  readonly ranges: readonly TechniqueRange[];
  readonly metrics: {
    readonly noteCount: number;
    readonly restCount: number;
    readonly accidentalCount: number;
    readonly beamCount: number;
    readonly groupCount: number;
    readonly annotationCount: number;
    readonly svgNodeCount: number;
    readonly renderMs: number;
  };
  readonly warnings: readonly string[];
}

const XML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
};

export function escapeXml(value: string): string {
  return value.replace(/[&<>"]/g, (ch) => XML_ESCAPES[ch] ?? ch);
}

/** Explicit validation: unsupported musical data fails instead of degrading. */
export function validateChart(chart: RhythmChart): void {
  if (!Number.isFinite(chart.loopBeats) || chart.loopBeats <= 0) {
    throw new RangeError("Chart loopBeats must be finite and positive");
  }
  if (!Number.isInteger(chart.bars) || chart.bars < 0) {
    throw new RangeError("Chart bars must be a nonnegative integer");
  }
  if (!Number.isFinite(chart.beatsPerBar) || chart.beatsPerBar <= 0) {
    throw new RangeError("Chart beatsPerBar must be finite and positive");
  }
  if (
    !Number.isFinite(chart.pickup) ||
    chart.pickup < 0 ||
    chart.pickup >= chart.beatsPerBar
  ) {
    throw new RangeError("Chart pickup must be within one bar");
  }
  for (const digit of chart.timeSignature) {
    if (!Number.isInteger(digit) || digit < 0 || digit > 9) {
      throw new RangeError(`Unsupported time signature digit: ${digit}`);
    }
    if (!hasGlyph(`timeSig${digit}`)) {
      throw new RangeError(`Missing Bravura time signature glyph: ${digit}`);
    }
  }
  const ids = new Set<string>();
  for (const event of chart.events) {
    if (!event.id) throw new RangeError("Chart event is missing an id");
    if (ids.has(event.id)) {
      throw new RangeError(`Duplicate chart event id: ${event.id}`);
    }
    ids.add(event.id);
    if (!Number.isFinite(event.beat) || event.beat < 0) {
      throw new RangeError(`Invalid beat on event ${event.id}`);
    }
    if (!Number.isFinite(event.duration) || event.duration <= 0) {
      throw new RangeError(`Invalid duration on event ${event.id}`);
    }
    if (
      ![1, 2, 4, 8, 16, 32].includes(event.value) ||
      (event.value === 32 &&
        ((event.kind !== "note" && event.kind !== "rest") ||
          event.duration !== (event.triplet ? 1 / 12 : 1 / 8)))
    ) {
      throw new RangeError(
        `Unsupported note value ${String(event.value)} on event ${event.id}`,
      );
    }
    if (!["note", "mute", "rest", "ghost"].includes(event.kind)) {
      throw new RangeError(
        `Unsupported event kind ${String(event.kind)} on event ${event.id}`,
      );
    }
    if (
      event.accidental !== undefined &&
      ![undefined, -2, -1, 0, 1, 2].includes(event.accidental)
    ) {
      throw new RangeError(
        `Unsupported accidental ${String(event.accidental)} on event ${event.id}`,
      );
    }
  }
  const tuplets = new Map<string, RhythmChartEvent[]>();
  for (const event of chart.events) {
    if (!event.tuplet) continue;
    const list = tuplets.get(event.tuplet) ?? [];
    list.push(event);
    tuplets.set(event.tuplet, list);
  }
  for (const [id, members] of tuplets) {
    if (members.length !== (members[0]?.tupletSize ?? 3)) {
      throw new RangeError(
        `Unsupported tuplet group ${id}: expected ${members[0]?.tupletSize && members[0].tupletSize > 3 ? members[0].tupletSize : "a triplet"}, got ${members.length} events`,
      );
    }
  }
  for (const event of chart.events) {
    if (!event.tieFrom) continue;
    if (!ids.has(event.tieFrom)) {
      throw new RangeError(
        `Missing tie source ${event.tieFrom} for event ${event.id}`,
      );
    }
  }
}

function emptyBounds(): {
  left: number;
  top: number;
  right: number;
  bottom: number;
} {
  return {
    left: Number.POSITIVE_INFINITY,
    top: Number.POSITIVE_INFINITY,
    right: Number.NEGATIVE_INFINITY,
    bottom: Number.NEGATIVE_INFINITY,
  };
}

function unionBounds(a: Bounds, b: Bounds): Bounds {
  return {
    left: Math.min(a.left, b.left),
    top: Math.min(a.top, b.top),
    right: Math.max(a.right, b.right),
    bottom: Math.max(a.bottom, b.bottom),
  };
}

function isValidBounds(b: Bounds): boolean {
  return (
    Number.isFinite(b.left) &&
    Number.isFinite(b.top) &&
    Number.isFinite(b.right) &&
    Number.isFinite(b.bottom)
  );
}

function glyphInk(
  name: string,
  originX: number,
  originY: number,
  space: number,
): Bounds {
  const b = glyphBox(name);
  return {
    left: originX + b.swx * space,
    top: originY - b.ney * space,
    right: originX + b.nex * space,
    bottom: originY - b.swy * space,
  };
}

function textWidth(text: string, fontSize: number): number {
  // Deterministic conservative advance for collision checks. The design font
  // stacks render monospace annotations at roughly 0.67-0.70 em per glyph;
  // 0.72 em leaves room for bearings without inflating vertical layout.
  let units = 0;
  for (const ch of text) {
    units += ch === " " ? 0.42 : 0.72;
  }
  return units * fontSize;
}

function textInk(
  text: string,
  x: number,
  baseline: number,
  fontSize: number,
  anchor: "start" | "middle" | "end" = "start",
): Bounds {
  const width = textWidth(text, fontSize);
  const left =
    anchor === "middle" ? x - width / 2 : anchor === "end" ? x - width : x;
  // Chromium's glyph box for the design font stacks spans one em above the
  // baseline and about 0.33 em below it; keep a small safety margin.
  return {
    left,
    top: baseline - fontSize,
    right: left + width,
    bottom: baseline + fontSize * 0.34,
  };
}

interface AnnotationDraft {
  readonly kind: EngravedAnnotation["kind"];
  readonly text: string;
  readonly x: number;
  /** Bounds relative to the annotation baseline (top/bottom around 0). */
  readonly relative: Bounds;
  readonly optional: boolean;
  render(baseline: number, lane: number): string;
  after?(baseline: number): readonly string[];
}

interface PlacedAnnotation {
  readonly draft: AnnotationDraft;
  readonly baseline: number;
  readonly lane: number;
  readonly bounds: Bounds;
}

/**
 * Collision-aware annotation lanes.
 *
 * `edge` is the boundary the row must stay clear of: for `above` it is the
 * top-most ink already placed (annotations go above it), for `below` it is
 * the bottom-most ink (annotations go below it). Lane 0 is the lane closest
 * to the staff; additional lanes stack away from the boundary with a fixed
 * gap. Bounds stay in glyph/ink space and never alter temporal anchors.
 */
function placeRow(
  items: readonly AnnotationDraft[],
  edge: number,
  direction: "above" | "below",
  gap = 2,
): { readonly placed: readonly PlacedAnnotation[]; readonly edge: number } {
  if (items.length === 0) {
    return { placed: [], edge };
  }
  const lanes: { left: number; right: number }[][] = [];
  const laneHeights: number[] = [];
  const assigned: { item: AnnotationDraft; lane: number }[] = [];
  for (const item of items) {
    const height = item.relative.bottom - item.relative.top;
    let lane = 0;
    for (; ; lane += 1) {
      const occupied = lanes[lane] ?? [];
      const overlaps = occupied.some(
        (box) =>
          box.left < item.relative.right + gap &&
          box.right > item.relative.left - gap,
      );
      if (!overlaps) break;
    }
    const occupied = lanes[lane] ?? [];
    occupied.push({ left: item.relative.left, right: item.relative.right });
    lanes[lane] = occupied;
    laneHeights[lane] = Math.max(laneHeights[lane] ?? 0, height);
    assigned.push({ item, lane });
  }
  const placed: PlacedAnnotation[] = [];
  let nextEdge = edge;
  for (const { item, lane } of assigned) {
    let offset = 0;
    for (let index = 0; index < lane; index += 1) {
      offset += (laneHeights[index] ?? 0) + gap;
    }
    const baseline =
      direction === "above"
        ? edge - gap - offset - item.relative.bottom
        : edge + gap + offset - item.relative.top;
    const bounds: Bounds = {
      left: item.relative.left,
      top: baseline + item.relative.top,
      right: item.relative.right,
      bottom: baseline + item.relative.bottom,
    };
    placed.push({ draft: item, baseline, lane, bounds });
    if (direction === "above") nextEdge = Math.min(nextEdge, bounds.top);
    else nextEdge = Math.max(nextEdge, bounds.bottom);
  }
  return { placed, edge: nextEdge };
}

function textDraft(
  kind: EngravedAnnotation["kind"],
  text: string,
  x: number,
  fontSize: number,
  anchor: "start" | "middle" | "end",
  optional: boolean,
  className: string,
  startX = x,
  measure?: AnnotationTextMeasurer,
): AnnotationDraft {
  const fallback = textInk(text, x, 0, fontSize, anchor);
  const measured = measure?.(kind, text, fontSize, anchor);
  const relative =
    measured && isValidBounds(measured)
      ? unionBounds(fallback, {
          ...measured,
          left: measured.left + x,
          right: measured.right + x,
        })
      : fallback;
  const anchorText =
    anchor === "middle" ? "middle" : anchor === "end" ? "end" : "start";
  return {
    kind,
    text,
    x: startX,
    relative,
    optional,
    render: (baseline, lane) =>
      `<text class="b2-ann ${className}" x="${x.toFixed(2)}" y="${baseline.toFixed(2)}" text-anchor="${anchorText}" data-annotation="${kind}" data-lane="${lane}">${escapeXml(text)}</text>`,
  };
}

interface HeadLayout {
  readonly event: RhythmChartEvent;
  readonly step: number;
  readonly y: number;
  readonly x: number;
  readonly kind: RhythmChartEvent["kind"];
}

interface GroupLayout {
  readonly id: string;
  readonly events: RhythmChartEvent[];
  readonly heads: HeadLayout[];
  readonly down: boolean;
  readonly stem: boolean;
  readonly stemX: number;
  readonly stemStartY: number;
  readonly tipY: number;
  readonly beamId?: string;
  stemEndY: number;
}

interface AccidentalLayout {
  readonly eventId: string;
  readonly beat: number;
  readonly glyph: string;
  readonly originX: number;
  readonly originY: number;
}

export function buildEngraving(
  chart: RhythmChart,
  options: EngravingOptions = {},
): EngravingLayout {
  const startTime = performance.now();
  validateChart(chart);
  const projection = options.projection ?? EVALUATION_PROJECTION;
  const staffSpace = options.staffSpace ?? 10;
  if (!Number.isFinite(staffSpace) || staffSpace < 6) {
    throw new RangeError("staffSpace must be finite and at least 6 design px");
  }
  if (staffSpace > 14) {
    throw new RangeError("staffSpace above 14 design px is not part of B2");
  }
  const pitch = options.pitch ?? "guitar";
  const policy = options.policy ?? "full";
  const flags = { ...ANNOTATION_POLICIES[policy] };
  if (options.visibleAssistance) {
    for (const aid of ["chords", "counts", "strums", "lyrics"] as const) {
      flags[aid] = flags[aid] && options.visibleAssistance.includes(aid);
    }
  }
  for (const aid of options.requiredAssistance ?? []) flags[aid] = true;
  if (options.measureNumbers === false) flags.measure = false;

  const draftText = (
    kind: EngravedAnnotation["kind"],
    text: string,
    x: number,
    fontSize: number,
    anchor: "start" | "middle" | "end",
    optional: boolean,
    className: string,
    startX = x,
  ): AnnotationDraft =>
    textDraft(
      kind,
      text,
      x,
      fontSize,
      anchor,
      optional,
      className,
      startX,
      options.measureAnnotationText,
    );

  const G = staffSpace;
  const HALF = G / 2;
  const STEM_LEN = (options.stemSpaces ?? 3) * G;
  const BEAM_T = 0.5 * G;
  const LINE_W = 0.13 * G;
  const HEAD_W = 1.18 * G;
  const STAFF_BOTTOM = 4 * G;
  const MIDDLE_Y = 2 * G;
  const PAD = Math.max(5, 0.8 * G);
  const width = projection.designWidth(chart.loopBeats);
  const xBeat = (beat: number): number => projection.xAt(beat);
  const yStep = (written: number): number =>
    STAFF_BOTTOM - (written - 30) * HALF;

  let coreMinY = 0;
  let coreMaxY = STAFF_BOTTOM;
  let coreMaxX = 0;
  const trackY = (top: number, bottom: number): void => {
    coreMinY = Math.min(coreMinY, top);
    coreMaxY = Math.max(coreMaxY, bottom);
  };
  const trackX = (x: number): void => {
    coreMaxX = Math.max(coreMaxX, x);
  };

  const eventInk = new Map<string, Bounds>();
  const includeInk = (eventId: string, bounds: Bounds): void => {
    const current = eventInk.get(eventId);
    eventInk.set(eventId, current ? unionBounds(current, bounds) : bounds);
  };
  const includeInkForGroup = (group: GroupLayout, bounds: Bounds): void => {
    for (const event of group.events) includeInk(event.id, bounds);
  };

  const trackBox = (
    name: string,
    originX: number,
    originY: number,
    space: number,
    track = true,
  ): Bounds => {
    const ink = glyphInk(name, originX, originY, space);
    if (track) {
      trackY(ink.top, ink.bottom);
      trackX(ink.right);
    }
    return ink;
  };

  const glyph = (
    name: string,
    originX: number,
    originY: number,
    space: number,
    className: string,
    attrs = "",
    track = true,
    eventId?: string,
  ): string => {
    const ink = trackBox(name, originX, originY, space, track);
    if (eventId) includeInk(eventId, ink);
    return `<path class="${className}" d="${glyphPath(name, originX, originY, space)}"${attrs ? ` ${attrs}` : ""} />`;
  };

  const staffLayer: string[] = [];
  const clefLayer: string[] = [];
  const barLayer: string[] = [];
  const ledgerLayer: string[] = [];
  const stemLayer: string[] = [];
  const beamLayer: string[] = [];
  const glyphLayer: string[] = [];
  const tieLayer: string[] = [];
  const annotationLayer: string[] = [];
  const hitLayer: string[] = [];
  const annotations: EngravedAnnotation[] = [];
  const warnings: string[] = [];

  // Staff lines.
  for (let line = 0; line <= 4; line += 1) {
    const y = line * G;
    staffLayer.push(
      `<line class="b2-staff-line" x1="0" y1="${y}" x2="${(width - 8).toFixed(2)}" y2="${y}" stroke-width="${LINE_W.toFixed(2)}" />`,
    );
  }

  // Place the header from actual glyph ink, independently of beat 0.
  // Keep its extents in layout so the first accidental/bar can be checked.
  const headerPad = Math.max(1.5, 0.15 * G);
  const clefBox = glyphBox("gClef");
  const clefOriginX = headerPad - clefBox.swx * G;
  const clefY = yStep(32);
  let headerBounds = glyphInk("gClef", clefOriginX, clefY, G);
  clefLayer.push(glyph("gClef", clefOriginX, clefY, G, "b2-clef"));
  if (pitch === "guitar") {
    // Use the existing vendored numeral; no runtime music font needed.
    const small = 0.48 * G;
    const b = glyphBox("timeSig8");
    const center = (headerBounds.left + headerBounds.right) / 2;
    const x = center - ((b.swx + b.nex) * small) / 2;
    const y = headerBounds.bottom + 0.2 * G + b.ney * small;
    headerBounds = unionBounds(headerBounds, glyphInk("timeSig8", x, y, small));
    clefLayer.push(glyph("timeSig8", x, y, small, "b2-clef b2-octave"));
  }
  const timeWidth = Math.max(
    ...chart.timeSignature.map((digit) => glyphBox(`timeSig${digit}`).w * G),
  );
  const timeX = headerBounds.right + headerPad + timeWidth / 2;
  for (const [digit, rowY] of [
    [chart.timeSignature[0], yStep(36)],
    [chart.timeSignature[1], yStep(32)],
  ] as const) {
    const name = `timeSig${digit}`;
    const b = glyphBox(name);
    const originX = timeX - ((b.swx + b.nex) / 2) * G;
    headerBounds = unionBounds(headerBounds, glyphInk(name, originX, rowY, G));
    clefLayer.push(glyph(name, originX, rowY, G, "b2-timesig"));
  }

  // Pre-compute beam directions.
  const beamDirection = new Map<string, boolean>();
  const beamGroups = new Map<string, RhythmChartEvent[]>();
  for (const event of chart.events) {
    if (!event.beam) continue;
    const list = beamGroups.get(event.beam) ?? [];
    list.push(event);
    beamGroups.set(event.beam, list);
  }
  for (const [id, list] of beamGroups) {
    const pitched = list.filter(
      (e) => e.step !== undefined && e.kind === "note",
    );
    const avg =
      pitched.length > 0
        ? pitched.reduce(
            (sum, e) => sum + writtenStep(e.step ?? 30, pitch),
            0,
          ) / pitched.length
        : 34;
    beamDirection.set(id, avg >= 34);
  }

  // Group events by onset (exact beat).
  const onsets = new Map<number, RhythmChartEvent[]>();
  for (const event of chart.events) {
    const key = Math.round(event.beat * 1e6) / 1e6;
    const list = onsets.get(key) ?? [];
    list.push(event);
    onsets.set(key, list);
  }

  const groups: GroupLayout[] = [];
  const groupByEventId = new Map<string, GroupLayout>();
  const headByEventId = new Map<string, HeadLayout>();
  const accidentals: AccidentalLayout[] = [];
  const accLeftByBeat = new Map<number, number>();
  const strums: { beat: number; strum: string; accent: boolean }[] = [];
  const restEvents: RhythmChartEvent[] = [];
  const tiePairs: {
    from: HeadLayout;
    to: HeadLayout;
    fromGroup: GroupLayout;
  }[] = [];

  const sortAsc = (a: RhythmChartEvent, b: RhythmChartEvent): number =>
    (a.step ?? 34) - (b.step ?? 34);

  for (const [rawBeat, onset] of onsets) {
    const beat = rawBeat;
    const rests = onset.filter((e) => e.kind === "rest");
    restEvents.push(...rests);
    const playable = onset.filter((e) => e.kind !== "rest");
    if (playable.length === 0) continue;

    const grouped = new Map<string, RhythmChartEvent[]>();
    for (const event of playable) {
      const key =
        event.chordId && event.kind === "note"
          ? JSON.stringify([
              event.chordId,
              event.duration,
              event.tieFrom !== undefined,
            ])
          : `voice:${event.id}`;
      const list = grouped.get(key) ?? [];
      list.push(event);
      grouped.set(key, list);
    }
    const ordered = [...grouped.values()].sort((a, b) => {
      const avg = (list: RhythmChartEvent[]) =>
        list.reduce(
          (sum, e) =>
            sum + (e.step === undefined ? 34 : writtenStep(e.step, pitch)),
          0,
        ) / list.length;
      return avg(b) - avg(a);
    });

    const placedHeads: { dx: number; step: number }[] = [];
    const alterationsByColumn: number[][] = [];
    const onsetAccidents: {
      eventId: string;
      glyph: string;
      left: number;
      column: number;
      head: HeadLayout;
    }[] = [];

    for (const [groupIndex, rawGroup] of ordered.entries()) {
      const groupEvents = [...rawGroup].sort(sortAsc);
      const steps = groupEvents
        .filter((e) => e.step !== undefined && e.kind === "note")
        .map((e) => writtenStep(e.step ?? 30, pitch));
      const beamId = groupEvents[0]?.beam;
      const avg =
        steps.length > 0 ? steps.reduce((a, b) => a + b, 0) / steps.length : 34;
      const down =
        beamId && beamDirection.has(beamId)
          ? (beamDirection.get(beamId) ?? false)
          : ordered.length > 1
            ? groupIndex > 0
            : avg >= 34;
      const iterationOrder = down ? [...groupEvents].reverse() : groupEvents;
      const heads: HeadLayout[] = [];
      for (const event of iterationOrder) {
        const pitched = event.kind === "note" && event.step !== undefined;
        const written = pitched ? writtenStep(event.step ?? 30, pitch) : 34;
        const y = pitched ? yStep(written) : MIDDLE_Y;
        let dx = 0;
        if (pitched) {
          const conflicts = (candidate: number): boolean =>
            placedHeads.some(
              (h) =>
                Math.abs(h.dx - candidate) < HEAD_W * 0.95 &&
                Math.abs(h.step - written) * HALF < G * 0.95,
            );
          while (conflicts(dx)) dx += (down ? -1 : 1) * HEAD_W;
          placedHeads.push({ dx, step: written });
        }
        const head: HeadLayout = {
          event,
          step: written,
          y,
          x: xBeat(beat) + dx,
          kind: event.kind,
        };
        heads.push(head);
        headByEventId.set(event.id, head);

        if (event.kind === "note" && (event.natural || event.accidental)) {
          const glyphName = event.natural
            ? "accidentalNatural"
            : (event.accidental ?? 0) <= -2
              ? "accidentalDoubleFlat"
              : (event.accidental ?? 0) === -1
                ? "accidentalFlat"
                : (event.accidental ?? 0) >= 2
                  ? "accidentalDoubleSharp"
                  : "accidentalSharp";
          const column = alterationsByColumn.findIndex(
            (occupied) => !occupied.some((s) => Math.abs(s - written) < 4),
          );
          const col = column < 0 ? alterationsByColumn.length : column;
          const occupied = alterationsByColumn[col] ?? [];
          occupied.push(written);
          alterationsByColumn[col] = occupied;
          onsetAccidents.push({
            eventId: event.id,
            glyph: glyphName,
            left: head.x - HEAD_W / 2,
            column: col,
            head,
          });
        }
      }

      heads.sort((a, b) => a.y - b.y);
      const beamRest = groupEvents.some(
        (e) => e.value !== 1 && e.kind !== "rest",
      );
      const stem =
        beamRest &&
        groupEvents.every(
          (e) => e.kind === "note" || e.kind === "mute" || e.kind === "ghost",
        );
      const columns = new Map<number, HeadLayout[]>();
      for (const head of heads) {
        const key = Math.round(head.x * 100) / 100;
        const list = columns.get(key) ?? [];
        list.push(head);
        columns.set(key, list);
      }
      const columnKeys = [...columns.keys()];
      const columnKey = down
        ? Math.min(...columnKeys)
        : Math.max(...columnKeys);
      const columnHeads = columns.get(columnKey) ?? heads;
      const ys = heads.map((h) => h.y);
      const highestY = Math.min(...ys);
      const lowestY = Math.max(...ys);
      const anchorName =
        heads[0]?.kind === "mute"
          ? down
            ? "stemDownNW"
            : "stemUpSE"
          : down
            ? "stemDownNW"
            : "stemUpSE";
      const glyphForAnchor =
        heads[0]?.kind === "mute" ? "noteheadXBlack" : "noteheadBlack";
      const a = glyphAnchor(glyphForAnchor, anchorName);
      const stemWidth = 0.12 * G;
      const stemX = down
        ? columnKey - HEAD_W / 2 + a[0] * G + stemWidth / 2
        : columnKey - HEAD_W / 2 + a[0] * G - stemWidth / 2;
      const columnYs = columnHeads.map((h) => h.y);
      const anchorHeadY = down ? Math.min(...columnYs) : Math.max(...columnYs);
      const stemStartY = down
        ? anchorHeadY + Math.abs(a[1]) * G
        : anchorHeadY - Math.abs(a[1]) * G;
      const tipY = down ? lowestY + STEM_LEN : highestY - STEM_LEN;
      const id = `g:${Math.round(beat * 1000)}:${groupIndex}`;
      const layout: GroupLayout = {
        id,
        events: groupEvents,
        heads,
        down,
        stem,
        stemX,
        stemStartY,
        tipY,
        beamId,
        stemEndY: tipY,
      };
      groups.push(layout);
      for (const e of groupEvents) groupByEventId.set(e.id, layout);
    }

    for (const item of onsetAccidents) {
      const b = glyphBox(item.glyph);
      const w = b.w * G;
      const originX = item.left - 0.25 * G - w - item.column * 1.15 * G;
      const ink = trackBox(item.glyph, originX, item.head.y, G);
      includeInk(item.eventId, ink);
      accidentals.push({
        eventId: item.eventId,
        beat,
        glyph: item.glyph,
        originX,
        originY: item.head.y,
      });
      accLeftByBeat.set(
        beat,
        Math.min(accLeftByBeat.get(beat) ?? Number.POSITIVE_INFINITY, ink.left),
      );
    }

    const primaryEvent = ordered[0]?.[0];
    if (primaryEvent?.strum) {
      strums.push({
        beat,
        strum: primaryEvent.strum,
        accent: Boolean(primaryEvent.accent),
      });
    }
  }

  // Heads, ledgers, ghost parentheses, dots, articulations.
  const eventAttrs = (event: RhythmChartEvent, part: string): string =>
    `data-event-id="${escapeXml(event.id)}" data-beat="${event.beat}" data-duration="${event.duration}" data-voice="${escapeXml(event.voice)}" data-attack="${event.attack}" data-part="${part}"`;

  const drawHead = (group: GroupLayout, head: HeadLayout): void => {
    if (head.kind === "rest") return;
    let name: string;
    if (head.kind === "mute") name = "noteheadXBlack";
    else if (head.event.value === 1) name = "noteheadWhole";
    else if (head.event.value === 2) name = "noteheadHalf";
    else name = "noteheadBlack";
    const b = glyphBox(name);
    const originX = head.x - ((b.swx + b.nex) / 2) * G;
    const cls =
      head.kind === "mute"
        ? "b2-head b2-head-x"
        : head.kind === "ghost"
          ? "b2-head b2-ghost-head"
          : head.event.value <= 2
            ? "b2-head b2-head-open"
            : "b2-head";
    glyphLayer.push(
      glyph(
        name,
        originX,
        head.y,
        G,
        cls,
        eventAttrs(head.event, "head"),
        true,
        head.event.id,
      ),
    );
    if (head.kind === "note") {
      const written = head.step;
      const ledger = (y: number): void => {
        ledgerLayer.push(
          `<line class="b2-ledger" x1="${(head.x - 0.95 * G).toFixed(2)}" x2="${(head.x + 0.95 * G).toFixed(2)}" y1="${y.toFixed(2)}" y2="${y.toFixed(2)}" stroke-width="${LINE_W.toFixed(2)}" />`,
        );
        includeInk(head.event.id, {
          left: head.x - 0.95 * G - 1,
          right: head.x + 0.95 * G + 1,
          top: y - 1,
          bottom: y + 1,
        });
        trackY(y - 0.5, y + 0.5);
      };
      if (written < 30) {
        for (let l = 28; l >= written; l -= 2) ledger(yStep(l));
      } else if (written > 38) {
        for (let l = 40; l <= written; l += 2) ledger(yStep(l));
      }
    }
    if (head.kind === "ghost") {
      for (const [name, originX] of [
        ["noteheadParenthesisLeft", head.x - 1.15 * G],
        ["noteheadParenthesisRight", head.x + 0.12 * G],
      ] as const) {
        const box = glyphBox(name);
        const left = originX + box.swx * G;
        glyphLayer.push(
          glyph(
            name,
            left,
            head.y,
            G,
            "b2-ghost-paren",
            eventAttrs(head.event, "ghost-parenthesis"),
            true,
            head.event.id,
          ),
        );
      }
    }
    if (head.event.dotted) {
      const dotCenterY = head.y - (head.step % 2 === 0 ? HALF : 0);
      const dotX = head.x + HEAD_W / 2 + 0.25 * G;
      glyphLayer.push(
        glyph(
          "augmentationDot",
          dotX,
          dotCenterY,
          G,
          "b2-dot",
          eventAttrs(head.event, "dot"),
          true,
          head.event.id,
        ),
      );
    }
    if (head.event.staccato) {
      const artName = group.down ? "articStaccatoAbove" : "articStaccatoBelow";
      const space = 0.85 * G;
      const art = glyphBox(artName);
      const centerY = head.y + (group.down ? -1.25 * G : 1.25 * G);
      const artOriginX = head.x - ((art.swx + art.nex) / 2) * space;
      const artOriginY = centerY + ((art.swy + art.ney) / 2) * space;
      glyphLayer.push(
        glyph(
          artName,
          artOriginX,
          artOriginY,
          space,
          "b2-articulation",
          eventAttrs(head.event, "articulation"),
          true,
          head.event.id,
        ),
      );
    }
  };

  for (const group of groups) {
    for (const head of group.heads) drawHead(group, head);
  }

  // Stems and flags for non-beamed groups; beamed stems are drawn below.
  for (const group of groups) {
    if (!group.stem) continue;
    const beamMembers = group.beamId ? beamGroups.get(group.beamId) : undefined;
    const beamedLayouts = beamMembers
      ? new Set(
          beamMembers
            .map((event) => groupByEventId.get(event.id)?.id)
            .filter((id): id is string => Boolean(id)),
        )
      : new Set<string>();
    if (beamedLayouts.size >= 2) continue;
    const first = group.events[0];
    const value = first?.value ?? 4;
    const stemStartX = group.stemX;
    const stemLine = `<line class="b2-stem" x1="${stemStartX.toFixed(2)}" y1="${group.stemStartY.toFixed(2)}" x2="${stemStartX.toFixed(2)}" y2="${group.tipY.toFixed(2)}" stroke-width="${(0.12 * G).toFixed(2)}" data-group="${escapeXml(group.id)}" />`;
    stemLayer.push(stemLine);
    const stemBounds: Bounds = {
      left: stemStartX - 0.06 * G,
      right: stemStartX + 0.06 * G,
      top: Math.min(group.stemStartY, group.tipY),
      bottom: Math.max(group.stemStartY, group.tipY),
    };
    includeInkForGroup(group, stemBounds);
    trackY(stemBounds.top, stemBounds.bottom);
    if (value >= 8) {
      const flagName = `${value === 32 ? "flag32nd" : value >= 16 ? "flag16th" : "flag8th"}${group.down ? "Down" : "Up"}`;
      // The bundled 32nd outlines have a stem junction at the origin,
      // but no named anchor in the trimmed Bravura metadata.
      const flagAnchor =
        value === 32
          ? ([0, 0] as const)
          : glyphAnchor(flagName, group.down ? "stemDownSW" : "stemUpNW");
      const originX = stemStartX - flagAnchor[0] * G;
      const originY = group.tipY + flagAnchor[1] * G;
      const ink = glyphInk(flagName, originX, originY, G);
      for (const event of group.events) includeInk(event.id, ink);
      trackY(ink.top, ink.bottom);
      trackX(ink.right);
      stemLayer.push(
        glyph(
          flagName,
          originX,
          originY,
          G,
          "b2-flag",
          `data-group="${escapeXml(group.id)}" data-part="flag" data-glyph="${flagName}"`,
          false,
        ),
      );
    }
  }

  // Rests.
  for (const event of restEvents) {
    let glyphName: string;
    let originY: number;
    if (event.value === 1) {
      glyphName = "restWhole";
      originY = yStep(36);
    } else if (event.value === 2) {
      glyphName = "restHalf";
      originY = MIDDLE_Y;
    } else if (event.value === 4) {
      glyphName = "restQuarter";
      originY = MIDDLE_Y;
    } else if (event.value === 8) {
      glyphName = "rest8th";
      originY = MIDDLE_Y;
    } else {
      glyphName = event.value === 32 ? "rest32nd" : "rest16th";
      originY = MIDDLE_Y;
    }
    const b = glyphBox(glyphName);
    const centerX = xBeat(event.beat);
    const originX = centerX - ((b.swx + b.nex) / 2) * G;
    glyphLayer.push(
      glyph(
        glyphName,
        originX,
        originY,
        G,
        "b2-rest",
        `data-event-id="${escapeXml(event.id)}" data-part="rest" data-glyph="${glyphName}"`,
        true,
        event.id,
      ),
    );
    headByEventId.set(event.id, {
      event,
      step: 34,
      y: originY,
      x: centerX,
      kind: event.kind,
    });
    if (event.dotted) {
      const dotX = centerX + (b.w * G) / 2 + 0.25 * G;
      glyphLayer.push(
        glyph(
          "augmentationDot",
          dotX,
          MIDDLE_Y - HALF,
          G,
          "b2-dot",
          `data-event-id="${escapeXml(event.id)}"`,
          true,
          event.id,
        ),
      );
    }
  }

  // Accidentals.
  for (const acc of accidentals) {
    glyphLayer.push(
      glyph(
        acc.glyph,
        acc.originX,
        acc.originY,
        G,
        "b2-accidental",
        `data-event-id="${escapeXml(acc.eventId)}" data-part="accidental"`,
        false,
        acc.eventId,
      ),
    );
  }

  // Beams.
  const beamInfo = new Map<
    string,
    { down: boolean; x1: number; x2: number; y: number }
  >();
  for (const [beamId, list] of beamGroups) {
    const sorted = [...list].sort((a, b) => a.beat - b.beat);
    const layouts = sorted
      .map((event) => groupByEventId.get(event.id))
      .filter((group): group is GroupLayout => Boolean(group));
    const uniqueLayouts = [...new Map(layouts.map((g) => [g.id, g])).values()];
    if (uniqueLayouts.length < 2) continue;
    const down = beamDirection.get(beamId) ?? uniqueLayouts[0]?.down ?? false;
    const topYs = uniqueLayouts.map((group) =>
      Math.min(...group.heads.map((h) => h.y)),
    );
    const bottomYs = uniqueLayouts.map((group) =>
      Math.max(...group.heads.map((h) => h.y)),
    );
    const beamY = down
      ? Math.max(...bottomYs) + STEM_LEN
      : Math.min(...topYs) - STEM_LEN;
    const xs = uniqueLayouts.map((group) => group.stemX);
    const x1 = Math.min(...xs);
    const x2 = Math.max(...xs);

    for (const group of uniqueLayouts) {
      group.stemEndY = beamY;
      stemLayer.push(
        `<line class="b2-stem" x1="${group.stemX.toFixed(2)}" y1="${group.stemStartY.toFixed(2)}" x2="${group.stemX.toFixed(2)}" y2="${beamY.toFixed(2)}" stroke-width="${(0.12 * G).toFixed(2)}" data-group="${escapeXml(group.id)}" />`,
      );
      const stemBounds: Bounds = {
        left: group.stemX - 0.06 * G,
        right: group.stemX + 0.06 * G,
        top: Math.min(group.stemStartY, beamY),
        bottom: Math.max(group.stemStartY, beamY),
      };
      includeInkForGroup(group, stemBounds);
      trackY(stemBounds.top, stemBounds.bottom);
    }
    beamLayer.push(
      `<rect class="b2-beam" x="${x1.toFixed(2)}" y="${(beamY - BEAM_T / 2).toFixed(2)}" width="${(x2 - x1).toFixed(2)}" height="${BEAM_T.toFixed(2)}" />`,
    );
    const beamBounds: Bounds = {
      left: x1,
      right: x2,
      top: beamY - BEAM_T / 2,
      bottom: beamY + BEAM_T / 2,
    };
    for (const group of uniqueLayouts) includeInkForGroup(group, beamBounds);
    trackY(beamBounds.top, beamBounds.bottom);
    for (const level of [16, 32] as const) {
      const segments = secondaryBeams(
        sorted,
        (beat) => {
          const event = sorted.find((e) => e.beat === beat);
          const group = event ? groupByEventId.get(event.id) : undefined;
          return group?.stemX ?? xBeat(beat);
        },
        level,
      );
      for (const segment of segments) {
        const sy = beamY + (down ? -0.75 * G : 0.75 * G) * (level / 16);
        beamLayer.push(
          `<rect class="b2-beam" x="${segment.x1.toFixed(2)}" y="${(sy - BEAM_T / 2).toFixed(2)}" width="${(segment.x2 - segment.x1).toFixed(2)}" height="${BEAM_T.toFixed(2)}" />`,
        );
        trackY(sy - BEAM_T / 2, sy + BEAM_T / 2);
      }
    }
    beamInfo.set(beamId, { down, x1, x2, y: beamY });
  }

  // Ties (including cross-bar ties resolved through head anchors).
  for (const event of chart.events) {
    if (!event.tieFrom) continue;
    const fromHead = headByEventId.get(event.tieFrom);
    const toHead = headByEventId.get(event.id);
    if (!fromHead || !toHead) continue;
    const fromGroup = groupByEventId.get(event.tieFrom);
    const toGroup = groupByEventId.get(event.id);
    if (!fromGroup || !toGroup) continue;
    tiePairs.push({ from: fromHead, to: toHead, fromGroup });
  }
  for (const tie of tiePairs) {
    const down = tie.fromGroup.down;
    const side = down ? -1 : 1;
    const x1 = tie.from.x + HEAD_W / 2 + 0.25 * G;
    const x2 = tie.to.x - HEAD_W / 2 - 0.25 * G;
    const y = tie.from.y + side * 0.72 * G;
    const mid = (x1 + x2) / 2;
    const controlY = y + side * 1.5 * G;
    tieLayer.push(
      `<path class="b2-tie" d="M ${x1.toFixed(2)} ${y.toFixed(2)} Q ${mid.toFixed(2)} ${controlY.toFixed(2)} ${x2.toFixed(2)} ${y.toFixed(2)}" fill="none" stroke-width="${(0.14 * G).toFixed(2)}" stroke-linecap="round" />`,
    );
    const apex = (y + controlY) / 2;
    const tieBounds: Bounds = {
      left: Math.min(x1, x2),
      right: Math.max(x1, x2),
      top: Math.min(y, apex),
      bottom: Math.max(y, apex),
    };
    includeInk(tie.from.event.id, tieBounds);
    includeInk(tie.to.event.id, tieBounds);
    trackY(tieBounds.top - 1, tieBounds.bottom + 1);
  }

  // Barlines.
  const barXs: number[] = [];
  for (let bar = 0; bar < chart.bars; bar += 1) {
    const beat = chart.pickup + bar * chart.beatsPerBar;
    let x = xBeat(beat) - 12;
    const accLeft = accLeftByBeat.get(beat);
    if (accLeft !== undefined) x = Math.min(x, accLeft - 5);
    barXs.push(x);
  }
  barXs.push(xBeat(chart.loopBeats));
  const firstMusicLeft = Math.min(
    ...barXs,
    ...[...eventInk.values()].map((ink) => ink.left),
  );
  const headerClearance = firstMusicLeft - headerBounds.right - headerPad;
  if (headerClearance < 0) {
    warnings.push(
      `Header clearance insufficient by ${(-headerClearance).toFixed(2)} px; reduce staff size or allocate a shared wider inset.`,
    );
  }
  for (const x of barXs) {
    barLayer.push(
      `<line class="b2-barline" x1="${x.toFixed(2)}" y1="${(-0.4 * G).toFixed(2)}" x2="${x.toFixed(2)}" y2="${(STAFF_BOTTOM + 0.4 * G).toFixed(2)}" stroke-width="${(0.14 * G).toFixed(2)}" />`,
    );
  }

  // Annotation rows: above the staff (accents, tuplets, techniques, header).
  let cursorTop = coreMinY;
  const lowerTuplets: AnnotationDraft[] = [];
  const lowerTechniques: AnnotationDraft[] = [];
  const commitAbove = (placed: readonly PlacedAnnotation[]): void => {
    for (const item of placed) {
      annotations.push({
        kind: item.draft.kind,
        text: item.draft.text,
        x: item.draft.x,
        baseline: item.baseline,
        bounds: item.bounds,
        lane: item.lane,
        optional: item.draft.optional,
      });
      annotationLayer.push(item.draft.render(item.baseline, item.lane));
      for (const extra of item.draft.after?.(item.baseline) ?? []) {
        annotationLayer.push(extra);
      }
    }
  };

  if (flags.techniques) {
    const dynamics = new Map<number, string>();
    for (const event of chart.events) {
      const level = event.expression?.replace(/^>/, "");
      if (level) dynamics.set(event.beat, level);
    }
    if (dynamics.size) {
      const drafts = Array.from(dynamics, ([beat, level]) =>
        draftText(
          "technique",
          level,
          xBeat(beat),
          12,
          "middle",
          false,
          "b2-dynamic",
        ),
      );
      const { placed, edge } = placeRow(drafts, cursorTop, "above");
      commitAbove(placed);
      cursorTop = edge;
    }
  }
  // Accents: use the SMuFL articulation glyph, never a text substitute.
  if (flags.accents) {
    const accentDrafts: AnnotationDraft[] = [];
    const seen = new Set<number>();
    const space = 0.9 * G;
    const box = glyphBox("articAccentAbove");
    for (const event of chart.events) {
      if (!event.accent || event.step === undefined) continue;
      const key = Math.round(event.beat * 1e6) / 1e6;
      if (seen.has(key)) continue;
      seen.add(key);
      const x = xBeat(event.beat);
      const originX = x - ((box.swx + box.nex) / 2) * space;
      accentDrafts.push({
        kind: "accent",
        text: "\u25b8",
        x,
        relative: {
          left: originX + box.swx * space,
          right: originX + box.nex * space,
          top: -box.ney * space,
          bottom: -box.swy * space,
        },
        optional: false,
        render: (baseline, lane) =>
          glyph(
            "articAccentAbove",
            originX,
            baseline,
            space,
            "b2-ann b2-accent",
            `data-annotation="accent" data-lane="${lane}"`,
            false,
          ),
      });
    }
    const { placed, edge } = placeRow(accentDrafts, cursorTop, "above");
    commitAbove(placed);
    if (placed.length > 0) cursorTop = edge;
  }

  // Tuplets (validated above).
  if (flags.tuplets) {
    const tuplets = new Map<string, RhythmChartEvent[]>();
    for (const event of chart.events) {
      if (!event.tuplet) continue;
      const list = tuplets.get(event.tuplet) ?? [];
      list.push(event);
      tuplets.set(event.tuplet, list);
    }
    const tupletDrafts: AnnotationDraft[] = [];
    const small = 0.55 * G;

    for (const [, list] of tuplets) {
      const sorted = [...list].sort((a, b) => a.beat - b.beat);
      const first = sorted[0];
      const last = sorted[sorted.length - 1];
      if (!first || !last) continue;
      const numberGlyph = `timeSig${sorted.length}`;
      const b = glyphBox(numberGlyph);
      const firstGroup = groupByEventId.get(first.id);
      const lastGroup = groupByEventId.get(last.id);
      const x1 = firstGroup?.stemX ?? xBeat(first.beat);
      const x2 = lastGroup?.stemX ?? xBeat(last.beat);
      const beamed = sorted.every((e) => e.beam && e.beam === first.beam);
      const centerX = (x1 + x2) / 2;
      const originX = centerX - ((b.swx + b.nex) / 2) * small;
      const halfHeight = ((b.ney - b.swy) / 2) * small;
      const below = Boolean(
        beamed && first.beam && beamInfo.get(first.beam)?.down,
      );
      (below ? lowerTuplets : tupletDrafts).push({
        kind: "tuplet",
        text: String(sorted.length),
        x: centerX,
        relative: {
          left: beamed
            ? originX + b.swx * small
            : Math.min(originX + b.swx * small, x1, x2) - 0.55,
          right: beamed
            ? originX + b.nex * small
            : Math.max(originX + b.nex * small, x1, x2) + 0.55,
          top: -b.ney * small,
          bottom: Math.max(-b.swy * small, beamed ? 0 : halfHeight + 6.55),
        },
        optional: false,
        render: (baseline, lane) =>
          glyph(
            numberGlyph,
            originX,
            baseline,
            small,
            "b2-ann b2-tuplet-number",
            `data-annotation="tuplet" data-lane="${lane}"`,
            false,
          ),
        after: (baseline) =>
          beamed
            ? []
            : [
                `<path class="b2-tuplet-bracket" d="M ${x1.toFixed(2)} ${(baseline + halfHeight + 6).toFixed(2)} v -4 H ${x2.toFixed(2)} v 4" fill="none" stroke-width="1.1" />`,
              ],
      });
    }
    const { placed, edge } = placeRow(tupletDrafts, cursorTop, "above");
    commitAbove(placed);
    if (placed.length > 0) cursorTop = edge;
  }

  // Technique labels and graphical ranges above the staff.
  const ranges = techniqueRanges(chart.events);
  if (flags.techniques && ranges.length > 0) {
    const techniqueDrafts = ranges
      .map((range) => {
        const from =
          range.kind === "link"
            ? headByEventId.get(range.members[0] ?? "")
            : undefined;
        const to =
          range.kind === "link"
            ? headByEventId.get(range.members.at(-1) ?? "")
            : undefined;
        const begin = from ? from.x + 0.45 * G : xBeat(range.start);
        const end = to ? to.x - 0.45 * G : xBeat(range.end);
        const x =
          range.kind === "link" ? (begin + end) / 2 : xBeat(range.start);
        const below = Boolean(
          from &&
            to &&
            from.y >= MIDDLE_Y &&
            to.y >= MIDDLE_Y &&
            !groupByEventId.get(from.event.id)?.down,
        );
        const draft = draftText(
          "technique",
          range.label,
          x,
          10,
          "middle",
          false,
          "b2-tech",
        );
        if (range.kind === "mark") return draft;
        const members = escapeXml(range.members.join(" "));
        const stroke = (0.14 * G).toFixed(2);
        // Graphical range marks sit just below the label baseline, toward the
        // staff, and are included in the collision bounds.
        const halfStroke = 0.07 * G;
        const rangeStart = range.kind === "mute" ? begin + 12 : begin;
        const rangeEnd =
          range.kind === "link" ? end : Math.max(rangeStart, end - 6);
        const deltaY = from && to ? to.y - from.y : 0;
        const curveY = below
          ? -17 - Math.abs(deltaY) / 2
          : 9 + Math.abs(deltaY) / 2;
        const curveStartY = curveY - deltaY / 2;
        const curveEndY = curveY + deltaY / 2;
        const curveControlY = curveY + (below ? 7 : -7);
        const relative: Bounds = {
          left:
            Math.min(draft.relative.left, rangeStart, rangeEnd) - halfStroke,
          right:
            Math.max(draft.relative.right, rangeStart, rangeEnd) + halfStroke,
          top: Math.min(
            draft.relative.top,
            range.kind === "link"
              ? Math.min(curveStartY, curveEndY, curveControlY) - halfStroke
              : range.kind === "mute"
                ? -4 - halfStroke
                : -halfStroke,
          ),
          bottom: Math.max(
            draft.relative.bottom,
            (range.kind === "link"
              ? Math.max(curveStartY, curveEndY, curveControlY)
              : range.kind === "mute"
                ? 1
                : 4) + halfStroke,
          ),
        };
        const placedDraft: AnnotationDraft = {
          ...draft,
          relative,
          after: (baseline: number) => {
            if (range.kind === "link") {
              return [
                `<path class="b2-technique-link" data-technique="link" data-members="${members}" d="M ${begin.toFixed(2)} ${(baseline + curveStartY).toFixed(2)} Q ${((begin + end) / 2).toFixed(2)} ${(baseline + curveControlY).toFixed(2)} ${end.toFixed(2)} ${(baseline + curveEndY).toFixed(2)}" fill="none" stroke-width="${stroke}" stroke-linecap="round" />`,
              ];
            }
            if (range.kind === "mute") {
              return [
                `<path class="b2-technique-mute" data-technique="mute" data-members="${members}" d="M ${(begin + 12).toFixed(2)} ${(baseline - 4).toFixed(2)} H ${rangeEnd.toFixed(2)} v 5" fill="none" stroke-width="${stroke}" />`,
              ];
            }
            return [
              `<path class="b2-technique-internal" data-technique="internal" data-members="${members}" stroke-dasharray="3 3" d="M ${begin.toFixed(2)} ${(baseline + 4).toFixed(2)} H ${rangeEnd.toFixed(2)}" fill="none" stroke-width="${stroke}" />`,
            ];
          },
        };
        if (below) {
          lowerTechniques.push(placedDraft);
          return null;
        }
        return placedDraft;
      })
      .filter((item): item is AnnotationDraft => item !== null);
    const { placed, edge } = placeRow(techniqueDrafts, cursorTop, "above", 2);
    commitAbove(placed);
    if (placed.length > 0) cursorTop = edge;
  }

  // Header: measure numbers + chord names share collision-aware lanes.
  if (flags.measure || flags.chords) {
    const headerDrafts: AnnotationDraft[] = [];
    if (flags.measure) {
      for (let bar = 0; bar < chart.bars; bar += 1) {
        const beat = chart.pickup + bar * chart.beatsPerBar;
        const label = String((chart.firstBar ?? 0) + bar + 1);
        const x = xBeat(beat) - 12;
        headerDrafts.push(
          draftText("measure", label, x, 9, "end", true, "b2-measure", x),
        );
      }
    }
    if (flags.chords) {
      for (const chord of chart.chords) {
        const x = xBeat(chart.pickup + chord.bar * chart.beatsPerBar);
        headerDrafts.push(
          draftText("chord", chord.name, x, 13, "start", true, "b2-chord"),
        );
      }
    }
    const { placed, edge } = placeRow(headerDrafts, cursorTop, "above");
    commitAbove(placed);
    if (placed.length > 0) cursorTop = edge;
  }

  // Bottom annotation rows (counts, strums, lyrics).
  let bottomCursor = coreMaxY;
  const commitBelow = (placed: readonly PlacedAnnotation[]): void => {
    for (const item of placed) {
      annotations.push({
        kind: item.draft.kind,
        text: item.draft.text,
        x: item.draft.x,
        baseline: item.baseline,
        bounds: item.bounds,
        lane: item.lane,
        optional: item.draft.optional,
      });
      annotationLayer.push(item.draft.render(item.baseline, item.lane));
      for (const extra of item.draft.after?.(item.baseline) ?? [])
        annotationLayer.push(extra);
    }
  };
  for (const drafts of [lowerTuplets, lowerTechniques]) {
    const { placed, edge } = placeRow(drafts, bottomCursor, "below");
    commitBelow(placed);
    if (placed.length > 0) bottomCursor = edge;
  }

  if (flags.counts && chart.counts.length > 0) {
    const countDrafts = chart.counts.map((token) =>
      draftText(
        "count",
        token.text,
        xBeat(token.beat),
        9,
        "middle",
        true,
        "b2-count",
      ),
    );
    // Counts sit directly under the lowest ink.
    const { placed, edge } = placeRow(countDrafts, bottomCursor, "below", 0);
    commitBelow(placed);
    if (placed.length > 0) bottomCursor = edge;
  }

  if (flags.strums && strums.length > 0) {
    const strumDrafts = strums.map((strum) => {
      const symbol =
        strum.strum === "up"
          ? "\u2191"
          : strum.strum === "mute"
            ? "X"
            : strum.strum === "ghost"
              ? "\u2193"
              : "\u2193";
      return draftText(
        "strum",
        symbol,
        xBeat(strum.beat),
        13,
        "middle",
        true,
        strum.accent ? "b2-strum b2-strum-accent" : "b2-strum",
      );
    });
    const { placed, edge } = placeRow(strumDrafts, bottomCursor, "below");
    commitBelow(placed);
    if (placed.length > 0) bottomCursor = edge;
  }

  if (flags.lyrics) {
    const lyrics = lyricRows(chart.events, projection.beatWidth);
    if (lyrics.length > 0) {
      const lyricDrafts = lyrics.map((label) =>
        draftText(
          "lyric",
          label.text,
          xBeat(label.beat),
          10,
          "middle",
          true,
          "b2-lyric",
        ),
      );
      const { placed, edge } = placeRow(lyricDrafts, bottomCursor, "below");
      commitBelow(placed);
      if (placed.length > 0) bottomCursor = edge;
    }
  }

  // Final bounds and viewBox.
  let annotationTop = cursorTop;
  let annotationBottom = bottomCursor;
  for (const annotation of annotations) {
    annotationTop = Math.min(annotationTop, annotation.bounds.top);
    annotationBottom = Math.max(annotationBottom, annotation.bounds.bottom);
  }
  const viewTop = annotationTop - PAD;
  const viewBottom = Math.max(annotationBottom, coreMaxY + 4) + PAD;
  const height = viewBottom - viewTop;

  // Explicit anchors and bounds per event/onset.
  const events: EngravedEvent[] = [];
  const onsetAnchorById = new Map<string, EngravedOnset>();
  for (const event of chart.events) {
    const head = headByEventId.get(event.id);
    const temporalAnchorX = xBeat(event.beat);
    const glyphAnchorPoint = head
      ? { x: head.x, y: head.y }
      : { x: temporalAnchorX, y: MIDDLE_Y };
    let ink = eventInk.get(event.id);
    if (!ink || !isValidBounds(ink)) {
      ink = {
        left: glyphAnchorPoint.x - HEAD_W / 2,
        right: glyphAnchorPoint.x + HEAD_W / 2,
        top: glyphAnchorPoint.y - G,
        bottom: glyphAnchorPoint.y + G,
      };
    }
    const onsetKey = String(Math.round(event.beat * 1e6) / 1e6);
    let onset = onsetAnchorById.get(onsetKey);
    if (!onset) {
      onset = {
        anchorBeat: event.beat,
        temporalAnchorX,
        eventIds: [],
        interactive: {
          left: temporalAnchorX - Math.max(8, 0.7 * G),
          right: temporalAnchorX + Math.max(8, 0.7 * G),
          top: -1.5 * G,
          bottom: STAFF_BOTTOM + 1.5 * G,
        },
      };
      onsetAnchorById.set(onsetKey, onset);
    }
    onset.eventIds.push(event.id);
    onset = {
      ...onset,
      interactive: unionBounds(onset.interactive, {
        left: ink.left - 2,
        right: ink.right + 2,
        top: ink.top - 2,
        bottom: ink.bottom + 2,
      }),
    };
    onsetAnchorById.set(onsetKey, onset);
    const group = groupByEventId.get(event.id);
    const groupSteps = group
      ? group.heads
          .filter((head) => head.kind === "note")
          .map((head) => head.step)
      : [];
    events.push({
      id: event.id,
      beat: event.beat,
      duration: event.duration,
      voice: event.voice,
      kind: event.kind,
      attack: event.attack,
      temporalAnchorX,
      glyphAnchor: glyphAnchorPoint,
      ink,
      interactive: onset.interactive,
      lowWrittenStep:
        groupSteps.length > 0 ? Math.min(...groupSteps) : undefined,
      highWrittenStep:
        groupSteps.length > 0 ? Math.max(...groupSteps) : undefined,
    });
  }
  // Make event interactive bounds final (onsets finish after all events).
  const finalizedEvents: EngravedEvent[] = events.map((event) => {
    const onset = onsetAnchorById.get(
      String(Math.round(event.beat * 1e6) / 1e6),
    );
    return onset ? { ...event, interactive: onset.interactive } : event;
  });
  const onsetList = [...onsetAnchorById.values()].sort(
    (a, b) => a.anchorBeat - b.anchorBeat,
  );

  // Interactive hit boxes for future UI; transparent and non-visual by default.
  for (const onset of onsetList) {
    const b = onset.interactive;
    hitLayer.push(
      `<rect class="b2-hit" data-onset-beat="${onset.anchorBeat}" x="${b.left.toFixed(2)}" y="${b.top.toFixed(2)}" width="${(b.right - b.left).toFixed(2)}" height="${(b.bottom - b.top).toFixed(2)}" fill="transparent" />`,
    );
  }

  const layers = {
    staff: staffLayer.join(""),
    clef: clefLayer.join(""),
    bars: barLayer.join(""),
    ledgers: ledgerLayer.join(""),
    stems: stemLayer.join(""),
    beams: beamLayer.join(""),
    glyphs: glyphLayer.join(""),
    ties: tieLayer.join(""),
    annotations: annotationLayer.join(""),
    hits: hitLayer.join(""),
  };
  const svgNodeCount = Object.values(layers).reduce(
    (sum, markup) =>
      sum + (markup.match(/<(path|line|rect|text)\b/g)?.length ?? 0),
    0,
  );
  const elapsed = performance.now() - startTime;

  return {
    chart,
    projection,
    staffSpace,
    pitch,
    policy,
    width,
    height,
    viewBox: { x: 0, y: viewTop, width, height },
    staffBand: { top: 0, bottom: STAFF_BOTTOM },
    coreBounds: {
      left: 0,
      top: coreMinY,
      right: Math.max(coreMaxX, width),
      bottom: coreMaxY,
    },
    headerBounds,
    headerClearance,
    layers,
    events: finalizedEvents,
    onsets: onsetList,
    annotations,
    ranges,
    metrics: {
      noteCount: chart.events.filter((e) => e.kind === "note").length,
      restCount: restEvents.length,
      accidentalCount: accidentals.length,
      beamCount: beamInfo.size,
      groupCount: groups.length,
      annotationCount: annotations.length,
      svgNodeCount,
      renderMs: Number(elapsed.toFixed(2)),
    },
    warnings,
  };
}

export interface CompositionResult {
  readonly layout: EngravingLayout;
  readonly fits: boolean;
  readonly overflowPx: number;
  readonly alternative: string | null;
}

export interface ComposeOptions extends EngravingOptions {
  /** Available vertical allocation in CSS pixels. */
  readonly availableHeight: number;
  /** Minimum legible staff space in CSS pixels (default 6). */
  readonly minStaffSpace?: number;
  /** When true, seek the largest staff gap retaining the most requested aids. */
  readonly optimizeStaffSpace?: boolean;
}

/**
 * Explicit responsive composition policy.
 *
 * Priority: collision-aware lanes are always active; if the full annotation
 * set does not fit the allocation, optional pedagogical rows are removed
 * (`compact`, then `minimal`). Glyphs are never deformed or scaled
 * non-uniformly. If even the minimal composition does not fit, the result is
 * reported as not fitting together with the required height; the caller must
 * scroll or allocate more space instead of shrinking below legibility.
 */
export function composeEngraving(
  chart: RhythmChart,
  options: ComposeOptions,
): CompositionResult {
  const minStaffSpace = options.minStaffSpace ?? 6;
  if (
    !Number.isFinite(options.availableHeight) ||
    options.availableHeight <= 0
  ) {
    throw new RangeError("availableHeight must be finite and positive");
  }
  if (
    !Number.isFinite(minStaffSpace) ||
    minStaffSpace < 6 ||
    minStaffSpace > 10
  ) {
    throw new RangeError("minStaffSpace must be between 6 and 10");
  }
  const preferred = Math.max(
    minStaffSpace,
    options.staffSpace ?? (options.optimizeStaffSpace ? 10 : 6),
  );
  if (!Number.isFinite(preferred) || preferred > 14)
    throw new RangeError("staffSpace must be between 6 and 14");
  const sizes = [preferred];
  if (options.optimizeStaffSpace) {
    for (let size = preferred - 0.5; size > minStaffSpace; size -= 0.5)
      sizes.push(size);
    if (sizes.at(-1) !== minStaffSpace) sizes.push(minStaffSpace);
  }
  const baseOptions: EngravingOptions = {
    projection: options.projection,
    pitch: options.pitch,
    requiredAssistance: options.requiredAssistance,
    visibleAssistance: options.visibleAssistance,
    measureAnnotationText: options.measureAnnotationText,
    stemSpaces: options.stemSpaces,
    measureNumbers: options.measureNumbers,
  };
  const allPolicies: AnnotationPolicyId[] = ["full", "compact", "minimal"];
  const requested = options.policy;
  const order = requested
    ? allPolicies.slice(allPolicies.indexOf(requested))
    : allPolicies;
  let last: EngravingLayout | undefined;
  for (const policy of order) {
    for (const staffSpace of sizes) {
      const layout = buildEngraving(chart, {
        ...baseOptions,
        policy,
        staffSpace,
      });
      last = layout;
      if (
        layout.height <= options.availableHeight &&
        layout.headerClearance >= 0
      ) {
        return { layout, fits: true, overflowPx: 0, alternative: null };
      }
    }
  }
  if (!last) {
    throw new Error("Engraving composition produced no layout");
  }
  const overflowPx = Math.max(
    0,
    Number((last.height - options.availableHeight).toFixed(2)),
  );
  return {
    layout: last,
    fits: false,
    overflowPx,
    alternative: `Composition needs ${last.height.toFixed(1)} px at staff space ${last.staffSpace} px; allocate at least that height or scroll vertically.${last.headerClearance < 0 ? " Header clearance also requires a wider shared inset." : ""} Non-uniform scaling is prohibited.`,
  };
}

/** Default projection for static sheets; clocked stages pass MOCK_LOOP_PROJECTION. */
export { EVALUATION_PROJECTION, createTemporalProjection };
export type { Box };
export { previewLaps };

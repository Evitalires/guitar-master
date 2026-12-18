/**
 * Evaluation-only prototype B: deterministic Bravura/SMuFL outline engraver.
 *
 * This is NOT production code. It exists to test whether a custom uniform-scale
 * SVG engraver using real Bravura glyph outlines and anchors can replace the
 * existing ellipse/font renderer. Do not import from src/.
 */
import type {
  RhythmChart,
  RhythmChartEvent,
} from "../../src/renderer/rhythm-chart";
import { techniqueRanges } from "../../src/ui/components/engraving";
import {
  lyricRows,
  secondaryBeams,
  writtenStep,
} from "../../src/ui/components/staff";
import { BRAVURA_METRICS } from "./engraving-assets/bravura-metrics";
import { BravuraFont } from "./engraving-assets/bravura_glyphs";

interface GlyphInfo {
  readonly x_min: number;
  readonly x_max: number;
  readonly y_min: number;
  readonly y_max: number;
  readonly ha: number;
  readonly o: string;
}

interface GlyphBox {
  readonly bBoxNE: readonly [number, number];
  readonly bBoxSW: readonly [number, number];
}

type AnchorMap = Record<string, readonly [number, number]>;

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

const G = 10; // staff space (design px); uniform scale factor is applied by the browser
const HALF = G / 2;
const BEAT_W = 92;
const MUSIC_START = 96;
const END_PAD = 26;
const PAD = 8;
const STEM_LEN = 3.5 * G;
const BEAM_T = 0.5 * G;
const LINE_W = 0.13 * G;
const HEAD_W_STAFF = 1.18;
const HEAD_W = HEAD_W_STAFF * G;
const STAFF_BOTTOM = 4 * G;
const MIDDLE_Y = 2 * G;
const PATH_UNITS_PER_SPACE = 360;

const XML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
};
function esc(value: string): string {
  return value.replace(/[&<>"]/g, (ch) => XML_ESCAPES[ch] ?? ch);
}

function box(name: string): {
  swx: number;
  swy: number;
  nex: number;
  ney: number;
  w: number;
  h: number;
} {
  const b = BOXES[name];
  if (!b) throw new Error(`Missing Bravura bbox: ${name}`);
  const [nex, ney] = b.bBoxNE;
  const [swx, swy] = b.bBoxSW;
  return { swx, swy, nex, ney, w: nex - swx, h: ney - swy };
}

function anchor(name: string, key: string): readonly [number, number] {
  const value = ANCHORS[name]?.[key];
  if (!value) throw new Error(`Missing Bravura anchor ${name}.${key}`);
  return value;
}

function glyphPath(
  name: string,
  originX: number,
  originY: number,
  space: number,
): string {
  const glyph = GLYPHS[name];
  if (!glyph) throw new Error(`Missing Bravura glyph: ${name}`);
  const scale = space / PATH_UNITS_PER_SPACE;
  const parts = glyph.o.split(" ");
  let index = 0;
  let d = "";
  const X = (token: string | undefined): string => {
    const value = Number(token);
    return (originX + value * scale).toFixed(2);
  };
  const Y = (token: string | undefined): string => {
    const value = Number(token);
    return (originY - value * scale).toFixed(2);
  };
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
    }
  }
  return d.trim();
}

function valueToDuration(value: number): string {
  if (value === 1) return "1";
  if (value === 2) return "2";
  if (value === 4) return "4";
  if (value === 8) return "8";
  return "16";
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
  beamId?: string;
  stemEndY: number;
}

interface AccidentalLayout {
  readonly eventId: string;
  readonly beat: number;
  readonly left: number;
  readonly glyph: string;
  readonly originX: number;
  readonly originY: number;
}

export interface PrototypeBResult {
  readonly element: HTMLDivElement;
  readonly width: number;
  readonly height: number;
  readonly metrics: Record<string, number | string>;
}

export function renderBravuraPrototype(chart: RhythmChart): PrototypeBResult {
  const startTime = performance.now();
  const width = MUSIC_START + chart.loopBeats * BEAT_W + END_PAD;
  const yStep = (written: number): number =>
    STAFF_BOTTOM - (written - 30) * HALF;
  const xBeat = (beat: number): number => MUSIC_START + beat * BEAT_W;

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
  const trackBox = (
    name: string,
    originX: number,
    originY: number,
    space: number,
    track = true,
  ): void => {
    if (!track) return;
    const b = box(name);
    trackY(originY - b.ney * space, originY - b.swy * space);
    trackX(originX + b.nex * space);
  };
  const glyph = (
    name: string,
    originX: number,
    originY: number,
    space: number,
    className: string,
    attrs = "",
    track = true,
  ): string => {
    trackBox(name, originX, originY, space, track);
    return `<path class="${className}" d="${glyphPath(name, originX, originY, space)}"${attrs ? ` ${attrs}` : ""} />`;
  };

  const staffLayer: string[] = [];
  const ledgerLayer: string[] = [];
  const stemLayer: string[] = [];
  const beamLayer: string[] = [];
  const glyphLayer: string[] = [];
  const tieLayer: string[] = [];
  const annotationLayer: string[] = [];

  // Staff lines.
  for (let line = 0; line <= 4; line += 1) {
    const y = line * G;
    staffLayer.push(
      `<line class="b-staff-line" x1="8" y1="${y}" x2="${width - 8}" y2="${y}" stroke-width="${LINE_W.toFixed(2)}" />`,
    );
  }

  // Clef and time signature (excluded from annotation bounds; x-separated from notes/annotations).
  staffLayer.push(glyph("gClef", 12, yStep(32), G, "b-clef", "", false));
  const timeX = 54;
  for (const [digit, rowY] of [
    [chart.timeSignature[0], yStep(36)],
    [chart.timeSignature[1], yStep(32)],
  ] as const) {
    const name = `timeSig${digit}`;
    const b = box(name);
    const originX = timeX - ((b.swx + b.nex) / 2) * G;
    staffLayer.push(glyph(name, originX, rowY, G, "b-timesig", "", false));
  }

  // Pre-compute beam directions: average written step >= middle line -> stems down.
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
            (sum, e) => sum + writtenStep(e.step ?? 30, "guitar"),
            0,
          ) / pitched.length
        : 34;
    beamDirection.set(id, avg >= 34);
  }

  // Group events by onset.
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

  // Heads already placed at an onset, for second/seconds collision resolution.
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
            sum + (e.step === undefined ? 34 : writtenStep(e.step, "guitar")),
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
        .map((e) => writtenStep(e.step ?? 30, "guitar"));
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
        const written = pitched ? writtenStep(event.step ?? 30, "guitar") : 34;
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

      // Sort heads ascending for drawing order (stable, doesn't affect layout).
      heads.sort((a, b) => a.y - b.y);
      const stem =
        groupEvents.some((e) => e.value !== 1 && e.kind !== "rest") &&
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
          : heads[0]?.event.value === 2
            ? down
              ? "stemDownNW"
              : "stemUpSE"
            : down
              ? "stemDownNW"
              : "stemUpSE";
      const glyphForAnchor =
        heads[0]?.kind === "mute" ? "noteheadXBlack" : "noteheadBlack";
      const a = anchor(glyphForAnchor, anchorName);
      const stemWidth = 0.12 * G;
      const stemX = down
        ? columnKey - HEAD_W / 2 + a[0] * G + stemWidth / 2
        : columnKey - HEAD_W / 2 + a[0] * G - stemWidth / 2;
      // Stem anchor y from the stem column's extreme head (lowest for up, highest for down).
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

    // Accidentals placement (columns) based on head left positions.
    for (const item of onsetAccidents) {
      const b = box(item.glyph);
      const w = b.w * G;
      const originX = item.left - 0.25 * G - w - item.column * 1.15 * G;
      trackBox(item.glyph, originX, item.head.y, G);
      accidentals.push({
        eventId: item.eventId,
        beat,
        left: originX + b.swx * G,
        glyph: item.glyph,
        originX,
        originY: item.head.y,
      });
      accLeftByBeat.set(
        beat,
        Math.min(
          accLeftByBeat.get(beat) ?? Number.POSITIVE_INFINITY,
          originX + b.swx * G,
        ),
      );
    }

    // Primary strum arrow from the highest voice/chord at the onset.
    const primaryEvent = ordered[0]?.[0];
    if (primaryEvent?.strum) {
      strums.push({
        beat,
        strum: primaryEvent.strum,
        accent: Boolean(primaryEvent.accent),
      });
    }

    // Mark beam ids per event; direction consistency is enforced in beam pass.
  }

  // Draw stems, flags, beams and tie anchors.
  for (const group of groups) {
    if (!group.stem) continue;
    const first = group.events[0];
    const value = first?.value ?? 4;
    const stemStartX = group.stemX;
    for (const head of group.heads) {
      if (
        head.kind === "note" ||
        head.kind === "mute" ||
        head.kind === "ghost"
      ) {
        // Head shapes
        if (head.kind === "mute") {
          glyphLayer.push(
            glyph(
              "noteheadXBlack",
              head.x - (1.16 * G) / 2,
              head.y,
              G,
              "b-head b-head-x",
              `data-event-id="${esc(head.event.id)}" data-part="head"`,
            ),
          );
        } else {
          const name =
            head.event.value === 1
              ? "noteheadWhole"
              : head.event.value === 2
                ? "noteheadHalf"
                : "noteheadBlack";
          const b = box(name);
          const originX = head.x - ((b.swx + b.nex) / 2) * G;
          const cls =
            head.kind === "ghost"
              ? "b-head b-ghost-head"
              : head.event.value <= 2
                ? "b-head b-head-open"
                : "b-head";
          glyphLayer.push(
            glyph(
              name,
              originX,
              head.y,
              G,
              cls,
              `data-event-id="${esc(head.event.id)}" data-part="head"`,
            ),
          );
        }
        // Ledgers
        if (head.event.step !== undefined && head.kind === "note") {
          const written = head.step;
          if (written < 30) {
            for (let l = 28; l >= written; l -= 2) {
              const y = yStep(l);
              ledgerLayer.push(
                `<line class="b-ledger" x1="${(head.x - 0.95 * G).toFixed(2)}" x2="${(head.x + 0.95 * G).toFixed(2)}" y1="${y}" y2="${y}" stroke-width="${LINE_W.toFixed(2)}" />`,
              );
            }
          } else if (written > 38) {
            for (let l = 40; l <= written; l += 2) {
              const y = yStep(l);
              ledgerLayer.push(
                `<line class="b-ledger" x1="${(head.x - 0.95 * G).toFixed(2)}" x2="${(head.x + 0.95 * G).toFixed(2)}" y1="${y}" y2="${y}" stroke-width="${LINE_W.toFixed(2)}" />`,
              );
            }
          }
        }
        // Ghost parentheses
        if (head.kind === "ghost") {
          const py = head.y + 4;
          glyphLayer.push(
            `<text class="b-ghost-paren" x="${(head.x - 0.95 * G).toFixed(2)}" y="${py}" text-anchor="middle">(</text>`,
            `<text class="b-ghost-paren" x="${(head.x + 0.95 * G).toFixed(2)}" y="${py}" text-anchor="middle">)</text>`,
          );
          trackY(head.y - 0.9 * G, head.y + 0.8 * G);
        }
        // Dots
        if (head.event.dotted) {
          const dotCenterY = head.y - (head.step % 2 === 0 ? HALF : 0);
          const dotX = head.x + HEAD_W / 2 + 0.25 * G;
          glyphLayer.push(
            glyph(
              "augmentationDot",
              dotX,
              dotCenterY,
              G,
              "b-dot",
              `data-event-id="${esc(head.event.id)}"`,
            ),
          );
        }
      }
    }

    // One stem line per group.
    if (group.beamId) {
      // Beamed stems are drawn to their computed beam; handled in beam pass below.
    } else {
      stemLayer.push(
        `<line class="b-stem" x1="${stemStartX.toFixed(2)}" y1="${group.stemStartY.toFixed(2)}" x2="${stemStartX.toFixed(2)}" y2="${group.tipY.toFixed(2)}" stroke-width="${(0.12 * G).toFixed(2)}" data-group="${esc(group.id)}" />`,
      );
      trackY(
        Math.min(group.stemStartY, group.tipY),
        Math.max(group.stemStartY, group.tipY),
      );
      // Flags on unbeamed notes.
      if (value >= 8) {
        const flagName = `${value >= 16 ? "flag16th" : "flag8th"}${group.down ? "Down" : "Up"}`;
        const flagAnchor = anchor(
          flagName,
          group.down ? "stemDownSW" : "stemUpNW",
        );
        const originX = stemStartX - flagAnchor[0] * G;
        const originY = group.tipY + flagAnchor[1] * G;
        stemLayer.push(
          glyph(
            flagName,
            originX,
            originY,
            G,
            "b-flag",
            `data-group="${esc(group.id)}"`,
          ),
        );
      }
    }

    // Accidentals are drawn in a separate pass below; tuple/dots handled elsewhere.
  }

  // Rest glyphs.
  for (const event of restEvents) {
    const beat = event.beat;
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
      glyphName = "rest16th";
      originY = MIDDLE_Y;
    }
    const b = box(glyphName);
    const centerX = xBeat(beat);
    const originX = centerX - ((b.swx + b.nex) / 2) * G;
    glyphLayer.push(
      glyph(
        glyphName,
        originX,
        originY,
        G,
        "b-rest",
        `data-event-id="${esc(event.id)}" data-part="rest"`,
      ),
    );
    if (event.dotted) {
      const dotX = centerX + (b.w * G) / 2 + 0.25 * G;
      glyphLayer.push(
        glyph(
          "augmentationDot",
          dotX,
          MIDDLE_Y - HALF,
          G,
          "b-dot",
          `data-event-id="${esc(event.id)}"`,
        ),
      );
    }
  }

  // Accidentals layer.
  for (const acc of accidentals) {
    glyphLayer.push(
      glyph(
        acc.glyph,
        acc.originX,
        acc.originY,
        G,
        "b-accidental",
        `data-event-id="${esc(acc.eventId)}" data-part="accidental"`,
      ),
    );
  }

  // Beams: compute common beam Y per beam id, draw stems and beam rectangles.
  const beamInfo = new Map<
    string,
    { down: boolean; x1: number; x2: number; y: number }
  >();
  for (const [beamId, list] of beamGroups) {
    const sorted = [...list].sort((a, b) => a.beat - b.beat);
    const layouts = sorted
      .map((event) => groupByEventId.get(event.id))
      .filter((group): group is GroupLayout => Boolean(group));
    if (layouts.length < 2) continue;
    const down = beamDirection.get(beamId) ?? layouts[0]?.down ?? false;
    const topYs = layouts.map((group) =>
      Math.min(...group.heads.map((h) => h.y)),
    );
    const bottomYs = layouts.map((group) =>
      Math.max(...group.heads.map((h) => h.y)),
    );
    const beamY = down
      ? Math.max(...bottomYs) + STEM_LEN
      : Math.min(...topYs) - STEM_LEN;
    const xs = layouts.map((group) => group.stemX);
    const x1 = Math.min(...xs);
    const x2 = Math.max(...xs);

    for (const group of layouts) {
      group.stemEndY = beamY;
      stemLayer.push(
        `<line class="b-stem" x1="${group.stemX.toFixed(2)}" y1="${group.stemStartY.toFixed(2)}" x2="${group.stemX.toFixed(2)}" y2="${beamY.toFixed(2)}" stroke-width="${(0.12 * G).toFixed(2)}" data-group="${esc(group.id)}" />`,
      );
      trackY(
        Math.min(group.stemStartY, beamY),
        Math.max(group.stemStartY, beamY),
      );
    }
    beamLayer.push(
      `<rect class="b-beam" x="${x1.toFixed(2)}" y="${(beamY - BEAM_T / 2).toFixed(2)}" width="${(x2 - x1).toFixed(2)}" height="${BEAM_T.toFixed(2)}" />`,
    );
    trackY(beamY - BEAM_T / 2, beamY + BEAM_T / 2);
    // Secondary beams for sixteenths.
    const segments = secondaryBeams(sorted, (beat) => {
      const event = sorted.find((e) => e.beat === beat);
      const group = event ? groupByEventId.get(event.id) : undefined;
      return group?.stemX ?? xBeat(beat);
    });
    for (const segment of segments) {
      const sy = beamY + (down ? -0.75 * G : 0.75 * G);
      beamLayer.push(
        `<rect class="b-beam" x="${segment.x1.toFixed(2)}" y="${(sy - BEAM_T / 2).toFixed(2)}" width="${(segment.x2 - segment.x1).toFixed(2)}" height="${BEAM_T.toFixed(2)}" />`,
      );
      trackY(sy - BEAM_T / 2, sy + BEAM_T / 2);
    }
    beamInfo.set(beamId, { down, x1, x2, y: beamY });
  }

  // Ties.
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
      `<path class="b-tie" d="M ${x1.toFixed(2)} ${y.toFixed(2)} Q ${mid.toFixed(2)} ${controlY.toFixed(2)} ${x2.toFixed(2)} ${y.toFixed(2)}" fill="none" stroke-width="${(0.14 * G).toFixed(2)}" stroke-linecap="round" />`,
    );
    const apex = (y + controlY) / 2;
    trackY(Math.min(y, apex) - 1, Math.max(y, apex) + 1);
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
  for (const x of barXs) {
    staffLayer.push(
      `<line class="b-barline" x1="${x.toFixed(2)}" y1="${-0.4 * G}" x2="${x.toFixed(2)}" y2="${STAFF_BOTTOM + 0.4 * G}" stroke-width="${(0.14 * G).toFixed(2)}" />`,
    );
  }

  // Annotation vertical layout.
  let cursorTop = coreMinY;
  const accentByBeat = new Map<number, RhythmChartEvent>();
  for (const event of chart.events) {
    if (!event.accent || event.step === undefined) continue;
    const key = Math.round(event.beat * 1e6) / 1e6;
    if (!accentByBeat.has(key)) accentByBeat.set(key, event);
  }
  const accents = [...accentByBeat.values()];
  if (accents.length > 0) {
    const accentBaseline = cursorTop - 8;
    for (const event of accents) {
      annotationLayer.push(
        `<text class="b-accent" x="${xBeat(event.beat).toFixed(2)}" y="${accentBaseline.toFixed(2)}" text-anchor="middle" data-annotation="accent">&#62;</text>`,
      );
    }
    cursorTop = accentBaseline - 12;
  }

  // Tuplet groups.
  const tuplets = new Map<string, RhythmChartEvent[]>();
  for (const event of chart.events) {
    if (!event.tuplet) continue;
    const list = tuplets.get(event.tuplet) ?? [];
    list.push(event);
    tuplets.set(event.tuplet, list);
  }
  let tupletCount = 0;
  for (const [, list] of tuplets) {
    const sorted = [...list].sort((a, b) => a.beat - b.beat);
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    if (!first || !last) continue;
    tupletCount += 1;
    const firstGroup = groupByEventId.get(first.id);
    const lastGroup = groupByEventId.get(last.id);
    const x1 = firstGroup?.stemX ?? xBeat(first.beat);
    const x2 = lastGroup?.stemX ?? xBeat(last.beat);
    const beamed = sorted.every((e) => e.beam && e.beam === first.beam);
    const small = 0.55 * G;
    const b = box("timeSig3");
    const centerX = (x1 + x2) / 2;
    const digitCenterY = cursorTop - 3 - (b.h * small) / 2;
    const originX = centerX - ((b.swx + b.nex) / 2) * small;
    annotationLayer.push(
      glyph(
        "timeSig3",
        originX,
        digitCenterY + ((b.ney + b.swy) / 2) * small,
        small,
        "b-tuplet-number",
        `data-annotation="tuplet"`,
        false,
      ),
    );
    if (!beamed) {
      const bracketY = digitCenterY + (b.h * small) / 2 + 2;
      annotationLayer.push(
        `<path class="b-tuplet-bracket" d="M ${x1.toFixed(2)} ${(bracketY + 4).toFixed(2)} v -4 H ${x2.toFixed(2)} v 4" fill="none" stroke-width="1.1" />`,
      );
    }
    cursorTop = digitCenterY - (b.h * small) / 2 - 2;
  }

  // Technique labels above staff.
  const ranges = techniqueRanges(chart.events);
  if (ranges.length > 0) {
    const baseline = cursorTop - 2;
    for (const range of ranges) {
      const x =
        range.kind === "link"
          ? (xBeat(range.start) + xBeat(range.end)) / 2
          : xBeat(range.start);
      annotationLayer.push(
        `<text class="b-tech" x="${x.toFixed(2)}" y="${baseline.toFixed(2)}" text-anchor="middle" data-annotation="technique">${esc(range.label)}</text>`,
      );
    }
    cursorTop = baseline - 11;
  }

  // Header: measure numbers + chord names.
  const headerBaseline = cursorTop - 4;
  for (let bar = 0; bar < chart.bars; bar += 1) {
    const beat = chart.pickup + bar * chart.beatsPerBar;
    const label = (chart.firstBar ?? 0) + bar + 1;
    annotationLayer.push(
      `<text class="b-measure" x="${(xBeat(beat) + 4).toFixed(2)}" y="${headerBaseline.toFixed(2)}" data-annotation="measure">${label}</text>`,
    );
  }
  for (const chord of chart.chords) {
    const x = xBeat(
      chart.pickup + chord.bar * chart.beatsPerBar + chart.beatsPerBar / 2,
    );
    annotationLayer.push(
      `<text class="b-chord" x="${x.toFixed(2)}" y="${headerBaseline.toFixed(2)}" text-anchor="middle" data-annotation="chord">${esc(chord.name)}</text>`,
    );
  }
  let annotationTop = headerBaseline - 13;

  // Bottom rows.
  let bottomBaseline = coreMaxY + 14;
  if (chart.counts.length > 0) {
    for (const token of chart.counts) {
      annotationLayer.push(
        `<text class="b-count" x="${xBeat(token.beat).toFixed(2)}" y="${bottomBaseline.toFixed(2)}" text-anchor="middle" data-annotation="count">${esc(token.text)}</text>`,
      );
    }
    bottomBaseline += 18;
  }
  if (strums.length > 0) {
    for (const strum of strums) {
      const symbol =
        strum.strum === "up"
          ? "\u2191"
          : strum.strum === "mute"
            ? "X"
            : strum.strum === "ghost"
              ? "\u2193"
              : "\u2193";
      const x = xBeat(strum.beat);
      if (strum.strum === "ghost") {
        annotationLayer.push(
          `<rect class="b-ghost-box" x="${(x - 8).toFixed(2)}" y="${(bottomBaseline - 11).toFixed(2)}" width="16" height="15" rx="3" fill="none" stroke-width="1" stroke-dasharray="2 2" />`,
        );
      }
      annotationLayer.push(
        `<text class="b-strum${strum.accent ? " b-strum-accent" : ""}" x="${x.toFixed(2)}" y="${bottomBaseline.toFixed(2)}" text-anchor="middle" data-annotation="strum">${symbol}</text>`,
      );
    }
    bottomBaseline += 16;
  }
  const lyrics = lyricRows(chart.events, BEAT_W);
  if (lyrics.length > 0) {
    let maxRow = 0;
    for (const label of lyrics) {
      maxRow = Math.max(maxRow, label.row);
      annotationLayer.push(
        `<text class="b-lyric" x="${xBeat(label.beat).toFixed(2)}" y="${(bottomBaseline + label.row * 14).toFixed(2)}" text-anchor="middle" data-annotation="lyric">${esc(label.text)}</text>`,
      );
    }
    bottomBaseline += maxRow * 14 + 14;
  } else {
    bottomBaseline += 0;
  }

  annotationTop = Math.min(annotationTop, coreMinY);
  const viewTop = annotationTop - PAD;
  const viewBottom = Math.max(bottomBaseline, coreMaxY + 8) + PAD;
  const height = viewBottom - viewTop;
  const minScale = 6 / G;
  const minWidth = Math.round(width * minScale);

  const markup = `
    <div class="eval-sheet b-scroll" data-prototype="B">
      <svg
        class="b-svg"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 ${viewTop.toFixed(2)} ${width.toFixed(2)} ${height.toFixed(2)}"
        width="${width.toFixed(2)}"
        height="${height.toFixed(2)}"
        preserveAspectRatio="xMinYMin meet"
        style="max-width:${width.toFixed(2)}px;min-width:${minWidth}px"
        role="img"
        aria-label="${esc(chart.title)} — Bravura prototype"
        data-design-width="${width.toFixed(2)}"
        data-design-height="${height.toFixed(2)}"
        data-staff-gap="${G}"
        data-view-top="${viewTop.toFixed(2)}"
      >
        <title>${esc(chart.title)}</title>
        <g data-layer="staff">${staffLayer.join("")}</g>
        <g data-layer="ledgers">${ledgerLayer.join("")}</g>
        <g data-layer="stems">${stemLayer.join("")}</g>
        <g data-layer="beams">${beamLayer.join("")}</g>
        <g data-layer="glyphs">${glyphLayer.join("")}</g>
        <g data-layer="ties">${tieLayer.join("")}</g>
        <g data-layer="annotations">${annotationLayer.join("")}</g>
      </svg>
    </div>
  `;

  const element = document.createElement("div");
  element.className = "eval-proto eval-proto-b";
  element.innerHTML = markup;
  const elapsed = performance.now() - startTime;
  const svg = element.querySelector("svg");
  const metrics: Record<string, number | string> = {
    designWidth: width,
    designHeight: height,
    viewTop,
    staffGap: G,
    noteCount: chart.events.filter((e) => e.kind === "note").length,
    restCount: restEvents.length,
    accidentalCount: accidentals.length,
    beamCount: beamInfo.size,
    groupCount: groups.length,
    renderMs: Number(elapsed.toFixed(2)),
    svgNodeCount: svg ? svg.querySelectorAll("*").length : 0,
  };
  return { element, width, height, metrics };
}

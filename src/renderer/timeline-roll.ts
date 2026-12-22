import { degreeColor, fretPositionColor } from "../engine/theory";
import type { ColorMode, EventHitStatus, TimelineEvent } from "../engine/types";
import { PALETTE } from "./palette";

export interface PassHistoryEntry {
  readonly events: readonly TimelineEvent[];
  readonly results: readonly EventHitStatus[];
  readonly gapSlots: number;
}

export interface TimelineRollState {
  readonly history: readonly PassHistoryEntry[];
  readonly currentEvents: readonly TimelineEvent[];
  readonly currentResults: readonly EventHitStatus[];
  readonly currentGapSlots: number;
  readonly pendingEvents: readonly TimelineEvent[] | null;
  readonly pendingGapSlots: number;
  readonly currentBeat: number;
  readonly colorMode: ColorMode;
  readonly theme: "dark" | "light";
  cameraX: number | null;
  /** Scales bar width and spacing together. Defaults to 1. */
  readonly barScale?: number;
}

interface RollBlock {
  readonly events: readonly TimelineEvent[];
  readonly results: readonly EventHitStatus[] | null;
  readonly gapSlots: number;
  readonly offsets: number[];
  readonly lengthPx: number;
  startPx: number;
}

function computeRollLayout(
  width: number,
  state: TimelineRollState,
): { blocks: RollBlock[]; slot: number; currentBlockIndex: number } {
  const slot = Math.max(6, Math.min(12, width / 50)) * (state.barScale ?? 1);
  const blocks: RollBlock[] = [];

  const makeBlock = (
    events: readonly TimelineEvent[],
    results: readonly EventHitStatus[] | null,
    gapSlots: number,
  ): RollBlock => {
    const offsets: number[] = [];
    let acc = 0;
    for (const ev of events) {
      offsets.push(acc);
      acc += (ev.kind === "chord" ? 2 : 1) * slot;
    }
    return { events, results, gapSlots, offsets, lengthPx: acc, startPx: 0 };
  };

  for (const h of state.history) {
    blocks.push(makeBlock(h.events, h.results, h.gapSlots));
  }
  const currentBlockIndex = blocks.length;
  blocks.push(
    makeBlock(state.currentEvents, state.currentResults, state.currentGapSlots),
  );
  if (state.pendingEvents && state.pendingEvents.length > 0) {
    blocks.push(makeBlock(state.pendingEvents, null, state.pendingGapSlots));
  }

  let cursor = 0;
  for (const b of blocks) {
    cursor += b.gapSlots * slot;
    b.startPx = cursor;
    cursor += b.lengthPx;
  }

  return { blocks, slot, currentBlockIndex };
}

/** Renders the scrubbable timeline roll onto a 46px-tall Canvas 2D. */
export function renderTimelineRoll(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: TimelineRollState,
): void {
  const isDark = state.theme === "dark";
  const panelBg = isDark ? PALETTE.bgSurface : "#ffffff";
  const strokeInk = isDark ? PALETTE.textPrimary : "#1b1e27";

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = panelBg;
  ctx.fillRect(0, 0, width, height);

  const layout = computeRollLayout(width, state);
  const currentBlock = layout.blocks[layout.currentBlockIndex];
  if (!currentBlock || currentBlock.events.length === 0) {
    return;
  }

  let curIdx = -1;
  currentBlock.events.forEach((ev, idx) => {
    if (ev.beat <= state.currentBeat + 0.001) {
      curIdx = idx;
    }
  });
  const clampedCur = Math.max(0, curIdx);
  const targetCam =
    currentBlock.startPx + (currentBlock.offsets[clampedCur] ?? 0);

  if (state.cameraX === null) {
    state.cameraX = targetCam;
  } else {
    state.cameraX += (targetCam - state.cameraX) * 0.25;
  }
  const cam = state.cameraX;

  const drawBar = (
    block: RollBlock,
    idx: number,
    res: readonly EventHitStatus[] | null,
    alpha: number,
  ) => {
    const ev = block.events[idx];
    if (!ev) return;
    const x = width / 2 + (block.startPx + (block.offsets[idx] ?? 0)) - cam;
    const bw =
      (ev.kind === "chord" ? 2 : 1) * layout.slot - 2 * (state.barScale ?? 1);
    if (x + bw < -4 || x > width + 4) return;

    const status = res ? (res[idx] ?? 0) : 0;
    const color =
      status === 1
        ? PALETTE.colorSecondary
        : status === 2
          ? PALETTE.colorDanger
          : ev.kind === "chord"
            ? ev.colorHex
            : state.colorMode === "deg"
              ? degreeColor(ev.degree)
              : fretPositionColor(ev.fret);

    const frac = ev.kind === "chord" ? 1 : (6 - ev.row) / 6;
    const bh = Math.max(3, frac * (height - 8));

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, height - 4 - bh, Math.max(1, bw), bh, 1.5);
    ctx.fill();
    ctx.restore();
  };

  layout.blocks.forEach((block, bi) => {
    if (bi < layout.currentBlockIndex) {
      block.events.forEach((_, k) => drawBar(block, k, block.results, 0.45));
    } else if (bi === layout.currentBlockIndex) {
      block.events.forEach((_, k) => {
        const op = k === curIdx ? 1 : k < curIdx ? 0.75 : 0.6;
        drawBar(block, k, block.results, op);
      });
    } else {
      block.events.forEach((_, k) => drawBar(block, k, null, 0.35));
    }
  });

  if (curIdx >= 0) {
    const curEv = currentBlock.events[curIdx];
    const x =
      width / 2 +
      (currentBlock.startPx + (currentBlock.offsets[curIdx] ?? 0)) -
      cam -
      1;
    const bw = (curEv?.kind === "chord" ? 2 : 1) * layout.slot;
    ctx.strokeStyle = strokeInk;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, 1, bw, height - 2, 2);
    ctx.stroke();
  }
}

/** Resolves a pointer X coordinate on the timeline roll to a beat to seek to. */
export function seekBeatFromRollX(
  pointerX: number,
  width: number,
  state: TimelineRollState,
): number | null {
  const layout = computeRollLayout(width, state);
  const currentBlock = layout.blocks[layout.currentBlockIndex];
  if (!currentBlock) return null;

  const cam = state.cameraX ?? 0;
  const worldX = cam + (pointerX - width / 2);
  const localOffset = worldX - currentBlock.startPx;

  for (let i = 0; i < currentBlock.events.length; i++) {
    const ev = currentBlock.events[i];
    const start = currentBlock.offsets[i] ?? 0;
    const span = (ev?.kind === "chord" ? 2 : 1) * layout.slot;
    if (localOffset >= start && localOffset < start + span) {
      return ev?.beat ?? null;
    }
  }
  return null;
}

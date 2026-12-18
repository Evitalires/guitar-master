import { degreeColor, fretPositionColor } from "../engine/theory";
import type {
  ColorMode,
  EventHitStatus,
  LabelMode,
  TimelineEvent,
} from "../engine/types";
import { PALETTE } from "./palette";

export const HIGHWAY_WIDTH = 960;
export const HIGHWAY_HEIGHT = 250;
export const HIT_X = 230;
export const PIXELS_PER_BEAT = 96;

const STRING_Y = [36, 69, 105, 144, 186, 231] as const;
const STRING_NAMES = ["e", "B", "G", "D", "A", "E"] as const;
const PERSPECTIVE_CENTER_X = 480;

export interface HighwayRenderState {
  readonly events: readonly TimelineEvent[];
  readonly results: readonly EventHitStatus[];
  readonly totalBeats: number;
  readonly currentBeat: number;
  readonly loop: boolean;
  readonly loopStart?: number;
  readonly loopEnd?: number;
  readonly beatsPerBar?: number;
  readonly pickup?: number;
  readonly labelMode: LabelMode;
  readonly colorMode: ColorMode;
  readonly feedback: {
    readonly text: string;
    readonly offsetLabel: string;
    readonly tone: "perfect" | "early" | "late" | "miss";
    readonly createdAtMs: number;
  } | null;
  readonly theme: "dark" | "light";
}

function stringY(row: number): number {
  const clamped = Math.max(0, Math.min(5, row));
  const idx = Math.min(4, Math.floor(clamped));
  const frac = clamped - idx;
  const y0 = STRING_Y[idx] ?? 36;
  const y1 = STRING_Y[idx + 1] ?? 231;
  return y0 + (y1 - y0) * frac;
}

function perspectiveScale(y: number): number {
  return (y + 1000) / 1130;
}

function projectX(x: number, y: number): number {
  return (
    PERSPECTIVE_CENTER_X + (x - PERSPECTIVE_CENTER_X) * perspectiveScale(y)
  );
}

function noteLabel(
  event: Extract<TimelineEvent, { kind: "note" }>,
  mode: LabelMode,
): string {
  switch (mode) {
    case "fret":
      return String(event.fret);
    case "letter":
      return event.noteName;
    case "int":
      return event.intervalLabel;
    case "sol":
      return event.solfege;
    case "none":
      return "";
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/** Renders a single 60fps frame of the scrolling guitar highway onto Canvas 2D. */
export function renderHighwayFrame(
  ctx: CanvasRenderingContext2D,
  state: HighwayRenderState,
  nowMs: number,
): void {
  const isDark = state.theme === "dark";
  const panelBg = isDark ? PALETTE.bgSurface : "#ffffff";
  const stringColor = isDark ? "#7d8494" : "#8a8f9c";
  const muteColor = isDark ? PALETTE.textMuted : "#6b7280";
  const inkColor = isDark ? PALETTE.textPrimary : "#1b1e27";

  ctx.clearRect(0, 0, HIGHWAY_WIDTH, HIGHWAY_HEIGHT);
  ctx.fillStyle = panelBg;
  ctx.fillRect(0, 0, HIGHWAY_WIDTH, HIGHWAY_HEIGHT);

  // 1. Six guitar strings
  for (let r = 0; r < 6; r++) {
    const y = stringY(r);
    ctx.strokeStyle = stringColor;
    ctx.lineWidth = 1.2 + r * 0.5;
    ctx.beginPath();
    ctx.moveTo(30, y);
    ctx.lineTo(HIGHWAY_WIDTH, y);
    ctx.stroke();
  }

  // 2. Measure bar lines
  const bar = state.beatsPerBar ?? 4;
  const pickup = state.pickup ?? 0;
  const startMeasure = Math.floor((state.currentBeat - pickup) / bar) - 1;
  ctx.save();
  ctx.strokeStyle = PALETTE.colorSecondary;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const beat = pickup + (startMeasure + i) * bar;
    const x = HIT_X + (beat - state.currentBeat) * PIXELS_PER_BEAT;
    if (x < -40 || x > HIGHWAY_WIDTH + 40) continue;
    ctx.beginPath();
    ctx.moveTo(projectX(x, 6), 6);
    ctx.lineTo(projectX(x, 244), 244);
    ctx.stroke();
  }
  ctx.restore();

  // 3. Chord blocks & Note pills (current pass + wrapped loop pass)
  const start = state.loopStart ?? 0;
  const end = state.loopEnd ?? state.totalBeats;
  const offsets = state.loop && end > start ? [0, end - start] : [0];
  for (const off of offsets) {
    state.events.forEach((ev, idx) => {
      if (ev.beat < start || ev.beat >= end) return;
      const x = HIT_X + (ev.beat + off - state.currentBeat) * PIXELS_PER_BEAT;
      const w = ev.duration * PIXELS_PER_BEAT;
      if (x + w < -20 || x - 45 > HIGHWAY_WIDTH + 20) return;

      const status: EventHitStatus = off === 0 ? (state.results[idx] ?? 0) : 0;

      if (ev.kind === "chord") {
        const xa = x - 12;
        const xb = x - 12 + w - 6;
        const tl = projectX(xa, 8);
        const tr = projectX(xb, 8);
        const br = projectX(xb, 242);
        const bl = projectX(xa, 242);

        ctx.save();
        ctx.globalAlpha = status === 2 ? 0.4 : 1;
        ctx.beginPath();
        ctx.moveTo(tl, 8);
        ctx.lineTo(tr, 8);
        ctx.lineTo(br, 242);
        ctx.lineTo(bl, 242);
        ctx.closePath();
        ctx.fillStyle = status === 2 ? PALETTE.colorDanger : ev.colorHex;
        ctx.fill();

        if (status === 1) {
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 4;
          ctx.stroke();
        }

        if (state.labelMode !== "none") {
          ctx.fillStyle = "#ffffff";
          ctx.font = 'italic 800 34px "Segoe UI", system-ui, sans-serif';
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillText(ev.name, projectX(xa, 140) + 14, 136);
        }
        ctx.restore();
      } else {
        const y0 = stringY(ev.row);
        const ps = perspectiveScale(y0);
        const pw = 68 * ps;
        const ph = 30 * ps;
        const px = projectX(x, y0) - pw / 2;
        const py = y0 - ph / 2;

        const baseColor =
          state.colorMode === "deg"
            ? degreeColor(ev.degree)
            : fretPositionColor(ev.fret);

        ctx.save();
        ctx.globalAlpha =
          status === 2
            ? 0.4
            : ev.beat + off < state.currentBeat - 0.5 && status === 0
              ? 0.5
              : 1;

        drawRoundedRect(ctx, px, py, pw, ph, 15 * ps);
        ctx.fillStyle = status === 2 ? PALETTE.colorDanger : baseColor;
        ctx.fill();

        if (status === 1) {
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 3;
          ctx.stroke();
        }

        const label = noteLabel(ev, state.labelMode);
        if (label) {
          ctx.fillStyle = "#ffffff";
          ctx.font = `700 ${Math.round(15 * ps)}px "Segoe UI", system-ui, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(label, px + pw / 2, py + ph / 2 + 1);
        }
        ctx.restore();
      }
    });
  }

  // 4. Parabolic jump arc + bouncing ball
  renderTrailAndBall(ctx, state, inkColor, muteColor);

  // 5. Green Hit-Line
  ctx.strokeStyle = PALETTE.colorSecondary;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(projectX(HIT_X, 6), 6);
  ctx.lineTo(projectX(HIT_X, 244), 244);
  ctx.stroke();

  // 6. Floating timing feedback
  if (state.feedback) {
    const age = nowMs - state.feedback.createdAtMs;
    if (age >= 0 && age < 1400) {
      ctx.save();
      ctx.globalAlpha = 1 - age / 1400;
      const tone = {
        perfect: { background: "#10281d", border: "#4caf75", text: "#8be0a9" },
        early: { background: "#302511", border: "#d99b32", text: "#ffd27c" },
        late: { background: "#2c2118", border: "#d8793c", text: "#ffb27c" },
        miss: { background: "#35191d", border: "#cf5361", text: "#ff9ca5" },
      }[state.feedback.tone];
      const label = `${state.feedback.text} · ${state.feedback.offsetLabel}`;
      ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
      const badgeWidth = ctx.measureText(label).width + 20;
      const badgeHeight = 24;
      const badgeX = HIT_X - badgeWidth / 2;
      const badgeY = Math.max(6, 10 - age / 70);
      drawRoundedRect(ctx, badgeX, badgeY, badgeWidth, badgeHeight, 8);
      ctx.fillStyle = tone.background;
      ctx.fill();
      ctx.strokeStyle = tone.border;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = tone.text;
      ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, HIT_X, badgeY + badgeHeight / 2);
      ctx.restore();
    }
  }

  // 7. Left string-name gutter
  ctx.fillStyle = panelBg;
  ctx.fillRect(0, 0, 30, HIGHWAY_HEIGHT);
  ctx.fillStyle = muteColor;
  ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  STRING_NAMES.forEach((name, r) => {
    ctx.fillText(name, 15, stringY(r));
  });
}

function renderTrailAndBall(
  ctx: CanvasRenderingContext2D,
  state: HighwayRenderState,
  inkColor: string,
  muteColor: string,
): void {
  const start = state.loopStart ?? 0;
  const end = state.loopEnd ?? state.totalBeats;
  const ev =
    start === 0 && end === state.totalBeats
      ? state.events
      : state.events.filter((event) => event.beat >= start && event.beat < end);
  const n = ev.length;
  if (n === 0) return;

  const totalBeats = end - start;
  const getBeat = (k: number): number => {
    const item = ev[((k % n) + n) % n];
    return (item?.beat ?? 0) + Math.floor(k / n) * totalBeats;
  };
  const getCx = (k: number): number => {
    const item = ev[((k % n) + n) % n];
    if (!item) return HIT_X;
    const chordShift =
      item.kind === "chord" ? (item.duration * PIXELS_PER_BEAT) / 2 - 15 : 0;
    return (
      HIT_X + (getBeat(k) - state.currentBeat) * PIXELS_PER_BEAT + chordShift
    );
  };
  const getCy = (k: number): number => {
    const item = ev[((k % n) + n) % n];
    if (!item) return stringY(2.5);
    return item.kind === "chord" ? 125 : stringY(item.row);
  };

  let curIdx = -1;
  for (let k = 0; k < n; k++) {
    if (getBeat(k) <= state.currentBeat + 1e-6) {
      curIdx = k;
    } else {
      break;
    }
  }

  const drawArc = (j: number, progress: number, alpha: number) => {
    if (progress <= 0 || alpha <= 0.01) return;
    const x1 = getCx(j);
    const x2 = getCx(j + 1);
    if (Math.max(x1, x2) < -60 || Math.min(x1, x2) > HIGHWAY_WIDTH + 60) return;

    const y1 = getCy(j);
    const y2 = getCy(j + 1);
    const px1 = projectX(x1, y1);
    const px2 = projectX(x2, y2);
    const apex = Math.min(y1, y2) - 36;
    const cy = 2 * apex - (y1 + y2) / 2;
    const mx = (px1 + px2) / 2;

    ctx.save();
    ctx.strokeStyle = inkColor;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.setLineDash([0.5, 6]);
    ctx.beginPath();
    ctx.moveTo(px1, y1);

    const p = Math.max(0, Math.min(1, progress));
    const ctrlX = (1 - p) * px1 + p * mx;
    const ctrlY = (1 - p) * y1 + p * cy;
    const endX = (1 - p) * (1 - p) * px1 + 2 * p * (1 - p) * mx + p * p * px2;
    const endY = (1 - p) * (1 - p) * y1 + 2 * p * (1 - p) * cy + p * p * y2;
    ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
    ctx.stroke();
    ctx.restore();
  };

  if (curIdx >= 0) {
    const tc = getBeat(curIdx);
    const elapsed = state.currentBeat - tc;
    if (elapsed < 0.5 && (curIdx > 0 || state.loop)) {
      drawArc(curIdx - 1, 1, 0.55 * (1 - elapsed / 0.5));
    }
    if (!state.loop && curIdx === n - 1) return;
    const span = getBeat(curIdx + 1) - tc;
    if (span > 0) {
      const prog = elapsed / span;
      drawArc(curIdx, prog, elapsed < 0.25 ? 0.55 * (elapsed / 0.25) : 0.55);

      const p = Math.max(0, Math.min(1, prog));
      const x1 = getCx(curIdx);
      const x2 = getCx(curIdx + 1);
      const y1 = getCy(curIdx);
      const y2 = getCy(curIdx + 1);
      const px1 = projectX(x1, y1);
      const px2 = projectX(x2, y2);
      const apex = Math.min(y1, y2) - 36;
      const cy = 2 * apex - (y1 + y2) / 2;
      const mx = (px1 + px2) / 2;
      const bx = (1 - p) * (1 - p) * px1 + 2 * p * (1 - p) * mx + p * p * px2;
      const by = (1 - p) * (1 - p) * y1 + 2 * p * (1 - p) * cy + p * p * y2;
      const ps = perspectiveScale(by);

      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = muteColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bx, by, 9 * ps, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
}

/** Hit-tests a logical (0..960, 0..250) canvas coordinate against visible events. */
export function findEventAtCanvasPoint(
  canvasX: number,
  canvasY: number,
  state: Pick<HighwayRenderState, "events" | "currentBeat">,
): number {
  for (let idx = 0; idx < state.events.length; idx++) {
    const ev = state.events[idx];
    if (!ev) continue;
    const x = HIT_X + (ev.beat - state.currentBeat) * PIXELS_PER_BEAT;
    const w = ev.duration * PIXELS_PER_BEAT;

    if (ev.kind === "chord") {
      const xa = projectX(x - 12, canvasY);
      const xb = projectX(x - 12 + w - 6, canvasY);
      if (canvasX >= xa && canvasX <= xb && canvasY >= 8 && canvasY <= 242) {
        return idx;
      }
    } else {
      const y0 = stringY(ev.row);
      const ps = perspectiveScale(y0);
      const pw = 68 * ps;
      const ph = 30 * ps;
      const px = projectX(x, y0) - pw / 2;
      const py = y0 - ph / 2;
      if (
        canvasX >= px &&
        canvasX <= px + pw &&
        canvasY >= py &&
        canvasY <= py + ph
      ) {
        return idx;
      }
    }
  }
  return -1;
}

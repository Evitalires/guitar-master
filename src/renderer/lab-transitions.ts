import type { HighwayCamera } from "./highway-projection";
import {
  type HighwayLabelMode,
  type HighwaySong,
  songAttacks,
} from "./highway-songs";
import type { PlaybackClock } from "./playback-clock";

export const HIGHWAY_VIEW_MODES = [
  "tab",
  "notes",
  "tab-notes",
  "standard-tab",
  "standard-fret",
  "standard",
] as const;

export type HighwayViewMode = (typeof HIGHWAY_VIEW_MODES)[number];

export interface LabView extends HighwayCamera {
  readonly mode: HighwayViewMode;
  readonly staffPercent: number;
}

export function highwayLabelModeFor(mode: HighwayViewMode): HighwayLabelMode {
  if (mode === "notes") return "note";
  if (mode === "tab-notes") return "fret-note";
  return "fret";
}

function layout(mode: HighwayViewMode) {
  return mode.startsWith("standard") ? mode : "strings";
}

export function viewChange(from: LabView, to: LabView) {
  if (layout(from.mode) !== layout(to.mode)) return "layout";
  if (
    from.pitch !== to.pitch ||
    from.vanishingY !== to.vanishingY ||
    from.extrusion !== to.extrusion ||
    from.staffPercent !== to.staffPercent
  )
    return "camera";
  return "labels";
}

const MOVE_MS = 200;
const PRE_ATTACK_MS = 160;
const BOUNDARY_MS = 64;

/**
 * Sample again when the timer fires. A late callback must not start a move
 * inside the next attack's protected window. A is also a boundary, even
 * when a short A/B selection contains no downbeat.
 */
export function transitionWindow(
  song: HighwaySong,
  clock: PlaybackClock,
  now: number,
  change: ReturnType<typeof viewChange>,
  reduced: boolean,
) {
  const cut = { waitMs: 0, durationMs: 0 };
  if (!clock.isPlaying() || change === "labels") return cut;
  const q = clock.positionAt(now);
  const ms = clock.millisecondsPerQuarter();
  const { pickup, beatsPerBar, loopBeats } = song;
  const bar = Math.floor((q - pickup) / beatsPerBar);
  const downbeat = pickup + bar * beatsPerBar;
  const boundary = Math.max(0, downbeat);
  const nextBoundary = Math.min(loopBeats, downbeat + beatsPerBar);
  if (change === "layout" && q >= 0 && (q - boundary) * ms > BOUNDARY_MS) {
    return { waitMs: (nextBoundary - q) * ms, durationMs: 0 };
  }
  const attacks = songAttacks(song);
  const next = attacks.find((note) => note.beat > q)?.beat ?? loopBeats;
  const remaining = (next - q) * ms;
  if (remaining < PRE_ATTACK_MS) {
    // At very high rates even a whole note interval may not fit a move.
    // Cut just after an attack rather than deferring forever.
    const justHit =
      q >= 0 &&
      attacks.some(
        (note) =>
          note.beat <= q &&
          (next - note.beat) * ms < PRE_ATTACK_MS &&
          (q - note.beat) * ms <= Math.min(BOUNDARY_MS, remaining),
      );
    if (justHit) return cut;
    return { waitMs: remaining, durationMs: 0 };
  }
  return {
    waitMs: 0,
    durationMs: reduced || remaining < MOVE_MS + PRE_ATTACK_MS ? 0 : MOVE_MS,
  };
}

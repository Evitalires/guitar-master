/**
 * Shared temporal projection contract for the B2 engraving candidate.
 *
 * The engraver never invents its own pixels-per-beat constant. Every horizontal
 * time position is derived from an explicit projection, and the Mock Loop
 * projection reuses the same SONG_START_X / SONG_BEAT_WIDTH values consumed by
 * the TAB highway and PlaybackClock. That keeps staff, TAB and playhead on one
 * musical grid without coupling ink layout to temporal anchors.
 */
import { SONG_BEAT_WIDTH, SONG_START_X } from "../renderer/highway-projection";

export interface TemporalProjection {
  /** Horizontal design coordinate of beat 0. */
  readonly startX: number;
  /** Design pixels per quarter-note beat. */
  readonly beatWidth: number;
  /** Extra ink space after the last beat. */
  readonly endPadding: number;
  /** Horizontal anchor for a beat; linear and independent of ink layout. */
  xAt(beat: number): number;
  /** Total design width for a loop of `loopBeats` quarter notes. */
  designWidth(loopBeats: number): number;
}

export interface TemporalProjectionOptions {
  readonly startX?: number;
  readonly beatWidth?: number;
  readonly endPadding?: number;
}

export function createTemporalProjection(
  options: TemporalProjectionOptions = {},
): TemporalProjection {
  const startX = options.startX ?? SONG_START_X;
  const beatWidth = options.beatWidth ?? SONG_BEAT_WIDTH;
  const endPadding = options.endPadding ?? 30;
  if (!Number.isFinite(startX) || startX < 0) {
    throw new RangeError(
      "Temporal projection startX must be finite and nonnegative",
    );
  }
  if (!Number.isFinite(beatWidth) || beatWidth <= 0) {
    throw new RangeError(
      "Temporal projection beatWidth must be finite and positive",
    );
  }
  if (!Number.isFinite(endPadding) || endPadding < 0) {
    throw new RangeError(
      "Temporal projection endPadding must be finite and nonnegative",
    );
  }
  return {
    startX,
    beatWidth,
    endPadding,
    xAt: (beat: number) => startX + beat * beatWidth,
    designWidth: (loopBeats: number) =>
      startX + loopBeats * beatWidth + endPadding,
  };
}

/**
 * Projection used by the Mock Loop staff and the scrolling highway.
 * It is the single source for SONG_START_X / SONG_BEAT_WIDTH.
 */
export const MOCK_LOOP_PROJECTION: TemporalProjection =
  createTemporalProjection({
    startX: SONG_START_X,
    beatWidth: SONG_BEAT_WIDTH,
    endPadding: 30,
  });

/**
 * Projection for isolated static comparison sheets. Same contract, explicit
 * design values (comparable staff-space scale in `tests/visual/`).
 */
export const EVALUATION_PROJECTION: TemporalProjection =
  createTemporalProjection({
    startX: 96,
    beatWidth: 92,
    endPadding: 26,
  });

/**
 * CSS transform for a track scrolling under a fixed playhead. The clock keeps
 * ownership of musical time; this only maps beat -> design pixels.
 */
export function trackTransform(
  beat: number,
  projection: TemporalProjection,
): string {
  return `translate3d(${(-beat * projection.beatWidth).toFixed(3)}px, 0, 0)`;
}

/** Fixed playhead x in design/CSS pixels for a projection. */
export function playheadX(projection: TemporalProjection): number {
  return projection.startX;
}

/**
 * Playback candidate for the isolated B2 engraving sheet.
 *
 * PlaybackClock remains the only musical time authority. This adapter maps
 * the clock's beat position through the shared TemporalProjection to the CSS
 * transform of the scrolling track and keeps the playhead fixed. It never
 * queues Svelte state updates per animation frame and never creates a second
 * clock.
 */
import { displayBeat, latestAttack } from "../renderer/highway-songs";
import type { LoopPosition, PlaybackClock } from "../renderer/playback-clock";
import {
  MOCK_LOOP_PROJECTION,
  type TemporalProjection,
  playheadX,
  trackTransform,
} from "./temporal";

export interface PlaybackFrame {
  readonly absoluteBeat: number;
  readonly beat: number;
  readonly lap: number;
  readonly traversal: number;
  readonly transform: string;
  readonly playheadX: number;
  readonly activeEventId: string;
}

export interface PlaybackEventRef {
  readonly id: string;
  readonly beat: number;
  readonly attack?: boolean;
}

/** Pure frame computation; testable without a DOM. */
export function playbackFrame(
  position: LoopPosition,
  events: readonly PlaybackEventRef[],
  projection: TemporalProjection = MOCK_LOOP_PROJECTION,
  reducedMotion = false,
): PlaybackFrame {
  const rawBeat =
    position.absoluteBeat < 0 ? position.absoluteBeat : position.beat;
  const beat = displayBeat(events, rawBeat, reducedMotion);
  const activeEventId =
    position.absoluteBeat < 0
      ? ""
      : (latestAttack(events, position.beat)?.id ?? "");
  return {
    absoluteBeat: position.absoluteBeat,
    beat,
    lap: position.lap,
    traversal: position.traversal,
    transform: trackTransform(beat, projection),
    playheadX: playheadX(projection),
    activeEventId,
  };
}

export interface EngravingPlaybackOptions {
  readonly root: HTMLElement;
  readonly clock: Pick<PlaybackClock, "loopAt">;
  readonly projection?: TemporalProjection;
  readonly playing: boolean;
  readonly reducedMotion?: boolean;
  readonly requestFrame?: (callback: (now: number) => void) => number;
  readonly cancelFrame?: (handle: number) => void;
  readonly now?: () => number;
}

export interface EngravingPlaybackHandle {
  /** Paint a single frame (also called by the rAF loop while playing). */
  paint(nowMs?: number): PlaybackFrame | null;
  stop(): void;
}

/**
 * Bind the shared clock to a rendered B2 sheet. The root element must contain
 * `.b2-track` (moving layers) and `.b2-playhead` (fixed marker).
 */
export function bindEngravingPlayback(
  options: EngravingPlaybackOptions,
): EngravingPlaybackHandle {
  const {
    root,
    clock,
    projection = MOCK_LOOP_PROJECTION,
    playing,
    reducedMotion = false,
  } = options;
  const track = root.querySelector<HTMLElement>(".b2-track");
  const playhead = root.querySelector<HTMLElement>(".b2-playhead");
  const events = Array.from(
    root.querySelectorAll<HTMLElement>("[data-event-id][data-beat]"),
  ).map((element) => ({
    id: element.dataset.eventId ?? "",
    beat: Number(element.dataset.beat ?? 0),
    attack: element.dataset.attack !== "false",
  }));
  // Multiple rendered laps repeat event ids; keep one stable identity per id
  // and sort by written beat so attack lookup is deterministic.
  const uniqueEvents = [
    ...new Map(events.map((event) => [event.id, event])).values(),
  ].sort((a, b) => a.beat - b.beat);
  if (playhead) {
    playhead.style.left = `${playheadX(projection)}px`;
  }

  let previousBeat = Number.NaN;
  let previousActive: string | undefined;
  let previousLap: number | undefined;
  let previousTraversal: number | undefined;
  const apply = (nowMs: number): PlaybackFrame | null => {
    if (!track) return null;
    const position = clock.loopAt(nowMs);
    const frame = playbackFrame(
      position,
      uniqueEvents,
      projection,
      reducedMotion,
    );
    if (frame.beat !== previousBeat) {
      previousBeat = frame.beat;
      track.style.transform = frame.transform;
    }
    if (frame.activeEventId !== previousActive) {
      previousActive = frame.activeEventId;
      track.dataset.eventId = frame.activeEventId;
    }
    if (frame.lap !== previousLap) {
      previousLap = frame.lap;
      track.dataset.lap = String(frame.lap);
    }
    if (frame.traversal !== previousTraversal) {
      previousTraversal = frame.traversal;
      track.dataset.traversal = String(frame.traversal);
    }
    return frame;
  };

  const requestFrame =
    options.requestFrame ??
    ((callback: (now: number) => void) => requestAnimationFrame(callback));
  const cancelFrame =
    options.cancelFrame ?? ((handle: number) => cancelAnimationFrame(handle));
  const now = options.now ?? (() => performance.now());

  let frameHandle = 0;
  let stopped = false;
  const paint = (nowMs?: number): PlaybackFrame | null => apply(nowMs ?? now());

  paint();
  if (playing) {
    const tick = (nowMs: number): void => {
      if (stopped) return;
      apply(nowMs);
      frameHandle = requestFrame(tick);
    };
    frameHandle = requestFrame(tick);
  }

  return {
    paint,
    stop(): void {
      stopped = true;
      if (frameHandle) {
        cancelFrame(frameHandle);
        frameHandle = 0;
      }
    },
  };
}

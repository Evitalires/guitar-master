/**
 * Continuous Session Transport (P3 · ADR-015).
 *
 * Owns ONE persistent `PlaybackClock` instance over a compiled
 * `SessionTimeline`, handling:
 *   - global session tempo and speed (ADR-015 decision #4),
 *   - session / entry / A-B loop policies (ADR-015 decision #3),
 *   - seamless boundary advancement without clock resets or implicit count-in,
 *   - future queue mutations without disturbing the active segment,
 *   - detached active snapshots when the playing entry is removed/cleared,
 *   - monotonic `scheduleEpoch` + targeted invalidation intents for the
 *     continuous audio scheduler.
 *
 * Pure and DOM-free so fake-clock tests can verify all 9 transitions.
 */

import type { PlaylistState } from "../engine/playlist";
import { PlaybackClock } from "./playback-clock";
import {
  type CompileSessionTimelineOptions,
  type SessionSegment,
  type SessionTimeline,
  compileSessionTimeline,
  findSegmentAtBeat,
} from "./session-timeline";

export type SessionLoopMode = "session" | "entry" | "remaining" | "ab";

export interface AbLoopBounds {
  readonly startBeat: number;
  readonly endBeat: number;
}

export type SchedulerInvalidation =
  | { readonly kind: "none" }
  | { readonly kind: "all"; readonly preserveSustains: false }
  | {
      readonly kind: "from-beat";
      readonly beat: number;
      readonly preserveSustains: boolean;
      readonly reanchor?: boolean;
    };

export interface TransportSample {
  readonly beat: number;
  readonly absoluteBeat: number;
  readonly lap: number;
  readonly traversal: number;
  readonly playing: boolean;
  readonly finished: boolean;
  readonly detached: boolean;
  readonly activeSegment: SessionSegment | null;
  readonly activeEntryId: string | null;
  readonly activeSegmentId: string | null;
  /** True on the first sample after crossing into a different segment. */
  readonly segmentChanged: boolean;
  /** Previously active segment ID when `segmentChanged` is true. */
  readonly previousSegmentId: string | null;
  readonly scheduleEpoch: number;
  readonly loopStart: number;
  readonly loopEnd: number;
  readonly loopMode: SessionLoopMode;
  readonly loopEnabled: boolean;
}

export interface SessionTransportState {
  readonly timeline: SessionTimeline;
  readonly bpm: number;
  readonly speed: number;
  readonly playing: boolean;
  readonly loopMode: SessionLoopMode;
  readonly loopEnabled: boolean;
  readonly abBounds: AbLoopBounds | null;
  readonly scheduleEpoch: number;
  readonly detachedSegment: SessionSegment | null;
  readonly fallbackNextEntryId: string | null;
  readonly activeSegmentId: string | null;
  readonly lastInvalidation: SchedulerInvalidation;
}

export interface SessionTransportOptions {
  readonly playlist: PlaylistState;
  readonly bpm?: number;
  readonly speed?: number;
  readonly loopMode?: SessionLoopMode;
  readonly loopEnabled?: boolean;
  readonly abBounds?: AbLoopBounds | null;
  readonly compileOptions?: CompileSessionTimelineOptions;
  readonly nowMs?: number;
}

function safeDuration(beats: number): number {
  return Number.isFinite(beats) && beats > 0 ? beats : 1;
}

/**
 * Single-clock continuous transport controller for Practice Lab sessions.
 */
export class SessionTransport {
  readonly clock: PlaybackClock;
  private playlist: PlaylistState;
  private timeline: SessionTimeline;
  private readonly compileOptions: CompileSessionTimelineOptions;
  private bpm: number;
  private speed: number;
  private loopMode: SessionLoopMode;
  private loopEnabled: boolean;
  private abBounds: AbLoopBounds | null;
  private scheduleEpoch = 0;
  private lastInvalidation: SchedulerInvalidation = { kind: "none" };
  private activeSegmentId: string | null = null;
  private detachedSegment: SessionSegment | null = null;
  private fallbackNextEntryId: string | null = null;
  private finished = false;
  private detachedLapOrigin: number | null = null;
  private stopAfterLap = 0;
  private loopAnchorEntryId: string | null = null;

  constructor(options: SessionTransportOptions) {
    this.playlist = options.playlist;
    this.compileOptions = options.compileOptions ?? {};
    this.timeline = compileSessionTimeline(this.playlist, this.compileOptions);
    this.bpm = Math.max(1, options.bpm ?? 100);
    this.speed =
      options.speed !== undefined &&
      Number.isFinite(options.speed) &&
      options.speed > 0
        ? options.speed
        : 1;
    this.loopMode = options.loopMode ?? "session";
    this.loopEnabled = options.loopEnabled ?? true;
    this.abBounds = options.abBounds ?? null;

    const nowMs = options.nowMs ?? 0;
    const range = this.computeLoopRange(null);
    this.clock = new PlaybackClock(
      {
        loopStartBeat: range.start,
        loopBeats: range.length,
        bpm: this.bpm,
        playing: false,
        startBeat: range.start,
        finalLap: () => (this.loopEnabled ? undefined : this.stopAfterLap),
      },
      nowMs,
    );
    this.clock.setSpeed(this.speed, nowMs);
    this.activeSegmentId = this.resolveInitialSegmentId();
  }

  private resolveInitialSegmentId(): string | null {
    const firstPlayable = this.timeline.segments.find(
      (segment) => segment.status === "ready",
    );
    return firstPlayable?.segmentId ?? null;
  }

  private computeLoopRange(anchorSegment: SessionSegment | null): {
    start: number;
    length: number;
  } {
    const total = this.timeline.totalBeats;
    if (total <= 0) {
      return { start: 0, length: 1 };
    }
    if (this.loopMode === "entry" && anchorSegment?.status === "ready") {
      return {
        start: anchorSegment.startBeat,
        length: safeDuration(anchorSegment.durationBeats),
      };
    }
    if (this.loopMode === "remaining") {
      const anchor = this.timeline.segments.find(
        (segment) =>
          segment.entryId === this.loopAnchorEntryId &&
          segment.status === "ready",
      );
      const start = Math.min(
        anchor?.startBeat ?? anchorSegment?.startBeat ?? 0,
        anchorSegment?.startBeat ?? Number.POSITIVE_INFINITY,
      );
      return { start, length: safeDuration(total - start) };
    }
    if (this.loopMode === "ab" && this.abBounds) {
      const start = Math.max(0, Math.min(total, this.abBounds.startBeat));
      const end = Math.max(start, Math.min(total, this.abBounds.endBeat));
      if (end > start) {
        return { start, length: safeDuration(end - start) };
      }
    }
    return { start: 0, length: safeDuration(total) };
  }

  private bumpEpoch(invalidation: SchedulerInvalidation): void {
    this.scheduleEpoch += 1;
    const pending = this.lastInvalidation;
    if (invalidation.kind === "none" || pending.kind === "all") return;
    if (pending.kind === "from-beat" && invalidation.kind === "from-beat") {
      this.lastInvalidation = {
        kind: "from-beat",
        beat: Math.min(pending.beat, invalidation.beat),
        preserveSustains:
          pending.preserveSustains && invalidation.preserveSustains,
        reanchor: pending.reanchor || invalidation.reanchor,
      };
      return;
    }
    this.lastInvalidation = invalidation;
  }

  getTimeline(): SessionTimeline {
    return this.timeline;
  }

  getSchedulingEnd(): number {
    const length = this.clock.getLoopBeats();
    if (this.detachedSegment && this.detachedLapOrigin !== null)
      return (
        Math.min(this.detachedSegment.endBeat, this.clock.getLoopEnd()) +
        this.detachedLapOrigin * length
      );
    return this.loopEnabled
      ? Number.POSITIVE_INFINITY
      : this.clock.getLoopEnd() + this.stopAfterLap * length;
  }

  getState(): SessionTransportState {
    return {
      timeline: this.timeline,
      bpm: this.bpm,
      speed: this.speed,
      playing: this.clock.isPlaying(),
      loopMode: this.loopMode,
      loopEnabled: this.loopEnabled,
      abBounds: this.abBounds,
      scheduleEpoch: this.scheduleEpoch,
      detachedSegment: this.detachedSegment,
      fallbackNextEntryId: this.fallbackNextEntryId,
      activeSegmentId: this.activeSegmentId,
      lastInvalidation: this.lastInvalidation,
    };
  }

  /** Consumes the most recent scheduler invalidation intent and resets to none. */
  consumeInvalidation(): {
    readonly epoch: number;
    readonly invalidation: SchedulerInvalidation;
  } {
    const result = {
      epoch: this.scheduleEpoch,
      invalidation: this.lastInvalidation,
    };
    this.lastInvalidation = { kind: "none" };
    return result;
  }

  play(nowMs: number, countIn = false): void {
    if (this.timeline.totalBeats <= 0 && !this.detachedSegment) return;
    if (this.finished) {
      this.finished = false;
      this.stopAfterLap = 0;
      this.clock.seek(this.clock.getLoopStart(), nowMs);
    }
    if (
      countIn &&
      this.clock.getLoopStart() === 0 &&
      this.clock.loopAt(nowMs).absoluteBeat === 0
    ) {
      const meter = findSegmentAtBeat(this.timeline, 0)?.meter;
      this.clock.restart(
        nowMs,
        (meter?.beatsPerBar ?? 4) - (meter?.pickupBeats ?? 0),
      );
    }
    this.clock.setPlaying(true, nowMs);
    this.bumpEpoch({ kind: "none" });
  }

  pause(nowMs: number): void {
    if (!this.clock.isPlaying()) return;
    this.clock.setPlaying(false, nowMs);
    this.bumpEpoch({ kind: "all", preserveSustains: false });
  }

  stop(nowMs: number): void {
    this.finished = false;
    this.stopAfterLap = 0;
    this.clock.setPlaying(false, nowMs);
    this.detachedSegment = null;
    this.fallbackNextEntryId = null;
    this.detachedLapOrigin = null;
    const targetStart = this.clock.getLoopStart();
    this.clock.seek(targetStart, nowMs);
    this.activeSegmentId =
      findSegmentAtBeat(this.timeline, targetStart)?.segmentId ??
      this.resolveInitialSegmentId();
    this.bumpEpoch({ kind: "all", preserveSustains: false });
  }

  seek(beat: number, nowMs: number): void {
    this.stopAfterLap = 0;
    if (this.timeline.totalBeats <= 0) {
      this.clock.seek(0, nowMs);
      this.activeSegmentId = null;
      this.bumpEpoch({ kind: "all", preserveSustains: false });
      return;
    }
    this.finished = false;
    this.detachedSegment = null;
    this.fallbackNextEntryId = null;
    this.detachedLapOrigin = null;
    const clamped = Math.max(
      0,
      Math.min(Math.max(0, this.timeline.totalBeats - 1e-9), beat),
    );
    const targetSeg = findSegmentAtBeat(this.timeline, clamped);
    if (this.loopMode === "entry" && targetSeg) {
      this.clock.setLoopRange(
        targetSeg.startBeat,
        targetSeg.durationBeats,
        nowMs,
      );
    } else if (
      this.loopMode === "remaining" &&
      targetSeg &&
      clamped < this.clock.getLoopStart()
    ) {
      this.loopAnchorEntryId = targetSeg.entryId;
      const { start, length } = this.computeLoopRange(targetSeg);
      this.clock.setLoopRange(start, length, nowMs);
    } else if (
      this.loopMode === "ab" &&
      this.abBounds &&
      (clamped < this.abBounds.startBeat || clamped >= this.abBounds.endBeat)
    ) {
      this.abBounds = null;
      this.loopMode = "session";
      this.clock.setLoopRange(0, this.timeline.totalBeats, nowMs);
    }
    this.clock.seek(clamped, nowMs);
    this.activeSegmentId = targetSeg?.segmentId ?? null;
    this.bumpEpoch({ kind: "all", preserveSustains: false });
  }

  /**
   * Manual Playlist selection (ADR-015 decision #1): seeks to the selected
   * entry's segment while preserving the current play/pause state.
   * Unavailable/invalid/zero-duration entries are ignored safely.
   */
  seekToEntry(entryId: string, nowMs: number): boolean {
    const segment = this.timeline.segments.find(
      (item) => item.entryId === entryId,
    );
    if (!segment || segment.status !== "ready") return false;
    const wasPlaying = this.clock.isPlaying();
    this.seek(segment.startBeat, nowMs);
    if (wasPlaying) {
      this.clock.setPlaying(true, nowMs);
    }
    return true;
  }

  setTempo(bpm: number, nowMs: number): void {
    const nextBpm = Math.max(1, bpm);
    if (nextBpm === this.bpm) return;
    this.bpm = nextBpm;
    const { absoluteBeat: currentBeat } = this.clock.loopAt(nowMs);
    this.clock.configure(this.clock.getLoopBeats(), this.bpm, nowMs);
    this.bumpEpoch({
      kind: "from-beat",
      beat: currentBeat,
      preserveSustains: true,
    });
  }

  setSpeed(speed: number, nowMs: number): void {
    if (!Number.isFinite(speed) || speed <= 0 || speed === this.speed) return;
    this.speed = speed;
    const { absoluteBeat: currentBeat } = this.clock.loopAt(nowMs);
    this.clock.setSpeed(this.speed, nowMs);
    this.bumpEpoch({
      kind: "from-beat",
      beat: currentBeat,
      preserveSustains: true,
    });
  }

  setLoopEnabled(enabled: boolean, nowMs: number): void {
    if (enabled === this.loopEnabled) return;
    this.loopEnabled = enabled;
    if (enabled) this.finished = false;
    this.stopAfterLap = this.clock.loopAt(nowMs).lap;
    this.bumpEpoch({
      kind: "from-beat",
      beat:
        this.clock.getLoopEnd() + this.stopAfterLap * this.clock.getLoopBeats(),
      preserveSustains: true,
    });
    // Keep anchor fresh even if loop state toggles while paused.
    this.clock.configure(this.clock.getLoopBeats(), this.bpm, nowMs);
  }

  setLoopMode(
    mode: SessionLoopMode,
    nowMs: number,
    abBounds?: AbLoopBounds | null,
  ): void {
    const previous = this.clock.loopAt(nowMs);
    this.loopMode = mode;
    if (abBounds !== undefined) {
      this.abBounds = abBounds;
    }
    if (mode === "session") {
      this.abBounds = null;
    }
    const anchor =
      this.detachedSegment ??
      findSegmentAtBeat(this.timeline, this.clock.beatAt(nowMs)) ??
      this.timeline.segments.find(
        (s) => s.segmentId === this.activeSegmentId,
      ) ??
      null;
    this.loopAnchorEntryId =
      mode === "remaining" ? (anchor?.entryId ?? null) : null;
    const range = this.computeLoopRange(anchor);
    this.finished = false;
    this.clock.setLoopRange(range.start, range.length, nowMs, {
      preserveTraversal: true,
    });
    const next = this.clock.loopAt(nowMs);
    this.stopAfterLap = next.lap;
    this.bumpEpoch({
      kind: "from-beat",
      beat: previous.absoluteBeat,
      preserveSustains: true,
      reanchor:
        previous.absoluteBeat !== next.absoluteBeat ||
        previous.traversal !== next.traversal,
    });
  }

  setAbBounds(startBeat: number, endBeat: number, nowMs: number): boolean {
    if (
      !Number.isFinite(startBeat) ||
      !Number.isFinite(endBeat) ||
      startBeat < 0 ||
      endBeat <= startBeat ||
      this.timeline.totalBeats <= 0
    ) {
      return false;
    }
    const clampedStart = Math.min(startBeat, this.timeline.totalBeats);
    const clampedEnd = Math.min(endBeat, this.timeline.totalBeats);
    if (clampedEnd <= clampedStart) return false;
    this.setLoopMode("ab", nowMs, {
      startBeat: clampedStart,
      endBeat: clampedEnd,
    });
    return true;
  }

  /**
   * Applies an updated editable `PlaylistState` without interrupting active
   * playback or losing the executing segment's snapshot when removed/cleared.
   */
  applyPlaylist(nextPlaylist: PlaylistState, nowMs: number): SessionTimeline {
    const previousTimeline = this.timeline;
    const previousPosition = this.clock.loopAt(nowMs);
    const previousBeat = previousPosition.beat;
    const wasPlaying = this.clock.isPlaying();
    const previousActive =
      this.detachedSegment ??
      findSegmentAtBeat(previousTimeline, previousBeat) ??
      previousTimeline.segments.find(
        (segment) => segment.segmentId === this.activeSegmentId,
      ) ??
      null;

    const nextTimeline = compileSessionTimeline(
      nextPlaylist,
      this.compileOptions,
    );
    this.playlist = nextPlaylist;
    this.timeline = nextTimeline;
    if (wasPlaying && this.detachedSegment) {
      if (nextTimeline.totalBeats <= 0) this.fallbackNextEntryId = null;
      return nextTimeline;
    }

    // Empty playlist while playing: keep executing snapshot detached so audio
    // finishes the current segment cleanly instead of abruptly jumping/crashing.
    if (nextTimeline.totalBeats <= 0) {
      if (wasPlaying && previousActive?.status === "ready") {
        this.detachedSegment = previousActive;
        this.fallbackNextEntryId = null;
        this.detachedLapOrigin = this.clock.loopAt(nowMs).lap;
        this.activeSegmentId = previousActive.segmentId;
        this.bumpEpoch({
          kind: "from-beat",
          beat: this.getSchedulingEnd(),
          preserveSustains: true,
        });
      } else {
        this.detachedSegment = null;
        this.fallbackNextEntryId = null;
        this.detachedLapOrigin = null;
        this.activeSegmentId = null;
        this.clock.setPlaying(false, nowMs);
        this.clock.setLoopRange(0, 1, nowMs);
        this.clock.seek(0, nowMs);
        this.bumpEpoch({ kind: "all", preserveSustains: false });
      }
      return nextTimeline;
    }

    // Active segment still present in the compiled timeline: preserve local
    // progress and only invalidate from the first changed future beat.
    if (previousActive && !this.detachedSegment) {
      const relocated = nextTimeline.segments.find(
        (segment) =>
          segment.entryId === previousActive.entryId &&
          segment.status === "ready",
      );
      if (relocated) {
        const range = this.computeLoopRange(relocated);
        const offsetDelta = relocated.startBeat - previousActive.startBeat;
        this.clock.setLoopRange(range.start, range.length, nowMs, {
          preserveTraversal: true,
        });
        if (offsetDelta !== 0) {
          const localProgress = Math.max(
            0,
            Math.min(
              Math.max(0, relocated.durationBeats - 1e-9),
              previousBeat - previousActive.startBeat,
            ),
          );
          // Re-anchor without resetting playback or interrupting sustained notes.
          this.clock.seek(relocated.startBeat + localProgress, nowMs);
          if (wasPlaying) this.clock.setPlaying(true, nowMs);
        }
        this.activeSegmentId = relocated.segmentId;
        const next = this.clock.loopAt(nowMs);
        this.bumpEpoch({
          kind: "from-beat",
          beat:
            next.absoluteBeat === previousPosition.absoluteBeat
              ? relocated.endBeat + next.lap * this.clock.getLoopBeats()
              : previousPosition.absoluteBeat,
          preserveSustains: true,
          reanchor: next.absoluteBeat !== previousPosition.absoluteBeat,
        });
        return nextTimeline;
      }

      // Active segment was removed mid-play: detach snapshot & capture successor.
      if (wasPlaying && previousActive.status === "ready") {
        const oldIdx = previousTimeline.segments.findIndex(
          (segment) => segment.segmentId === previousActive.segmentId,
        );
        const successor =
          oldIdx >= 0
            ? previousTimeline.segments
                .slice(oldIdx + 1)
                .find((segment) => segment.status === "ready")
            : undefined;
        this.detachedSegment = previousActive;
        this.fallbackNextEntryId = successor?.entryId ?? null;
        this.detachedLapOrigin = this.clock.loopAt(nowMs).lap;
        this.activeSegmentId = previousActive.segmentId;
        this.bumpEpoch({
          kind: "from-beat",
          beat: this.getSchedulingEnd(),
          preserveSustains: true,
        });
        return nextTimeline;
      }
    }

    // Otherwise (paused or no active segment), align cleanly to the new timeline.
    const range = this.computeLoopRange(null);
    this.clock.setLoopRange(range.start, range.length, nowMs, {
      preserveTraversal: wasPlaying,
    });
    const clampedBeat = Math.max(
      range.start,
      Math.min(range.start + range.length - 1e-9, previousBeat),
    );
    this.activeSegmentId =
      findSegmentAtBeat(nextTimeline, clampedBeat)?.segmentId ??
      this.resolveInitialSegmentId();
    this.bumpEpoch({
      kind: wasPlaying ? "from-beat" : "all",
      ...(wasPlaying ? { beat: range.start } : {}),
      preserveSustains: wasPlaying,
    } as SchedulerInvalidation);
    return nextTimeline;
  }

  /**
   * Samples the single authoritative clock and updates active segment tracking.
   * Never restarts audio or creates a second clock.
   */
  sample(nowMs: number): TransportSample {
    const pos = this.clock.loopAt(nowMs);
    const previousSegmentId = this.activeSegmentId;
    let effectiveFinished = this.finished;

    // Handle detached segment completion gracefully at its end boundary.
    if (this.detachedSegment) {
      const passedEnd = pos.absoluteBeat >= this.getSchedulingEnd();
      if (passedEnd) {
        const boundary = this.getSchedulingEnd();
        const fallbackId = this.fallbackNextEntryId;
        this.detachedSegment = null;
        this.fallbackNextEntryId = null;
        this.detachedLapOrigin = null;
        const fallbackSeg = fallbackId
          ? this.timeline.segments.find(
              (segment) =>
                segment.entryId === fallbackId && segment.status === "ready",
            )
          : undefined;
        if (fallbackSeg && this.timeline.totalBeats > 0) {
          const range = this.computeLoopRange(fallbackSeg);
          this.clock.setLoopRange(range.start, range.length, nowMs, {
            preserveTraversal: true,
          });
          this.clock.seek(fallbackSeg.startBeat, nowMs);
          this.activeSegmentId = fallbackSeg.segmentId;
          this.bumpEpoch({
            kind: "from-beat",
            beat: boundary,
            preserveSustains: true,
            reanchor: true,
          });
        } else {
          this.clock.setPlaying(false, nowMs);
          this.activeSegmentId = null;
          this.finished = true;
          effectiveFinished = true;
          this.bumpEpoch({ kind: "all", preserveSustains: false });
        }
      }
    } else if (
      !this.loopEnabled &&
      pos.lap > this.stopAfterLap &&
      this.clock.isPlaying()
    ) {
      this.clock.setPlaying(false, nowMs);
      this.finished = true;
      effectiveFinished = true;
      this.bumpEpoch({
        kind: "from-beat",
        beat: this.getSchedulingEnd(),
        preserveSustains: true,
      });
    }

    const updatedPos = this.clock.loopAt(nowMs);
    const activeSegment =
      this.detachedSegment ??
      (effectiveFinished
        ? null
        : findSegmentAtBeat(this.timeline, updatedPos.beat));
    const activeSegmentId = activeSegment?.segmentId ?? null;
    this.activeSegmentId = activeSegmentId;

    return {
      beat: effectiveFinished ? this.clock.getLoopEnd() : updatedPos.beat,
      absoluteBeat: updatedPos.absoluteBeat,
      lap: updatedPos.lap,
      traversal: updatedPos.traversal,
      playing: this.clock.isPlaying(),
      finished: effectiveFinished,
      detached: this.detachedSegment !== null,
      activeSegment,
      activeEntryId: activeSegment?.entryId ?? null,
      activeSegmentId,
      segmentChanged:
        previousSegmentId !== null &&
        activeSegmentId !== null &&
        previousSegmentId !== activeSegmentId,
      previousSegmentId:
        previousSegmentId !== activeSegmentId ? previousSegmentId : null,
      scheduleEpoch: this.scheduleEpoch,
      loopStart: this.clock.getLoopStart(),
      loopEnd: this.clock.getLoopEnd(),
      loopMode: this.loopMode,
      loopEnabled: this.loopEnabled,
    };
  }
}

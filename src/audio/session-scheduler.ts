/**
 * Continuous Session Audio Scheduler (P3.2 / P3.3 · ADR-015).
 *
 * Pure, injectable lookahead scheduler over `SessionTimeline` + ONE shared
 * `PlaybackClock` from `SessionTransport`.
 *
 * - Default lookahead is `DEFAULT_LOOKAHEAD_MS = 120` (initial configurable
 *   parameter, NOT immutable; validated floor `>= 3 * pumpIntervalMs`).
 * - Monotonic `scheduleEpoch` prevents stale queued callbacks/sources.
 * - `invalidateFromBeat(beat, { preserveSustains: true })` cancels only
 *   sources scheduled at or after `beat`, preserving legitimate sustained
 *   notes that cross segment boundaries.
 * - Zero implicit count-in between segments, zero `AudioContext` restarts.
 */

import { STANDARD_TUNING } from "../engine/technique";
import type {
  SessionTimeline,
  SessionTimelineEvent,
} from "../renderer/session-timeline";
import type { SessionTransport } from "../renderer/session-transport";
import {
  DEFAULT_LATE_GRACE_MS,
  DEFAULT_LOOKAHEAD_MS,
  DEFAULT_PUMP_INTERVAL_MS,
  type GuitarAttack,
} from "./lab-backing";

export interface ScheduledSourceHandle {
  stop: () => void;
  onended?: (() => void) | null;
}

export interface ScheduledSessionAttack {
  readonly epoch: number;
  readonly entryId: string;
  readonly segmentId: string;
  readonly eventId: string;
  readonly traversal: number;
  readonly lap: number;
  /** Session beat coordinate inside `[loopStart, loopEnd)`. */
  readonly sessionBeat: number;
  /** Unwrapped absolute beat used for delay & ordering checks. */
  readonly absoluteBeat: number;
  /** Milliseconds from `nowMs` until the attack should sound. */
  readonly delayMs: number;
  readonly attack: GuitarAttack;
  readonly carry: boolean;
}

export interface SessionSchedulerOptions {
  readonly lookaheadMs?: number;
  readonly lateGraceMs?: number;
  readonly pumpIntervalMs?: number;
}

interface TrackedQueuedSource {
  readonly epoch: number;
  readonly absoluteBeat: number;
  readonly endBeat: number;
  readonly source: ScheduledSourceHandle;
}

function attacksForEvent(
  event: SessionTimelineEvent,
): readonly { readonly attack: GuitarAttack; readonly stringIndex: number }[] {
  const { event: data, beat, duration } = event;
  return STANDARD_TUNING.flatMap((open, stringIndex) => {
    const fret =
      data.kind === "chord"
        ? data.frets[stringIndex]
        : stringIndex === 5 - data.row
          ? data.fret
          : null;
    if (fret == null) return [];
    return [{ stringIndex, attack: { beat, duration, midi: open + fret } }];
  });
}

function collectTimelineAttacks(timeline: SessionTimeline): {
  readonly entryId: string;
  readonly segmentId: string;
  readonly eventId: string;
  readonly stringIndex: number;
  readonly attack: GuitarAttack;
}[] {
  const out: {
    entryId: string;
    segmentId: string;
    eventId: string;
    stringIndex: number;
    attack: GuitarAttack;
  }[] = [];
  for (const segment of timeline.segments) {
    if (segment.status !== "ready") continue;
    for (const event of segment.events) {
      for (const item of attacksForEvent(event)) {
        out.push({
          entryId: segment.entryId,
          segmentId: segment.segmentId,
          eventId: event.id,
          stringIndex: item.stringIndex,
          attack: item.attack,
        });
      }
    }
  }
  return out;
}

export type ActiveAudioSchedulerMode = "session" | "legacy" | "none";

/**
 * Guarantees mutual exclusion between `SessionAudioScheduler` and legacy
 * `LabBacking`: only ONE scheduler may ever produce audio at a given instant.
 */
export function selectActiveAudioSchedulerMode(params: {
  readonly lab: boolean;
  readonly sessionActive: boolean;
  readonly waitMode: boolean;
}): ActiveAudioSchedulerMode {
  if (params.waitMode) return "none";
  if (params.lab && params.sessionActive) return "session";
  return "legacy";
}

export class SessionAudioScheduler {
  readonly lookaheadMs: number;
  readonly lateGraceMs: number;
  readonly pumpIntervalMs: number;

  private cursor: number;
  private resumeSustain = true;
  private currentEpoch: number;
  private readonly queued = new Set<TrackedQueuedSource>();
  private readonly emittedKeys = new Set<string>();
  private scheduledCount = 0;
  private canceledCount = 0;
  private sustainedPreservedCount = 0;

  constructor(
    private readonly transport: SessionTransport,
    options: SessionSchedulerOptions = {},
  ) {
    this.pumpIntervalMs = options.pumpIntervalMs ?? DEFAULT_PUMP_INTERVAL_MS;
    const minLookahead = this.pumpIntervalMs * 3;
    const requested = options.lookaheadMs ?? DEFAULT_LOOKAHEAD_MS;
    this.lookaheadMs = Math.max(minLookahead, requested);
    this.lateGraceMs = options.lateGraceMs ?? DEFAULT_LATE_GRACE_MS;
    const state = transport.getState();
    this.currentEpoch = state.scheduleEpoch;
    this.cursor = transport.clock.loopAt(0).absoluteBeat;
  }

  getStats() {
    return {
      epoch: this.currentEpoch,
      activeQueued: this.queued.size,
      scheduledCount: this.scheduledCount,
      canceledCount: this.canceledCount,
      sustainedPreservedCount: this.sustainedPreservedCount,
      lookaheadMs: this.lookaheadMs,
    };
  }

  /** Cancels every queued source (stop, pause, seek). */
  cancelAll(): void {
    for (const tracked of this.queued) {
      tracked.source.stop();
      this.canceledCount += 1;
    }
    this.queued.clear();
    this.emittedKeys.clear();
    this.resumeSustain = true;
  }

  /**
   * Cancels only queued sources starting at or after `fromBeat`, preserving
   * already-sounding / sustained notes whose attack precedes `fromBeat`
   * (including sustains crossing a segment boundary).
   */
  invalidateFromBeat(
    fromBeat: number,
    options: { readonly preserveSustains?: boolean } = {},
  ): void {
    const preserveSustains = options.preserveSustains ?? true;
    for (const tracked of this.queued) {
      if (tracked.absoluteBeat >= fromBeat) {
        tracked.source.stop();
        this.queued.delete(tracked);
        this.canceledCount += 1;
      } else if (preserveSustains && tracked.endBeat > fromBeat) {
        this.sustainedPreservedCount += 1;
      }
    }
    for (const key of this.emittedKeys) {
      const beatToken = Number(key.split("|")[4]);
      if (Number.isFinite(beatToken) && beatToken >= fromBeat) {
        this.emittedKeys.delete(key);
      }
    }
    if (this.cursor > fromBeat) {
      this.cursor = fromBeat;
    }
  }

  private syncInvalidation(nowMs: number): void {
    const { epoch, invalidation } = this.transport.consumeInvalidation();
    if (epoch === this.currentEpoch && invalidation.kind === "none") return;
    this.currentEpoch = epoch;
    if (invalidation.kind === "all") {
      this.cancelAll();
      this.cursor = this.transport.clock.loopAt(nowMs).absoluteBeat;
    } else if (invalidation.kind === "from-beat") {
      this.invalidateFromBeat(invalidation.beat, {
        preserveSustains: invalidation.preserveSustains,
      });
    }
  }

  /**
   * Pumps scheduled guitar events across contiguous segments inside the
   * lookahead window without restarting `AudioContext` or inserting count-in.
   */
  fill(
    nowMs: number,
    play: (item: ScheduledSessionAttack) => ScheduledSourceHandle,
  ): ScheduledSessionAttack[] {
    this.syncInvalidation(nowMs);
    const { clock } = this.transport;
    if (!clock.isPlaying()) return [];

    const state = this.transport.getState();
    const timeline = state.timeline;
    const sample = this.transport.sample(nowMs);
    if (sample.finished || !clock.isPlaying()) return [];

    const msPerQuarter = clock.millisecondsPerQuarter();
    const beat = sample.absoluteBeat;
    const loopStart = clock.getLoopStart();
    const loopLength = clock.getLoopBeats();
    const loopEnd = loopStart + loopLength;
    const until = Math.min(
      beat + this.lookaheadMs / msPerQuarter,
      state.loopEnabled ? Number.POSITIVE_INFINITY : loopEnd,
    );
    if (until <= this.cursor) return [];

    const from = Math.max(this.cursor, beat - this.lateGraceMs / msPerQuarter);
    const scheduled: ScheduledSessionAttack[] = [];
    const pool = collectTimelineAttacks(timeline);
    const activeEpoch = this.currentEpoch;

    const firstLap = Math.max(0, Math.floor((from - loopStart) / loopLength));
    for (let lap = firstLap; loopStart + lap * loopLength < until; lap++) {
      const lapBase = loopStart + lap * loopLength;
      for (const item of pool) {
        const sessionBeat = item.attack.beat;
        // Include only attacks belonging to [loopStart, loopEnd).
        if (sessionBeat < loopStart || sessionBeat >= loopEnd) continue;
        const absBeat = lapBase + (sessionBeat - loopStart);
        const carry =
          this.resumeSustain &&
          absBeat < from &&
          absBeat + item.attack.duration > beat;
        if (!carry && (absBeat < from || absBeat >= until)) continue;

        const key = `${sample.traversal}|${lap}|${item.eventId}|${item.stringIndex}|${absBeat}`;
        if (this.emittedKeys.has(key)) continue;
        this.emittedKeys.add(key);

        const payload: ScheduledSessionAttack = {
          epoch: activeEpoch,
          entryId: item.entryId,
          segmentId: item.segmentId,
          eventId: item.eventId,
          traversal: sample.traversal,
          lap,
          sessionBeat,
          absoluteBeat: absBeat,
          delayMs: Math.max(0, (absBeat - beat) * msPerQuarter),
          attack: item.attack,
          carry,
        };
        const source = play(payload);
        const tracked: TrackedQueuedSource = {
          epoch: activeEpoch,
          absoluteBeat: absBeat,
          endBeat: absBeat + item.attack.duration,
          source,
        };
        this.queued.add(tracked);
        source.onended = () => this.queued.delete(tracked);
        this.scheduledCount += 1;
        scheduled.push(payload);
      }
    }

    this.resumeSustain = false;
    this.cursor = until;
    return scheduled;
  }
}

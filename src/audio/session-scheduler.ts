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

import type { DeadStrum } from "../renderer/highway-songs";
import type {
  SessionSegment,
  SessionTimeline,
} from "../renderer/session-timeline";
import type { SessionTransport } from "../renderer/session-transport";
import { deadRake } from "./clean-guitar";
import {
  type PlaybackMode,
  guitarPerformance,
  performNotes,
} from "./guitar-performance";
import type { GuitarInstrument } from "./instrument-library";
import {
  DEFAULT_LATE_GRACE_MS,
  DEFAULT_LOOKAHEAD_MS,
  DEFAULT_PUMP_INTERVAL_MS,
  type GuitarAttack,
  playGuitarAttack,
  stringAttacks,
} from "./lab-backing";

export interface ScheduledSourceHandle {
  stop: () => void;
  onended?: ((event: Event) => void) | null;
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
  /** Position within the note when restarting a sustain. */
  readonly elapsedMs: number;
  readonly attack: GuitarAttack | DeadStrum;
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

function collectTimelineAttacks(
  segments: readonly SessionSegment[],
  mode: PlaybackMode,
): {
  readonly entryId: string;
  readonly segmentId: string;
  readonly eventId: string;
  readonly stringIndex: number;
  readonly attack: GuitarAttack | DeadStrum;
}[] {
  const out: {
    entryId: string;
    segmentId: string;
    eventId: string;
    stringIndex: number;
    attack: GuitarAttack | DeadStrum;
  }[] = [];
  for (const segment of segments) {
    if (segment.status !== "ready") continue;
    if (segment.score) {
      const { entryId, segmentId, startBeat, score } = segment;
      for (const note of guitarPerformance(score, mode)) {
        out.push({
          entryId,
          segmentId,
          eventId: `${segmentId}:${note.id}`,
          stringIndex: note.string,
          attack: { ...note, beat: startBeat + note.beat },
        });
      }
      for (const rake of score.rakes ?? []) {
        out.push({
          entryId,
          segmentId,
          eventId: `${segmentId}:${rake.id}`,
          stringIndex: -1,
          attack: { ...rake, beat: startBeat + rake.beat },
        });
      }
      continue;
    }
    const notes = segment.events.flatMap(({ event, id, beat, duration }) =>
      stringAttacks(event, { id, beat, duration }),
    );
    for (const attack of performNotes(notes, segment.endBeat, mode)) {
      out.push({
        entryId: segment.entryId,
        segmentId: segment.segmentId,
        eventId: attack.id,
        stringIndex: attack.string,
        attack,
      });
    }
  }
  return out.sort((a, b) => a.attack.beat - b.attack.beat);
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
  private readonly emittedKeys = new Map<string, number>();
  private retainedLap = 0;
  private cachedTimeline?: SessionTimeline;
  private cachedDetached?: SessionSegment | null;
  private attacks: ReturnType<typeof collectTimelineAttacks> = [];
  private scheduledCount = 0;
  private canceledCount = 0;
  private sustainedPreservedCount = 0;

  constructor(
    private readonly transport: SessionTransport,
    options: SessionSchedulerOptions = {},
    private readonly mode: PlaybackMode = "natural",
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
      retainedAttacks: this.emittedKeys.size,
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

  /** Re-anchor the queue when a suspended audio context resumes. */
  restartAt(nowMs: number): void {
    this.cancelAll();
    this.cursor = this.transport.clock.loopAt(nowMs).absoluteBeat;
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
    for (const [key, attackBeat] of this.emittedKeys) {
      if (attackBeat >= fromBeat) {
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
      if (invalidation.reanchor) {
        this.emittedKeys.clear();
        this.cursor = this.transport.clock.loopAt(nowMs).absoluteBeat;
      }
    }
  }

  /**
   * Pumps scheduled guitar events across contiguous segments inside the
   * lookahead window without restarting `AudioContext` or inserting count-in.
   */
  fill(
    nowMs: number,
    play: (item: ScheduledSessionAttack) => ScheduledSourceHandle | undefined,
  ): ScheduledSessionAttack[] {
    this.syncInvalidation(nowMs);
    const { clock } = this.transport;
    if (!clock.isPlaying()) return [];

    const sample = this.transport.sample(nowMs);
    // Sampling can itself advance a detached segment and invalidate the queue.
    this.syncInvalidation(nowMs);
    if (sample.finished || !clock.isPlaying()) return [];
    const state = this.transport.getState();
    const timeline = state.timeline;

    const msPerQuarter = clock.millisecondsPerQuarter();
    const beat = sample.absoluteBeat;
    const loopStart = clock.getLoopStart();
    const loopLength = clock.getLoopBeats();
    const loopEnd = loopStart + loopLength;
    const until = Math.min(
      beat + this.lookaheadMs / msPerQuarter,
      this.transport.getSchedulingEnd(),
    );
    if (until <= this.cursor) return [];

    const from = Math.max(this.cursor, beat - this.lateGraceMs / msPerQuarter);
    const scheduled: ScheduledSessionAttack[] = [];
    if (
      this.cachedTimeline !== timeline ||
      this.cachedDetached !== state.detachedSegment
    ) {
      this.cachedTimeline = timeline;
      this.cachedDetached = state.detachedSegment;
      this.attacks = collectTimelineAttacks(
        state.detachedSegment ? [state.detachedSegment] : timeline.segments,
        this.mode,
      );
    }
    const activeEpoch = this.currentEpoch;

    const firstLap = Math.max(0, Math.floor((from - loopStart) / loopLength));
    if (firstLap !== this.retainedLap) {
      const boundary = loopStart + firstLap * loopLength;
      for (const [key, attackBeat] of this.emittedKeys) {
        if (attackBeat < boundary) this.emittedKeys.delete(key);
      }
      this.retainedLap = firstLap;
    }
    for (let lap = firstLap; loopStart + lap * loopLength < until; lap++) {
      const lapBase = loopStart + lap * loopLength;
      // Only a resume needs to scan earlier sustained voices.
      let low = 0;
      let high = this.attacks.length;
      while (!this.resumeSustain && low < high) {
        const mid = Math.floor((low + high) / 2);
        const candidate = this.attacks[mid];
        if (candidate && lapBase + (candidate.attack.beat - loopStart) < from)
          low = mid + 1;
        else high = mid;
      }
      for (let index = low; index < this.attacks.length; index++) {
        const item = this.attacks[index];
        if (!item) break;
        const sessionBeat = item.attack.beat;
        // Include only attacks belonging to [loopStart, loopEnd).
        if (sessionBeat < loopStart) continue;
        if (
          sessionBeat >= loopEnd ||
          lapBase + (sessionBeat - loopStart) >= until
        )
          break;
        const absBeat = lapBase + (sessionBeat - loopStart);
        const carry =
          this.resumeSustain &&
          "midi" in item.attack &&
          absBeat < from &&
          absBeat + item.attack.duration > beat;
        if (!carry && (absBeat < from || absBeat >= until)) continue;

        const key = `${sample.traversal}|${lap}|${item.eventId}|${item.stringIndex}|${absBeat}`;
        if (this.emittedKeys.has(key)) continue;
        this.emittedKeys.set(key, absBeat);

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
          elapsedMs: Math.max(0, (beat - absBeat) * msPerQuarter),
          attack:
            item.attack.duration > loopEnd - sessionBeat
              ? { ...item.attack, duration: loopEnd - sessionBeat }
              : item.attack,
          carry,
        };
        const source = play(payload);
        if (!source) continue;
        const tracked: TrackedQueuedSource = {
          epoch: activeEpoch,
          absoluteBeat: absBeat,
          endBeat: absBeat + payload.attack.duration,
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

/** Drive the session queue on the same audio time base used by the Stage. */
export function runSessionAudio(
  transport: SessionTransport,
  context: AudioContext,
  options: {
    readonly mode?: PlaybackMode;
    readonly guitar: () => boolean;
    readonly gap: () => boolean;
    readonly instrument: () => GuitarInstrument | undefined;
    readonly output: AudioNode;
    readonly onGuitarCue: (untilMs: number) => void;
  },
): () => void {
  const scheduler = new SessionAudioScheduler(transport, {}, options.mode);
  let interrupted = context.state !== "running";
  let stopped = false;
  const pump = () => {
    if (stopped) return;
    if (context.state !== "running") {
      scheduler.cancelAll();
      interrupted = true;
      return;
    }
    const now = context.currentTime * 1000;
    if (interrupted) {
      scheduler.restartAt(now);
      interrupted = false;
    }
    scheduler.fill(now, (item) => {
      if (!options.guitar() || (options.gap() && item.lap % 2)) return;
      const { attack } = item;
      const endMs = attack.duration * transport.clock.millisecondsPerQuarter();
      const startMs = now + item.delayMs;
      if (!("midi" in attack)) {
        options.onGuitarCue(startMs + endMs);
        return deadRake(
          context,
          startMs / 1000,
          attack.strum.direction,
          endMs / 1000,
          options.output,
          attack.strum.percussion,
          options.instrument()?.bank,
        );
      }
      const durationMs =
        Math.min(endMs, attack.palmMute ? 130 : Number.POSITIVE_INFINITY) -
        item.elapsedMs;
      if (durationMs <= 0) return;
      options.onGuitarCue(startMs + durationMs);
      return playGuitarAttack(
        context,
        {
          ...attack,
          beatMs: transport.clock.millisecondsPerQuarter(),
          carry: item.carry,
          elapsedMs: item.elapsedMs,
          durationMs,
        },
        startMs / 1000,
        options.instrument(),
        options.output,
      );
    });
  };
  context.addEventListener("statechange", pump);
  const timer = setInterval(pump, scheduler.pumpIntervalMs);
  pump();
  return () => {
    stopped = true;
    clearInterval(timer);
    context.removeEventListener("statechange", pump);
    scheduler.cancelAll();
  };
}

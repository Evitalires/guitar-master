/**
 * Shared transport clock for the Mock Loop.
 *
 * The staff, the TAB highway and the static fretboard all read the same
 * instance, so their playheads agree to the frame without sharing any Svelte
 * state. The clock is deliberately DOM-free and only does arithmetic, which
 * keeps `bun test` able to cover pause/resume, tempo changes and loop wrapping.
 */

export interface PlaybackClockOptions {
  /** Quarter-note beats in one loop. */
  readonly loopBeats: number;
  /** First included beat. The exclusive end is loopStartBeat + loopBeats. */
  readonly loopStartBeat?: number;
  readonly bpm: number;
  /** Quarter notes per written tempo pulse. Defaults to one for existing charts. */
  readonly tempoUnitQuarters?: number;
  readonly playing?: boolean;
  /** Initial lead-in in quarter notes before beat zero. */
  readonly countInBeats?: number;
  readonly startBeat?: number;
  /** The final lap for a one-shot run. Undefined allows normal wrapping. */
  readonly finalLap?: () => number | undefined;
}

function loopLength(beats: number): number {
  return Number.isFinite(beats) && beats > 0 ? beats : 1;
}

/** Wraps a beat position into `[0, loopBeats)`. */
export function wrapBeat(beat: number, loopBeats: number): number {
  const size = loopLength(loopBeats);
  const wrapped = beat % size;
  return wrapped < 0 ? wrapped + size : wrapped;
}

export interface LoopPosition {
  readonly absoluteBeat: number;
  readonly beat: number;
  readonly lap: number;
  readonly traversal: number;
}

export interface AttackOccurrence {
  readonly eventId: string;
  readonly traversal: number;
  readonly lap: number;
  readonly absoluteBeat: number;
}

export class PlaybackClock {
  private loopStart: number;
  private traversal = 0;
  private traversalStart: number;
  private loopBeats: number;
  private bpm: number;
  private tempoUnitQuarters: number;
  private speed = 1;
  private playing: boolean;
  /** Beat reached at the moment the current play segment started. */
  private anchorBeat: number;
  /** Timestamp (milliseconds) the current play segment started. */
  private anchorMs: number;
  /** Beat to resume from while paused. */
  private pausedBeat: number;
  private readonly finalLap?: PlaybackClockOptions["finalLap"];

  constructor(options: PlaybackClockOptions, nowMs = 0) {
    this.finalLap = options.finalLap;
    this.loopStart = options.loopStartBeat ?? 0;
    if (!Number.isFinite(this.loopStart) || this.loopStart < 0) {
      throw new RangeError("Loop start must be finite and nonnegative");
    }
    this.loopBeats = loopLength(options.loopBeats);
    this.bpm = Math.max(1, options.bpm);
    this.tempoUnitQuarters = options.tempoUnitQuarters ?? 1;
    if (
      !Number.isFinite(this.tempoUnitQuarters) ||
      this.tempoUnitQuarters <= 0
    ) {
      throw new RangeError("Tempo unit must be finite and positive");
    }
    this.playing = options.playing ?? true;
    const countIn = options.countInBeats ?? 0;
    if (!Number.isFinite(countIn) || countIn < 0) {
      throw new RangeError("Count-in must be finite and nonnegative");
    }
    if (
      countIn > 0 &&
      (this.loopStart !== 0 || (options.startBeat ?? 0) !== 0)
    ) {
      throw new RangeError("Count-in must lead into beat zero");
    }
    const start =
      countIn > 0
        ? -countIn
        : Math.max(this.loopStart, options.startBeat ?? this.loopStart);
    this.anchorBeat = start;
    this.traversalStart = start;
    this.anchorMs = nowMs;
    this.pausedBeat = start;
  }

  isPlaying(): boolean {
    return this.playing;
  }

  getLoopBeats(): number {
    return this.loopBeats;
  }

  getLoopStart(): number {
    return this.loopStart;
  }

  getLoopEnd(): number {
    return this.loopStart + this.loopBeats;
  }

  getTraversal(): number {
    return this.traversal;
  }

  getSpeed(): number {
    return this.speed;
  }

  /**
   * Updates the active loop interval on this persistent clock instance.
   * Preserves the playhead position whenever it remains inside the new range.
   */
  setLoopRange(
    loopStart: number,
    loopBeats: number,
    nowMs: number,
    options: { readonly preserveTraversal?: boolean } = {},
  ): void {
    if (!Number.isFinite(loopStart) || loopStart < 0) {
      throw new RangeError("Loop start must be finite and nonnegative");
    }
    const nextLength = loopLength(loopBeats);
    const current = this.absoluteAt(nowMs);
    const currentVisible = Math.max(0, this.positionAt(nowMs));
    const insideNewRange =
      currentVisible >= loopStart && currentVisible < loopStart + nextLength;
    const target =
      current < 0 ? current : insideNewRange ? currentVisible : loopStart;
    const changedRange =
      loopStart !== this.loopStart || nextLength !== this.loopBeats;
    this.loopStart = loopStart;
    this.loopBeats = nextLength;
    if (!changedRange) return;
    if (options.preserveTraversal && insideNewRange) {
      this.reanchor(target, nowMs);
    } else {
      this.beginTraversal(target, nowMs);
    }
  }

  getBpm(): number {
    return this.bpm;
  }

  millisecondsPerQuarter(): number {
    return 60_000 / (this.bpm * this.tempoUnitQuarters * this.speed);
  }

  private absoluteAt(nowMs: number): number {
    // A queued animation frame can predate a resume, seek or rate change.
    // The new segment starts at its anchor, including a signed count-in.
    if (this.playing && nowMs < this.anchorMs) return this.anchorBeat;
    const beat = this.playing
      ? this.anchorBeat +
        ((nowMs - this.anchorMs) *
          this.bpm *
          this.tempoUnitQuarters *
          this.speed) /
          60_000
      : this.pausedBeat;
    const { lap, boundary } = this.nearestBoundary(beat);
    if (lap < 0) {
      return beat;
    }
    // Timestamp rounding and beat arithmetic both contribute error.
    // Convert timestamp precision to quarter notes before adding it.
    const timestampScale = this.playing
      ? (Math.max(Math.abs(nowMs), Math.abs(this.anchorMs)) *
          this.bpm *
          this.tempoUnitQuarters *
          this.speed) /
        60_000
      : 0;
    const tolerance = Math.min(
      Number.EPSILON *
        (Math.max(
          Math.abs(this.anchorBeat),
          Math.abs(beat),
          Math.abs(boundary),
        ) +
          timestampScale),
      this.loopBeats / 4,
    );
    return Math.abs(beat - boundary) <= tolerance ? boundary : beat;
  }

  private nearestBoundary(beat: number): { lap: number; boundary: number } {
    const lap = Math.round((beat - this.loopStart) / this.loopBeats);
    return { lap, boundary: this.loopStart + lap * this.loopBeats };
  }

  private wrap(beat: number): number {
    if (beat === this.nearestBoundary(beat).boundary) {
      return this.loopStart;
    }
    return this.loopStart + wrapBeat(beat - this.loopStart, this.loopBeats);
  }

  /** Signed quarter notes during the initial count-in, then the loop beat. */
  positionAt(nowMs: number): number {
    const raw = this.absoluteAt(nowMs);
    const finalLap = this.finalLap?.();
    if (
      finalLap !== undefined &&
      raw >= this.getLoopEnd() + finalLap * this.loopBeats
    )
      return this.getLoopEnd();
    return this.anchorBeat < 0 && raw < 0 ? raw : this.wrap(raw);
  }

  loopAt(nowMs: number): LoopPosition {
    const absoluteBeat = this.absoluteAt(nowMs);
    const { lap, boundary } = this.nearestBoundary(absoluteBeat);
    return {
      absoluteBeat,
      beat: this.beatAt(nowMs),
      lap: Math.max(
        0,
        absoluteBeat === boundary
          ? lap
          : Math.floor((absoluteBeat - this.loopStart) / this.loopBeats),
      ),
      traversal: this.traversal,
    };
  }

  /** Enumerate one written attack since the traversal began or after a prior read. */
  occurrencesThrough(
    event: { readonly id: string; readonly beat: number },
    nowMs: number,
    after?: LoopPosition,
  ): AttackOccurrence[] {
    const occurrences: AttackOccurrence[] = [];
    if (
      event.beat < this.loopStart ||
      event.beat >= this.loopStart + this.loopBeats
    ) {
      return occurrences;
    }
    const current = this.loopAt(nowMs);
    if (!Number.isSafeInteger(current.lap)) {
      throw new RangeError(
        "Occurrence window must have a finite, safe lap count",
      );
    }
    const previous = after?.traversal === this.traversal ? after : undefined;
    for (let lap = previous?.lap ?? 0; lap <= current.lap; lap++) {
      const absoluteBeat = event.beat + lap * this.loopBeats;
      if (
        absoluteBeat >= this.traversalStart &&
        (!previous || absoluteBeat > previous.absoluteBeat) &&
        absoluteBeat <= current.absoluteBeat
      ) {
        occurrences.push({
          eventId: event.id,
          traversal: this.traversal,
          lap,
          absoluteBeat,
        });
      }
    }
    return occurrences;
  }

  /** Hold the visible playhead at zero until the material starts. */
  beatAt(nowMs: number): number {
    return Math.max(0, this.positionAt(nowMs));
  }

  /** Current loop position in `[0, 1)`. */
  progressAt(nowMs: number): number {
    return (this.beatAt(nowMs) - this.loopStart) / this.loopBeats;
  }

  setPlaying(playing: boolean, nowMs: number): void {
    if (playing === this.playing) {
      return;
    }
    const beat = this.absoluteAt(nowMs);
    if (playing) {
      this.anchorBeat = beat;
      this.anchorMs = nowMs;
      this.playing = true;
      return;
    }
    this.pausedBeat = beat;
    this.playing = false;
  }

  /** Moves the playhead to an absolute beat without leaving the loop. */
  seek(beat: number, nowMs: number): void {
    this.beginTraversal(this.wrap(beat), nowMs);
  }

  /** First visible beat after a seek. Subsequent laps start with fresh context. */
  getTraversalStart(): number {
    return this.traversalStart;
  }

  private beginTraversal(beat: number, nowMs: number): void {
    this.traversal++;
    this.traversalStart = beat;
    this.reanchor(beat, nowMs);
  }

  private reanchor(position: number, nowMs: number): void {
    this.anchorBeat = position;
    this.pausedBeat = position;
    this.anchorMs = nowMs;
  }

  /**
   * Updates tempo and loop length while keeping the current beat, so the
   * transport can change songs or BPM without teleporting the playhead.
   */
  configure(
    loopBeats: number,
    bpm: number,
    nowMs: number,
    unit = this.tempoUnitQuarters,
  ): void {
    if (!Number.isFinite(unit) || unit <= 0) {
      throw new RangeError("Tempo unit must be finite and positive");
    }
    const length = loopLength(loopBeats);
    const resized = length !== this.loopBeats;
    const beat = resized ? this.positionAt(nowMs) : this.absoluteAt(nowMs);
    this.loopBeats = length;
    this.bpm = Math.max(1, bpm);
    this.tempoUnitQuarters = unit;
    if (resized) {
      this.beginTraversal(beat < 0 ? beat : this.wrap(beat), nowMs);
    } else {
      this.reanchor(beat, nowMs);
    }
  }

  restart(nowMs: number, countInBeats = 0): void {
    if (
      !Number.isFinite(countInBeats) ||
      countInBeats < 0 ||
      (countInBeats > 0 && this.loopStart !== 0)
    ) {
      throw new RangeError("Count-in must lead into beat zero");
    }
    this.beginTraversal(this.loopStart - countInBeats, nowMs);
  }

  /** Changes the playback rate while preserving the written tempo and playhead. */
  setSpeed(speed: number, nowMs: number): void {
    if (!Number.isFinite(speed) || speed <= 0) {
      throw new RangeError("Playback speed must be finite and positive");
    }
    this.reanchor(this.absoluteAt(nowMs), nowMs);
    this.speed = speed;
  }
}

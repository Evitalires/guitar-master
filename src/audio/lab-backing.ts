import type { Expression } from "../engine/expression";
import { STANDARD_TUNING } from "../engine/technique";
import type { TimelineEvent } from "../engine/types";
import type { GuitarGesture, Strum } from "../renderer/highway-mock";
import type { DeadStrum } from "../renderer/highway-songs";
import type { PlaybackClock } from "../renderer/playback-clock";
import {
  type LabMix,
  type LabPulse,
  type LabVoice,
  planPulses,
} from "../renderer/player-lab";
import {
  type BridgeBank,
  cleanString,
  deadRake,
  loadBridge,
} from "./clean-guitar";
import { type PlaybackMode, performNotes } from "./guitar-performance";
import type { GuitarInstrument } from "./instrument-library";

/** Initial configurable scheduler parameters (ADR-015 · P3). */
export const DEFAULT_PUMP_INTERVAL_MS = 25;
export const DEFAULT_LOOKAHEAD_MS = 120;
export const DEFAULT_LATE_GRACE_MS = 15;

/** Each run owns and cancels its queued sources. */
export class LabBacking {
  private context?: AudioContext;
  private samples?: BridgeBank;
  get sampleCount() {
    return this.samples?.size ?? 0;
  }

  async enable(): Promise<boolean> {
    this.context ??= new AudioContext({ latencyHint: "interactive" });
    if (this.context.state !== "running") await this.context.resume();
    this.samples = await loadBridge(this.context, this.samples);
    return this.context.state === "running";
  }

  close(): void {
    void this.context?.close();
  }

  run(
    clock: PlaybackClock,
    pulses: readonly LabPulse[],
    mix: LabMix,
    startBeat: number,
    practice?: {
      context: AudioContext;
      bridge?: BridgeBank;
      instrument?: () => GuitarInstrument | undefined;
      guitarOutput?: AudioNode;
      loop: boolean;
      endBeat?: () => number;
      onCue: (untilMs: number) => void;
      onGuitarCue?: (untilMs: number) => void;
    },
    guitar: readonly GuitarAttack[] = [],
    rakes: readonly DeadStrum[] = [],
  ) {
    const context = practice?.context ?? this.context;
    if (!context || !clock.isPlaying()) return;
    const queue = new LabQueue(
      clock,
      pulses,
      mix,
      startBeat,
      practice?.loop,
      guitar,
      rakes,
      practice?.endBeat,
    );
    let interrupted = context.state !== "running";
    const pump = () => {
      if (context.state !== "running") {
        queue.cancel();
        interrupted = true;
        return;
      }
      const audioNow = context.currentTime;
      const now = practice ? audioNow * 1000 : performance.now();
      if (interrupted) {
        queue.restartAt(clock.loopAt(now).absoluteBeat - clock.getLoopStart());
        interrupted = false;
      }
      queue.fill(now, (voice, delayMs, pluck, rake) => {
        if (voice === "rake" && rake) {
          practice?.onGuitarCue?.(
            now + delayMs + rake.duration * clock.millisecondsPerQuarter(),
          );
          return deadRake(
            context,
            audioNow + delayMs / 1000,
            rake.strum.direction,
            (rake.duration * clock.millisecondsPerQuarter()) / 1000,
            practice?.guitarOutput,
            rake.strum.percussion,
            practice?.instrument?.()?.bank ?? practice?.bridge ?? this.samples,
          );
        }
        if (pluck) {
          practice?.onGuitarCue?.(now + delayMs + pluck.durationMs);
          return playGuitarAttack(
            context,
            pluck,
            audioNow + delayMs / 1000,
            practice?.instrument?.(),
            practice?.guitarOutput,
            practice ? practice.bridge : this.samples,
          );
        }
        if (voice === "guitar" || voice === "rake")
          throw new Error("Missing pluck");
        practice?.onCue(now + delayMs + 100);
        return playCue(context, voice, audioNow + delayMs / 1000);
      });
    };
    context.addEventListener("statechange", pump);
    pump();
    const timer = window.setInterval(pump, DEFAULT_PUMP_INTERVAL_MS);
    return () => {
      window.clearInterval(timer);
      context.removeEventListener("statechange", pump);
      queue.cancel();
    };
  }
}

type CueSource = Pick<OscillatorNode, "stop" | "onended">;

/** The timer and Web Audio are replaceable by injected time and fake sources. */
export class LabQueue {
  private resumeSustain = true;
  private readonly queued = new Set<CueSource>();

  constructor(
    private readonly clock: PlaybackClock,
    private readonly pulses: readonly LabPulse[],
    private readonly mix: LabMix,
    private cursor: number,
    private readonly loop = true,
    private readonly guitar: readonly GuitarAttack[] = [],
    private readonly rakes: readonly DeadStrum[] = [],
    private readonly endBeat?: () => number,
  ) {}

  fill(
    now: number,
    play: (
      voice: LabVoice | "guitar" | "rake",
      delayMs: number,
      pluck?: Pluck,
      rake?: DeadStrum,
    ) => CueSource,
  ): void {
    if (!this.clock.isPlaying()) return;
    const ms = this.clock.millisecondsPerQuarter();
    const beat =
      this.clock.loopAt(now).absoluteBeat - this.clock.getLoopStart();
    // Drop stale cues if the page was throttled instead of replaying a burst.
    const until = Math.min(
      beat + DEFAULT_LOOKAHEAD_MS / ms,
      this.endBeat?.() ??
        (this.loop ? Number.POSITIVE_INFINITY : this.clock.getLoopBeats()),
    );
    if (until <= this.cursor) return;
    const cues = planPulses(
      this.pulses,
      this.clock.getLoopBeats(),
      Math.max(this.cursor, beat - DEFAULT_LATE_GRACE_MS / ms),
      until,
      this.mix,
    );
    for (const cue of cues) {
      const source = play(
        cue.voice,
        Math.max(0, (cue.absoluteBeat - beat) * ms),
      );
      this.queued.add(source);
      source.onended = () => this.queued.delete(source);
    }
    const length = this.clock.getLoopBeats();
    const from = Math.max(this.cursor, beat - DEFAULT_LATE_GRACE_MS / ms);
    for (
      let lap = Math.max(0, Math.floor(from / length));
      lap * length < until;
      lap++
    ) {
      if (this.mix.gap && lap % 2) continue;
      for (const rake of this.rakes) {
        const q = lap * length + rake.beat;
        if (q < from || q >= until) continue;
        const source = play(
          "rake",
          Math.max(0, (q - beat) * ms),
          undefined,
          rake,
        );
        this.queued.add(source);
        source.onended = () => this.queued.delete(source);
      }
      for (const note of this.guitar) {
        const q = lap * length + note.beat;
        const carry =
          this.resumeSustain &&
          q < from &&
          q + note.duration > beat &&
          (!note.palmMute || (beat - q) * ms < 130);
        if ((!carry && q < from) || q >= until) continue;
        const durationMs =
          Math.min(
            Math.min(note.duration, length - note.beat) * ms,
            note.palmMute ? 130 : Number.POSITIVE_INFINITY,
          ) - Math.max(0, (beat - q) * ms);
        if (durationMs <= 0) continue;
        const source = play("guitar", Math.max(0, (q - beat) * ms), {
          ...note,
          beatMs: ms,
          carry,
          elapsedMs: Math.max(0, (beat - q) * ms),
          durationMs,
        });
        this.queued.add(source);
        source.onended = () => this.queued.delete(source);
      }
    }
    this.resumeSustain = false;
    this.cursor = until;
  }

  cancel(): void {
    for (const source of this.queued) source.stop();
    this.queued.clear();
  }

  restartAt(beat: number): void {
    this.resumeSustain = true;
    this.cursor = beat;
  }
}

export function playCue(
  context: BaseAudioContext,
  voice: LabVoice,
  at: number,
) {
  const source = context.createOscillator();
  const envelope = context.createGain();
  const drum = voice === "kick" || voice === "snare";
  const duration = drum ? 0.1 : 0.045;
  source.type = voice === "snare" ? "triangle" : "sine";
  const hz = { count: 1200, accent: 1500, click: 950, kick: 166, snare: 410 };
  source.frequency.setValueAtTime(hz[voice], at);
  if (drum)
    source.frequency.exponentialRampToValueAtTime(
      voice === "kick" ? 50 : 160,
      at + duration,
    );
  envelope.gain.setValueAtTime(drum ? 0.14 : 0.08, at);
  envelope.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  source.connect(envelope).connect(context.destination);
  source.start(at);
  source.stop(at + duration);
  return source;
}

export interface GuitarAttack extends Expression {
  slideToFret?: number;
  beat: number;
  midi: number;
  duration: number;
  palmMute?: boolean;
  strumMs?: number;
  string?: number;
  playbackMode?: PlaybackMode;
  directBeats?: number;
  responses?: readonly import("./guitar-performance").StringResponse[];
  dampingMs?: number;
  beatMs?: number;
  alternatePick?: boolean;
  performanceGain?: number;
  pickColor?: number;
  fret?: number;
  gesture?: GuitarGesture;
  strum?: Strum;
}
export type Pluck = GuitarAttack & {
  elapsedMs: number;
  durationMs: number;
  carry: boolean;
};

const oscillatorBank: BridgeBank = new Map();
export function playGuitarAttack(
  context: AudioContext,
  note: Pluck,
  at: number,
  instrument?: GuitarInstrument,
  output?: AudioNode,
  bridge?: BridgeBank,
) {
  const bank =
    instrument?.bank ??
    bridge ??
    (note.graceFret !== undefined ||
    note.slideToFret !== undefined ||
    note.gesture ||
    note.dynamic ||
    note.accent ||
    note.releaseMs ||
    note.palmMute
      ? oscillatorBank
      : undefined);
  return bank
    ? cleanString(context, bank, note, at, instrument?.id, output)
    : playString(context, note, at, output);
}

export function stringAttacks<T extends { beat: number; duration: number }>(
  event: TimelineEvent,
  time: T,
) {
  return STANDARD_TUNING.flatMap((open, string) => {
    const fret =
      event.kind === "chord"
        ? event.frets[string]
        : string === 5 - event.row
          ? event.fret
          : null;
    if (fret == null) return [];
    return [
      {
        ...time,
        string,
        fret,
        midi: open + fret,
        sweep: event.kind === "chord",
      },
    ];
  });
}

export function practiceGuitar(
  events: readonly TimelineEvent[],
  start: number,
  end: number,
  mode: PlaybackMode = "natural",
): GuitarAttack[] {
  const notes = events.flatMap((event) => {
    if (event.beat < start || event.beat >= end) return [];
    const time = {
      beat: event.beat - start,
      duration: Math.min(event.duration, end - event.beat),
    };
    return stringAttacks(event, time);
  });
  return performNotes(notes, end - start, mode);
}

// A bright pluck loses its upper partials faster than its fundamental.
function playString(
  context: AudioContext,
  note: Pluck,
  start: number,
  output: AudioNode = context.destination,
) {
  const duration = note.durationMs / 1000;
  const at =
    start +
    Math.min(duration / 3, (note.carry ? 0 : (note.strumMs ?? 0)) / 1000);
  const end = start + duration;
  const hz = 440 * 2 ** ((note.midi - 69) / 12);
  const source = context.createOscillator();
  source.type = "triangle";
  source.frequency.setValueAtTime(hz * (note.carry ? 1 : 1.006), at);
  source.frequency.setTargetAtTime(hz, at, 0.012);
  const tone = context.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.setValueAtTime(
    hz * (note.carry || note.palmMute ? 3 : 12),
    at,
  );
  tone.frequency.setTargetAtTime(hz * 1.4, at, 0.08);
  const envelope = context.createGain();
  const attack = at + Math.min(0.004, (end - at) / 4);
  envelope.gain.setValueAtTime(0, at);
  const gain = note.performanceGain ?? 1;
  envelope.gain.linearRampToValueAtTime(
    (note.carry ? 0.035 : 0.105) * gain,
    attack,
  );
  envelope.gain.exponentialRampToValueAtTime(
    0.035 * gain,
    attack + (end - attack) * 0.72,
  );
  envelope.gain.exponentialRampToValueAtTime(0.0001, end);
  source.connect(tone).connect(envelope).connect(output);
  source.start(at);
  source.stop(end);
  return source;
}

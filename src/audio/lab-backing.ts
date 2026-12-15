import type { PlaybackClock } from "../renderer/playback-clock";
import {
  type LabMix,
  type LabPulse,
  type LabVoice,
  planPulses,
} from "../renderer/player-lab";

/** Styleguide-only synthesis. Each run owns and cancels its queued sources. */
export class LabBacking {
  private context?: AudioContext;

  async enable(): Promise<boolean> {
    this.context ??= new AudioContext({ latencyHint: "interactive" });
    if (this.context.state !== "running") await this.context.resume();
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
  ) {
    const context = this.context;
    if (!context || !clock.isPlaying()) return;
    const queue = new LabQueue(clock, pulses, mix, startBeat);
    let interrupted = context.state !== "running";
    const pump = () => {
      if (context.state !== "running") {
        queue.cancel();
        interrupted = true;
        return;
      }
      const now = performance.now();
      if (interrupted) {
        queue.restartAt(clock.loopAt(now).absoluteBeat);
        interrupted = false;
      }
      const audioNow = context.currentTime;
      queue.fill(now, (voice, delayMs) =>
        playCue(context, voice, audioNow + delayMs / 1000),
      );
    };
    context.addEventListener("statechange", pump);
    pump();
    const timer = window.setInterval(pump, 25);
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
  private readonly queued = new Set<CueSource>();

  constructor(
    private readonly clock: PlaybackClock,
    private readonly pulses: readonly LabPulse[],
    private readonly mix: LabMix,
    private cursor: number,
  ) {}

  fill(
    now: number,
    play: (voice: LabVoice, delayMs: number) => CueSource,
  ): void {
    if (!this.clock.isPlaying()) return;
    const ms = this.clock.millisecondsPerQuarter();
    const beat = this.clock.loopAt(now).absoluteBeat;
    // Drop stale cues if the page was throttled instead of replaying a burst.
    const until = beat + 120 / ms;
    const cues = planPulses(
      this.pulses,
      this.clock.getLoopBeats(),
      Math.max(this.cursor, beat - 15 / ms),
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
    this.cursor = until;
  }

  cancel(): void {
    for (const source of this.queued) source.stop();
    this.queued.clear();
  }

  restartAt(beat: number): void {
    this.cursor = beat;
  }
}

function playCue(context: AudioContext, voice: LabVoice, at: number) {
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

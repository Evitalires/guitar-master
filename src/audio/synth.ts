import { STANDARD_TUNING_MIDI } from "../engine/theory";
import type { TimelineEvent } from "../engine/types";

export class ReferenceSynth {
  private ctx?: AudioContext;
  private readonly voices = new Set<OscillatorNode>();

  getContext(): AudioContext {
    this.ctx ??= new AudioContext({ latencyHint: "interactive" });
    return this.ctx;
  }

  async resume(): Promise<AudioContext> {
    const ctx = this.getContext();
    if (ctx.state !== "running") await ctx.resume();
    if (ctx.state !== "running") throw new Error("Audio unavailable");
    return ctx;
  }

  tone(hz: number) {
    this.stop();
    const ctx = this.getContext();
    const start = ctx.currentTime;
    const voice = ctx.createOscillator();
    const gain = ctx.createGain();
    voice.frequency.value = hz;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.12, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.5);
    voice.connect(gain).connect(ctx.destination);
    voice.onended = () => this.voices.delete(voice);
    this.voices.add(voice);
    voice.start(start);
    voice.stop(start + 1.5);
    return (start + 1.5) * 1000;
  }

  stop() {
    for (const voice of this.voices) voice.stop();
    this.voices.clear();
  }

  close() {
    this.stop();
    void this.ctx?.close();
  }

  /** Schedule from one audio anchor. Returns the last expected end in ms. */
  reference(
    events: readonly TimelineEvent[],
    from: number,
    msPerQuarter: number,
  ): number {
    this.stop();
    const ctx = this.getContext();
    const anchor = ctx.currentTime;
    let end = anchor;
    for (const event of events) {
      if (event.beat < from) continue;
      const at = anchor + ((event.beat - from) * msPerQuarter) / 1000;
      const until =
        at +
        Math.min(
          (event.duration * msPerQuarter) / 1000,
          event.kind === "chord" ? 0.48 : 0.32,
        );
      const midis =
        event.kind === "note"
          ? [(STANDARD_TUNING_MIDI[event.row] ?? 40) + event.fret]
          : event.frets.flatMap((fret, i) =>
              fret === null ? [] : [(STANDARD_TUNING_MIDI[5 - i] ?? 40) + fret],
            );
      for (const midi of midis) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.value = 440 * 2 ** ((midi - 69) / 12);
        gain.gain.setValueAtTime(0.1, at);
        gain.gain.exponentialRampToValueAtTime(0.001, until);
        osc.connect(gain).connect(ctx.destination);
        osc.onended = () => this.voices.delete(osc);
        osc.start(at);
        osc.stop(until);
        this.voices.add(osc);
      }
      end = until;
    }
    return end * 1000;
  }
}

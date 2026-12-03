/** Lightweight Web Audio synthesizer for metronome clicks and reference tones. */
export class ReferenceSynth {
  private ctx: AudioContext | null = null;

  getContext(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext({ latencyHint: "interactive" });
    }
    return this.ctx;
  }

  async resume(): Promise<void> {
    const ctx = this.getContext();
    if (ctx.state === "suspended") {
      await ctx.resume();
    }
  }

  playTone(
    freqHz: number,
    durationSec: number,
    type: OscillatorType,
    gainLevel: number,
  ): void {
    if (!Number.isFinite(freqHz) || freqHz <= 0) return;
    try {
      const ctx = this.getContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freqHz;
      gain.gain.value = gainLevel;
      osc.connect(gain);
      gain.connect(ctx.destination);

      const now = ctx.currentTime;
      osc.start(now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
      osc.stop(now + durationSec);
    } catch {
      // Ignore audio errors if browser blocks autoplay before gesture
    }
  }

  playMetronomeClick(isDownbeat: boolean): void {
    this.playTone(isDownbeat ? 1500 : 1000, 0.05, "square", 0.08);
  }

  playPitchClasses(pitchClasses: readonly number[]): void {
    for (const pc of pitchClasses) {
      const freq = 220 * 2 ** (pc / 12);
      this.playTone(freq, 0.5, "triangle", 0.12);
    }
  }
}

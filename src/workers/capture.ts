import { frequencyToPitchReading } from "../engine/theory";
import type { PitchReading } from "../engine/types";
import { computeChromaFft, computeRms, detectPitchMpm } from "./dsp-core";

export interface DspAnalysisMessage {
  type: "analysis";
  rms: number;
  frequency: number | null;
  clarity: number;
  reading: PitchReading | null;
  chroma: number[] | null;
  endFrame: number;
  attackSample: number | null;
  threshold: number | null;
}

const STEP = 1024;
const WINDOW = 4096;
const ONSET_RUN = 8;
const NOTE_FLOOR = 0.0025;
const CHORD_FLOOR = 0.012;

/** One sample timeline for both input paths. Re-arm only after quiet, then
 * wait for fresh pitched audio without moving the attack to detection time. */
export class CaptureAnalyzer {
  private readonly window = new Float32Array(WINDOW);
  private filled = 0;
  private nextFrame = -1;
  private quiet = 0;
  private onset: number | null = null;
  private readonly calibration: number[] = [];
  private noteThreshold = NOTE_FLOOR;
  private chordThreshold = CHORD_FLOOR;
  private threshold: number | null = null;

  constructor(
    private readonly rate: number,
    private polyphonic: boolean,
  ) {}

  setMode(polyphonic: boolean) {
    this.polyphonic = polyphonic;
    if (this.threshold !== null)
      this.threshold = polyphonic ? this.chordThreshold : this.noteThreshold;
    this.quiet = 0;
    this.onset = null;
  }

  push(
    samples: Float32Array,
    firstFrame: number,
    emit: (data: DspAnalysisMessage) => void,
  ) {
    if (firstFrame !== this.nextFrame) {
      this.filled = 0;
      this.window.fill(0);
      this.calibration.length = 0;
      this.threshold = null;
      this.setMode(this.polyphonic);
    }
    this.nextFrame = firstFrame;
    for (const sample of samples) {
      const i = this.filled % STEP;
      this.window[WINDOW - STEP + i] = sample;
      this.nextFrame++;
      this.filled++;
      if (i + 1 === STEP) {
        emit(this.analyze());
        this.window.copyWithin(0, STEP);
      }
    }
  }

  private analyze(): DspAnalysisMessage {
    const block = this.window.subarray(WINDOW - STEP);
    const rms = computeRms(block);
    let attackSample: number | null = null;
    if (this.threshold === null) {
      this.calibration.push(rms);
      if (this.filled >= this.rate * 2) {
        // Ignore isolated handling noise for notes. Keep the conservative
        // maximum for chord windows, which don't require a clear pitch.
        const levels = this.calibration.sort((a, b) => a - b);
        const p95 = levels[Math.ceil(levels.length * 0.95) - 1] ?? 0;
        this.noteThreshold = Math.max(NOTE_FLOOR, p95 * 2.5);
        this.chordThreshold = Math.max(CHORD_FLOOR, (levels.at(-1) ?? 0) * 2.5);
        this.threshold = this.polyphonic
          ? this.chordThreshold
          : this.noteThreshold;
      }
    } else if (rms < this.threshold) {
      this.onset = null;
      // Once armed, a partial first block must not disarm the next attack.
      if (this.quiet < 2 || this.polyphonic)
        this.quiet = rms < this.threshold * 0.6 ? this.quiet + 1 : 0;
    } else {
      if (this.quiet >= 2) {
        let run = 0;
        for (const [index, sample] of block.entries()) {
          run = Math.abs(sample) >= this.threshold ? run + 1 : 0;
          if (run !== ONSET_RUN) continue;
          this.onset = this.nextFrame - STEP + index - ONSET_RUN + 1;
          break;
        }
        if (this.onset === null) return this.analysis(rms, null);
      }
      this.quiet = 0;
      if (
        this.onset !== null &&
        this.nextFrame - this.onset >= (this.polyphonic ? WINDOW : WINDOW / 2)
      ) {
        attackSample = this.onset;
        this.onset = null;
      }
    }
    return this.analysis(rms, attackSample);
  }

  private analysis(
    rms: number,
    attackSample: number | null,
  ): DspAnalysisMessage {
    const mpm =
      rms >= (this.threshold ?? Number.POSITIVE_INFINITY)
        ? detectPitchMpm(this.window.subarray(WINDOW / 2), this.rate)
        : null;
    return {
      type: "analysis",
      rms,
      endFrame: this.nextFrame,
      attackSample,
      threshold: this.threshold,
      frequency: mpm?.frequency ?? null,
      clarity: mpm?.clarity ?? 0,
      reading: mpm ? frequencyToPitchReading(mpm.frequency) : null,
      chroma:
        this.polyphonic && attackSample !== null && this.rate <= 48_000
          ? computeChromaFft(this.window, this.rate)
          : null,
    };
  }
}

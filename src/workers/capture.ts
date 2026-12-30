import { frequencyToPitchReading } from "../engine/theory";
import { NOTE_FLOOR, TUNER_FLOOR } from "../engine/tuner";
import type { PitchReading } from "../engine/types";
import {
  type SpectralPeak,
  computeChromaFft,
  computeRms,
  detectPitchMpm,
  spectralPeaks,
  stringHarmonics,
  studyPitches,
} from "./dsp-core";

export interface DspAnalysisMessage {
  tunerOnly?: true;
  sustainInterrupted?: {
    onset: number;
    reason: "below gate" | "clipped" | "new attack" | "short history";
  };
  /** Octave candidate supported by independent odd partials of a bass note. */
  bassCandidate?: number;
  bassAmbiguity?: number;
  bassReview?: { onset: number; support: number; frames: number };
  diagnostic?: {
    peaks: SpectralPeak[];
    harmonics?: ReturnType<typeof stringHarmonics>;
  };
  type: "analysis";
  rms: number;
  frequency: number | null;
  clarity: number;
  reading: PitchReading | null;
  chroma: number[] | null;
  pitches?: number[];
  octaveEvidence?: {
    lower: number;
    upper: number;
    ratio: number;
    rise: boolean;
    series: boolean;
  }[];
  tuning?: { second: number; third: number; noise: number };
  sustain?: { onset: number; peaks: SpectralPeak[]; earlier?: SpectralPeak[] };
  /** A final study spectrum, tied to one onset. Never a new attack. */
  strum?: { onset: number; pitches: number[] };
  strumPending?: boolean;
  endFrame: number;
  attackSample: number | null;
  threshold: number | null;
}

const REARM_SECONDS = 0.15;
const STEP = 1024;
const WINDOW = 4096;
const ONSET_RUN = 8;
const CHORD_FLOOR = 0.012;

export function supportedBass(upper: number, peaks: readonly SpectralPeak[]) {
  const bass = upper - 12;
  if (bass < 40 || bass > 55) return;
  const partial = (n: number, minimum = 0.08) =>
    peaks.some(
      (p) =>
        p.midi === bass + Math.round(12 * Math.log2(n)) &&
        p.strength >= minimum,
    );
  // Either the second or fourth partial can dominate a plucked string.
  // Require a measured fundamental and three odd partials in the latter
  // case. Even partials alone are consistent with a genuine upper octave.
  const second =
    partial(2, 0.7) && partial(3) && partial(5) && (partial(9) || partial(1));
  const fourth =
    partial(1) &&
    partial(2, 0.5) &&
    partial(4, 0.9) &&
    partial(7) &&
    partial(9) &&
    partial(11);
  if (!second && !fourth) return;
  if (
    peaks.some(
      (p) =>
        p.strength >= 0.35 &&
        ![0, 12, 19, 24, 28, 31, 34, 36, 38].includes(p.midi - bass),
    )
  )
    return;
  return bass;
}

// Only odd partials distinguish a bass from the octave above it.
// Score each window independently. One partial cannot supply two votes.
export function octaveSupport(
  upper: number,
  peaks: readonly SpectralPeak[],
  partialWindow = false,
) {
  const bass = upper - 12;
  if (bass < 40 || bass > 55) return 0;
  const level = (n: number) =>
    peaks.reduce(
      (best, p) =>
        p.midi === bass + Math.round(12 * Math.log2(n))
          ? Math.max(best, p.strength)
          : best,
      0,
    );
  if (
    (!partialWindow && level(1) < 0.08) ||
    Math.max(level(2), level(4)) < 0.7 ||
    peaks.some(
      (p) =>
        p.strength >= 0.35 &&
        ![0, 12, 19, 24, 28, 31, 34, 36, 38, 40, 42].includes(p.midi - bass),
    )
  )
    return 0;
  const odd = [3, 5, 7, 9, 11].map(level).filter((v) => v >= 0.06);
  return odd.length >= 2 ? odd.reduce((a, v) => a + Math.min(v, 0.2), 0) : 0;
}

/** Both paths use the original sample clock. Notes can re-arm on a new
 * attack over a ringing tail. Chords still require a quiet interval. */
export class CaptureAnalyzer {
  private review?: {
    onset: number;
    upper: number;
    level: number;
    support: number;
    frames: number;
  };
  private earlier?: SpectralPeak[];
  private diagnostics = false;
  setDiagnostics(enabled: boolean) {
    this.diagnostics = enabled;
  }
  private readonly window = new Float32Array(WINDOW);
  private filled = 0;
  private nextFrame = -1;
  private quiet = 0;
  private onset: number | null = null;
  private lastAttack = Number.NEGATIVE_INFINITY;
  private previousRms = 0;
  private olderRms = 0;
  private readonly calibration: number[] = [];
  private noteFloor = NOTE_FLOOR;
  private noiseGate = 0;
  private chordThreshold = CHORD_FLOOR;
  private threshold: number | null = null;
  private study = false;
  private tuning = false;
  private tunerUpper?: number;
  private tunerVotes = 0;
  private tunerSupport = 0;
  private readonly history = new Float32Array(2 * WINDOW);
  private historyLength = 0;
  private sustainOnset: number | null = null;
  setTuning(enabled: boolean) {
    this.tuning = enabled;
    this.tunerUpper = undefined;
    this.review = undefined;
  }

  // The tuner has no expected pitch. Require independent spectral evidence
  // for a lower octave before correcting a sustained upper partial.
  private tuneFrame(frame: DspAnalysisMessage) {
    frame.tunerOnly = true;
    const upper = frame.reading?.nearestMidi;
    if (frame.attackSample !== null || upper !== this.tunerUpper) {
      this.tunerVotes = this.tunerSupport = 0;
      this.tunerUpper = upper;
    }
    if (
      upper === undefined ||
      upper < 52 ||
      upper > 67 ||
      !frame.frequency ||
      frame.clarity < 0.9 ||
      frame.rms >= 0.95 ||
      this.filled < WINDOW
    ) {
      this.tunerUpper = undefined;
      return;
    }
    const support = octaveSupport(upper, spectralPeaks(this.window, this.rate));
    if (!support) {
      this.tunerUpper = undefined;
      return;
    }
    this.tunerVotes++;
    this.tunerSupport += support;
    if (this.tunerVotes >= 3 && this.tunerSupport >= 0.6) {
      frame.frequency /= 2;
      frame.reading = frequencyToPitchReading(frame.frequency);
    }
  }

  private strumOnset: number | null = null;
  setStudy(enabled: boolean) {
    if (enabled === this.study) return;
    this.study = enabled;
    this.review = undefined;
    this.sustainOnset = null;
    this.strumOnset = null;
  }

  constructor(
    private readonly rate: number,
    private polyphonic: boolean,
  ) {}

  private get noteThreshold() {
    return Math.max(this.noteFloor, this.noiseGate);
  }

  setFloor(floor: number) {
    this.noteFloor = Number.isFinite(floor)
      ? Math.max(TUNER_FLOOR, Math.min(NOTE_FLOOR, floor))
      : NOTE_FLOOR;
    if (!this.polyphonic && this.threshold !== null)
      this.threshold = this.noteThreshold;
  }

  setMode(polyphonic: boolean) {
    this.strumOnset = null;
    this.polyphonic = polyphonic;
    this.review = undefined;
    this.sustainOnset = null;
    if (this.threshold !== null)
      this.threshold = polyphonic ? this.chordThreshold : this.noteThreshold;
    this.quiet = 0;
    this.onset = null;
    this.lastAttack = Number.NEGATIVE_INFINITY;
    this.olderRms = this.previousRms = 0;
  }

  push(
    samples: Float32Array,
    firstFrame: number,
    emit: (data: DspAnalysisMessage) => void,
  ) {
    // A repeated worklet block belongs to the same capture clock. Consume
    // only its new samples so playing cannot become the room measurement.
    const overlap = this.nextFrame - firstFrame;
    const skip =
      firstFrame > 0 && overlap > 0 && overlap <= WINDOW ? overlap : 0;
    if (skip >= samples.length) return;
    if (firstFrame + skip !== this.nextFrame) {
      this.tunerUpper = undefined;
      this.strumOnset = null;
      this.sustainOnset = null;
      this.filled = 0;
      this.review = undefined;
      this.window.fill(0);
      this.calibration.length = 0;
      if (this.threshold === null || firstFrame < this.nextFrame) {
        // Initial calibration requires contiguous silence on the same clock.
        this.threshold = null;
        this.setMode(this.polyphonic);
      } else {
        // Lost samples invalidate pitch history, not the room measurement.
        // Keep the last envelope and refractory time so a ringing string
        // cannot become a new attack just because a block went missing.
        this.onset = null;
        this.quiet = 0;
        this.olderRms = this.previousRms;
      }
    }
    this.nextFrame = firstFrame + skip;
    for (const sample of skip ? samples.subarray(skip) : samples) {
      const i = this.filled % STEP;
      this.window[WINDOW - STEP + i] = sample;
      this.nextFrame++;
      this.filled++;
      if (i + 1 === STEP) {
        const frame = this.analyze();
        const upper = frame.reading?.nearestMidi;
        const inspectBass =
          !this.study &&
          !this.tuning &&
          !this.polyphonic &&
          upper !== undefined &&
          upper >= 52 &&
          upper <= 67;
        if (frame.attackSample !== null) this.review = undefined;
        const review = this.review;
        if (review) {
          this.review = undefined;
          if (
            inspectBass &&
            upper === review.upper &&
            this.onset === null &&
            frame.threshold !== null &&
            frame.rms >= frame.threshold &&
            frame.rms < 0.95 &&
            frame.rms < review.level * 1.9 &&
            // Stay within the shortest bassRecheck deadline.
            frame.endFrame - review.onset <= this.rate * 0.26 &&
            Math.abs(frame.reading?.cents ?? 100) <= 35
          ) {
            // A late-in-block attack may leave part of the previous
            // note in the FFT. Wait for a full window owned by this onset.
            if (frame.clarity < 0.9) {
              // Same onset and octave, but a disturbed window. Drop every
              // vote and require three fresh full windows before the deadline.
              this.review = {
                ...review,
                level: frame.rms,
                support: 0,
                frames: 0,
              };
            } else if (frame.endFrame - review.onset < WINDOW) {
              review.level = frame.rms;
              this.review = review;
            } else {
              const support = octaveSupport(
                upper,
                spectralPeaks(this.window, this.rate),
              );
              if (support > 0) {
                review.frames++;
                review.support += support;
                review.level = frame.rms;
                frame.bassReview = {
                  onset: review.onset,
                  support: review.support,
                  frames: review.frames,
                };
                if (review.frames === 3) {
                  if (review.support >= 0.6) frame.bassCandidate = upper - 12;
                } else this.review = review;
              } else {
                this.review = {
                  ...review,
                  level: frame.rms,
                  support: 0,
                  frames: 0,
                };
              }
            }
          }
        }
        if ((this.diagnostics || inspectBass) && frame.attackSample !== null) {
          const peaks = spectralPeaks(this.window, this.rate);
          if (inspectBass) {
            frame.bassCandidate = supportedBass(upper, peaks);
            // Missing fundamentals can raise doubt but cannot award a hit.
            // Both subsequent full windows must resolve the fundamental.
            const support = octaveSupport(upper, peaks, true);
            if (!frame.bassCandidate && support > 0) {
              frame.bassAmbiguity = upper - 12;
              this.review = {
                onset: frame.attackSample,
                upper,
                support,
                level: frame.rms,
                frames: 1,
              };
            }
          }
          if (this.diagnostics)
            frame.diagnostic = {
              peaks,
              harmonics: frame.frequency
                ? stringHarmonics(this.window, this.rate, frame.frequency)
                : undefined,
            };
        }
        if (this.study && !this.polyphonic) {
          this.finishStrum(frame);
          this.sustain(frame);
        }
        if (this.tuning) this.tuneFrame(frame);
        if (
          this.tuning &&
          frame.frequency &&
          frame.clarity >= 0.9 &&
          frame.rms < 0.95 &&
          frame.reading &&
          // A4 can range from 432 to 445 Hz. The tuner applies the final
          // ±3 cent gate relative to the selected reference.
          Math.abs(frame.reading.cents) <= 36
        ) {
          const h = stringHarmonics(this.window, this.rate, frame.frequency);
          if (h) frame.tuning = { ...h, noise: this.noiseGate / 2.5 };
        }
        emit(frame);
        this.window.copyWithin(0, STEP);
      }
    }
  }

  // Two independent spectra may recover quiet fundamentals. A fresh
  // attack, lost samples or an interrupted signal invalidates the tail.
  private sustain(frame: DspAnalysisMessage) {
    if (
      frame.threshold === null ||
      frame.rms < frame.threshold ||
      frame.rms >= 0.95 ||
      this.onset !== null
    ) {
      if (this.sustainOnset !== null)
        frame.sustainInterrupted = {
          onset: this.sustainOnset,
          reason:
            this.onset !== null
              ? "new attack"
              : frame.rms >= 0.95
                ? "clipped"
                : "below gate",
        };
      this.sustainOnset = null;
      return;
    }
    if (frame.attackSample !== null) {
      this.sustainOnset = frame.attackSample;
      this.earlier = undefined;
      // The full study window already belongs to this onset. Keep its
      // preceding blocks so a slow initial decision still has enough history.
      this.historyLength = WINDOW - STEP;
      this.history.set(
        this.window.subarray(0, WINDOW - STEP),
        this.history.length - this.historyLength,
      );
    }
    const onset = this.sustainOnset;
    if (onset === null) return;
    this.historyLength += STEP;
    this.history.copyWithin(0, STEP);
    this.history.set(
      this.window.subarray(WINDOW - STEP),
      this.history.length - STEP,
    );
    const age = frame.endFrame - onset;
    // Retain an independent complete window before quieter strings decay.
    if (age < this.rate * 0.33) {
      if (
        !this.earlier &&
        age >= this.rate * 0.22 &&
        this.historyLength >= this.history.length &&
        this.rate >= 40000 &&
        this.rate <= 96000
      )
        this.earlier = spectralPeaks(this.history, this.rate, 40, 0.0016, true);
      return;
    }
    this.sustainOnset = null;
    if (
      this.rate < 40000 ||
      this.rate > 96000 ||
      this.historyLength < this.history.length
    ) {
      frame.sustainInterrupted = { onset, reason: "short history" };
      return;
    }
    frame.sustain = {
      onset,
      earlier: this.earlier,
      peaks: spectralPeaks(this.history, this.rate, 40, 0.0016, true),
    };
  }

  // Recheck the last complete block before a second pluck can be armed.
  // Bound the extra FFT cost to one per onset, even at higher sample rates.
  private finishStrum(frame: DspAnalysisMessage) {
    if (
      frame.threshold === null ||
      frame.rms < frame.threshold ||
      frame.rms >= 0.95
    ) {
      this.strumOnset = null;
      return;
    }
    const onset = frame.attackSample ?? this.strumOnset;
    if (onset === null) return;
    const age = frame.endFrame - onset;
    const limit = this.rate * REARM_SECONDS;
    if (frame.attackSample !== null) {
      if (age + STEP <= limit) {
        this.strumOnset = onset;
        frame.strumPending = true;
      } else this.strumOnset = null;
    } else if (age + STEP > limit) {
      this.strumOnset = null;
      if (age <= limit)
        frame.strum = {
          onset,
          pitches: studyPitches(this.window, this.rate, 20),
        };
    }
  }

  private analyze(): DspAnalysisMessage {
    const block = this.window.subarray(WINDOW - STEP);
    const rms = computeRms(block);
    const baseline = Math.min(this.olderRms, this.previousRms);
    this.olderRms = this.previousRms;
    this.previousRms = rms;
    let attackSample: number | null = null;
    if (this.threshold === null) {
      this.calibration.push(rms);
      if (this.filled >= this.rate * 2) {
        // Ignore isolated handling noise for notes. Keep the conservative
        // maximum for chord windows, which don't require a clear pitch.
        const levels = this.calibration.sort((a, b) => a - b);
        const p95 = levels[Math.ceil(levels.length * 0.95) - 1] ?? 0;
        this.noiseGate = p95 * 2.5;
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
      const rising =
        !this.polyphonic &&
        this.onset === null &&
        rms >= 1.9 * Math.max(baseline, this.noiseGate, TUNER_FLOOR);
      if (
        (this.quiet >= 2 || rising) &&
        (this.polyphonic ||
          this.nextFrame - this.lastAttack >= this.rate * REARM_SECONDS)
      ) {
        let run = 0;
        const trigger =
          this.quiet >= 2
            ? this.threshold
            : Math.max(this.threshold, baseline * 1.6);
        for (const [index, sample] of block.entries()) {
          run = Math.abs(sample) >= trigger ? run + 1 : 0;
          if (run !== ONSET_RUN) continue;
          const candidate = this.nextFrame - STEP + index - ONSET_RUN + 1;
          // A block can straddle the rearm boundary. A candidate inside
          // the refractory interval cannot later become a valid attack,
          // so it must not cancel a pending strum's sustain either.
          if (
            this.polyphonic ||
            candidate - this.lastAttack >= this.rate * REARM_SECONDS
          )
            this.onset = candidate;
          else {
            // Consume the rise so the next block cannot retrigger it.
            this.olderRms = rms;
            this.quiet = 0;
          }
          break;
        }
        if (this.onset === null) return this.analysis(rms, null);
      }
      this.quiet = 0;
      if (
        this.onset !== null &&
        this.nextFrame - this.onset >=
          (this.polyphonic || this.study ? WINDOW : WINDOW / 2)
      ) {
        const onset = this.onset;
        if (!this.polyphonic) {
          const result = this.analysis(rms, null);
          // Wait for the transient to settle without shifting the onset.
          if (
            this.nextFrame - onset <
              this.rate * (this.study ? 0.115 : REARM_SECONDS) &&
            (!result.reading ||
              result.clarity < 0.9 ||
              Math.abs(result.reading.cents) > 35 ||
              // A partial attack can briefly land just inside the pitch gate.
              // Let borderline notes fill the analysis window before scoring.
              (!this.study &&
                !this.tuning &&
                Math.abs(result.reading.cents) >= 25 &&
                this.nextFrame - onset < WINDOW) ||
              (!this.study &&
                !this.tuning &&
                this.nextFrame - onset < this.rate * 0.13 &&
                this.octaveUnsettled(
                  result.reading.nearestMidi,
                  this.nextFrame - onset >= this.rate * 0.105,
                )))
          )
            return result;
          this.onset = null;
          if (onset - this.lastAttack < this.rate * REARM_SECONDS)
            return result;
          this.lastAttack = onset;
          if (this.study) this.studyAttack(result);
          return { ...result, attackSample: onset };
        }
        attackSample = onset;
        this.onset = null;
      }
    }
    return this.analysis(rms, attackSample);
  }

  private studyAttack(frame: DspAnalysisMessage) {
    const peaks = spectralPeaks(this.window, this.rate, 35, 0.04);
    frame.pitches = peaks.map((p) => p.midi);
    const pairs = peaks.flatMap((low) =>
      peaks
        .filter(
          (high) => high.midi - low.midi === 12 || high.midi - low.midi === 24,
        )
        .map((high) => ({ low, high })),
    );
    if (!pairs.length) return;
    // Compare the two halves of this attack only. A later pluck must
    // never complete a simultaneous target retroactively.
    const early = spectralPeaks(
      this.window.subarray(0, WINDOW / 2),
      this.rate,
      50,
    );
    const late = spectralPeaks(this.window.subarray(WINDOW / 2), this.rate, 50);
    const amplitude = (slice: SpectralPeak[], m: number) =>
      slice.find((p) => p.midi === m)?.strength ?? 0;
    frame.octaveEvidence = pairs.map(({ low, high }) => {
      const lower = low.midi;
      const upper = high.midi;
      const before = amplitude(early, lower);
      const after = amplitude(late, lower);
      const rise =
        before >= 0.2 &&
        after >= 0.2 &&
        amplitude(late, upper) >= 0.2 &&
        amplitude(late, upper) / after > (2 * amplitude(early, upper)) / before;
      return {
        lower,
        upper,
        ratio: high.strength / low.strength,
        rise,
        series: peaks.some((p) => p.midi === lower + 19),
      };
    });
  }

  private octaveUnsettled(midi: number, late: boolean) {
    // The pick transient can make a multiple of the period win MPM.
    // Wait for another block instead of guessing from the exercise target.
    const peaks = spectralPeaks(
      this.window.subarray(WINDOW / 2),
      this.rate,
      50,
    );
    const strong = (offset: number, min: number) =>
      peaks.some((p) => p.midi === midi + offset && p.strength >= min);
    // Allow one more analysis block for a dominant second harmonic.
    // Never transpose the reading, even if the lower peak is present.
    if (late)
      return (
        midi >= 52 &&
        midi <= 64 &&
        strong(0, 0.5) &&
        (strong(16, 0.08) || strong(15, 0.08))
      );
    if (!strong(0, 0.1) && strong(12, 0.45)) return true;
    // A dominant second harmonic can arrive before the bass fundamental.
    // Its fifth harmonic lies ~16 semitones above the apparent pitch.
    // Only defer the decision. MPM still has to resolve the actual pitch.
    if (midi >= 52 && midi <= 64 && (strong(16, 0.08) || strong(15, 0.08)))
      return true;
    return (
      midi >= 52 &&
      strong(7, 0.15) &&
      (strong(-12, 0.08) ||
        strong(-13, 0.08) ||
        strong(-11, 0.08) ||
        strong(16, 0.07))
    );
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

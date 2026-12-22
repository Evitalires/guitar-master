import type { DspAnalysisMessage } from "../workers/capture";
import { pitchLabel } from "./practice-input";
import { STANDARD_TUNING_MIDI, midiToFrequency } from "./theory";
import type { PitchReading } from "./types";

// Tuning permits re-plucking a ringing string. Scoring still requires silence.
export class TuningPlucks {
  private previous = 0;
  private onset = Number.NEGATIVE_INFINITY;
  private pending = false;
  private peak = 0;

  push(frame: DspAnalysisMessage, ms: number, row: number | null) {
    const { rms, threshold, reading, clarity } = frame;
    const previous = this.previous;
    this.previous = rms;
    if (threshold === null || rms < threshold) {
      this.pending = false;
      return;
    }
    if (
      ms - this.onset >= 230 &&
      (previous < threshold || rms >= previous * 1.9)
    ) {
      this.onset = ms;
      this.pending = true;
      this.peak = 0;
    }
    const age = ms - this.onset;
    if (!this.pending || age > 420) return;
    this.peak = Math.max(this.peak, rms);
    if (
      age < 45 ||
      this.peak >= 0.95 ||
      !reading ||
      !(clarity >= 0.9 && clarity <= 1)
    )
      return;
    const hit = tune(reading, row);
    if (!hit || Math.abs(hit.cents) > IN_TUNE) return;
    this.pending = false;
    return { ...hit, rms: this.peak };
  }
}

export const OPEN_STRINGS = STANDARD_TUNING_MIDI.map((midi, row) => ({
  row,
  midi,
  name: pitchLabel(midi),
  hz: midiToFrequency(midi),
})).reverse();

export const TUNER_FLOOR = 0.0006;
export const NOTE_FLOOR = 0.0025;
export const IN_TUNE = 3;
export const TAKES = 3;
export type Levels = (number | null)[];
export const emptyLevels = (): Levels => OPEN_STRINGS.map(() => null);

// A quiet string can lower the default floor, never the measured noise gate.
export function stringFloor(level: number | null | undefined) {
  if (!level || !Number.isFinite(level) || level < TUNER_FLOOR)
    return NOTE_FLOOR;
  return Math.max(TUNER_FLOOR, Math.min(NOTE_FLOOR, level / 3));
}

export function tune(reading: PitchReading, row: number | null) {
  let target = OPEN_STRINGS.find((s) => s.row === row);
  if (row === null)
    target = OPEN_STRINGS.reduce((a, b) =>
      Math.abs(a.midi - reading.midi) <= Math.abs(b.midi - reading.midi)
        ? a
        : b,
    );
  if (!target || !Number.isFinite(reading.midi)) return null;
  const cents = Math.round((reading.midi - target.midi) * 100);
  if (Math.abs(cents) > 150) return null;
  return { target, cents, hz: midiToFrequency(reading.midi) };
}

/** Call once per distinct attack, never from the sustained pitch meter. */
export function learnLevel(
  samples: readonly number[],
  cents: number,
  rms: number,
) {
  if (
    !(Math.abs(cents) <= IN_TUNE && rms >= TUNER_FLOOR && rms < 0.95) ||
    samples.length >= TAKES
  )
    return null;
  const next = [...samples, rms];
  return {
    samples: next,
    level:
      next.length === TAKES ? next.slice().sort((a, b) => a - b)[1] : undefined,
  };
}

export type StringResponse = NonNullable<DspAnalysisMessage["tuning"]> & {
  cents: number;
};
export type AcousticProfile = (StringResponse | null)[];
export function validResponse(
  r: StringResponse | null | undefined,
): r is StringResponse {
  return (
    !!r &&
    [r.second, r.third].every((v) => Number.isFinite(v) && v >= 0 && v <= 10) &&
    Number.isFinite(r.noise) &&
    r.noise >= 0 &&
    r.noise < 1 &&
    Number.isFinite(r.cents) &&
    Math.abs(r.cents) <= IN_TUNE
  );
}

export function medianResponse(samples: readonly StringResponse[]) {
  if (samples.length !== TAKES || !samples.every(validResponse)) return null;
  const median = (key: keyof StringResponse) =>
    samples.map((sample) => sample[key]).sort((a, b) => a - b)[1] ?? 0;
  return {
    second: median("second"),
    third: median("third"),
    noise: median("noise"),
    cents: median("cents"),
  };
}

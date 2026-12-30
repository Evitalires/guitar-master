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

  push(
    frame: DspAnalysisMessage,
    ms: number,
    row: number | null,
    strings = OPEN_STRINGS,
    a4 = 440,
  ) {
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
    const hit = tune(reading, row, strings, a4);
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

export const presets = {
  Standard: [64, 59, 55, 50, 45, 40],
  "Drop D": [64, 59, 55, 50, 45, 38],
  "E♭ Standard": [63, 58, 54, 49, 44, 39],
  "Open G": [62, 59, 55, 50, 43, 38],
};
export type Preset = keyof typeof presets;
function tuningTarget(midi: number, row: number, a4: number) {
  return {
    row,
    midi,
    name: pitchLabel(midi),
    hz: a4 * 2 ** ((midi - 69) / 12),
  };
}
export function tuningStrings(preset: Preset, a4: number) {
  return presets[preset]
    .map((midi, row) => tuningTarget(midi, row, a4))
    .reverse();
}
export function tune(
  reading: PitchReading,
  row: number | null,
  strings = OPEN_STRINGS,
  a4 = 440,
  chromatic = false,
) {
  const midi = reading.midi - 12 * Math.log2(a4 / 440);
  if (!Number.isFinite(midi)) return null;
  let target = strings.find((s) => s.row === row);
  if (row === null)
    target = strings.reduce((a, b) =>
      Math.abs(a.midi - midi) <= Math.abs(b.midi - midi) ? a : b,
    );
  if (chromatic) target = tuningTarget(Math.round(midi), -1, a4);
  if (!target) return null;
  const cents = Math.round((midi - target.midi) * 100) || 0;
  if (Math.abs(cents) > 150) return null;
  return { target, cents, hz: midiToFrequency(reading.midi) };
}

/** The live display is damped independently of the raw three-pluck gate. */
export class PitchLock {
  private since?: number;
  private midi?: number;
  private locked = false;
  update(midi: number, cents: number, now: number) {
    if (this.midi !== midi || Math.abs(cents) > 5) {
      this.since = undefined;
      this.locked = false;
    }
    this.midi = midi;
    if (!this.locked) {
      if (Math.abs(cents) > IN_TUNE) this.since = undefined;
      else {
        this.since ??= now;
        this.locked = now - this.since >= 150;
      }
    }
    return this.locked;
  }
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

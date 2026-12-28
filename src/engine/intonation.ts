import type { PracticeReport } from "../ui/practice-report";
import type { PitchReading } from "./types";

export type IntonationProfile = ReadonlyMap<string, number>;

/** The caller limits the passes to one instrument and microphone session. */
export function learnIntonation(
  loops: readonly PracticeReport[],
  title: string,
): IntonationProfile {
  const samples = new Map<string, number[]>();
  for (const loop of loops) {
    const s = loop.settings;
    if (
      s.song !== title ||
      loop.reason !== "completed" ||
      loop.notes.length !== 42 ||
      s.mode !== "Pitch only" ||
      s.click ||
      s.guitar ||
      s.drums ||
      s.quarterMs !== 1000 ||
      loop.input.gaps ||
      loop.dropped ||
      s.intonationAssisted
    )
      continue;
    for (const n of loop.notes) {
      if (
        !n.expectedString ||
        n.fret === undefined ||
        n.nearTargetFrames < 10 ||
        n.nearTargetFrames < n.clearFrames * 0.6 ||
        n.meanTargetCents === null ||
        !Number.isFinite(n.meanTargetCents) ||
        Math.abs(n.meanTargetCents) > 49
      )
        continue;
      const key = `${n.expectedString}/${n.fret}`;
      const values = samples.get(key) ?? [];
      values.push(n.meanTargetCents);
      samples.set(key, values);
    }
  }
  const profile = new Map<string, number>();
  for (const [key, values] of samples) {
    if (values.length < 3 || Math.max(...values) - Math.min(...values) > 12)
      continue;
    const median = values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
    if (median === undefined || Math.abs(median) < 5) continue;
    profile.set(key, Math.max(-25, Math.min(25, Math.round(median))));
  }
  return profile;
}

export function compensatedPitch(
  profile: IntonationProfile | undefined,
  row: number,
  fret: number,
  midi: number,
  reading: PitchReading | null,
) {
  if (
    !profile ||
    !reading ||
    reading.nearestMidi !== midi ||
    Math.abs(reading.cents) >= 50
  )
    return;
  const offset = profile.get(`${row + 1}/${fret}`);
  if (!offset || Math.abs(reading.cents - offset) >= Math.abs(reading.cents))
    return;
  return {
    ...reading,
    cents: reading.cents - offset,
    midi: reading.midi - offset / 100,
  };
}

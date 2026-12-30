import { expect, test } from "bun:test";
import { noteEvidence, sustainedRevision } from "../src/engine/practice-input";
import { frequencyToPitchReading } from "../src/engine/theory";
import { exerciseSong } from "../src/renderer/highway-songs";
import { StudyListener } from "../src/ui/study-feedback";
import type { DspAnalysisMessage } from "../src/workers/capture";
import evidence from "./listener8-evidence.json";

// Screen recording audio at 24 kHz, replayed at 48 kHz. Offsets are
// relative to the first analysis packet. No waveform or device identifiers.
function frame(values: (number | null)[]): DspAnalysisMessage {
  const [endFrame, attack, frequency, clarity, rms, threshold] = values;
  if (
    typeof endFrame !== "number" ||
    typeof attack !== "number" ||
    frequency === undefined ||
    typeof clarity !== "number" ||
    typeof rms !== "number" ||
    typeof threshold !== "number"
  )
    throw Error("Missing frame");
  return {
    type: "analysis",
    endFrame: endFrame + 8192,
    attackSample: attack ? 0 : null,
    frequency,
    reading: frequency === null ? null : frequencyToPitchReading(frequency),
    clarity,
    rms,
    threshold,
    chroma: null,
  };
}
test("Listener 8 both unclear open E attacks settle without moving the onset", () => {
  expect(evidence.bass).toHaveLength(2);
  for (const clip of evidence.bass) {
    const [attack, ...rest] = clip.frames.map(frame);
    if (!attack) throw Error("No attack");
    expect(noteEvidence(attack, 40)).toBeUndefined();
    const next = sustainedRevision(attack, 40);
    const hit = rest.find((f) => {
      const decision = next(f);
      expect(decision).not.toBe("stop");
      return decision === "confirmed";
    });
    expect(hit?.reading?.nearestMidi).toBe(40);
    expect(hit?.clarity).toBeGreaterThanOrEqual(0.9);
    const wrong = sustainedRevision(attack, 41);
    expect(rest.some((f) => wrong(f) === "confirmed")).toBe(false);
  }
});
function play({ earlier, peaks }: (typeof evidence.dm7)[number]) {
  const listener = new StudyListener(
    exerciseSong({ id: "d", type: "chord", root: 2, quality: "m7" }, 3),
  );
  listener.observe(
    { ...frame([0, 1, 262, 0.75, 0.12, 0.0025]), pitches: [60, 62] },
    0.08,
    0,
    4,
  );
  return listener.observe(
    {
      ...frame([8192, 0, 262, 0.75, 0.1, 0.0025]),
      sustain: { onset: 0, earlier, peaks },
    },
    0.42,
    0,
    4,
  );
}
test("Listener 8 Dm7 needs complete evidence and a measured partial across both windows", () => {
  expect(evidence.dm7.map((c) => play(c)?.match ?? false)).toEqual([
    true,
    true,
    true,
    false,
  ]);
  const first = evidence.dm7[0];
  if (!first) throw Error("No Dm7");
  expect(play(first)?.chordEvidence?.reason).toBe("verified-fifth-partial");
  for (const change of [{ strength: 0.45 }, { hz: 1340 }, { hz: 0 }]) {
    expect(
      play({
        ...first,
        peaks: first.peaks.map((p) =>
          p.midi === 88 ? { ...p, ...change } : p,
        ),
      }),
    ).toBeUndefined();
  }
  for (const midi of [57, 60, 62, 65])
    expect(
      play({
        ...first,
        earlier: first.earlier.filter((p) => p.midi !== midi),
        peaks: first.peaks.filter((p) => p.midi !== midi),
      }),
    ).toBeUndefined();
});

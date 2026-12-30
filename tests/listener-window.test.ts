import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  bassEvidence,
  confidentMatch,
  noteEvidence,
  pitchCue,
} from "../src/engine/practice-input";
import { frequencyToPitchReading, midiToFrequency } from "../src/engine/theory";
import type { ChordQualityId, NoteEvent } from "../src/engine/types";
import { exerciseSong } from "../src/renderer/highway-songs";
import { StudyListener } from "../src/ui/study-feedback";
import type { DspAnalysisMessage } from "../src/workers/capture";
import { capture } from "./capture-diagnostics";

const g: NoteEvent = {
  kind: "note",
  row: 5,
  fret: 3,
  pitchClass: 7,
  beat: 0,
  duration: 1,
  degree: 1,
  intervalLabel: "",
  noteName: "G",
  solfege: "",
};
test("identity and tuning remain separate and ambiguity cannot produce Wrong", () => {
  const input = {
    rms: 0.1,
    clarity: 0.99,
    chroma: null,
    reading: frequencyToPitchReading(midiToFrequency(43) * 2 ** (0.41 / 12)),
  };
  expect(noteEvidence(input, 43)).toMatchObject({
    identity: true,
    inTune: false,
  });
  expect(confidentMatch(g, input)).toBe(false);
  expect(pitchCue(g, input).tone).toBe("neutral");
  const upper = {
    ...input,
    reading: frequencyToPitchReading(midiToFrequency(55)),
  };
  expect(pitchCue(g, upper).tone).toBe("wrong");
  expect(pitchCue(g, { ...upper, bassAmbiguity: 43 }).tone).toBe("neutral");
  expect(pitchCue(g, { ...upper, bassAmbiguity: 42 }).tone).toBe("wrong");
});
test("dominant fourth partial resolves on a single continuous pluck, never from the octave alone", () => {
  for (const rate of [44100, 48000])
    for (const midi of [40, 43, 50]) {
      const wave = (t: number) => {
        const p = 2 * Math.PI * midiToFrequency(midi) * t;
        return (
          0.1 *
          (0.12 * Math.sin(p) +
            0.61 * Math.sin(2 * p) +
            Math.sin(4 * p) +
            0.14 * Math.sin(7 * p) +
            0.11 * Math.sin(9 * p))
        );
      };
      if (midi === 40 && rate === 48000) {
        for (const shift of [-480, -128, 128, 480]) {
          const disturbed = capture(
            (t) => wave(t * rate < 3072 ? t : t + shift / rate),
            0.3,
            false,
            rate,
          );
          expect(disturbed.attacks).toHaveLength(1);
          const reviews = disturbed.messages.filter((f) => f.bassReview);
          expect(reviews.map((f) => f.bassReview?.frames)).toEqual([1, 2, 3]);
          expect(reviews.map((f) => f.bassCandidate)).toEqual([
            undefined,
            undefined,
            40,
          ]);
          const onset = disturbed.attacks[0]?.attackSample;
          if (onset == null) throw Error("Missing disturbed onset");
          expect(reviews[2]?.bassReview?.onset).toBe(onset);
        }
        const octave = (t: number) =>
          0.1 * Math.sin(4 * Math.PI * midiToFrequency(midi) * t);
        for (const tail of [
          octave,
          () => 0,
          (t: number) => (t < 0.27 ? octave(t) : wave(t)),
        ]) {
          const stopped = capture(
            (t) => (t * rate < 3072 ? wave(t) : tail(t)),
            0.5,
            false,
            rate,
          );
          expect(stopped.messages.some((f) => f.bassCandidate === 40)).toBe(
            false,
          );
        }
      }
      if (midi === 40)
        for (let offset = 0; offset < 1024; offset += 32) {
          const delayed = capture(
            (t) => (t < offset / rate ? 0 : wave(t - offset / rate)),
            0.23,
            false,
            rate,
          );
          expect(delayed.messages.some((f) => f.bassCandidate === midi)).toBe(
            true,
          );
        }
      const { attacks, messages } = capture(wave, 0.4, false, rate);
      expect(attacks).toHaveLength(1);
      const a = attacks[0];
      if (!a || a.attackSample === null) throw Error("No onset");
      expect(a.bassAmbiguity).toBe(midi);
      const review = messages.filter((f) => f.bassReview);
      expect(review.map((f) => f.bassReview?.frames)).toEqual([2, 3]);
      expect(review[0]?.bassCandidate).toBeUndefined();
      const last = review[1];
      if (!last) throw Error("Missing evidence");
      expect(last.bassReview?.onset).toBe(a.attackSample);
      expect(
        bassEvidence(last, midi === 50 ? 4 : 5, midi)?.reading.nearestMidi,
      ).toBe(midi);
      for (const signal of [
        (t: number) => (t * rate < 3072 ? wave(t) : 0),
        (t: number) => 0.1 * Math.sin(4 * Math.PI * midiToFrequency(midi) * t),
      ]) {
        expect(
          capture(signal, 0.3, false, rate).messages.some(
            (f) => f.bassCandidate !== undefined,
          ),
        ).toBe(false);
      }
    }
}, 30000);

// Ordered analysis packets only, shifted to segment-local beats and samples.
// Ground truth for performance is unavailable. Lock decisions, not accuracy.
type Replay = {
  id: number;
  root: number;
  quality: ChordQualityId;
  frames: (DspAnalysisMessage & { beat: number })[];
  hit: boolean;
};
test("Listeners 6 and 7 use the same uncalibrated chord evaluator", () => {
  const totals = [0, 0];
  const matches = [0, 0];
  for (const line of readFileSync(
    new URL("./listener-chord-frames.jsonl", import.meta.url),
    "utf8",
  )
    .trim()
    .split("\n")) {
    const row: Replay = JSON.parse(line);
    const listener = new StudyListener(
      exerciseSong(
        { id: "test", type: "chord", root: row.root, quality: row.quality },
        3,
      ),
    );
    let hits = 0;
    for (const f of row.frames) {
      const beat =
        f.beat - (f.endFrame - (f.attackSample ?? f.endFrame)) / 48000;
      if (
        listener.observe(
          f,
          beat,
          0,
          4,
          undefined,
          undefined,
          1000,
          "mastery",
          true,
        )?.match
      )
        hits++;
    }
    expect(hits).toBe(Number(row.hit));
    const i = row.id - 6;
    totals[i] = (totals[i] ?? 0) + 1;
    matches[i] = (matches[i] ?? 0) + hits;
  }
  expect(totals).toEqual([42, 30]);
  expect(matches).toEqual([32, 14]);
});

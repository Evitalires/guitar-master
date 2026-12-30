import { expect, test } from "bun:test";
import { bassRecheck } from "../src/engine/practice-input";
import { frequencyToPitchReading, midiToFrequency } from "../src/engine/theory";
import { FRET_CHECK, exerciseSong } from "../src/renderer/highway-songs";
import { songChords, sustainedChord } from "../src/ui/study-feedback";
import type { DspAnalysisMessage } from "../src/workers/capture";
import passes from "./listener3-evidence.json";

// Relative sample indices, MIDI, cents, clarity and RMS, from 48 kHz
// replay of the four listener3 passes. No audio or device identifiers.
function frame([endFrame, attackSample, midi, cents, clarity, rms]: (
  | number
  | null
)[]): DspAnalysisMessage {
  if (
    endFrame == null ||
    attackSample === undefined ||
    clarity == null ||
    rms == null
  )
    throw Error("Incomplete frame");
  const frequency =
    midi == null || cents == null ? null : midiToFrequency(midi + cents / 100);
  return {
    type: "analysis",
    endFrame,
    attackSample,
    clarity,
    rms,
    frequency,
    threshold: 0.0025,
    chroma: null,
    reading: frequency ? frequencyToPitchReading(frequency) : null,
  };
}
function recover(duration: number) {
  return passes.map((pass) =>
    pass.bass
      .filter(({ index, frames }) => {
        const target = FRET_CHECK.notes[index];
        const [attack, ...tail] = frames.map(frame);
        if (!target || !attack) throw Error("Missing bass target");
        const check = bassRecheck(
          attack,
          target.midi,
          5 - target.string,
          48000,
          duration,
        );
        if (!check) throw Error("Not an octave candidate");
        for (const sample of tail) {
          const result = check(sample);
          if (result === "original") return false;
          if (result === "settled")
            return sample.reading?.nearestMidi === target.midi;
        }
        return false;
      })
      .map((c) => c.index),
  );
}
test("listener3 protects all four bass passes at short and sustained durations", () => {
  expect(passes.map((p) => p.originalHits)).toEqual([25, 27, 29, 28]);
  expect(recover(500)).toEqual([[2], [7], [1], []]);
  expect(recover(2000)).toEqual([[2, 7], [2, 7], [1, 2], [2]]);
});

for (const chord of ["am7", "dm7"] as const) {
  test(`listener3 ${chord} identifies octave roots without confirming the written bass`, () => {
    const group = songChords(
      exerciseSong(
        {
          type: "chord",
          id: chord,
          quality: "m7",
          root: chord === "am7" ? 9 : 2,
        },
        3,
      ),
    )[0];
    if (!group) throw Error("Missing chord");
    const root = chord === "am7" ? 57 : 62;
    const results = passes.map((pass) => {
      const peaks = pass[chord].map(([midi, strength]) => {
        if (midi === undefined || strength === undefined)
          throw Error("Missing peak");
        return { midi, strength };
      });
      const result = sustainedChord(group, peaks, 0);
      if (result) {
        expect(result.chordEvidence).toMatchObject({
          outcome: "matched",
          source: "sustain",
          voicing: "unconfirmed",
          reason: "sustained-octave-root",
        });
        expect(
          sustainedChord(
            group,
            peaks.filter((p) => p.midi !== root),
            0,
          ),
        ).toBeUndefined();
        expect(
          sustainedChord(
            group,
            [...peaks, { midi: root + 1, strength: 0.3 }],
            0,
          ),
        ).toBeUndefined();
        expect(
          sustainedChord(
            group,
            [...peaks, { midi: root - 19, strength: 0.09 }],
            0,
          ),
        ).toBeUndefined();
      }
      return !!result;
    });
    expect(results).toEqual(
      chord === "am7" ? [false, true, true, true] : [false, false, true, false],
    );
  });
}

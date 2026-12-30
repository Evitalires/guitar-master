import { expect, test } from "bun:test";
import { STANDARD_TUNING, positionFor } from "../src/engine/instrument";
import {
  songHighwayScene,
  songStaffEvents,
} from "../src/renderer/highway-songs";
import { songRhythmChart } from "../src/renderer/rhythm-chart";
import { restoreTuning } from "../src/storage/tuning";
import { newMelody, readLibrary, readMelody } from "../src/ui/melodies";
import { detectPitchMpm, studyPitches } from "../src/workers/dsp-core";

test("all 150 positions retain pitch and string across the score, highway and synthetic microphone", () => {
  for (const [string, open] of STANDARD_TUNING.entries()) {
    for (let fret = 0; fret <= 24; fret++) {
      const midi = open + fret;
      const pitch = [
        "C",
        "C#",
        "D",
        "D#",
        "E",
        "F",
        "F#",
        "G",
        "G#",
        "A",
        "A#",
        "B",
      ][midi % 12];
      const { song } = readMelody(
        {
          ...newMelody(),
          notes: `${pitch}${Math.floor(midi / 12) - 1}@${6 - string}/4`,
        },
        "local-a",
      );
      expect(song.notes[0]).toMatchObject({ midi, string, fret });
      expect(songStaffEvents(song)[0]).toMatchObject({ string, fret });
      expect(songRhythmChart(song).events[0]).toMatchObject({
        midi,
        string,
        fret,
      });
      expect(songHighwayScene(song, "fret").notes[0]?.label).toBe(String(fret));
      for (const rate of [44100, 48000]) {
        const hz = 440 * 2 ** ((midi - 69) / 12);
        const wave = Float32Array.from({ length: 2048 }, (_, i) =>
          Math.sin((2 * Math.PI * i * hz) / rate),
        );
        const actual = detectPitchMpm(wave, rate)?.frequency ?? 0;
        expect(Math.abs(1200 * Math.log2(actual / hz))).toBeLessThan(10);
        expect(studyPitches(wave, rate)).toContain(midi);
      }
    }
  }
});
test("neck preference, explicit string, calibration compatibility and local JSON round trip", () => {
  expect(positionFor(64, { frets: 19, preferred: 5 })).toEqual({
    string: 4,
    fret: 5,
  });
  expect(positionFor(64, { frets: 19, preferred: 5 }, 5)).toEqual({
    string: 5,
    fret: 0,
  });
  expect(positionFor(88, { frets: 19, preferred: null })).toBeUndefined();
  const profile = {
    name: "Test",
    type: "Electric",
    levels: [0.003],
    frets: 19,
  };
  expect(restoreTuning({ profiles: [profile] }).profiles[0]?.frets).toBe(19);
  const data = newMelody();
  const entry = { data, id: "local-test" };
  expect(readLibrary(JSON.stringify([entry]))[0]?.data).toEqual(data);
  expect(() => readLibrary(JSON.stringify([entry, entry]))).toThrow();
  for (const invalid of [
    { notes: "F6/4" },
    { notes: "E4@7/4" },
    { notes: "E4@1@2/4" },
    { notes: "C4" },
    { neck: { frets: 25, preferred: null } },
    { bpm: 0 },
    { version: 2 },
    { meter: "0/0" },
    { chords: "?" },
  ]) {
    expect(() => readMelody({ ...data, ...invalid }, "local-a")).toThrow();
  }
});

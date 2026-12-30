import { expect, test } from "bun:test";
import { STANDARD_TUNING } from "../src/engine/instrument";
import { midiToFrequency } from "../src/engine/theory";
import {
  CHORD_TYPES,
  SCALE_FORMULAS,
  buildPassFromQueue,
  chordTarget,
  createChordEvent,
} from "../src/engine/theory";
import type { QueueItem, ScaleName } from "../src/engine/types";
import {
  COMMON_GROUND,
  COMMON_PATTERNS,
  commonGround,
  exerciseSong,
  songHighwayScene,
} from "../src/renderer/highway-songs";
import { loopSection } from "../src/renderer/player-lab";
import { practiceSong } from "../src/renderer/practice-player";
import { songRhythmChart } from "../src/renderer/rhythm-chart";
import { parseImportedSessionJson } from "../src/storage/db";
import {
  StudyListener,
  assess,
  calibrationSample,
  chordCapability,
  needsStudyListener,
  songChords,
  studyLabel,
} from "../src/ui/study-feedback";
import { studyPitches } from "../src/workers/dsp-core";

test("all scale roots and ranges preserve note order, fret, spelling and silent beats through Stage", () => {
  for (let root = 0; root < 12; root++)
    for (const scale of Object.keys(SCALE_FORMULAS) as ScaleName[])
      for (const stage of [1, 2, 3] as const) {
        const item: QueueItem = { id: "item", type: "scale", root, scale };
        const pass = buildPassFromQueue([item], stage);
        const score = exerciseSong(item, stage);
        const chart = songRhythmChart(score);
        const scene = songHighwayScene(score, "fret", "degree", chart);
        expect(needsStudyListener(score)).toBe(false);
        expect(score.loopBeats).toBe(pass.totalBeats);
        expect(chart.loopBeats).toBe(pass.totalBeats);
        expect(score.rests?.length).toBe(stage === 1 ? 4 : 0);
        expect(scene.notes.map((n) => n.id)).toEqual(
          score.notes.map((n) => n.id),
        );
        const targets = practiceSong(score);
        expect(targets).toHaveLength(pass.events.length);
        for (const [i, e] of pass.events.entries()) {
          if (e.kind !== "note") throw Error("Unexpected chord");
          expect(targets[i]).toMatchObject({
            row: e.row,
            fret: e.fret,
            degree: e.degree,
            noteName: e.noteName,
            pitchClass: e.pitchClass,
            beat: e.beat,
            duration: e.duration,
            solfege: e.solfege,
          });
          expect(score.notes[i]?.midi).toBe(
            (STANDARD_TUNING[5 - e.row] ?? -1) + e.fret,
          );
        }
      }
});

test("every selectable chord maps a single queue attack to the same written and audible positions", () => {
  for (let root = 0; root < 12; root++)
    for (const { id: quality, intervals } of Object.values(CHORD_TYPES)) {
      const item: QueueItem = { id: "one", type: "chord", root, quality };
      const score = exerciseSong(item, 3);
      const event = createChordEvent(root, quality, 0);
      const target = chordTarget(event.name, event.frets);
      expect(target.formula).toEqual(intervals.map((i) => (root + i) % 12));
      expect(needsStudyListener(score)).toBe(true);
      expect(target.capability).toBe("experimental");
      expect(score.notes.map((n) => n.midi)).toEqual(target.midi);
      expect(new Set(event.pitchClasses)).toEqual(
        new Set(target.midi.map((m) => m % 12)),
      );
      const chords = songHighwayScene(score).chords;
      expect(chords).toHaveLength(1);
      expect(chords?.[0]).toMatchObject({
        beat: 0,
        duration: 4,
        label: event.name,
        members: score.notes.map((n) => n.id),
      });
      const [g] = songChords(score);
      if (!g) throw Error(event.name);
      expect(chordCapability(g)).toBe("experimental");
      expect(assess(g, target.midi, 0).match).toBe(true);
      expect(
        assess(
          g,
          target.midi.map((m) => m + 1),
          0,
        ).match,
      ).toBe(false);
      expect(assess(g, [], 0).match).toBe(false);
    }
  expect(createChordEvent(0, "7", 0).pitchClasses).toEqual([0, 4, 10]);
});

test("unknown or inconsistent strums cannot earn a harmonic match or calibration", () => {
  const [original] = songChords(COMMON_GROUND);
  if (!original) throw Error("Missing Em");
  const pitches = original.notes.map((n) => n.midi);
  for (const chord of ["Em9", "E", "Am"]) {
    const group = {
      ...original,
      notes: original.notes.map((n) => ({ ...n, chord })),
    };
    expect(chordCapability(group)).toBe("guided");
    expect(calibrationSample(group, pitches)).toBeUndefined();
    expect(assess(group, pitches, 0)).toMatchObject({
      match: false,
      chordEvidence: {
        capability: "guided",
        outcome: "uncertain",
        reason: "guided",
      },
    });
  }
  expect(chordCapability({ ...original, notes: original.notes.slice(1) })).toBe(
    "guided",
  );
  expect(chordTarget("C", [null, 3, 2, 0, 1, 25]).capability).toBe("guided");
  expect(chordTarget("Db", createChordEvent(1, "M", 0).frets).capability).toBe(
    "experimental",
  );
});

test("Common Ground keeps all 32 bars and loop boundaries in the six strum patterns", () => {
  const harmony =
    "Em Em Am Am C C G G D Dsus2 Dsus4 D A Am A7 Am E5 E5 G5 G5 A5 A5 F F Cmaj7 Am7 Dm7 G7 C F G7 C".split(
      " ",
    );
  for (const [i, pattern] of COMMON_PATTERNS.slice(0, 6).entries()) {
    const score = commonGround(pattern);
    expect(score.chords).toEqual(harmony);
    expect(score).toMatchObject({
      bars: 32,
      loopBeats: 128,
      timeSignature: [4, 4],
      bpm: 60,
    });
    expect(studyLabel(score)).toContain("Experimental");
    expect(score.rakes).toHaveLength([0, 0, 0, 0, 32, 64][i] ?? -1);
    const slabs = songHighwayScene(score).chords ?? [];
    expect(slabs).toHaveLength(32 * ([1, 2, 4, 4, 4, 5][i] ?? 0));
    let end = 0;
    for (const slab of slabs) {
      expect(slab.beat).toBe(end);
      if (slab.strum?.kind !== "dead")
        expect(slab.label).toBe(harmony[Math.floor(end / 4)] ?? "");
      end += slab.duration ?? 0;
    }
    expect(end).toBe(128);
    for (const start of [0, 32, 64, 96]) {
      const cut = loopSection(score, start, start + 32);
      expect(cut.notes[0]?.beat).toBe(0);
      expect(songHighwayScene(cut).chords?.[0]?.label).toBe(harmony[start / 4]);
    }
  }
});

test("the study listener accepts a first Em per loop, keeps Dsus colors separate and ignores silence", () => {
  const frame = {
    type: "analysis" as const,
    endFrame: 48000,
    attackSample: 43000,
    frequency: null,
    reading: null,
    clarity: 0,
    rms: 0.025,
    threshold: 0.0025,
    chroma: null,
  };
  for (let i = 0; i < 3; i++) {
    const listener = new StudyListener(COMMON_GROUND);
    expect(
      listener.observe(
        { ...frame, pitches: [40, 47, 52, 55, 59, 64] },
        0,
        0,
        128,
      )?.match,
    ).toBe(true);
    expect(
      listener.observe({ ...frame, pitches: [50, 57, 62, 66] }, 36, 0, 128)
        ?.match,
    ).toBe(false);
    expect(
      listener.observe({ ...frame, pitches: [50, 57, 62, 64] }, 36, 0, 128)
        ?.match,
    ).toBe(true);
    expect(
      listener.observe({ ...frame, pitches: [50, 57, 62, 67] }, 40, 0, 128)
        ?.match,
    ).toBe(true);
    expect(
      listener.observe({ ...frame, rms: 0, attackSample: null }, 44, 0, 128),
    ).toBeUndefined();
  }
});
test("queue import rejects unrenderable roots and formulas", () => {
  const valid: QueueItem = { id: "D", type: "chord", root: 2, quality: "sus2" };
  expect(
    parseImportedSessionJson(
      JSON.stringify({
        queue: [
          valid,
          { ...valid, quality: "toString" },
          { ...valid, root: 12 },
          { ...valid, type: "scale", scale: "unknown" },
        ],
      }),
    ),
  ).toEqual([valid]);
});

test("Common Ground sustained synthetic tones distinguish all 17 shapes at both audio rates", () => {
  const groups = songChords(COMMON_GROUND);
  expect(groups).toHaveLength(17);
  for (const rate of [44100, 48000]) {
    for (const played of groups) {
      const hz = played.notes.map((n) => midiToFrequency(n.midi));
      const buffer = Float32Array.from({ length: 8192 }, (_, i) =>
        hz.reduce(
          (sum, f) => sum + 0.02 * Math.sin((2 * Math.PI * i * f) / rate),
          0,
        ),
      );
      const peaks = studyPitches(buffer, rate);
      for (const target of groups) {
        const result = assess(target, peaks, 0);
        expect(result.match).toBe(target === played);
        if (result.chordEvidence?.reason === "competing-harmony")
          expect(result.chordEvidence.outcome).toBe("uncertain");
      }
    }
  }
});

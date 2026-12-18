import { describe, expect, it } from "bun:test";
import { isVisibleFret } from "../src/ui/components/fretboard";
import type { FretboardSample, RhythmSample } from "../src/ui/styleguide-data";
import {
  ARPEGGIO_SAMPLES,
  CHORD_SAMPLES,
  CONCERT_LOCALES,
  CURRICULUM_SAMPLES,
  C_FINGER_SAMPLE,
  DEGREE_SCALE_SAMPLE,
  F_BARRE_SAMPLE,
  HIGHWAY_TECHNIQUES,
  MUTE_GHOST_RHYTHMS,
  PROGRESSION_SAMPLE,
  RHYTHM_SAMPLES,
  SCALE_SAMPLES,
  TRACKED_PITCH_SAMPLE,
  TRIAD_SAMPLES,
  filterConcertStages,
} from "../src/ui/styleguide-data";

const FRETBOARD_SAMPLES: readonly FretboardSample[] = [
  ...CHORD_SAMPLES,
  ...SCALE_SAMPLES,
  ...TRIAD_SAMPLES,
  ...ARPEGGIO_SAMPLES,
  F_BARRE_SAMPLE,
  C_FINGER_SAMPLE,
  DEGREE_SCALE_SAMPLE,
  PROGRESSION_SAMPLE,
  TRACKED_PITCH_SAMPLE,
];

const RHYTHM_SAMPLES_WITH_DEFAULTS: readonly RhythmSample[] = [
  ...RHYTHM_SAMPLES,
  ...MUTE_GHOST_RHYTHMS,
];

describe("styleguide mock data", () => {
  it("gives every fretboard sample a title, formula and a valid visible window", () => {
    for (const sample of FRETBOARD_SAMPLES) {
      expect(sample.title.length).toBeGreaterThan(0);
      expect(sample.formula.length).toBeGreaterThan(0);

      const frets = sample.frets ?? 5;
      expect(frets).toBeGreaterThan(0);

      for (const note of sample.notes) {
        expect(note.label.length).toBeGreaterThan(0);
        expect(note.string).toBeGreaterThanOrEqual(0);
        expect(note.string).toBeLessThan(6);
        expect(isVisibleFret(note.fret, frets)).toBe(true);
      }

      if (sample.markers) {
        expect(sample.markers).toHaveLength(6);
      }
    }
  });

  it("keeps barre and finger samples consistent", () => {
    expect(F_BARRE_SAMPLE.barre).toEqual({ fret: 1, from: 0, to: 5 });
    expect(
      F_BARRE_SAMPLE.notes.every((note) => note.finger !== undefined),
    ).toBe(true);
    expect(C_FINGER_SAMPLE.notes.map((note) => note.finger)).toEqual([3, 2, 1]);
  });

  it("paints every scale sample with the SPJ per-degree palette", () => {
    for (const sample of SCALE_SAMPLES) {
      for (const note of sample.notes) {
        expect(note.tone).toMatch(/^degree-[1-7]$/);
      }
    }
  });

  it("covers every articulation with a highway specimen", () => {
    const expected = [
      "slide",
      "hammer",
      "pull",
      "bend",
      "vibrato",
      "tap",
      "harmonic",
      "palm-mute",
      "trill",
    ];
    const articulations = HIGHWAY_TECHNIQUES.map(
      (technique) => technique.articulation,
    );
    expect(articulations).toEqual(expected as typeof articulations);
    for (const technique of HIGHWAY_TECHNIQUES) {
      expect(technique.description.length).toBeGreaterThan(10);
      const single = ["vibrato", "harmonic", "palm-mute"].includes(
        technique.articulation,
      );
      expect(technique.to === undefined).toBe(single);
      for (const note of technique.to
        ? [technique.from, technique.to]
        : [technique.from]) {
        expect(note.label).toMatch(/^\d+$/);
        expect(note.tone).toMatch(/^(amber|green|blue|purple|teal|slate)$/);
      }
    }
  });

  it("keeps every strum beat inside the rendered grid", () => {
    for (const sample of RHYTHM_SAMPLES_WITH_DEFAULTS) {
      const beatCount = sample.beatCount ?? 6;
      expect(sample.beats.length).toBeGreaterThan(0);

      for (const beat of sample.beats) {
        expect(beat.beat).toBeGreaterThanOrEqual(1);
        expect(beat.beat).toBeLessThanOrEqual(beatCount);
        expect(beat.stroke.length).toBeGreaterThan(0);
      }
    }
  });

  it("keeps curriculum copy in data rather than templates", () => {
    for (const sample of CURRICULUM_SAMPLES) {
      expect(sample.title.length).toBeGreaterThan(0);
      expect(sample.description.length).toBeGreaterThan(0);
      expect(sample.statusLabel.length).toBeGreaterThan(0);
      expect(sample.actionLabel.length).toBeGreaterThan(0);
      expect(sample.progress).toBeGreaterThanOrEqual(0);
      expect(sample.progress).toBeLessThanOrEqual(100);
    }
  });

  it("provides complete English and Spanish concert variants", () => {
    const english = CONCERT_LOCALES.en;
    const spanish = CONCERT_LOCALES.es;

    expect(english.title).toBe("Concerts");
    expect(spanish.title).toBe("Conciertos");
    expect(english.title).not.toBe(spanish.title);

    for (const copy of [english, spanish]) {
      expect(copy.stages).toHaveLength(4);
      expect(copy.continueLabel.length).toBeGreaterThan(0);
      expect(copy.searchPlaceholder.length).toBeGreaterThan(0);
      expect(copy.tabs.length).toBeGreaterThan(0);

      for (const stage of copy.stages) {
        expect(stage.title.length).toBeGreaterThan(0);
        expect(stage.actionLabel.length).toBeGreaterThan(0);
        expect(stage.statusLabel.length).toBeGreaterThan(0);
      }
    }
  });

  it("filters concert stages by the selected tab", () => {
    const stages = CONCERT_LOCALES.en.stages;

    expect(filterConcertStages(stages, "all")).toHaveLength(4);
    expect(filterConcertStages(stages, "mastered")).toHaveLength(1);
    expect(filterConcertStages(stages, "in-progress")).toHaveLength(2);
    expect(filterConcertStages(stages, "upcoming")).toHaveLength(1);
  });
});

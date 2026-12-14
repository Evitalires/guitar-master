import { describe, expect, it } from "bun:test";
import { chromaticSteps, diatonicHarmony } from "../src/engine/harmony";

describe("chromatic wheel", () => {
  it("returns all twelve steps from C", () => {
    const steps = chromaticSteps();
    expect(steps).toHaveLength(12);
    expect(steps.map((step) => step.name)).toEqual([
      "C",
      "C♯",
      "D",
      "D♯",
      "E",
      "F",
      "F♯",
      "G",
      "G♯",
      "A",
      "A♯",
      "B",
    ]);
  });

  it("marks the two natural half steps without a black key", () => {
    const steps = chromaticSteps();
    const gaps = steps
      .filter((step) => step.naturalHalfStepAfter)
      .map((step) => step.name);
    expect(gaps).toEqual(["E", "B"]);
    expect(steps.filter((step) => step.natural)).toHaveLength(7);
  });

  it("supports flat spelling for the wheel", () => {
    expect(chromaticSteps("flat").map((step) => step.name)).toContain("D♭");
    expect(chromaticSteps("flat").map((step) => step.name)).toContain("B♭");
  });
});

describe("diatonic harmony matrix", () => {
  it("builds the seven triads of C major", () => {
    const chords = diatonicHarmony(0);
    expect(chords.map((chord) => chord.roman)).toEqual([
      "I",
      "ii",
      "iii",
      "IV",
      "V",
      "vi",
      "vii°",
    ]);
    expect(chords.map((chord) => chord.name)).toEqual([
      "C",
      "Dm",
      "Em",
      "F",
      "G",
      "Am",
      "Bdim",
    ]);
    expect(chords.map((chord) => chord.quality)).toEqual([
      "major",
      "minor",
      "minor",
      "major",
      "major",
      "minor",
      "diminished",
    ]);
  });

  it("assigns tonic, subdominant and dominant roles", () => {
    const chords = diatonicHarmony(0);
    expect(chords.map((chord) => chord.harmonicFunction)).toEqual([
      "Tonic",
      "Tonic",
      "Tonic",
      "Subdominant",
      "Dominant",
      "Tonic",
      "Dominant",
    ]);
  });

  it("keeps one mode per degree", () => {
    const chords = diatonicHarmony(0);
    expect(chords[0]?.mode).toBe("Major (Ionian)");
    expect(chords[1]?.mode).toBe("Dorian");
    expect(chords[4]?.mode).toBe("Mixolydian");
    expect(chords[6]?.mode).toBe("Locrian");
  });

  it("transposes to G major with an F♯ diminished seventh", () => {
    const chords = diatonicHarmony(7);
    expect(chords.map((chord) => chord.name)).toEqual([
      "G",
      "Am",
      "Bm",
      "C",
      "D",
      "Em",
      "F♯dim",
    ]);
  });

  it("wraps keys above B back into the twelve pitch classes", () => {
    const chords = diatonicHarmony(11);
    expect(chords[0]?.name).toBe("B");
    expect(chords[0]?.rootPitchClass).toBe(11);
    expect(chords[3]?.rootPitchClass).toBe(4);
    expect(chords[4]?.rootPitchClass).toBe(6);
  });
});

import { describe, expect, it } from "bun:test";
import {
  alternatePicking,
  articulationGlyph,
  articulationLabel,
  assignFingers,
  detectBarre,
  singleStringIntervals,
} from "../src/engine/technique";

describe("finger assignment", () => {
  it("numbers the fretted notes of an open C shape", () => {
    // low E .. high e
    const fingers = assignFingers([null, 3, 2, 0, 1, 0]);
    expect(fingers).toEqual([null, 3, 2, null, 1, null]);
  });

  it("caps the assignment at four fingers", () => {
    const fingers = assignFingers([1, 2, 3, 4, 5, null]);
    expect(fingers).toEqual([1, 2, 3, 4, 4, null]);
  });
});

describe("barre detection", () => {
  it("detects a full F barre", () => {
    expect(detectBarre([1, 3, 3, 2, 1, 1])).toEqual({
      fret: 1,
      from: 0,
      to: 5,
    });
  });

  it("detects an A-shape barre on the upper strings", () => {
    expect(detectBarre([null, 2, 4, 4, 3, 2])).toEqual({
      fret: 2,
      from: 1,
      to: 5,
    });
  });

  it("does not treat open chords as barres", () => {
    expect(detectBarre([null, 3, 2, 0, 1, 0])).toBeNull();
    expect(detectBarre([null, 0, 2, 2, 2, 0])).toBeNull();
    expect(detectBarre([0, 2, 2, 1, 0, 0])).toBeNull();
  });
});

describe("single-string interval ruler", () => {
  it("maps A major onto the open A string with W/H gaps", () => {
    const intervals = singleStringIntervals(45, 9, "Major (Ionian)", 12);
    expect(intervals.map((interval) => interval.fret)).toEqual([
      0, 2, 4, 5, 7, 9, 11, 12,
    ]);
    expect(intervals.map((interval) => interval.label)).toEqual([
      "1",
      "2",
      "3",
      "4",
      "5",
      "6",
      "7",
      "1",
    ]);
    expect(intervals.map((interval) => interval.stepFromPrevious)).toEqual([
      null,
      2,
      2,
      1,
      2,
      2,
      2,
      1,
    ]);
    expect(intervals[0]?.tone).toBe("root");
    expect(intervals[2]?.tone).toBe("third-fifth");
    expect(intervals[6]?.tone).toBe("seventh-extension");
  });

  it("keeps pentatonic gaps out of the W/H brackets", () => {
    const intervals = singleStringIntervals(45, 9, "Minor pentatonic", 12);
    expect(intervals.map((interval) => interval.fret)).toEqual([
      0, 3, 5, 7, 10, 12,
    ]);
    expect(intervals.map((interval) => interval.label)).toEqual([
      "1",
      "♭3",
      "4",
      "5",
      "♭7",
      "1",
    ]);
    expect(intervals[1]?.stepFromPrevious).toBeNull();
    expect(intervals[2]?.stepFromPrevious).toBe(2);
    expect(intervals[3]?.stepFromPrevious).toBe(2);
    expect(intervals[4]?.stepFromPrevious).toBeNull();
    expect(intervals[5]?.stepFromPrevious).toBe(2);
  });
});

describe("alternate picking and articulations", () => {
  it("alternates down and up", () => {
    expect(alternatePicking(5)).toEqual(["down", "up", "down", "up", "down"]);
    expect(alternatePicking(3, "up")).toEqual(["up", "down", "up"]);
    expect(alternatePicking(0)).toEqual([]);
  });

  it("labels every articulation", () => {
    expect(articulationLabel("hammer")).toBe("Hammer-on");
    expect(articulationLabel("pull")).toBe("Pull-off");
    expect(articulationLabel("palm-mute")).toBe("Palm mute");
    expect(articulationLabel("harmonic")).toBe("Harmonic");
    expect(articulationGlyph("slide")).toBe("/");
    expect(articulationGlyph("bend")).toBe("b");
    expect(articulationGlyph("vibrato")).toBe("~");
    expect(articulationGlyph("palm-mute")).toBe("P.M.");
    expect(articulationGlyph("harmonic")).toBe("◇");
  });
});

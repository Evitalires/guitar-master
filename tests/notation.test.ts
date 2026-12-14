import { describe, expect, it } from "bun:test";
import {
  degreeLabel,
  diatonicStep,
  intervalSemitones,
  midiToNotation,
  midiToOctave,
  notationEventBeats,
  notationValueBeats,
  noteLabels,
  pitchClassName,
  solfegeName,
  spellPitch,
} from "../src/engine/notation";

describe("notation spelling", () => {
  it("spells pitch classes with sharps or flats", () => {
    expect(pitchClassName(0)).toBe("C");
    expect(pitchClassName(1)).toBe("C♯");
    expect(pitchClassName(1, "flat")).toBe("D♭");
    expect(pitchClassName(3, "flat")).toBe("E♭");
    expect(pitchClassName(6)).toBe("F♯");
    expect(pitchClassName(10, "flat")).toBe("B♭");
    expect(pitchClassName(12)).toBe("C");
  });

  it("places pitches on the correct diatonic staff step", () => {
    expect(spellPitch(0, 4, "sharp").step).toBe(28); // C4, ledger line below
    expect(spellPitch(4, 4, "sharp").step).toBe(30); // E4, bottom line
    expect(spellPitch(5, 5, "sharp").step).toBe(38); // F5, top line
    expect(spellPitch(1, 4, "sharp").step).toBe(28); // C♯4 stays on the C step
    expect(spellPitch(1, 4, "flat").step).toBe(29); // D♭4 sits on the D step
    expect(diatonicStep(3, 5)).toBe(38);
  });

  it("converts MIDI notes to scientific pitch", () => {
    expect(midiToNotation(60)).toMatchObject({
      name: "C",
      octave: 4,
      step: 28,
    });
    expect(midiToNotation(69)).toMatchObject({
      name: "A",
      octave: 4,
      step: 33,
    });
    expect(midiToNotation(40)).toMatchObject({
      name: "E",
      octave: 2,
      step: 16,
    });
    expect(midiToOctave(60)).toBe(4);
    expect(midiToOctave(59)).toBe(3);
  });
});

describe("notation durations", () => {
  it("maps note values to beats in 4/4", () => {
    expect(notationValueBeats(1)).toBe(4);
    expect(notationValueBeats(2)).toBe(2);
    expect(notationValueBeats(4)).toBe(1);
    expect(notationValueBeats(8)).toBe(0.5);
    expect(notationValueBeats(16)).toBe(0.25);
    expect(notationValueBeats(4, true)).toBe(1.5);
  });

  it("sums note and rest events the same way", () => {
    expect(
      notationEventBeats({ kind: "note", pitchClass: 0, octave: 4, value: 2 }),
    ).toBe(2);
    expect(notationEventBeats({ kind: "rest", value: 4 })).toBe(1);
    expect(notationEventBeats({ kind: "rest", value: 4, dotted: true })).toBe(
      1.5,
    );
  });
});

describe("relative numbering", () => {
  it("labels chromatic degrees from a movable root", () => {
    expect(degreeLabel(0, 0)).toBe("1");
    expect(degreeLabel(0, 2)).toBe("2");
    expect(degreeLabel(0, 4)).toBe("3");
    expect(degreeLabel(0, 6)).toBe("♭5");
    expect(degreeLabel(9, 0)).toBe("♭3");
    expect(degreeLabel(2, 5)).toBe("♭3");
  });

  it("wraps semitone distance into 0..11", () => {
    expect(intervalSemitones(0, 7)).toBe(7);
    expect(intervalSemitones(9, 1)).toBe(4);
    expect(intervalSemitones(11, 1)).toBe(2);
  });
});

describe("label translation", () => {
  it("maps pitch classes to fixed-do solfège", () => {
    expect(solfegeName(0)).toBe("Do");
    expect(solfegeName(4)).toBe("Mi");
    expect(solfegeName(7)).toBe("Sol");
    expect(solfegeName(11)).toBe("Si");
    expect(solfegeName(1)).toBe("Do♯");
  });

  it("returns every label mode for one note", () => {
    expect(noteLabels(7, 0, 3)).toEqual({
      letter: "G",
      integer: "5",
      solfege: "Sol",
      fret: "3",
    });
    expect(noteLabels(10, 9, undefined)).toEqual({
      letter: "A♯",
      integer: "♭2",
      solfege: "La♯",
      fret: "—",
    });
  });
});

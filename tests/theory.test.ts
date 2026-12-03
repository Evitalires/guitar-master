import { describe, expect, it } from "bun:test";
import {
  ROYGBIV_COLORS,
  buildPassFromQueue,
  createChordEvent,
  degreeColor,
  frequencyToPitchReading,
  generateScaleEvents,
  getChordFretShape,
  makeRandomQueue,
  midiToFrequency,
  parseScale,
  spellPitchClass,
} from "../src/engine/theory";

describe("frequencyToPitchReading & midiToFrequency", () => {
  it("maps A4 (440 Hz) to MIDI 69, pitch class 9, 0 cents", () => {
    expect(frequencyToPitchReading(440)).toEqual({
      midi: 69,
      nearestMidi: 69,
      pitchClass: 9,
      cents: 0,
    });
  });

  it("maps low E2 (~82.41 Hz) to MIDI 40, pitch class 4", () => {
    const reading = frequencyToPitchReading(82.406889);
    expect(reading?.nearestMidi).toBe(40);
    expect(reading?.pitchClass).toBe(4);
    expect(reading?.cents).toBe(0);
  });

  it("returns null for non-positive or non-finite frequencies", () => {
    expect(frequencyToPitchReading(0)).toBeNull();
    expect(frequencyToPitchReading(-220)).toBeNull();
    expect(frequencyToPitchReading(Number.NaN)).toBeNull();
    expect(frequencyToPitchReading(Number.POSITIVE_INFINITY)).toBeNull();
  });

  it("round-trips MIDI 60 (C4) to ~261.63 Hz", () => {
    expect(midiToFrequency(60)).toBeCloseTo(261.6256, 3);
  });
});

describe("ROY G BIV colors & enharmonic spelling", () => {
  it("maps scale degrees 1..7 to ROY G BIV colors", () => {
    expect(degreeColor(1)).toBe(ROYGBIV_COLORS[0]);
    expect(degreeColor(4)).toBe(ROYGBIV_COLORS[3]);
    expect(degreeColor(7)).toBe(ROYGBIV_COLORS[6]);
  });

  it("spells F major 4th degree (pc 10) as B♭ instead of A♯", () => {
    expect(spellPitchClass(5, 10, 4)).toBe("B♭");
  });

  it("spells A major 3rd degree (pc 1) as C♯ instead of D♭", () => {
    expect(spellPitchClass(9, 1, 3)).toBe("C♯");
  });
});

describe("scale & chord generation", () => {
  it("parses Mixolydian with b7", () => {
    const parsed = parseScale("Mixolydian");
    expect(parsed.map((d) => d.intervalLabel)).toEqual([
      "1",
      "2",
      "3",
      "4",
      "5",
      "6",
      "♭7",
    ]);
  });

  it("generates stage 1 (Root anchors) with 4 events spaced by 2 beats", () => {
    const { events, beats } = generateScaleEvents(0, "Major (Ionian)", 1);
    expect(events).toHaveLength(4);
    expect(beats).toBe(8);
    expect(events.every((e) => e.degree === 1)).toBe(true);
    expect(events.map((e) => e.beat)).toEqual([0, 2, 4, 6]);
  });

  it("generates stage 2 (First appearance) ascending and descending 1 octave", () => {
    const { events, beats } = generateScaleEvents(0, "Major (Ionian)", 2);
    expect(events).toHaveLength(14);
    expect(beats).toBe(14);
    expect(events[0]?.pitchClass).toBe(0);
    expect(events[7]?.pitchClass).toBe(0);
  });

  it("generates stage 3 (Full scale) 2 octaves up and down", () => {
    const { events } = generateScaleEvents(0, "Major (Ionian)", 3);
    expect(events).toHaveLength(28);
  });

  it("builds open C major shape and movable A7 shape", () => {
    expect(getChordFretShape(0, "M")).toEqual([null, 3, 2, 0, 1, 0]);
    const a7 = createChordEvent(9, "7", 0);
    expect(a7.name).toBe("A7");
    expect(a7.pitchClasses).toEqual([9, 1, 4, 7]);
  });

  it("builds contiguous pass from mixed queue and generates random queues", () => {
    const pass = buildPassFromQueue(
      [
        { id: "1", type: "scale", root: 0, scale: "Major (Ionian)" },
        { id: "2", type: "chord", root: 7, quality: "7" },
      ],
      1,
    );
    expect(pass.totalBeats).toBe(12);
    expect(pass.events).toHaveLength(5);
    expect(pass.events[4]?.beat).toBe(8);
    expect(makeRandomQueue(6)).toHaveLength(6);
  });
});

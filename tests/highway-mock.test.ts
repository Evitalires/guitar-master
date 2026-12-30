import { describe, expect, it } from "bun:test";
import {
  HIGHWAY_CHORD_CELLS,
  HIGHWAY_END_GAP_CELLS,
  HIGHWAY_FRET_STEP,
  HIGHWAY_MOCK_SCENE,
  HIGHWAY_NOTES_CELLS,
  HIGHWAY_NOTE_IN_CELL,
  HIGHWAY_SMALL_GAP_CELLS,
  collectHighwayJumpTargets,
  scrollHighwayScene,
  songPaintLayers,
} from "../src/renderer/highway-mock";
import {
  HIGHWAY_FRET_COUNT,
  HIGHWAY_TRAVEL_SPAN,
  sortFarToNear,
  wrapLateral,
} from "../src/renderer/highway-projection";

import {
  EM_STUDY,
  commonGround,
  songHighwayScene,
} from "../src/renderer/highway-songs";

it("reuses depth order without wrapping clock-projected notes and refreshes on replacement", () => {
  for (const song of [commonGround("Alternating"), EM_STUDY]) {
    const scene = songHighwayScene(song);
    const first = songPaintLayers(scene, 0);
    expect(first.notes).toEqual(
      sortFarToNear(scene.notes).filter((n) => !n.slabId),
    );
    expect(first.chords).toEqual([]);
    expect(songPaintLayers(scene, 0.7)).toBe(first);
    const replacement = { ...scene, notes: scene.notes.slice(1) };
    expect(songPaintLayers(replacement, 0).notes).toEqual(
      sortFarToNear(replacement.notes).filter((n) => !n.slabId),
    );
    expect(songPaintLayers(replacement, 0)).not.toBe(first);
  }
  for (const scroll of [-1, 0, 0.4, HIGHWAY_TRAVEL_SPAN]) {
    expect(songPaintLayers(HIGHWAY_MOCK_SCENE, scroll).chords).toEqual(
      sortFarToNear(scrollHighwayScene(HIGHWAY_MOCK_SCENE, scroll).chords),
    );
  }
});

describe("highway mock scene", () => {
  it("keeps deterministic notes and chords inside lane bounds", () => {
    expect(HIGHWAY_MOCK_SCENE.notes.length).toBeGreaterThan(0);
    expect(HIGHWAY_MOCK_SCENE.chords.length).toBeGreaterThan(0);

    for (const note of HIGHWAY_MOCK_SCENE.notes) {
      expect(note.z).toBeGreaterThanOrEqual(0);
      expect(note.z).toBeLessThanOrEqual(1);
      expect(note.string).toBeGreaterThanOrEqual(0);
      expect(note.string).toBeLessThanOrEqual(5);
      expect(note.label.length).toBeGreaterThan(0);
      expect(Number.isFinite(note.x)).toBe(true);
    }

    for (const chord of HIGHWAY_MOCK_SCENE.chords) {
      expect(chord.z).toBeGreaterThanOrEqual(0);
      expect(chord.z).toBeLessThanOrEqual(1);
      expect(chord.length).toBeGreaterThan(0);
      expect(chord.label.length).toBeGreaterThan(0);
      expect(Number.isFinite(chord.x)).toBe(true);
    }
  });

  it("wraps every horizontal position into the visible loop window", () => {
    const half = HIGHWAY_TRAVEL_SPAN / 2;

    for (const offset of [0, 0.25, 0.5, 1.5, -0.4, 12.3]) {
      const scene = scrollHighwayScene(HIGHWAY_MOCK_SCENE, offset);

      for (const note of scene.notes) {
        expect(note.x).toBeGreaterThanOrEqual(-half);
        expect(note.x).toBeLessThan(half);
      }
      for (const chord of scene.chords) {
        expect(chord.x).toBeGreaterThanOrEqual(-half);
        expect(chord.x).toBeLessThan(half);
      }
    }
  });

  it("moves notes right to left and wraps seamlessly", () => {
    const original = HIGHWAY_MOCK_SCENE.notes[0];
    expect(original).toBeDefined();
    if (!original) {
      return;
    }

    const shifted = scrollHighwayScene(HIGHWAY_MOCK_SCENE, 0.25).notes[0];
    expect(shifted?.x).toBeCloseTo(wrapLateral(original.x, 0.25), 6);

    const looped = scrollHighwayScene(HIGHWAY_MOCK_SCENE, HIGHWAY_TRAVEL_SPAN);
    HIGHWAY_MOCK_SCENE.notes.forEach((note, index) => {
      expect(looped.notes[index]?.x).toBeCloseTo(wrapLateral(note.x, 0), 6);
    });
    HIGHWAY_MOCK_SCENE.chords.forEach((chord, index) => {
      expect(looped.chords[index]?.x).toBeCloseTo(wrapLateral(chord.x, 0), 6);
    });
  });

  it("keeps each chord's interval notes ordered along x", () => {
    const scene = HIGHWAY_MOCK_SCENE;
    const groups = new Map<string, typeof scene.notes>();

    for (const note of scene.notes) {
      const group = note.id.slice(0, note.id.lastIndexOf("-"));
      groups.set(group, [...(groups.get(group) ?? []), note]);
    }

    for (const notes of groups.values()) {
      const sorted = [...notes].sort((a, b) => a.x - b.x);
      expect(sorted.map((note) => note.label)).toEqual(["R", "3", "5", "7"]);
    }
  });

  it("routes every jump through notes and lands on each chord's center", () => {
    const targets = collectHighwayJumpTargets(HIGHWAY_MOCK_SCENE);

    expect(targets.map((target) => target.kind)).toEqual([
      "note",
      "note",
      "note",
      "note",
      "chord",
      "note",
      "note",
      "note",
      "note",
      "chord",
      "chord",
    ]);

    const maxStep = HIGHWAY_FRET_STEP * 2;
    for (let index = 1; index < targets.length; index += 1) {
      const previous = targets[index - 1];
      const current = targets[index];
      if (!previous || !current) {
        continue;
      }
      const step = current.startX - previous.startX;
      expect(step).toBeGreaterThan(0);
      expect(step).toBeLessThanOrEqual(maxStep);
    }

    const chordTargets = targets.filter((target) => target.kind === "chord");
    expect(chordTargets).toHaveLength(3);
    for (const chord of chordTargets) {
      const centreCell = chord.x / HIGHWAY_FRET_STEP;
      expect(centreCell - Math.floor(centreCell)).toBeCloseTo(0.5, 6);
    }

    // Every chord lands the ball on its middle x when its leading edge starts,
    // not on the fret wire or the trailing edge.
    for (const chord of HIGHWAY_MOCK_SCENE.chords) {
      const target = chordTargets.find((entry) => entry.id === chord.id);
      expect(target?.x).toBeCloseTo(chord.x, 6);
      expect(target?.startX).toBeCloseTo(chord.x - chord.length / 2, 6);
      expect((target?.startX ?? 0) / HIGHWAY_FRET_STEP).toBeCloseTo(
        Math.round((target?.startX ?? 0) / HIGHWAY_FRET_STEP),
        6,
      );
    }

    // After the last chord, the next loop's first note is close enough for the
    // jump arc to hand off instead of falling across an empty tail.
    const lastTarget = targets[targets.length - 1];
    const firstTarget = targets[0];
    expect(lastTarget).toBeDefined();
    expect(firstTarget).toBeDefined();
    if (!lastTarget || !firstTarget) {
      return;
    }
    expect(lastTarget.kind).toBe("chord");
    expect(firstTarget.kind).toBe("note");
    expect(
      firstTarget.startX + HIGHWAY_TRAVEL_SPAN - lastTarget.startX,
    ).toBeLessThanOrEqual(maxStep);
  });

  it("places every note between two fret wires with a small trailing gap", () => {
    for (const note of HIGHWAY_MOCK_SCENE.notes) {
      const position = note.x / HIGHWAY_FRET_STEP;
      const insideCell = ((position % 1) + 1) % 1;

      expect(insideCell).toBeCloseTo(HIGHWAY_NOTE_IN_CELL, 6);
    }
  });

  it("lays out the full phrase as notes, chord, notes, chord, chord", () => {
    expect(
      HIGHWAY_NOTES_CELLS * 2 +
        HIGHWAY_SMALL_GAP_CELLS * 2 +
        HIGHWAY_CHORD_CELLS * 3 +
        HIGHWAY_END_GAP_CELLS,
    ).toBe(HIGHWAY_FRET_COUNT);

    const chords = [...HIGHWAY_MOCK_SCENE.chords].sort((a, b) => a.x - b.x);
    expect(chords.map((chord) => chord.label)).toEqual(["G", "C", "D"]);

    const groups = new Map<string, typeof HIGHWAY_MOCK_SCENE.notes>();
    for (const note of HIGHWAY_MOCK_SCENE.notes) {
      const group = note.id.slice(0, note.id.lastIndexOf("-"));
      groups.set(group, [...(groups.get(group) ?? []), note]);
    }
    expect([...groups.values()]).toHaveLength(2);

    for (const [index, chord] of chords.entries()) {
      const startCell = (chord.x - chord.length / 2) / HIGHWAY_FRET_STEP;
      expect(startCell).toBeCloseTo(Math.round(startCell), 6);
      expect(chord.length).toBeCloseTo(
        HIGHWAY_CHORD_CELLS * HIGHWAY_FRET_STEP,
        6,
      );

      const previousStart = chords[index - 1]?.x;
      if (previousStart !== undefined) {
        expect(chord.x).toBeGreaterThan(previousStart);
      }
    }

    const firstChord = chords[0];
    const secondChord = chords[1];
    const thirdChord = chords[2];
    expect(firstChord).toBeDefined();
    expect(secondChord).toBeDefined();
    expect(thirdChord).toBeDefined();
    if (!firstChord || !secondChord || !thirdChord) {
      return;
    }

    const firstGroup = [...groups.values()][0];
    const secondGroup = [...groups.values()][1];
    expect(firstGroup).toBeDefined();
    expect(secondGroup).toBeDefined();
    if (!firstGroup || !secondGroup) {
      return;
    }

    const firstGroupEnd = Math.max(...firstGroup.map((note) => note.x));
    const secondGroupStart = Math.min(...secondGroup.map((note) => note.x));
    const secondGroupEnd = Math.max(...secondGroup.map((note) => note.x));

    expect(firstGroupEnd).toBeLessThan(firstChord.x - firstChord.length / 2);
    expect(secondGroupStart).toBeGreaterThan(
      firstChord.x + firstChord.length / 2,
    );
    expect(secondGroupEnd).toBeLessThan(secondChord.x - secondChord.length / 2);

    // The last two chords are contiguous.
    expect(secondChord.x + secondChord.length / 2).toBeCloseTo(
      thirdChord.x - thirdChord.length / 2,
      6,
    );

    const lastChordEnd = thirdChord.x + thirdChord.length / 2;
    const nextSequenceStart = HIGHWAY_FRET_COUNT * HIGHWAY_FRET_STEP;
    expect(nextSequenceStart - lastChordEnd).toBeCloseTo(
      HIGHWAY_END_GAP_CELLS * HIGHWAY_FRET_STEP,
      6,
    );
  });
});

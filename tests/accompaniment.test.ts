import { expect, test } from "bun:test";
import { guitarPerformance } from "../src/audio/guitar-performance";

import {
  arrangementExercise,
  harmony,
  progressions,
  rhythmCatalog,
  rhythmExercise,
  strokes,
  styles,
} from "../src/engine/accompaniment";
import {
  createPlaylistEntry,
  createPlaylistState,
} from "../src/engine/playlist";
import { planChordRhythm } from "../src/engine/playlist-rhythm";
import { CHORD_TYPES, createChordEvent } from "../src/engine/theory";
import { arrangement } from "../src/renderer/accompaniment";
import { tabArticulations } from "../src/renderer/classic-tab";
import { COMMON_GROUND, EM_STUDY } from "../src/renderer/highway-songs";
import { songHighwayScene } from "../src/renderer/highway-songs";
import { songRhythmChart } from "../src/renderer/rhythm-chart";
import { compileSessionTimeline } from "../src/renderer/session-timeline";
import { parseImportedPlaylistJson } from "../src/storage/db";

test("every progression and meter projects into TAB and retains bar harmony", () => {
  expect(new Set(styles.map((s) => s.id)).size).toBe(styles.length);
  for (const key of Object.keys(progressions)) {
    for (const style of styles) {
      const score = arrangement(`rhythm-${key}`, style.id);
      if (!score) throw Error(style.id);
      expect(score.chords).toEqual(
        harmony(key).map((c) => createChordEvent(...c, 0).name),
      );
      expect(score.loopBeats).toBe(
        score.chords.length * (style.meter === 6 ? 3 : style.meter),
      );
      expect(songRhythmChart(score).events.length).toBeGreaterThan(0);
      expect(() => songHighwayScene(score)).not.toThrow();
    }
  }
});
test("all chord roots and types use only playable strings, including power chords", () => {
  for (let root = 0; root < 12; root++)
    for (const { id } of Object.values(CHORD_TYPES)) {
      const chord = createChordEvent(root, id, 0);
      for (const style of styles) {
        const score = arrangement(`rhythm-${root}_${id}`, style.id);
        if (!score) throw Error(style.id);
        const grid = strokes(style, [root, id]);
        expect(score.notes.every((n) => chord.frets[n.string] === n.fret)).toBe(
          true,
        );
        expect(new Set(score.notes.map((n) => n.beat)).size).toBe(
          grid.filter((s) => s.cell !== ".").length,
        );
        for (const n of score.notes) {
          const c = grid[Math.round((n.beat / score.loopBeats) * grid.length)];
          if (c?.cell === "D" || c?.cell === "U")
            expect(n.pick).toBe(c.cell === "D" ? "down" : "up");
        }
      }
    }
});
test("generated progressions work across meter changes in the default transport", () => {
  const entries = ["skank-1", "three-beats-2", "bossa-1"].map((pattern) =>
    createPlaylistEntry({
      category: "song",
      title: "Pop",
      songId: "rhythm-pop",
      pattern,
    }),
  );
  const session = compileSessionTimeline(createPlaylistState(entries), {});
  expect(session.segments.map((s) => s.durationBeats)).toEqual([16, 12, 16]);
  expect(session.segments.map((s) => s.startBeat)).toEqual([0, 16, 28]);
});

test("meter matching, melody protection and reversible genre changes", () => {
  const library = [COMMON_GROUND, EM_STUDY];
  const state = createPlaylistState(
    library.map((s) =>
      createPlaylistEntry({ category: "song", songId: s.id, title: s.title }),
    ),
  );
  const plan = planChordRhythm(state, "all", "groove:skank-1", library);
  expect(plan.changed).toBe(1);
  expect(plan.skipped).toBe(1);
  expect(plan.state.entries[1]).toBe(state.entries[1]);
  const score = compileSessionTimeline(plan.state, {}).segments[0]?.score;
  if (!score) throw Error("no score");
  expect(score.chords).toEqual(COMMON_GROUND.chords);
  expect(score.loopBeats).toBe(COMMON_GROUND.loopBeats);
  expect(tabArticulations(score).strokes.map((s) => s.arrow)).toEqual(
    Array(score.bars * 4).fill("↓"),
  );
  expect(
    planChordRhythm(state, "all", "groove:three-beats-1", library).changed,
  ).toBe(0);
  expect(
    planChordRhythm(plan.state, "all", null, library).state.entries,
  ).toEqual(state.entries);
});

test("Rhythms catalog entries resolve on both sides of a JSON round trip", () => {
  const entries = rhythmCatalog.map((item) => {
    const song = rhythmExercise(item.id);
    if (!song) throw Error(item.id);
    return createPlaylistEntry(song);
  });
  const state = createPlaylistState(entries);
  const restored = parseImportedPlaylistJson(
    JSON.stringify({ playlist: state }),
  );
  if (!restored) throw Error("playlist import");
  expect(restored.entries).toEqual(entries);
  for (const source of [state, restored]) {
    const timeline = compileSessionTimeline(source, {});
    expect(timeline.playableSegmentCount).toBe(styles.length);
    expect(timeline.segments.every((s) => s.events.length > 0)).toBe(true);
  }
});

test("Practice Lab and the preview serialize the same rhythm and plain chord selections", () => {
  expect(arrangementExercise("0_M", "test", "C")).toEqual({
    category: "song",
    songId: "rhythm-0_major--test",
    title: "C",
  });
  expect(arrangementExercise("9_m", "", "Am")).toEqual({
    category: "chord",
    root: 9,
    quality: "m",
  });
  expect(arrangementExercise("pop", "test", "Pop")).toEqual({
    category: "song",
    songId: "rhythm-pop--test",
    title: "Pop",
  });
});

test("Ballad holds empty grid cells to the next sweep without changing TAB", () => {
  const score = arrangement("rhythm-pop", "ballad-1");
  if (!score) throw Error("Missing Ballad");
  const played = guitarPerformance(score);
  expect(played[0]?.duration).toBe(1);
  expect(score.notes[0]?.duration).toBe(0.25);
  expect(played.find((n) => n.beat === 1)?.duration).toBe(0.5);
  expect(played.at(-1)?.duration).toBe(0.5);
  expect(
    guitarPerformance({ ...score, generatedGrid: false })[0]?.duration,
  ).toBe(0.25);
});

test("all generated grids respect string cutoffs across styles and meters", () => {
  for (const style of styles) {
    const score = arrangement("rhythm-pop", style.id);
    if (!score) throw Error(style.id);
    const played = guitarPerformance(score);
    expect(played).toHaveLength(score.notes.length);
    const ends = new Map<number, number>();
    for (const n of played) {
      expect(n.duration).toBeGreaterThan(0);
      expect(ends.get(n.string) ?? 0).toBeLessThanOrEqual(n.beat + 1e-7);
      ends.set(n.string, n.beat + n.duration);
      expect(n.beat + n.duration).toBeLessThanOrEqual(score.loopBeats + 1e-7);
    }
  }
  const drive = arrangement("rhythm-pop", "drive-1");
  const fingerstyle = arrangement("rhythm-pop", "bossa-1");
  if (!drive || !fingerstyle) throw Error("Missing fixtures");
  expect(guitarPerformance(drive)[0]?.duration).toBe(0.5);
  expect(guitarPerformance(fingerstyle)[0]?.duration).toBeGreaterThan(0.5);
});

test("playback modes preserve attacks and give precise practice written lengths", () => {
  const score = arrangement("rhythm-pop", "drive-1");
  if (!score) throw Error("Missing score");
  const precise = guitarPerformance(score, "precise");
  const natural = guitarPerformance(score);
  const performance = guitarPerformance(score, "performance");
  expect(precise.every((n) => n.strumMs === 0 && !n.alternatePick)).toBe(true);
  expect(precise[0]?.duration).toBe(0.25);
  expect(natural[0]?.duration).toBe(0.5);
  expect(performance[0]?.performanceGain).toBeGreaterThan(
    natural[0]?.performanceGain ?? 0,
  );
  expect(performance).toEqual(guitarPerformance(score, "performance"));
  for (const notes of [precise, natural, performance]) {
    expect(notes.map((n) => [n.id, n.beat, n.midi]).sort()).toEqual(
      score.notes.map((n) => [n.id, n.beat, n.midi]).sort(),
    );
  }
});

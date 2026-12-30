import { expect, test } from "bun:test";
import { planChordRhythm } from "../src/engine/playlist-rhythm";
import {
  type GridName,
  chordBar,
  chordGrids,
} from "../src/engine/rhythm-presets";
import {
  COMMON_PATTERNS,
  commonGround,
  songHighwayScene,
} from "../src/renderer/highway-songs";
import { compileSessionTimeline } from "../src/renderer/session-timeline";
import { parseImportedPlaylistJson } from "../src/storage/db";
import fixture from "./visual/listener-guitar.json";

const original = commonGround();
const names = Object.keys(chordGrids) as GridName[];
test("every extra Common Ground option has a grid", () =>
  expect(COMMON_PATTERNS.slice(6)).toEqual(names));
for (const name of names)
  test(name, () => {
    const score = commonGround(name);
    const bar = chordBar(name);
    expect(score.chords).toEqual(original.chords);
    expect(score.loopBeats).toBe(128);
    const slabs = songHighwayScene(score).chords ?? [];
    const attacks = bar.filter((s) => s.stroke !== "rest");
    expect(slabs).toHaveLength(32 * attacks.length);
    expect(score.rests).toHaveLength(32 * (bar.length - attacks.length));
    for (const [i, slab] of slabs.entries()) {
      const step = attacks[i % attacks.length];
      if (!step) throw Error("missing stroke");
      expect(slab.beat).toBeCloseTo(
        4 * Math.floor(i / attacks.length) + step.beat,
        9,
      );
      expect(slab.strum?.direction).toBe(step.stroke === "up" ? "up" : "down");
    }
  });
test("mixed playlists retain identity, skip authored material and compile rests", () => {
  const state = parseImportedPlaylistJson(JSON.stringify(fixture));
  if (!state) throw Error("invalid fixture");
  const song = state.entries.find(
    (e) =>
      e.artifact.category === "song" && e.artifact.songId === "common-ground",
  );
  const scale = state.entries[0];
  if (!song || !scale) throw Error("missing fixture");
  const current = {
    ...state,
    entries: [{ ...song, id: "before" }, song, scale, { ...song, id: "after" }],
    activeEntryId: song.id,
  };
  const result = planChordRhythm(current, "remaining", "Reggae offbeats");
  expect(result).toMatchObject({ changed: 2, compatible: 2, skipped: 1 });
  expect(result.state.entries[0]).toBe(current.entries[0]);
  expect(result.state.entries[2]).toBe(scale);
  expect(result.state.activeEntryId).toBe(song.id);
  expect(
    compileSessionTimeline(result.state, {}).segments[1]?.score?.notes[0]?.beat,
  ).toBe(0.5);
  expect(planChordRhythm(result.state, "all", null).changed).toBe(2);
  expect(planChordRhythm(current, "current", "Tresillo").changed).toBe(1);
  expect(planChordRhythm(current, new Set(["after"]), "Tresillo").changed).toBe(
    1,
  );
  expect(
    planChordRhythm(
      { ...current, activeEntryId: null },
      "remaining",
      "Tresillo",
    ).changed,
  ).toBe(0);
});
test("individual chords keep four beats, one target per stroke and original voicing", () => {
  const chord = { category: "chord", root: 0, quality: "M" } as const;
  const base = {
    entries: [
      { id: "a", artifact: chord },
      { id: "b", artifact: chord },
    ],
    activeEntryId: "a",
    intentionallyEmpty: false,
  };
  for (const name of names) {
    const result = planChordRhythm(base, new Set(["b"]), name);
    if (chordGrids[name].includes("x")) {
      expect(result.skipped).toBe(1);
      expect(result.state).toBe(base);
      continue;
    }
    const timeline = compileSessionTimeline(result.state, {});
    expect(timeline.totalBeats).toBe(8);
    expect(timeline.segments[0]?.events).toHaveLength(1);
    const segment = timeline.segments[1];
    if (!segment?.score) throw Error("Missing chord score");
    const steps = chordBar(name).filter((s) => s.stroke !== "rest");
    expect(segment.events.map((e) => e.beat)).toEqual(
      steps.map((s) => 4 + s.beat),
    );
    expect(segment.events.every((e) => e.event.kind === "chord")).toBe(true);
    expect(
      songHighwayScene(segment.score).chords?.map((c) => c.strum?.direction),
    ).toEqual(
      steps.map(({ stroke }) => {
        if (stroke !== "up" && stroke !== "down")
          throw Error("Unexpected non-pitched target");
        return stroke;
      }),
    );
    expect(planChordRhythm(result.state, "all", null).state).toEqual(base);
  }
});
test("scale rhythms preserve fingering, spelling and the next segment boundary", () => {
  const scale = {
    category: "scale",
    root: 0,
    scale: "Major (Ionian)",
  } as const;
  const state = {
    entries: [
      { id: "a", artifact: scale },
      { id: "b", artifact: scale },
    ],
    activeEntryId: "a",
    intentionallyEmpty: false,
  };
  for (const stage of [1, 2, 3] as const) {
    const baseline = compileSessionTimeline(state, { stage }).segments[0]
      ?.score;
    if (!baseline) throw Error("missing scale");
    for (const name of [
      "Straight eighths",
      "Straight sixteenths",
      "Dotted eighths",
    ] as const) {
      const next = planChordRhythm(state, "current", name);
      const timeline = compileSessionTimeline(next.state, { stage });
      const score = timeline.segments[0]?.score;
      if (!score) throw Error("missing scale variation");
      expect(score.notes.map((n) => [n.string, n.fret, n.noteName])).toEqual(
        baseline.notes.map((n) => [n.string, n.fret, n.noteName]),
      );
      expect(timeline.segments[1]?.startBeat).toBe(
        score.notes.length / (name === "Straight sixteenths" ? 4 : 2),
      );
      expect(score.notes[0]?.duration).toBe(
        name === "Dotted eighths"
          ? 0.75
          : name === "Straight eighths"
            ? 0.5
            : 0.25,
      );
      expect(() => songHighwayScene(score)).not.toThrow();
    }
  }
});

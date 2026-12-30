import { expect, test } from "bun:test";
import advanced from "../src/content/songs/advanced-techniques.json";
import autumn from "../src/content/songs/autumn-leaves-paul-davids.json";
import ring from "../src/content/songs/let-ring-68.json";
import { createPlaylistEntry } from "../src/engine/playlist";
import { planChordRhythm } from "../src/engine/playlist-rhythm";
import { rhythmMatches, songFeels, varySong } from "../src/engine/song-rhythm";
import { HIGHWAY_SONGS } from "../src/renderer/highway-songs";
import { songRhythmChart } from "../src/renderer/rhythm-chart";
import { compileSessionTimeline } from "../src/renderer/session-timeline";
import { compileSong } from "../src/renderer/song-content";
import { parseImportedPlaylistJson } from "../src/storage/db";
import fixture from "./visual/listener-guitar.json";

const score = compileSong({
  version: "1.3",
  id: "future",
  title: "Future",
  root: "C",
  bpm: 90,
  meter: [2, 4],
  bars: [
    { rhythm: [3, 3, 3, 3], tab: ["----00", "----11", "-----2", "-----3"] },
  ],
});
test("song pairs travel together and the session uses the same score after import", () => {
  const entry = createPlaylistEntry({
    category: "song",
    songId: score.id,
    title: score.title,
  });
  const base = parseImportedPlaylistJson(JSON.stringify(fixture));
  if (!base) throw Error("fixture");
  const state = {
    ...base,
    entries: [entry, { ...entry, id: "second" }],
    activeEntryId: entry.id,
  };
  const plan = planChordRhythm(state, "current", "Long-short pairs", [score]);
  expect(plan.changed).toBe(1);
  expect(plan.state.entries[1]).toBe(state.entries[1]);
  const restored = parseImportedPlaylistJson(
    JSON.stringify({ playlist: plan.state }),
  );
  if (!restored) throw Error("import");
  const timeline = compileSessionTimeline(restored, {
    resolveSong: () => score,
  });
  const first = timeline.segments[0];
  expect(first?.score?.notes.map((n) => n.beat)).toEqual([
    0, 0, 0.75, 0.75, 1, 1.75,
  ]);
  expect(first?.events.map((e) => e.beat)).toContain(0.75);
  expect(timeline.segments[1]?.startBeat).toBe(2);
  expect(timeline.segments[1]?.score).toBe(score);
  expect(planChordRhythm(restored, "all", null, [score]).state.entries).toEqual(
    state.entries,
  );
  expect(varySong(score, "Short-long pairs").notes[2]?.beat).toBe(0.25);
  expect(varySong(varySong(score, "Long-short pairs"), "Even pairs")).toEqual(
    score,
  );
  expect(planChordRhythm(state, "all", "Even pairs", [score]).skipped).toBe(2);
});
test("catalog variations preserve identity, notation and length", () => {
  for (const song of [
    ...HIGHWAY_SONGS,
    compileSong(ring),
    compileSong(advanced),
    compileSong(autumn),
  ]) {
    for (const feel of songFeels) {
      const varied = varySong(song, feel);
      if (varied === song) continue;
      expect(varied.loopBeats).toBe(song.loopBeats);
      expect(
        varied.notes.map((n) => [n.id, n.midi, n.string, n.fret, n.bar]),
      ).toEqual(song.notes.map((n) => [n.id, n.midi, n.string, n.fret, n.bar]));
      expect(() => songRhythmChart(varied)).not.toThrow();
    }
  }
});
test("6/8 pulse accents keep tremolo timing and preserve source", () => {
  const song = compileSong(ring);
  const accented = varySong(song, "Pulse accents");
  expect(
    accented.notes
      .filter((n) => n.beat === 147 || n.beat === 148.5)
      .map((n) => n.accent),
  ).toEqual([true, true]);
  expect(accented.notes.map((n) => n.beat)).toEqual(
    song.notes.map((n) => n.beat),
  );
  expect(
    varySong(song, "Long-short pairs").notes.filter((n) => n.beat >= 147),
  ).toEqual(song.notes.filter((n) => n.beat >= 147));
  expect(rhythmMatches("Swing comping", " Jazz swing ")).toBe(true);
  expect(rhythmMatches("Folk gallop", "funk")).toBe(false);
});

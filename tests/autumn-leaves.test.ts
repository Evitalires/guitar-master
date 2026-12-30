import { expect, test } from "bun:test";
import data from "../src/content/songs/autumn-leaves-paul-davids.json";
import {
  createPlaylistEntry,
  createPlaylistState,
} from "../src/engine/playlist";
import { buildEngraving } from "../src/engraving/engraver";
import { EVALUATION_PROJECTION } from "../src/engraving/temporal";
import { songHighwayScene } from "../src/renderer/highway-songs";
import { noteSpans, songRhythmChart } from "../src/renderer/rhythm-chart";
import {
  compileSessionTimeline,
  composeSessionScore,
} from "../src/renderer/session-timeline";
import { compileSong } from "../src/renderer/song-content";
import { StudyListener, needsStudyListener } from "../src/ui/study-feedback";

const song = compileSong(data);

test("Autumn Leaves preserves the supplied frets, swing, two triplet runs and tied melody", () => {
  expect(song).toMatchObject({
    bars: 32,
    loopBeats: 128,
    timeSignature: [4, 4],
    bpm: 95,
  });
  expect(song.notes.slice(0, 4).map((n) => [n.string, n.fret])).toEqual([
    [2, 9],
    [3, 6],
    [3, 7],
    [4, 8],
  ]);
  expect(song.notes[0]?.beat).toBeCloseTo(1 + 2 / 3);
  expect(song.notes[3]?.duration).toBeCloseTo(4 / 3);
  expect(song.notes.filter((n) => n.beat === 125).map((n) => n.fret)).toEqual([
    2, 4, 4, 3, 2,
  ]);
  const chart = songRhythmChart(song);
  expect(chart.events.filter((e) => e.tuplet).map((e) => e.value)).toEqual([
    16, 16, 16, 8, 8, 8,
  ]);
  expect(chart.events.find((e) => e.id === song.notes[0]?.id)?.value).toBe(8);
  expect(noteSpans(chart.events)).toHaveLength(song.notes.length);
  expect(chart.events.filter((e) => e.tieFrom)).toHaveLength(10);
  expect(
    buildEngraving(chart, {
      projection: EVALUATION_PROJECTION,
      staffSpace: 10,
      policy: "full",
    }).annotations.length,
  ).toBeGreaterThan(0);
  expect(needsStudyListener(song)).toBe(true);
  expect(() => new StudyListener(song)).not.toThrow();
});
test("Playlist keeps both performances distinct in TAB and on the Highway", () => {
  const entries = [0, 1].map(() =>
    createPlaylistEntry({
      category: "song",
      songId: song.id,
      title: song.title,
    }),
  );
  const timeline = compileSessionTimeline(createPlaylistState(entries), {
    resolveSong: (id) => (id === song.id ? song : undefined),
  });
  expect(timeline.totalBeats).toBe(256);
  const score = composeSessionScore(timeline);
  if (!score) throw Error("Missing score");
  expect(new Set(score.notes.map((n) => n.id)).size).toBe(
    song.notes.length * 2,
  );
  expect(noteSpans(songRhythmChart(score).events)).toHaveLength(
    song.notes.length * 2,
  );
  expect(songHighwayScene(score).chords?.length).toBe(124);
});

import { expect, test } from "bun:test";
import { guitarPerformance } from "../src/audio/guitar-performance";
import source from "../src/content/songs/let-ring-68.json";
import { measureBeat, tabArticulations } from "../src/renderer/classic-tab";
import { unifiedTabBeatWidth } from "../src/renderer/highway-primitives";
import {
  HIGHWAY_TRAVEL_SPAN,
  SONG_BEAT_WIDTH,
  layoutTabAttacks,
} from "../src/renderer/highway-projection";
import { songHighwayScene } from "../src/renderer/highway-songs";
import {
  type RhythmChart,
  fitStaffCounts,
  measurePulses,
  songRhythmChart,
  unifiedStaffChart,
} from "../src/renderer/rhythm-chart";
import { compileSong } from "../src/renderer/song-content";

test("Let Ring retains independent releases without retriggering a held string", () => {
  const score = compileSong(source);
  expect(score).toMatchObject({
    bars: 64,
    bpm: 80,
    loopBeats: 192,
    timeSignature: [6, 8],
  });
  expect(score.notes).toHaveLength(1490);
  const times = [...new Set(score.notes.map((n) => n.beat))];
  expect(times).toHaveLength(912);
  const ends = new Map<number, number>();
  const ringing = score.notes.filter((n) => {
    expect(ends.get(n.string) ?? 0).toBeLessThanOrEqual(n.beat + 1e-7);
    ends.set(n.string, n.beat + n.duration);
    return (
      n.beat + n.duration >
      (times.find((t) => t > n.beat + 1e-7) ?? Number.POSITIVE_INFINITY) + 1e-7
    );
  });
  expect(ringing.length).toBeGreaterThanOrEqual(346);
  expect(new Set(ringing.map((n) => n.bar)).size).toBeGreaterThanOrEqual(45);
  expect(
    songRhythmChart(score).events.filter((e) => e.attack && e.kind === "note"),
  ).toHaveLength(score.notes.length);
});

test("bar 50 is a 6/8 measure with picked attacks and no strum arrows", () => {
  const score = compileSong(source);
  expect(measureBeat(score, 50)).toBe(147);
  expect(measureBeat(score, 50, 32)).toBe(179);
  expect(measureBeat(score, 65)).toBeUndefined();
  const cues = tabArticulations(score);
  expect(cues.strokes.some((s) => s.beat >= 147 && s.beat < 150)).toBe(false);
  expect(cues.gestures.find((g) => g.kind === "hammer")).toMatchObject({
    beat: 15,
    end: 15.125,
  });
});

test("the dense high-E passage gets readable TAB labels and a spaced count row", () => {
  const score = compileSong(source);
  const chart = songRhythmChart(score);
  const scene = songHighwayScene(score, "fret", "degree", chart, {
    authoredStrums: true,
  });
  const barStart = 147;
  const highE = scene.notes.filter((note) => {
    const beat = (note.x / HIGHWAY_TRAVEL_SPAN) * score.loopBeats;
    return note.string === 5 && beat >= barStart && beat < 150;
  });
  const readable = (beatWidth: number) => {
    const period = score.loopBeats * beatWidth;
    const attacks = layoutTabAttacks(
      highE.map((note) => ({
        id: note.id,
        x: (note.x / HIGHWAY_TRAVEL_SPAN) * period,
        durationWidth: (note.duration ?? 0) * beatWidth,
        strings: 1 << note.string,
        kind: "note",
      })),
      period,
    );
    return [...attacks.values()].filter(
      (a) =>
        !a.compact || 2 * Math.min(a.onset - a.left, a.right - a.onset) >= 14,
    ).length;
  };
  expect(highE).toHaveLength(18);
  expect(readable(SONG_BEAT_WIDTH)).toBeLessThan(highE.length);
  expect(readable(unifiedTabBeatWidth(scene))).toBe(highE.length);

  const counts = fitStaffCounts(chart, SONG_BEAT_WIDTH);
  const inBar = ({ beat }: { beat: number }) => beat >= barStart && beat < 150;
  expect(counts.filter(inBar).length).toBeLessThan(
    chart.counts.filter(inBar).length,
  );
  for (const beat of [147, 148.5])
    expect(counts.some((count) => count.beat === beat)).toBe(true);
});

test("the continuous preview shows only directed Let Ring sweeps as chord bodies", () => {
  const score = compileSong(source);
  const chart = songRhythmChart(score);
  const legacy = songHighwayScene(score, "fret", "degree", chart);
  const preview = songHighwayScene(score, "fret", "degree", chart, {
    authoredStrums: true,
  });
  expect(preview.chords.length).toBeGreaterThan(0);
  expect(preview.chords.length).toBeLessThan(legacy.chords.length);
  const implicit = new Set(
    score.notes.filter((note) => note.implicitStrum).map(({ id }) => id),
  );
  const picked = preview.notes.filter(({ id }) => implicit.has(id));
  expect(picked.length).toBeGreaterThan(0);
  expect(picked.every(({ slabId }) => slabId === undefined)).toBe(true);
  expect(preview.attacks).toEqual(legacy.attacks);
  expect(preview.notes.map(({ id, duration, x }) => [id, duration, x])).toEqual(
    legacy.notes.map(({ id, duration, x }) => [id, duration, x]),
  );
});

test("the combined score deduplicates triplet labels without changing voices or the 6/8 pulse", () => {
  const score = songRhythmChart(compileSong(source), undefined, {
    arrivals: true,
  });
  const preview = unifiedStaffChart(score);
  const groups = (chart: RhythmChart) =>
    new Set(chart.events.flatMap(({ tuplet }) => (tuplet ? [tuplet] : [])));
  const attacks = (chart: RhythmChart) =>
    chart.events.map(({ id, beat, duration, voice }) => [
      id,
      beat,
      duration,
      voice,
    ]);
  expect(groups(preview).size).toBeLessThan(groups(score).size);
  expect(attacks(preview)).toEqual(attacks(score));
  expect(
    measurePulses(preview)
      .slice(0, 4)
      .map(({ beat }) => beat),
  ).toEqual([0, 1.5, 3, 4.5]);
});

test("acoustic tails preserve written attacks and stop at a re-pick or silence", () => {
  const score = compileSong(source);
  const base = score.notes.find((note) => note.beat === 147);
  if (!base) throw Error("Missing bar 50");
  const notes = [0, 5, 5, 0].map((string, i) => ({
    ...base,
    string,
    beat: i / 8,
    duration: 1 / 8,
    id: String(i),
  }));
  const phrase = { ...score, notes, rests: [], rakes: [] };
  const played = guitarPerformance(phrase);
  // The second treble attack rings over the returning bass until phrase end.
  expect(played.map((n) => n.duration)).toEqual([3 / 8, 1 / 8, 2 / 8, 1 / 8]);
  expect(notes[0]?.duration).toBe(1 / 8);
  expect(
    guitarPerformance({
      ...phrase,
      rests: [{ id: "rest", beat: 1 / 8, duration: 1 / 8 }],
    })[0]?.duration,
  ).toBe(1 / 8);
  const full = guitarPerformance(score);
  const repeated = full.filter(
    (note) => note.beat >= 147 && note.beat < 147.5 && note.string === 5,
  );
  expect(new Set(repeated.map((note) => note.pickColor)).size).toBe(3);
  expect(new Set(repeated.map((note) => note.performanceGain)).size).toBe(3);
  expect(full.map((n) => [n.id, n.beat]).sort()).toEqual(
    score.notes.map((n) => [n.id, n.beat]).sort(),
  );
  expect(full.find((n) => n.beat === 147)?.duration).toBeGreaterThan(1 / 8);
});

test("direction determines the first string and sweep intensity", () => {
  const score = compileSong(source);
  const base = score.notes[0];
  if (!base) throw Error("Empty score");
  for (const direction of ["up", "down"] as const) {
    const notes = [0, 1, 2].map((string) => ({
      ...base,
      string,
      implicitStrum: false,
      strum: {
        kind: "full" as const,
        direction,
        frets: [0, 0, 0, null, null, null],
      },
    }));
    const played = guitarPerformance({ ...score, notes });
    if (direction === "up") played.reverse();
    expect(played[0]?.strumMs).toBe(0);
    expect(played[2]?.strumMs).toBeGreaterThan(
      played[1]?.strumMs ?? Number.POSITIVE_INFINITY,
    );
    expect(played[2]?.performanceGain).toBeLessThan(
      played[0]?.performanceGain ?? 0,
    );
  }
});

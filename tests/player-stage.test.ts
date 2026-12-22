import { expect, it } from "bun:test";
import { LabQueue, practiceGuitar } from "../src/audio/lab-backing";
import {
  HIGHWAY_HIT_LATERAL,
  SONG_GUTTER,
  SONG_START_X,
  projectFretboardRow,
  resolveHighwayProjection,
  songPillSize,
  songPillX,
  stringDepth,
} from "../src/renderer/highway-projection";
import {
  HIGHWAY_SONGS,
  getHighwaySong,
  songHighwayScene,
  EM_STUDY as study,
} from "../src/renderer/highway-songs";
import { PlaybackClock } from "../src/renderer/playback-clock";
import { loopSection } from "../src/renderer/player-lab";
import { practiceSong } from "../src/renderer/practice-player";
import { noteSpans, songRhythmChart } from "../src/renderer/rhythm-chart";
import { ballAt, landings } from "../src/renderer/tempo-ball";

it("keeps the whole tempo ball within the stage between unequal landings", () => {
  const targets = [{ beat: 0 }, { beat: 1 }];
  for (const heights of [
    [7, 80],
    [80, 7],
    [7, 7],
  ]) {
    for (let sample = 0; sample <= 200; sample++) {
      const point = ballAt(
        targets,
        sample / 100,
        2,
        (target) => heights[target.beat] ?? 7,
        false,
      );
      expect(point?.y).toBeGreaterThanOrEqual(6);
    }
  }
});

const chart = songRhythmChart(study);
const notes = landings(chart, "notes");
const beats = landings(chart, "beat");
it("writes eight bars in Em with independently playable strings and one tied G", () => {
  expect(study.loopBeats).toBe(32);
  expect(study.bars).toBe(8);
  expect(study.notes.slice(0, 8).map((n) => n.pick)).toEqual([
    "down",
    "up",
    "down",
    "up",
    "down",
    "up",
    "down",
    "up",
  ]);
  expect(
    study.notes.filter((n) => n.beat >= 8 && n.beat < 12).map((n) => n.string),
  ).toEqual([0, 1, 2, 3, 4, 5, 4, 3]);
  const chord = (beat: number) => study.notes.filter((n) => n.beat === beat);
  expect(chord(12).map((n) => n.midi)).toEqual([40, 47, 52, 55, 59, 64]);
  expect(chord(12).map((n) => n.strumMs)).toEqual([0, 9, 18, 27, 36, 45]);
  expect(chord(16).map((n) => n.midi)).toEqual([40, 47, 52]);
  expect(chord(20).map((n) => n.midi)).toEqual([43, 50, 55]);
  expect(chord(20).every((n) => n.palmMute)).toBe(true);
  expect(
    chart.events.filter((e) => e.kind === "rest").map((e) => e.beat),
  ).toEqual([6, 14, 18, 22, 27, 29]);
  expect(
    chart.events
      .filter((e) => e.tieFrom)
      .map((e) => [e.beat, e.midi, e.attack]),
  ).toEqual([[28, 55, false]]);
  expect(noteSpans(chart.events)).toEqual(
    study.notes.map(({ id, beat, duration }) => ({ id, beat, duration })),
  );
  expect(
    songRhythmChart(loopSection(study, 27.5, 30)).events.map((e) => e.beat),
  ).toEqual([0, 0.5, 1.5]);
});

it("lands once per chord, skips tied continuations, and follows main pulses through silence", () => {
  expect(notes.filter((e) => e.beat === 12)).toEqual([
    { beat: 12, step: 30, string: 5 },
  ]);
  expect(notes.some((e) => e.beat === 28 || e.beat === 6)).toBe(false);
  expect(beats.map((e) => e.beat)).toEqual(
    Array.from({ length: 32 }, (_, i) => i),
  );
  expect(
    landings(songRhythmChart(getHighwaySong("row-row-row")), "beat")
      .slice(0, 3)
      .map((e) => e.beat),
  ).toEqual([0, 1.5, 3]);
  const at = (q: number, reduced = false) =>
    ballAt(notes, q, 32, () => 50, reduced);
  expect(at(-1)).toBeUndefined();
  expect(at(0)?.y).toBe(50);
  expect(at(0.25)?.y).toBe(26);
  expect(at(0.25, true)?.y).toBe(50);
  expect(at(31)?.phase).toBe(0.5);
  expect(at(27.5)?.phase).toBe(0);
});

it("keeps the TAB left edge on the shared attack coordinate across label changes", async () => {
  const guide = await Bun.file(
    new URL("../src/ui/StyleguideView.svelte", import.meta.url),
  ).text();
  expect(guide).toMatch(/aspect-ratio:\s*814\s*\/\s*360/);
  expect(guide).toMatch(/grid-template-rows:\s*120px 240px/);
  expect(guide).toContain(
    'chartMaxHeight={stageStacked ? undefined : highwayViewMode === "standard" ? 240 : 120}',
  );
  expect(guide).toContain(
    "const stageStacked = $derived(stageWidth < 814 && viewportHeight > 520)",
  );
  expect(guide).toContain("height={240}");
  const design = guide.slice(
    guide.indexOf('<div class="sg-design"'),
    guide.indexOf("{/key}", guide.indexOf('<div class="sg-design"')),
  );
  expect(design).not.toMatch(/<(button|Button|select|input|summary)/);
  for (const song of [...HIGHWAY_SONGS, study]) {
    for (const label of ["fret", "fret-above", "fret-note"] as const) {
      const scene = songHighwayScene(song, label);
      expect(scene.notes.map((n) => n.id)).toEqual(song.notes.map((n) => n.id));
      for (const note of scene.notes) {
        expect(
          songPillX(note.x, note.x - HIGHWAY_HIT_LATERAL, song.loopBeats, 0) +
            SONG_GUTTER,
        ).toBeCloseTo(SONG_START_X);
      }
    }
  }
});

it("schedules one string per pitch, sustains the tie, cancels and resumes at speed", () => {
  const clock = new PlaybackClock({ loopBeats: 32, bpm: 60, playing: true });
  const mix = { click: false, drums: false, gap: false };
  const queue = new LabQueue(clock, [], mix, 0, true, study.notes);
  const played: number[][] = [];
  let stopped = 0;
  function pump(now: number) {
    queue.fill(now, (voice, delay, p) => {
      if (p) played.push([p.midi, delay, p.durationMs, Number(p.carry)]);
      expect(voice).toBe("guitar");
      return {
        onended: null,
        stop: () => {
          stopped++;
        },
      };
    });
  }
  pump(0);
  pump(25);
  pump(500);
  pump(6000);
  expect(played).toEqual([
    [40, 0, 500, 0],
    [40, 0, 500, 0],
  ]);
  pump(12000);
  expect(played.slice(2).map((n) => n[0])).toEqual([40, 47, 52, 55, 59, 64]);
  pump(27500);
  pump(28000);
  expect(played.at(-1)).toEqual([55, 0, 1500, 0]);
  clock.setPlaying(false, 28000);
  queue.cancel();
  expect(stopped).toBe(9);
  clock.setSpeed(2, 28000);
  clock.setPlaying(true, 28000);
  queue.restartAt(28);
  pump(28000);
  expect(played.at(-1)).toEqual([55, 0, 500, 1]);
  pump(30000);
  expect(played.at(-1)).toEqual([40, 0, 250, 0]);
  const ode = HIGHWAY_SONGS[0];
  expect(
    practiceGuitar(practiceSong(ode), 1, 3).map((n) => [n.beat, n.midi]),
  ).toEqual(
    ode.notes
      .filter((n) => n.beat >= 1 && n.beat < 3)
      .map((n) => [n.beat - 1, n.midi]),
  );
});

it("keeps the six string faces in bounds at both camera limits", () => {
  for (const pitch of [0, 0.05, 0.18, 1])
    for (const vanishingY of [0.12, 0.18, 0.26])
      for (const above of [false, true]) {
        const config = resolveHighwayProjection({
          width: 814 - SONG_GUTTER,
          height: 240,
          pitch,
          vanishingY,
          songLoopBeats: 32,
        });
        const size = songPillSize(config, 8, above);
        let bottom = 240;
        for (let i = 0; i < 6; i++) {
          const row = projectFretboardRow(stringDepth(i), config);
          const radius =
            (Math.max(9, size.height * row.scale) +
              size.extrusion * row.scale) /
            2;
          expect(row.y + radius).toBeLessThanOrEqual(bottom);
          bottom = row.y - radius - (above ? 10 : 0);
        }
        expect(bottom).toBeGreaterThan(0);
      }
});

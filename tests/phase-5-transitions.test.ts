import { expect, it } from "bun:test";
import {
  HIGHWAY_HIT_LATERAL,
  HIGHWAY_TRAVEL_SPAN,
  SONG_BEAT_WIDTH,
  SONG_GUTTER,
  SONG_START_X,
  cameraAt,
  flatCamera,
  projectFretboardRow,
  resolveHighwayProjection,
  songPillX,
  stringDepth,
} from "../src/renderer/highway-projection";
import {
  HIGHWAY_SONGS,
  getHighwaySong,
  songHighwayScene,
} from "../src/renderer/highway-songs";
import {
  HIGHWAY_VIEW_MODES,
  type LabView,
  highwayLabelModeFor,
  transitionWindow,
  viewChange,
} from "../src/renderer/lab-transitions";
import { PlaybackClock } from "../src/renderer/playback-clock";
import { labSnapshot, loopSection } from "../src/renderer/player-lab";
import { songRhythmChart } from "../src/renderer/rhythm-chart";

const ode = { ...getHighwaySong("ode-to-joy"), bpm: 80 };
const tab: LabView = {
  mode: "tab",
  pitch: 0.18,
  vanishingY: 0.18,
  extrusion: 7,
  staffPercent: 30,
};
const cut = { waitMs: 0, durationMs: 0 };

it("does not rewind on a queued frame that predates the transport change", () => {
  const song = loopSection(ode, 2, 6);
  const clock = new PlaybackClock({ ...song, playing: false });
  clock.setPlaying(true, 100);
  expect(clock.loopAt(96)).toEqual(clock.loopAt(100));
  expect(labSnapshot(song, clock, 96, "on-time").attack?.eventId).toBe(
    "ode-to-joy-2",
  );
  clock.setSpeed(2, 3100);
  expect(clock.loopAt(3090)).toMatchObject({ beat: 0, lap: 1, traversal: 0 });
  clock.seek(3, 3200);
  expect(labSnapshot(song, clock, 3190, "on-time").attack?.eventId).toBe(
    "ode-to-joy-5",
  );
  clock.restart(3300, 2);
  expect(clock.positionAt(3290)).toBe(-2);
  expect(clock.positionAt(3675)).toBe(-1);
});

it("changes the three string labels at once, even 1 ms before entry", () => {
  const clock = new PlaybackClock({ ...ode, countInBeats: 4 });
  const labels = (["tab", "notes", "tab-notes"] as const).map((mode) => {
    const change = viewChange(tab, { ...tab, mode });
    expect(change).toBe("labels");
    expect(transitionWindow(ode, clock, 2999, change, false)).toEqual(cut);
    const scene = songHighwayScene(ode, highwayLabelModeFor(mode));
    expect(scene.notes[0]).toMatchObject({
      id: "ode-to-joy-0",
      string: 4,
      z: 0.8,
      x: 0,
    });
    return scene.notes[0]?.label;
  });
  expect(labels).toEqual(["0", "B", "0·B"]);
  expect(
    transitionWindow(ode, clock, 2999, "layout", false).waitMs,
  ).toBeCloseTo(1);
  expect(transitionWindow(ode, clock, 3000, "layout", false).durationMs).toBe(
    200,
  );
});

it("protects attacks, resamples delayed requests and respects pause and reduced motion", () => {
  const clock = new PlaybackClock(ode);
  const camera = viewChange(tab, { ...tab, vanishingY: 0.25 });
  expect(camera).toBe("camera");
  expect(transitionWindow(ode, clock, 700, camera, false).waitMs).toBeCloseTo(
    50,
  );
  expect(transitionWindow(ode, clock, 750, camera, false).durationMs).toBe(200);
  expect(transitionWindow(ode, clock, 1490, camera, false).waitMs).toBeCloseTo(
    10,
  );
  const layout = viewChange(tab, { ...tab, mode: "standard-tab" });
  expect(layout).toBe("layout");
  expect(transitionWindow(ode, clock, 1510, layout, false).waitMs).toBeCloseTo(
    1490,
  );
  clock.setSpeed(0.5, 2250);
  expect(transitionWindow(ode, clock, 2250, layout, false).waitMs).toBeCloseTo(
    1500,
  );
  expect(transitionWindow(ode, clock, 3750, layout, true)).toEqual(cut);
  expect(transitionWindow(ode, clock, 3750, camera, true)).toEqual(cut);
  clock.setPlaying(false, 5100);
  const paused = clock.loopAt(5100);
  for (const mode of HIGHWAY_VIEW_MODES) {
    expect(
      transitionWindow(
        ode,
        clock,
        8000,
        viewChange(tab, { ...tab, mode }),
        false,
      ),
    ).toEqual(cut);
    expect(clock.loopAt(8000)).toEqual(paused);
  }
});

it("uses the pickup and the exclusive return when the selection has no downbeat", () => {
  const grace = getHighwaySong("amazing-grace");
  expect(
    transitionWindow(grace, new PlaybackClock(grace), 250, "layout", false)
      .waitMs,
  ).toBe(750);
  const short = loopSection(ode, 13.5, 14);
  const clock = new PlaybackClock({
    ...short,
    bpm: 160,
    tempoUnitQuarters: 1.5,
  });
  clock.setSpeed(2, 0);
  clock.seek(0, 0);
  expect(
    transitionWindow(short, clock, 60, "layout", false).waitMs,
  ).toBeCloseTo(2.5);
  expect(transitionWindow(short, clock, 63, "layout", false)).toEqual(cut);
  expect(labSnapshot(short, clock, 63, "on-time")).toMatchObject({
    traversal: 1,
    lap: 1,
    attack: { eventId: "ode-to-joy-13", target: 0.5 },
  });
});

it("waits for a return when only the remaining portion of the interval is protected", () => {
  const short = loopSection(ode, 13.5, 14);
  const clock = new PlaybackClock({ ...short, bpm: 80 });
  clock.setSpeed(2, 0);
  for (const reduced of [false, true]) {
    expect(
      transitionWindow(short, clock, 50, "layout", reduced).waitMs,
    ).toBeCloseTo(137.5);
  }
});

it("still treats an interrupted midpoint as a camera change after speeding up", () => {
  const song = loopSection(ode, 6, 9);
  const clock = new PlaybackClock({ ...song, bpm: 80 });
  const target = { ...tab, vanishingY: 0.5 };
  const from = {
    ...tab,
    ...cameraAt({ from: tab, to: target, startMs: 390, durationMs: 200 }, 490),
  };
  expect(from.vanishingY).toBeCloseTo(0.34);
  clock.setSpeed(2, 490);
  expect(
    transitionWindow(song, clock, 490, viewChange(from, target), false).waitMs,
  ).toBeCloseTo(130);
});

it("flattens six ordered strings without turning them into five pitch lines or shifting time", () => {
  const move = {
    from: tab,
    to: flatCamera(tab),
    startMs: 100,
    durationMs: 100,
  };
  expect(cameraAt(move, 99)).toEqual(tab);
  expect(cameraAt(move, 150).extrusion).toBeCloseTo(3.5);
  expect(cameraAt(move, 250)).toEqual(move.to);
  for (const now of [100, 125, 150, 175, 200]) {
    const projection = resolveHighwayProjection({
      ...cameraAt(move, now),
      height: 132,
    });
    const rows = Array.from({ length: 6 }, (_, i) =>
      projectFretboardRow(stringDepth(i), projection),
    );
    expect(new Set(rows.map((row) => row.y)).size).toBe(6);
    rows.forEach((row, i) => {
      expect(row.y).toBeLessThan(rows[i - 1]?.y ?? 132);
      if (now === 200) {
        expect(row.scale).toBeCloseTo(1);
        expect(row.y).toBeCloseTo(132 * (0.94 - (0.76 * i) / 5));
      }
    });
  }
});

it("keeps the same occurrence and time to hit in the six modes through two laps of every song", () => {
  let samples = 0;
  for (const song of HIGHWAY_SONGS) {
    const clock = new PlaybackClock(song);
    clock.restart(0, 1);
    const chart = songRhythmChart(song);
    const ms = clock.millisecondsPerQuarter();
    for (const lap of [0, 1]) {
      for (const [index, note] of song.notes.entries()) {
        const hit = (1 + lap * song.loopBeats + note.beat) * ms;
        const now = hit - 75;
        const position = clock.loopAt(now);
        const q = clock.positionAt(now);
        const offset = lap - position.lap;
        const scroll =
          (q / song.loopBeats) * HIGHWAY_TRAVEL_SPAN - HIGHWAY_HIT_LATERAL;
        for (const mode of HIGHWAY_VIEW_MODES) {
          const change = viewChange(tab, { ...tab, mode });
          const window = transitionWindow(song, clock, now, change, false);
          if (change === "layout") expect(window.waitMs).toBeGreaterThan(74.99);
          else expect(window).toEqual(cut);
          const scene = songHighwayScene(song, highwayLabelModeFor(mode));
          const pill = scene.notes[index];
          const head = chart.events.find((e) => e.id === note.id);
          if (!pill || !head) throw new Error(note.id);
          expect([pill.id, head.id, pill.string]).toEqual([
            note.id,
            note.id,
            note.string,
          ]);
          const x =
            songPillX(pill.x, scroll, song.loopBeats, offset) + SONG_GUTTER;
          expect(x).toBeCloseTo(
            SONG_START_X +
              (head.beat + offset * song.loopBeats - q) * SONG_BEAT_WIDTH,
          );
          expect(((x - SONG_START_X) * ms) / SONG_BEAT_WIDTH).toBeCloseTo(75);
          expect(clock.loopAt(now)).toEqual(position);
          expect(labSnapshot(song, clock, hit, "on-time")).toMatchObject({
            traversal: 1,
            lap,
            attack: { eventId: note.id },
          });
          samples++;
        }
      }
    }
  }
  // 75 notes × 2 laps × 6 view modes.
  expect(samples).toBe(1572);
});

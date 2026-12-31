import { describe, expect, it } from "bun:test";
import { LabQueue } from "../src/audio/lab-backing";
import {
  HIGHWAY_HIT_LATERAL,
  HIGHWAY_TRAVEL_SPAN,
  SONG_GUTTER,
  previewLaps,
  projectTravelPoint,
  resolveHighwayProjection,
  songPillX,
} from "../src/renderer/highway-projection";
import {
  HIGHWAY_SONGS,
  displayBeat,
  getHighwaySong,
  latestAttack,
  songHighwayScene,
} from "../src/renderer/highway-songs";
import { PlaybackClock } from "../src/renderer/playback-clock";
import {
  labPulses,
  labSnapshot,
  loopSection,
  planPulses,
} from "../src/renderer/player-lab";
import { songRhythmChart } from "../src/renderer/rhythm-chart";
import { markProjection } from "../src/ui/components/projection-marker";

const ode = { ...getHighwaySong("ode-to-joy"), bpm: 80 };
const mix = { click: true, drums: true, gap: false };

it("opens a song and can loop its opening silence from beat zero", () => {
  const song = { ...ode, notes: ode.notes.filter((note) => note.beat > 0) };
  expect(loopSection(song, 0, song.loopBeats)).toBe(song);
  const section = loopSection(song, 0, 6);
  expect(section.loopBeats).toBe(6);
  expect(section.notes[0]?.beat).toBe(song.notes[0]?.beat);
});

it("keeps session backing inside an absolute stop boundary after a wrap", () => {
  const clock = new PlaybackClock({
    bpm: 120,
    loopStartBeat: 4,
    loopBeats: 4,
  });
  const queue = new LabQueue(
    clock,
    [
      { beat: 0, count: "1", downbeat: true },
      { beat: 3, count: "4", downbeat: false },
    ],
    { click: true, drums: false, gap: false },
    7,
    false,
    [],
    [],
    () => 12 - clock.getLoopStart(),
  );
  const played: string[] = [];
  const play = (voice: string) => {
    played.push(voice);
    return { onended: null, stop() {} };
  };
  queue.fill(3500, play);
  queue.fill(3950, play);
  expect(played).toEqual(["click"]);
});

it("preserves the opening cue after audio activation and skips stale cues after interruption", () => {
  const clock = new PlaybackClock({ ...ode, playing: false, countInBeats: 4 });
  const queue = new LabQueue(clock, labPulses(songRhythmChart(ode)), mix, -4);
  const scheduled: number[] = [];
  let stopped = 0;
  const play = (_voice: string, delay: number) => {
    scheduled.push(Math.round(delay));
    return {
      onended: null,
      stop: () => {
        stopped++;
      },
    };
  };
  queue.fill(100, play);
  clock.setPlaying(true, 100);
  queue.fill(100, play);
  queue.fill(760, play);
  expect(scheduled).toEqual([0, 90]);
  queue.cancel();
  expect(stopped).toBe(2);
  queue.restartAt(clock.loopAt(1500).absoluteBeat);
  queue.fill(1500, play);
  expect(scheduled).toEqual([0, 90, 100]);
});

it("can recover on the first downbeat when selected during count-in", () => {
  const clock = new PlaybackClock({ ...ode, countInBeats: 4 });
  const selected = clock.loopAt(2500).absoluteBeat;
  expect(selected).toBeLessThan(0);
  expect(
    labSnapshot(ode, clock, 3000, "recover", selected).attack?.observed,
  ).toMatchObject({ absoluteBeat: 0 });
});

it("cancels pending sources, then schedules only the new traversal after a paused seek", () => {
  const clock = new PlaybackClock({ ...ode, bpm: 60 });
  const pulses = labPulses(songRhythmChart(ode));
  const queue = new LabQueue(clock, pulses, mix, 0);
  const scheduled: [string, number][] = [];
  const stopped: string[] = [];
  const play = (voice: string, delayMs: number) => {
    scheduled.push([voice, Math.round(delayMs)]);
    return {
      onended: null,
      stop: () => {
        stopped.push(voice);
      },
    };
  };
  queue.fill(910, play);
  queue.fill(935, play);
  expect(scheduled).toEqual([
    ["click", 90],
    ["snare", 90],
  ]);
  clock.setPlaying(false, 950);
  queue.cancel();
  expect(stopped).toEqual(["click", "snare"]);
  clock.seek(4, 1000);
  const next = new LabQueue(clock, pulses, mix, 4);
  next.fill(1300, play);
  expect(scheduled).toHaveLength(2);
  clock.setPlaying(true, 1500);
  next.fill(1500, play);
  expect(scheduled.slice(2)).toEqual([
    ["accent", 0],
    ["kick", 0],
  ]);
  next.fill(3750, play);
  expect(scheduled).toHaveLength(4);
});

describe("Player Lab · written time and projections", () => {
  it("keeps the first head off the line and the neck hidden for 3 s at quarter 80", () => {
    const clock = new PlaybackClock({ ...ode, countInBeats: 4 });
    expect(
      planPulses(labPulses(songRhythmChart(ode)), 16, -4, 0, mix).map((p) => [
        p.voice,
        (p.absoluteBeat + 4) * clock.millisecondsPerQuarter(),
      ]),
    ).toEqual([
      ["count", 0],
      ["count", 750],
      ["count", 1500],
      ["count", 2250],
    ]);
    for (const now of [0, 750, 1500, 2250, 2999, 3000]) {
      const q = clock.positionAt(now);
      const scroll = (q / 16) * HIGHWAY_TRAVEL_SPAN - HIGHWAY_HIT_LATERAL;
      const tab = songPillX(0, scroll, 16, 0) + SONG_GUTTER;
      expect(tab).toBeCloseTo(84 + ((3000 - now) * 80) / 750, 9);
      expect(tab).toBeCloseTo(84 - displayBeat(ode.notes, q, false) * 80, 9);
      expect(latestAttack(ode.notes, q)?.id).toBe(
        now === 3000 ? "ode-to-joy-0" : undefined,
      );
      expect(labSnapshot(ode, clock, now, "on-time").attack?.eventId).toBe(
        now === 3000 ? "ode-to-joy-0" : undefined,
      );
    }
  });

  it("matches 262 attack IDs, laps and traversals across the three projections including reduced motion", () => {
    let total = 0;
    for (const song of HIGHWAY_SONGS) {
      const chart = songRhythmChart(song);
      const scene = songHighwayScene(song, "fret-note");
      const clock = new PlaybackClock(song);
      const lead = song.beatsPerBar - song.pickup;
      clock.restart(200, lead);
      for (const lap of [0, 1]) {
        for (const note of song.notes) {
          const now =
            200 +
            ((lead + lap * song.loopBeats + note.beat) * 60000) / song.bpm;
          const position = clock.loopAt(now);
          const cell = song.notes.filter(
            (n) => n.string === note.string && n.fret === note.fret,
          );
          for (const events of [chart.events, scene.attacks ?? [], cell]) {
            const element = { dataset: {} };
            markProjection(element, events, position);
            expect(element.dataset).toEqual({
              eventId: note.id,
              lap: String(lap),
              traversal: "1",
            });
            expect(displayBeat(events, position.beat, true)).toBe(note.beat);
          }
          expect(labSnapshot(song, clock, now, "on-time").attack?.target).toBe(
            note.beat + lap * song.loopBeats,
          );
          total++;
        }
      }
    }
    expect(total).toBe(262);
  });

  it("preserves counts, identity and phase in every selectable A/B section", () => {
    let tested = 0;
    for (const song of HIGHWAY_SONGS) {
      const full = songRhythmChart(song);
      for (const { beat: a } of song.notes)
        for (const b of [...song.notes.map((n) => n.beat), song.loopBeats]) {
          if (b <= a) continue;
          const section = loopSection(song, a, b);
          const chart = songRhythmChart(section);
          const ids = song.notes
            .filter((n) => n.beat >= a && n.beat < b)
            .map((n) => n.id);
          expect(chart.events.map((e) => e.id)).toEqual(
            full.events
              .filter((e) => e.beat >= a && e.beat < b)
              .map((e) => e.id),
          );
          expect(songHighwayScene(section).notes.map((e) => e.id)).toEqual(ids);
          expect(chart.counts.map((c) => ({ ...c, beat: c.beat + a }))).toEqual(
            full.counts.filter((c) => c.beat >= a && c.beat < b),
          );
          expect(
            labPulses(chart)
              .filter((p) => p.beat >= 0)
              .map((p) => ({ ...p, beat: p.beat + a })),
          ).toEqual(labPulses(full).filter((p) => p.beat >= a && p.beat < b));
          tested++;
        }
    }
    // 131 authored notes across the catalog produce 4027 ordered A/B pairs.
    expect(tested).toBe(4027);
    expect(() => loopSection(ode, 2, 2)).toThrow(RangeError);
    expect(() => loopSection(ode, 1.5, 6)).toThrow(RangeError);
  });

  it("lines up A at every seam, even when the period is shorter than the viewport", () => {
    for (const [start, end] of [
      [2, 6],
      [13.5, 14],
    ] as const) {
      const section = loopSection(ode, start, end);
      const length = section.loopBeats;
      const clock = new PlaybackClock({ ...section, bpm: 60 });
      const first = section.notes[0];
      if (!first) throw new Error("Empty selection");
      expect(
        clock.occurrencesThrough(first, 2000 * length).map((o) => o.lap),
      ).toEqual([0, 1, 2]);
      expect(section.notes.map((n) => n.id)).not.toContain(
        ode.notes.find((n) => n.beat === end)?.id,
      );
      const config = resolveHighwayProjection({
        width: 814,
        songLoopBeats: length,
      });
      expect(
        projectTravelPoint(HIGHWAY_HIT_LATERAL, 1, 0, config).x + SONG_GUTTER,
      ).toBeCloseTo(84, 10);
      expect(previewLaps(length).length * length * 80).toBeGreaterThan(840);
      for (const ms of [0, length * 1000, length * 2000]) {
        const scroll =
          clock.progressAt(ms) * HIGHWAY_TRAVEL_SPAN - HIGHWAY_HIT_LATERAL;
        expect(songPillX(0, scroll, length, 0) + SONG_GUTTER).toBe(84);
        expect(songPillX(0, scroll, length, 1) + SONG_GUTTER).toBe(
          84 + length * 80,
        );
      }
    }
  });
});

describe("Player Lab · accompaniment and synthetic observation", () => {
  it("keeps the pickup and two compound pulses distinct from the tempo unit", () => {
    const grace = labPulses(songRhythmChart(getHighwaySong("amazing-grace")));
    expect(grace.slice(0, 4).map((p) => [p.beat, p.count])).toEqual([
      [-2, "1"],
      [-1, "2"],
      [0, "3"],
      [1, "1"],
    ]);
    const greens = labPulses(songRhythmChart(getHighwaySong("greensleeves")));
    expect(greens.slice(0, 4).map((p) => p.beat)).toEqual([-2.5, -1, 0.5, 2]);
    const row = getHighwaySong("row-row-row");
    const clock = new PlaybackClock({ ...row, bpm: 60 });
    const beats = labPulses(songRhythmChart(row)).filter(
      (p) => p.beat >= 0 && p.beat <= 3,
    );
    const times = () =>
      beats.map((p) => p.beat * clock.millisecondsPerQuarter());
    expect(times()).toEqual([0, 1500, 3000]);
    clock.configure(row.loopBeats, 60, 1000, 1.5);
    expect(clock.positionAt(1000)).toBe(1);
    expect(times()).toEqual([0, 1000, 2000]);
    clock.setSpeed(0.5, 2000);
    expect(clock.positionAt(2000)).toBe(2.5);
    expect(clock.positionAt(3000)).toBe(3.25);
  });

  it("schedules adjacent windows once, drops both layers in a gap, and returns in phase", () => {
    const pulses = labPulses(songRhythmChart(loopSection(ode, 2, 6)));
    const plan = (from: number, until: number) =>
      planPulses(pulses, 4, from, until, { ...mix, gap: true });
    expect([
      ...plan(-2, 0),
      ...plan(0, 2),
      ...plan(2, 8),
      ...plan(8, 9),
    ]).toEqual(plan(-2, 9));
    expect(plan(-2, 9).map((p) => [p.absoluteBeat, p.voice])).toEqual([
      [-2, "count"],
      [-1, "count"],
      [0, "click"],
      [0, "snare"],
      [1, "click"],
      [1, "snare"],
      [2, "accent"],
      [2, "kick"],
      [3, "click"],
      [3, "snare"],
      [8, "click"],
      [8, "snare"],
    ]);
    expect(
      planPulses(pulses, 4, 0, 1, { ...mix, click: false }).map((p) => p.voice),
    ).toEqual(["snare"]);
    expect(
      planPulses(pulses, 4, 0, 1, { ...mix, drums: false }).map((p) => p.voice),
    ).toEqual(["click"]);
  });

  it("keeps simulated timing distinct from frame delay, and silence from wrong pitch", () => {
    const clock = new PlaybackClock({ ...ode, bpm: 60 });
    for (const ms of [1080, 1140]) {
      expect(labSnapshot(ode, clock, ms, "early").attack?.observed).toEqual({
        absoluteBeat: 0.95,
        midi: 59,
        offsetMs: -50,
      });
      expect(labSnapshot(ode, clock, ms, "late").attack?.observed).toEqual({
        absoluteBeat: 1.05,
        midi: 59,
        offsetMs: 50,
      });
      expect(labSnapshot(ode, clock, ms, "silent").attack?.observed).toBeNull();
      expect(labSnapshot(ode, clock, ms, "wrong").attack?.observed?.midi).toBe(
        60,
      );
    }
    expect(
      labSnapshot(ode, clock, 3999, "recover").attack?.observed,
    ).toBeNull();
    expect(
      labSnapshot(ode, clock, 4000, "recover").attack?.observed?.absoluteBeat,
    ).toBe(4);
    expect(
      labSnapshot(ode, clock, 7999, "recover", 5.5).attack?.observed,
    ).toBeNull();
    expect(
      labSnapshot(ode, clock, 8000, "recover", 5.5).attack?.observed
        ?.absoluteBeat,
    ).toBe(8);
    const short = loopSection(ode, 2, 6);
    const ab = new PlaybackClock({ ...short, bpm: 60 });
    expect(
      labSnapshot(short, ab, 5000, "recover", 3).attack?.observed,
    ).toBeNull();
    expect(
      labSnapshot(short, ab, 6000, "recover", 3).attack?.observed?.absoluteBeat,
    ).toBe(6);
    clock.setPlaying(false, 4250);
    expect(labSnapshot(ode, clock, 10000, "on-time").beat).toBe(4.25);
    clock.seek(2, 10000);
    clock.setPlaying(true, 12000);
    expect(labSnapshot(ode, clock, 12000, "on-time")).toMatchObject({
      beat: 2,
      traversal: 1,
      lap: 0,
      attack: { eventId: "ode-to-joy-2" },
    });
  });
});

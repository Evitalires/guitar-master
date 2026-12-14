import { expect, it } from "bun:test";
import { attackOffsetMs, quarterPosition } from "../src/engine/timing";
import { getHighwaySong } from "../src/renderer/highway-songs";
import { PlaybackClock } from "../src/renderer/playback-clock";
import { songRhythmChart } from "../src/renderer/rhythm-chart";

it("keeps early attacks signed and leaves uncertain alignment or detection ungraded", () => {
  const reference = { sampleRateHz: 44_100, sampleZeroMs: -5 };
  const attack = { attackSample: 44_100, deliveredMs: 1110 };
  expect(attackOffsetMs(attack, 1000, reference)).toBe(-5);
  expect(attackOffsetMs(attack, 1000, null)).toBeNull();
  expect(
    attackOffsetMs({ ...attack, attackSample: null }, 1000, reference),
  ).toBeNull();
  expect(
    attackOffsetMs(attack, 1000, { ...reference, sampleRateHz: 0 }),
  ).toBeNull();
  expect(
    attackOffsetMs(attack, 1000, { ...reference, sampleZeroMs: Number.NaN }),
  ).toBeNull();
});

it("measures a 1005 ms attack as 5 ms late regardless of delivery time", () => {
  const reference = { sampleRateHz: 48_000, sampleZeroMs: 5 };
  const offsets = [1080, 1140].map((deliveredMs) =>
    attackOffsetMs({ attackSample: 48_000, deliveredMs }, 1000, reference),
  );
  expect(offsets).toEqual([5, 5]);
});

it("rejects inconsistent loop origins and unbounded occurrence windows", () => {
  const options = { loopStartBeat: 2, loopBeats: 4, bpm: 60 };
  expect(() => new PlaybackClock({ ...options, countInBeats: 1 })).toThrow(
    RangeError,
  );
  expect(() => new PlaybackClock({ ...options, loopStartBeat: -1 })).toThrow(
    RangeError,
  );
  const clock = new PlaybackClock(options);
  expect(() =>
    clock.occurrencesThrough({ id: "a", beat: 2 }, Number.POSITIVE_INFINITY),
  ).toThrow(RangeError);
});

it("opens a new traversal on seek, restart and resize without replaying earlier attacks", () => {
  const clock = new PlaybackClock({ loopStartBeat: 2, loopBeats: 4, bpm: 60 });
  const start = { id: "a", beat: 2 };
  const old = clock.loopAt(9000);
  clock.seek(3, 9000);
  expect(clock.occurrencesThrough(start, 9000, old)).toEqual([]);
  expect(clock.occurrencesThrough({ id: "b", beat: 3 }, 9000, old)).toEqual([
    { eventId: "b", traversal: 1, lap: 0, absoluteBeat: 3 },
  ]);
  clock.restart(10000);
  expect(clock.occurrencesThrough(start, 10000)).toEqual([
    { eventId: "a", traversal: 2, lap: 0, absoluteBeat: 2 },
  ]);
  clock.configure(3, 60, 15000);
  expect(clock.loopAt(15000)).toEqual({
    absoluteBeat: 3,
    beat: 3,
    lap: 0,
    traversal: 3,
  });
  expect(clock.occurrencesThrough(start, 15000)).toEqual([]);
});

it("keeps lap identity through pauses, speed changes and tempo changes", () => {
  const clock = new PlaybackClock({ loopStartBeat: 2, loopBeats: 4, bpm: 60 });
  const atReturn = clock.loopAt(4000);
  clock.setPlaying(false, 4000);
  expect(clock.loopAt(6000)).toEqual(atReturn);
  clock.setPlaying(true, 6000);
  clock.setSpeed(0.5, 6000);
  clock.configure(4, 120, 8000);
  expect(clock.loopAt(11000)).toEqual({
    absoluteBeat: 10,
    beat: 2,
    lap: 2,
    traversal: 0,
  });
  expect(
    clock.occurrencesThrough({ id: "inner", beat: 3 }, 11000, atReturn),
  ).toEqual([{ eventId: "inner", traversal: 0, lap: 1, absoluteBeat: 7 }]);
});

it("includes A once per lap, excludes B and never repeats an observed boundary", () => {
  const clock = new PlaybackClock({ loopStartBeat: 2, loopBeats: 4, bpm: 60 });
  const start = { id: "first", beat: 2 };
  const boundary = clock.loopAt(4000);
  expect(clock.occurrencesThrough(start, 9000)).toEqual([
    { eventId: "first", traversal: 0, lap: 0, absoluteBeat: 2 },
    { eventId: "first", traversal: 0, lap: 1, absoluteBeat: 6 },
    { eventId: "first", traversal: 0, lap: 2, absoluteBeat: 10 },
  ]);
  expect(clock.occurrencesThrough({ id: "end", beat: 6 }, 9000)).toEqual([]);
  expect(clock.occurrencesThrough(start, 4000, boundary)).toEqual([]);
  expect(clock.occurrencesThrough(start, 9000, boundary)).toEqual([
    { eventId: "first", traversal: 0, lap: 2, absoluteBeat: 10 },
  ]);
});

it("tracks two full laps in [2,6) across nine quarters without frame reads", () => {
  const clock = new PlaybackClock({ loopStartBeat: 2, loopBeats: 4, bpm: 60 });
  expect(clock.beatAt(0)).toBe(2);
  expect(clock.loopAt(9000)).toEqual({
    absoluteBeat: 11,
    beat: 3,
    lap: 2,
    traversal: 0,
  });
  expect(clock.beatAt(9000)).toBe(3);
  expect(clock.progressAt(9000)).toBe(0.25);
});

it("rejects invalid written fractions instead of producing unusable attacks", () => {
  expect(() => quarterPosition(1, 0)).toThrow(RangeError);
  expect(() => quarterPosition(1, -3)).toThrow(RangeError);
  expect(() => quarterPosition(0.5, 3)).toThrow(RangeError);
});

it("places eighth-note triplets on thirds and the next quarter at exactly 1 s", () => {
  const clock = new PlaybackClock({ loopBeats: 4, bpm: 60 });
  const attacks = [0, 1, 2, 3].map((index) => quarterPosition(index, 3));
  expect(attacks).toEqual([0, 1 / 3, 2 / 3, 1]);
  expect(attacks).toEqual(
    [0, 1000 / 3, 2000 / 3, 1000].map((ms) => clock.beatAt(ms)),
  );
});

it("counts 1 and 2 before the one-quarter pickup on 3 in 3/4", () => {
  const chart = songRhythmChart({
    ...getHighwaySong("amazing-grace"),
    bpm: 60,
  });
  expect(chart.timeSignature).toEqual([3, 4]);
  expect(chart.pickup).toBe(1);
  expect(chart.countIn).toEqual([
    { beat: -2, text: "1" },
    { beat: -1, text: "2" },
  ]);
  expect(chart.events[0]?.beat).toBe(0);
  expect(chart.counts[0]).toEqual({ beat: 0, text: "3" });
});

it("starts the pickup at q = 0 and reaches downbeats 1 and 4 seconds later", () => {
  const chart = songRhythmChart({
    ...getHighwaySong("amazing-grace"),
    bpm: 60,
  });
  const clock = new PlaybackClock({
    loopBeats: chart.loopBeats,
    bpm: chart.bpm,
    countInBeats: chart.beatsPerBar - chart.pickup,
  });

  expect(clock.beatAt(1000)).toBe(0);
  expect(clock.progressAt(1000)).toBe(0);
  expect([clock.positionAt(0), clock.positionAt(1000)]).toEqual(
    chart.countIn.map(({ beat }) => beat),
  );
  expect(clock.positionAt(1999)).toBeCloseTo(-0.001, 10);
  const entryMs = 2000;
  expect(clock.positionAt(entryMs)).toBe(0);
  expect(chart.events[0]?.beat).toBe(clock.beatAt(entryMs));
  const downbeats = chart.counts.filter(({ text }) => text === "1");
  expect(downbeats[0]?.beat).toBe(clock.beatAt(entryMs + 1000));
  expect(downbeats[1]?.beat).toBe(clock.beatAt(entryMs + 4000));
  expect(clock.beatAt(entryMs + chart.loopBeats * 1000)).toBe(0);
});

it("reanchors at the current beat when playback changes to half speed", () => {
  const clock = new PlaybackClock({ loopBeats: 4, bpm: 100 });

  expect(clock.beatAt(1200)).toBe(2);
  clock.setSpeed(0.5, 1200);
  expect(clock.beatAt(1200)).toBe(2);
  expect(clock.beatAt(2400)).toBe(3);
  expect(clock.getBpm()).toBe(100);
});

it.each([
  ["3/4", "amazing-grace", [0, 1, 2]],
  ["6/8", "row-row-row", [0, 1.5]],
] as const)(
  "%s lasts 3 seconds at quarter note = 60 with its own main pulses",
  (_, id, pulseSeconds) => {
    const chart = songRhythmChart({ ...getHighwaySong(id), bpm: 60 });
    const clock = new PlaybackClock({
      loopBeats: chart.beatsPerBar,
      bpm: chart.bpm,
    });

    expect(chart.mainPulseOffsets).toEqual(
      pulseSeconds.map((seconds) => clock.beatAt(seconds * 1000)),
    );
    expect(clock.beatAt(2999)).toBeCloseTo(2.999, 10);
    expect(clock.beatAt(3000)).toBe(0);
  },
);

it("plays a 6/8 bar in two seconds at dotted quarter = 60", () => {
  const chart = songRhythmChart({ ...getHighwaySong("row-row-row"), bpm: 60 });
  const clock = new PlaybackClock({
    loopBeats: chart.beatsPerBar,
    bpm: chart.bpm,
    tempoUnitQuarters: 1.5,
  });

  expect(chart.timeSignature).toEqual([6, 8]);
  expect(chart.mainPulseOffsets).toEqual([clock.beatAt(0), clock.beatAt(1000)]);
  expect(clock.beatAt(1999)).toBeCloseTo(2.9985, 10);
  expect(clock.beatAt(2000)).toBe(0);
  expect(clock.getBpm()).toBe(60);
});

it("changes 6/8 grouping without moving the song's written attacks", () => {
  const song = getHighwaySong("row-row-row");
  const regrouped = songRhythmChart(song, [2, 2, 2]);

  expect(regrouped.mainPulseOffsets).toEqual([0, 1, 2]);
  expect(regrouped.events.map(({ beat }) => beat)).toEqual(
    song.notes.map(({ beat }) => beat),
  );
});

it("emits a fractional loop start once when reads straddle the return", () => {
  const start = 4 / 3;
  const clock = new PlaybackClock({
    loopStartBeat: start,
    loopBeats: 1,
    bpm: 60,
  });
  const event = { id: "return", beat: start };
  const before = clock.loopAt(999);
  const returned = clock.loopAt(1000);

  expect(returned.lap).toBe(1);
  expect(returned.beat).toBe(start);
  expect(
    clock.occurrencesThrough(event, 1000, before).map(({ lap }) => lap),
  ).toEqual([1]);
  expect(clock.occurrencesThrough(event, 1001, returned)).toEqual([]);
});

it("returns after half a quarter note in a half-quarter loop", () => {
  const clock = new PlaybackClock({
    loopStartBeat: 2,
    loopBeats: 0.5,
    bpm: 60,
  });

  expect(clock.beatAt(499)).toBeCloseTo(2.499, 10);
  expect(clock.loopAt(500)).toMatchObject({ beat: 2, lap: 1 });
});

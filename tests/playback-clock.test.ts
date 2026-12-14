import { describe, expect, it } from "bun:test";
import { PlaybackClock, wrapBeat } from "../src/renderer/playback-clock";

describe("playback clock", () => {
  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects a count-in of %s quarter notes",
    (countInBeats) => {
      expect(
        () => new PlaybackClock({ loopBeats: 7, bpm: 60, countInBeats }),
      ).toThrow(RangeError);
    },
  );

  it("rejects a count-in combined with a nonzero starting beat", () => {
    expect(
      () =>
        new PlaybackClock({
          loopBeats: 7,
          bpm: 60,
          countInBeats: 2,
          startBeat: 1,
        }),
    ).toThrow(RangeError);
  });

  it("preserves the remaining count-in across pause, speed and tempo changes", () => {
    const clock = new PlaybackClock(
      { loopBeats: 7, bpm: 60, countInBeats: 2 },
      1000,
    );
    clock.setPlaying(false, 1500);
    expect(clock.positionAt(5000)).toBe(-1.5);
    clock.setPlaying(true, 5000);
    clock.setSpeed(0.5, 5500);
    expect(clock.positionAt(6500)).toBe(-0.5);
    clock.configure(7, 120, 6500);
    expect(clock.positionAt(6500)).toBe(-0.5);
    expect(clock.positionAt(7000)).toBe(0);
    expect(clock.beatAt(8000)).toBe(1);
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects an invalid tempo unit of %s quarter notes",
    (tempoUnitQuarters) => {
      expect(
        () => new PlaybackClock({ loopBeats: 4, bpm: 60, tempoUnitQuarters }),
      ).toThrow(RangeError);
    },
  );

  it("advances five twelfths of a beat across 250 ms without frame reads", () => {
    const clock = new PlaybackClock({ loopBeats: 4, bpm: 100 }, 1000);
    expect(clock.beatAt(1250)).toBeCloseTo(5 / 12, 10);
  });

  it("derives beats and progress from the shared timestamp", () => {
    const clock = new PlaybackClock({ loopBeats: 8, bpm: 120 }, 1000);
    expect(clock.beatAt(1000)).toBe(0);
    // 120 BPM is half a second per quarter-note beat.
    expect(clock.beatAt(1500)).toBeCloseTo(1, 10);
    expect(clock.progressAt(1500)).toBeCloseTo(1 / 8, 10);
  });

  it("includes the return once after a fractional timestamp anchor", () => {
    // Anchor observed after switching songs in the two-lap Mock Loop sweep.
    const anchor = 60547.72727272727;
    const clock = new PlaybackClock({ loopBeats: 16, bpm: 100 }, anchor);
    const returnMs = anchor + 9600;
    const start = { id: "jingle-bells-0", beat: 0 };
    const before = clock.loopAt(returnMs - 0.001);
    expect(before.lap).toBe(0);
    const at = clock.loopAt(returnMs);
    expect(at.lap).toBe(1);
    expect(at.beat).toBe(0);
    expect(clock.occurrencesThrough(start, returnMs, before)).toEqual([
      { eventId: start.id, lap: 1, traversal: 0, absoluteBeat: 16 },
    ]);
    expect(clock.occurrencesThrough(start, returnMs + 0.001, at)).toEqual([]);
  });

  it("wraps at the loop boundary", () => {
    const clock = new PlaybackClock({ loopBeats: 4, bpm: 60 }, 0);
    expect(clock.beatAt(0)).toBe(0);
    expect(clock.beatAt(1500)).toBeCloseTo(1.5, 10);
    expect(clock.beatAt(4000)).toBeCloseTo(0, 10);
    expect(clock.beatAt(5000)).toBeCloseTo(1, 10);
  });

  it("emits the first attack at the exact end of a fractional count-in", () => {
    const clock = new PlaybackClock(
      { loopBeats: 16, bpm: 120, countInBeats: 1 },
      12.8,
    );
    const start = { id: "first", beat: 0 };
    const before = clock.loopAt(512.799);
    expect(before.absoluteBeat).toBeLessThan(0);
    expect(clock.occurrencesThrough(start, 512.799)).toEqual([]);
    const at = clock.loopAt(512.8);
    expect(at.absoluteBeat).toBe(0);
    expect(clock.occurrencesThrough(start, 512.8, before)).toEqual([
      { eventId: start.id, lap: 0, traversal: 0, absoluteBeat: 0 },
    ]);
    expect(clock.occurrencesThrough(start, 512.801, at)).toEqual([]);
  });

  it("emits a later lap once at the scheduled timestamp", () => {
    const anchor = 34567.89;
    const clock = new PlaybackClock({ loopBeats: 16, bpm: 42 }, anchor);
    const start = { id: "first", beat: 0 };
    const time = anchor + (6 * 16 * 60_000) / 42;
    const before = clock.loopAt(time - 0.001);
    expect(before.lap).toBe(5);
    const at = clock.loopAt(time);
    expect(at).toEqual({ lap: 6, beat: 0, traversal: 0, absoluteBeat: 96 });
    expect(clock.occurrencesThrough(start, time, before)).toEqual([
      { eventId: start.id, lap: 6, traversal: 0, absoluteBeat: 96 },
    ]);
    expect(clock.occurrencesThrough(start, time + 0.001, at)).toEqual([]);
  });

  it("pauses and resumes from the same beat", () => {
    const clock = new PlaybackClock({ loopBeats: 16, bpm: 120 }, 0);
    clock.setPlaying(false, 2000);
    expect(clock.beatAt(2000)).toBeCloseTo(4, 10);
    expect(clock.beatAt(9000)).toBeCloseTo(4, 10);
    clock.setPlaying(true, 9000);
    expect(clock.beatAt(9500)).toBeCloseTo(5, 10);
  });

  it("keeps the beat when tempo or loop length changes", () => {
    const clock = new PlaybackClock({ loopBeats: 8, bpm: 60 }, 0);
    const beat = clock.beatAt(2500);
    clock.configure(4, 120, 2500);
    expect(clock.beatAt(2500)).toBeCloseTo(wrapBeat(beat, 4), 10);
    expect(clock.getBpm()).toBe(120);
    expect(clock.beatAt(3000)).toBeCloseTo(wrapBeat(beat + 1, 4), 10);
  });

  it("seeks and restarts", () => {
    const clock = new PlaybackClock({ loopBeats: 8, bpm: 60 }, 0);
    clock.seek(3, 100);
    expect(clock.beatAt(100)).toBeCloseTo(3, 10);
    expect(clock.beatAt(1100)).toBeCloseTo(4, 10);
    clock.restart(1100);
    expect(clock.beatAt(1100)).toBe(0);
  });

  it("wraps negative and oversized beats", () => {
    expect(wrapBeat(-1, 4)).toBeCloseTo(3, 10);
    expect(wrapBeat(9, 4)).toBeCloseTo(1, 10);
    expect(wrapBeat(0, 4)).toBe(0);
  });

  it("starts paused at the requested beat", () => {
    const clock = new PlaybackClock(
      { loopBeats: 8, bpm: 90, playing: false, startBeat: 2 },
      0,
    );
    expect(clock.isPlaying()).toBe(false);
    expect(clock.beatAt(1000)).toBe(2);
    clock.setPlaying(true, 1000);
    // 90 BPM is 1.5 beats per second.
    expect(clock.beatAt(2000)).toBeCloseTo(3.5, 10);
  });
});

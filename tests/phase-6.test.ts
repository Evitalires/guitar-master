import { describe, expect, it } from "bun:test";
import { LabQueue } from "../src/audio/lab-backing";
import {
  AudioRingBuffer,
  createAudioRingBuffer,
} from "../src/audio/ring-buffer";
import {
  confidentMatch,
  inputTime,
  measuredDelay,
} from "../src/engine/practice-input";
import {
  STANDARD_TUNING_MIDI,
  createChordEvent,
  frequencyToPitchReading,
} from "../src/engine/theory";
import { HIGHWAY_SONGS } from "../src/renderer/highway-songs";
import { PracticePlayer, practiceSong } from "../src/renderer/practice-player";
import {
  CaptureAnalyzer,
  type DspAnalysisMessage,
} from "../src/workers/capture";

const settings = {
  total: 16,
  loop: true,
  a: null,
  b: null,
  countIn: true,
  speed: 100,
  from: 0,
};
const rate = 48_000;

describe("Queue and Player Lab share the practice transport", () => {
  it("preserves attack, duration, original ID, sounding MIDI, pickup and lap in all five songs", () => {
    for (const song of HIGHWAY_SONGS) {
      const lane = practiceSong(song);
      const player = new PracticePlayer({
        ...settings,
        song,
        total: song.loopBeats,
      });
      player.clock.setPlaying(true, 0);
      const ms = 60000 / song.bpm;
      const lead = song.beatsPerBar - song.pickup;
      expect(player.at(0).beat).toBe(-lead);
      for (const [index, note] of song.notes.entries()) {
        const event = lane[index];
        if (!event) throw Error("Missing lane event");
        expect(event.id).toBe(note.id);
        expect(event.beat).toBe(note.beat);
        expect(event.duration).toBe(note.duration);
        expect((STANDARD_TUNING_MIDI[event.row] ?? -1) + event.fret).toBe(
          note.midi,
        );
        for (const lap of [0, 1]) {
          const position = player.at(
            (lead + note.beat + lap * song.loopBeats) * ms,
          );
          expect(position.lap).toBe(lap);
          expect(position.beat).toBeCloseTo(note.beat, 10);
        }
      }
    }
  });
  it("holds Ode for exactly 3 s, preserves pause and rate, wraps [2,6) without dropping elapsed time", () => {
    const player = new PracticePlayer({ ...settings, song: HIGHWAY_SONGS[0] });
    player.clock.setPlaying(true, 10);
    expect(player.at(3010).beat).toBe(0);
    expect(player.at(3260).beat).toBeCloseTo(1 / 3, 12);
    player.clock.setPlaying(false, 3760);
    player.clock.setSpeed(0.5, 4500);
    player.clock.setPlaying(true, 5000);
    expect(player.at(6500).beat).toBe(2);
    const section = new PracticePlayer({ ...settings, a: 2, b: 6 });
    section.clock.setPlaying(true, 100);
    expect(section.at(5500)).toEqual({ beat: 3, lap: 2, finished: false });
    expect(section.includes(6)).toBe(false);
    expect(section.pulses.map((p) => p.beat)).toEqual([0, 1, 2, 3]);
  });
  it("schedules one pass only and cancels pending clicks", () => {
    const player = new PracticePlayer({
      ...settings,
      loop: false,
      total: 4,
      countIn: false,
    });
    player.clock.setPlaying(true, 0);
    const queue = new LabQueue(
      player.clock,
      player.pulses,
      { click: true, drums: false, gap: false },
      0,
      false,
    );
    let count = 0;
    let stopped = 0;
    for (const time of [0, 550, 1150, 1750, 2350, 2500]) {
      queue.fill(time, () => {
        count++;
        return {
          stop: () => {
            stopped++;
          },
          onended: null,
        };
      });
    }
    expect(count).toBe(4);
    expect(player.at(2400)).toEqual({ lap: 1, beat: 4, finished: true });
    queue.cancel();
    expect(stopped).toBe(4);
  });
});

describe("Sample timing and conservative input", () => {
  it("marks +5 ms for both delivery times and never guesses unknown delay", () => {
    for (const deliveredMs of [1080, 1140]) {
      const snapshot = { attackSample: 49_200, deliveredMs };
      const at = inputTime(snapshot, rate, 20, false, 0, 0, false);
      expect(at).toBe(1005);
      expect(inputTime(snapshot, rate, null, false, 0, 0, false)).toBeNull();
      expect(inputTime(snapshot, rate, null, true, 0, 0, false)).toBe(1025);
      expect(inputTime(snapshot, rate, 20, false, 1010, 0, false)).toBeNull();
      expect(inputTime(snapshot, rate, 20, false, 0, 1010, false)).toBeNull();
    }
    for (const value of ["", " ", "-10", "1001", "NaN", "0x11"])
      expect(measuredDelay(value)).toBeNull();
    expect(measuredDelay(" 25.5 ")).toBe(25.5);
  });
  it("withholds every simulated backing-only attack, even a confident target pitch", () => {
    const event = practiceSong(HIGHWAY_SONGS[0])[0];
    if (!event) throw Error("Missing first note");
    const clean = {
      reading: frequencyToPitchReading(329.63),
      clarity: 0.99,
      rms: 0.16,
      chroma: null,
    };
    expect(confidentMatch(event, clean)).toBe(true);
    expect(confidentMatch(event, { ...clean, clarity: 0.5 })).toBe(false);
    expect(
      confidentMatch(event, {
        ...clean,
        reading: frequencyToPitchReading(164.81),
      }),
    ).toBe(false);
    for (let i = 1; i <= 32; i++) {
      const hit = { attackSample: i * rate, deliveredMs: i * 1000 + 100 };
      expect(inputTime(hit, rate, 0, false, 0, 0, true)).toBeNull();
    }
    const chord = createChordEvent(0, "M", 0);
    expect(confidentMatch(chord, clean)).toBe(false);
    const chroma = Array.from({ length: 12 }, (_, pc) =>
      [0, 4, 7].includes(pc) ? 1 / 3 : 0,
    );
    expect(confidentMatch(chord, { ...clean, chroma })).toBe(false);
    expect(confidentMatch(chord, { ...clean, reading: null, chroma })).toBe(
      true,
    );
    chroma[0] = Number.NaN;
    expect(confidentMatch(chord, { ...clean, reading: null, chroma })).toBe(
      false,
    );
  });
  it("calibrates from samples, emits one onset per sustain on both block sizes, resets on loss", () => {
    for (const size of [128, 4096]) {
      const analyzer = new CaptureAnalyzer(rate, false);
      const messages: DspAnalysisMessage[] = [];
      const emit = (data: DspAnalysisMessage) => messages.push(data);
      const onset = 100 * 1024 + 101;
      const samples = Float32Array.from({ length: 110 * 1024 }, (_, i) =>
        i < onset
          ? 0.006
          : 0.3 * Math.cos((2 * Math.PI * 440 * (i - onset)) / rate),
      );
      samples[onset - 21] = 0.02;
      for (let i = 0; i < samples.length; i += size)
        analyzer.push(samples.subarray(i, i + size), 200 + i, emit);
      expect(messages[92]?.threshold).toBeNull();
      expect(messages[93]?.threshold).toBeCloseTo(0.015, 5);
      const attacks = messages.filter((m) => m.attackSample !== null);
      expect(attacks).toHaveLength(1);
      expect(attacks[0]?.attackSample).toBe(200 + onset);
      expect(attacks[0]?.reading?.nearestMidi).toBe(69);
      analyzer.push(new Float32Array(1024), 300 + samples.length, emit);
      expect(messages.at(-1)?.threshold).toBeNull();
    }
  });
  it("publishes sample frames through shared memory across wrap and overflow", () => {
    const sab = createAudioRingBuffer(1024);
    const write = new AudioRingBuffer(sab);
    const read = new AudioRingBuffer(sab);
    const frames = new Float64Array(1024);
    const origin = 2 ** 32 + 125;
    expect(write.push(new Float32Array(1200), origin)).toBe(1023);
    read.pop(new Float32Array(1000), frames);
    write.push(new Float32Array(128), origin + 1200);
    expect(read.pop(new Float32Array(1024), frames)).toBe(151);
    expect(frames[22]).toBe(origin + 1022);
    expect(frames[23]).toBe(origin + 1200);
  });
});

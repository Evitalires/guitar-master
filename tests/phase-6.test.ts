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
import { recordHighwayMark } from "../src/renderer/highway-primitives";
import { HIGHWAY_SONGS } from "../src/renderer/highway-songs";
import { PracticePlayer, practiceSong } from "../src/renderer/practice-player";
import { practiceTarget } from "../src/ui/practice";
import {
  CaptureAnalyzer,
  type DspAnalysisMessage,
} from "../src/workers/capture";
import { recordedOde } from "./ode-fixture";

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
    const player = new PracticePlayer({ ...settings, song: recordedOde });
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
    const event = practiceSong(recordedOde)[0];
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
  it("calibrates from samples and keeps room noise across loss on both block sizes", () => {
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
      expect(messages.at(-1)?.threshold).toBeCloseTo(0.015, 5);
      analyzer.push(new Float32Array(1024), 0, emit);
      expect(messages.at(-1)?.threshold).toBeNull();
    }
  });
  it("retains soft note feedback when capture repeats frames at the count-in boundary", () => {
    for (const blockSize of [128, 4096]) {
      const analyzer = new CaptureAnalyzer(rate, false);
      const origin = 100 * 1024;
      analyzer.push(new Float32Array(origin), 0, () => {});
      const player = new PracticePlayer({
        ...settings,
        song: recordedOde,
        countIn: true,
      });
      player.clock.setPlaying(true, 0);
      const events = practiceSong(recordedOde);
      const messages: DspAnalysisMessage[] = [];
      // A repeated tail followed by two seconds of guitar must never
      // recalibrate room noise from the performance.
      const audio = Float32Array.from({ length: origin + 256 }, (_, i) =>
        i < 256
          ? 0
          : 0.032 * Math.cos((2 * Math.PI * 329.63 * (i - 256)) / rate),
      );
      for (let i = 0; i < audio.length; i += blockSize)
        analyzer.push(audio.subarray(i, i + blockSize), origin - 256 + i, (m) =>
          messages.push(m),
        );
      expect(messages.every((m) => m.threshold === 0.0025)).toBe(true);
      const attacks = messages.filter((m) => m.attackSample !== null);
      expect(attacks).toHaveLength(1);
      const attack = attacks[0];
      if (!attack || attack.attackSample === null)
        throw Error("Missing first note");
      const ms = ((attack.attackSample - origin) * 1000) / rate;
      const leadMs =
        -player.clock.positionAt(0) * player.clock.millisecondsPerQuarter();
      expect(leadMs).toBeGreaterThan(0);
      const position = player.at(leadMs + ms);
      const index = practiceTarget(
        recordedOde.notes,
        player.start,
        player.end,
        position.beat,
        new Map(),
        ms,
        attack.reading?.nearestMidi,
      );
      const event = events[index];
      if (!event || !confidentMatch(event, attack))
        throw Error("Unmatched opening E4");
      expect(index).toBe(0);
      const marks = recordHighwayMark(
        undefined,
        position.lap,
        event.id,
        "hit",
        ms,
      );
      expect(marks.events.get(event.id)?.state).toBe("hit");
    }
  });
  it("keeps the opening E4 audible after a lost block during a loud passage", () => {
    const analyzer = new CaptureAnalyzer(48000, false);
    const hits: DspAnalysisMessage[] = [];
    const thresholds = new Set<number | null>();
    let frame = 0;
    function play(blocks: number, peak: number, hz: number) {
      const data = Float32Array.from(
        { length: blocks * 1024 },
        (_, i) => peak * Math.cos((2 * Math.PI * hz * (frame + i)) / 48000),
      );
      analyzer.push(data, frame, (m) => {
        if (m.attackSample !== null) hits.push(m);
        if (m.endFrame >= 100 * 1024) thresholds.add(m.threshold);
      });
      frame += data.length;
    }
    play(100, 0, 0);
    play(15, 0.086, 392);
    frame += 1024;
    play(105, 0.086, 392);
    play(6, 0, 0);
    play(14, 0.012, 329.63);
    expect([...thresholds]).toEqual([0.0025]);
    expect(hits.map((h) => h.reading?.nearestMidi)).toEqual([67, 64]);
  });
  it("restarts incomplete room measurement and discards a pending onset on loss", () => {
    const analyzer = new CaptureAnalyzer(48000, false);
    const messages: DspAnalysisMessage[] = [];
    const emit = (m: DspAnalysisMessage) => messages.push(m);
    analyzer.push(new Float32Array(80 * 1024).fill(0.08), 0, emit);
    analyzer.push(new Float32Array(90 * 1024), 81 * 1024, emit);
    expect(messages.at(-1)?.threshold).toBeNull();
    analyzer.push(new Float32Array(10 * 1024), 171 * 1024, emit);
    analyzer.setFloor(0.00144);
    analyzer.push(new Float32Array(1024).fill(0.05), 181 * 1024, emit);
    analyzer.push(new Float32Array(12 * 1024).fill(0.05), 183 * 1024, emit);
    expect(messages.at(-1)?.threshold).toBe(0.00144);
    expect(messages.every((m) => m.attackSample === null)).toBe(true);
    analyzer.setMode(true);
    analyzer.push(new Float32Array(1024), 196 * 1024, emit);
    expect(messages.at(-1)?.threshold).toBe(0.012);
  });
  it("hears soft high E attacks across block boundaries without scoring the sustain twice", () => {
    const target = practiceSong(recordedOde)[0];
    if (!target) throw Error("Missing E4");
    for (const hz of [44100, 48000]) {
      for (const offset of [0, 384, 768, 896]) {
        const analyzer = new CaptureAnalyzer(hz, false);
        const onset = 100 * 1024 + offset;
        const input = Float32Array.from({ length: 112 * 1024 }, (_, i) => {
          const t = (i - onset) / hz;
          if (t < 0) return 0;
          return 0.009 * Math.sin(2 * Math.PI * 329.63 * t) * Math.exp(-3 * t);
        });
        const hits: DspAnalysisMessage[] = [];
        analyzer.push(input, 0, (m) => {
          if (m.attackSample !== null) hits.push(m);
        });
        expect(hits).toHaveLength(1);
        expect(hits[0] && confidentMatch(target, hits[0])).toBe(true);
        expect(Math.abs((hits[0]?.attackSample ?? 0) - onset)).toBeLessThan(
          1024,
        );
      }
    }
  });
  it("ignores a calibration bump but keeps steady noise and chord thresholds", () => {
    const analyzer = new CaptureAnalyzer(rate, false);
    const input = new Float32Array(100 * 1024).fill(0.002);
    input.fill(0.08, 1024, 2048);
    const messages: DspAnalysisMessage[] = [];
    analyzer.push(input, 0, (m) => messages.push(m));
    expect(messages.at(-1)?.threshold).toBeCloseTo(0.005, 5);
    expect(messages.every((m) => m.attackSample === null)).toBe(true);
    analyzer.setMode(true);
    analyzer.push(new Float32Array(1024), input.length, (m) =>
      messages.push(m),
    );
    expect(messages.at(-1)?.threshold).toBeCloseTo(0.2, 5);
  });
  it("rejects background noise and a brief click before a soft E4", () => {
    const analyzer = new CaptureAnalyzer(rate, false);
    const onset = 110 * 1024;
    let seed = 123;
    const input = Float32Array.from({ length: 120 * 1024 }, (_, i) => {
      seed = (1664525 * seed + 1013904223) >>> 0;
      const noise = 0.002 * (seed / 2 ** 32 - 0.5);
      if (i >= 100 * 1024 && i < 100 * 1024 + 16) return 0.1;
      if (i < onset) return noise;
      return (
        noise + 0.008 * Math.cos((2 * Math.PI * 329.63 * (i - onset)) / rate)
      );
    });
    const hits: DspAnalysisMessage[] = [];
    analyzer.push(input, 0, (m) => {
      if (m.attackSample !== null) hits.push(m);
    });
    expect(hits).toHaveLength(1);
    expect(hits[0]?.attackSample).toBe(onset);
    expect(hits[0]?.reading?.nearestMidi).toBe(64);
    expect(hits[0]?.clarity).toBeGreaterThanOrEqual(0.9);
  });
  it("stays armed through a gradual rise above the quiet band", () => {
    const analyzer = new CaptureAnalyzer(rate, false);
    const input = new Float32Array(110 * 1024).fill(0.006);
    input.fill(0.011, 99 * 1024, 100 * 1024);
    input.fill(0.03, 100 * 1024);
    const hits: number[] = [];
    analyzer.push(input, 0, (m) => {
      if (m.attackSample !== null) hits.push(m.attackSample);
    });
    expect(hits).toEqual([100 * 1024]);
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

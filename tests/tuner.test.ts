import { expect, test } from "bun:test";
import { frequencyToPitchReading } from "../src/engine/theory";
import {
  NOTE_FLOOR,
  OPEN_STRINGS,
  PitchLock,
  TUNER_FLOOR,
  TuningPlucks,
  emptyLevels,
  learnLevel,
  medianResponse,
  stringFloor,
  tune,
  tuningStrings,
} from "../src/engine/tuner";
import {
  CaptureAnalyzer,
  type DspAnalysisMessage,
} from "../src/workers/capture";

import { restoreTuning } from "../src/storage/tuning";

test("alternate tunings keep physical string order and reference pitch", () => {
  for (const [name, notes] of [
    ["Standard", [40, 45, 50, 55, 59, 64]],
    ["Drop D", [38, 45, 50, 55, 59, 64]],
    ["E♭ Standard", [39, 44, 49, 54, 58, 63]],
    ["Open G", [38, 43, 50, 55, 59, 62]],
  ] as const) {
    for (const a4 of [432, 440, 445]) {
      const strings = tuningStrings(name, a4);
      expect(strings.map((s) => s.midi)).toEqual([...notes]);
      for (const [i, s] of strings.entries()) {
        expect(s.row).toBe(5 - i);
        const reading = frequencyToPitchReading(s.hz);
        if (!reading) throw Error("Expected a valid string frequency");
        expect(tune(reading, null, strings, a4)?.cents).toBe(0);
        expect(tune(reading, s.row, strings, a4)?.target.row).toBe(s.row);
      }
    }
  }
  const a = frequencyToPitchReading(432);
  if (!a) throw Error("Expected a valid reference");
  expect(tune(a, null)).toBeNull();
  expect(tune(a, null, OPEN_STRINGS, 432, true)?.target.name).toBe("A4");
});

test("lock needs stable pitch and releases on a new note or large drift", () => {
  const lock = new PitchLock();
  expect(lock.update(40, 3, 0)).toBe(false);
  expect(lock.update(40, 2, 149)).toBe(false);
  expect(lock.update(40, 1, 150)).toBe(true);
  expect(lock.update(40, -5, 180)).toBe(true);
  expect(lock.update(40, -6, 200)).toBe(false);
  expect(lock.update(40, 0, 210)).toBe(false);
  expect(lock.update(45, 0, 400)).toBe(false);
});

function capture(room = 0, observe?: (data: DspAnalysisMessage) => void) {
  const analyzer = new CaptureAnalyzer(48000, false);
  let frame = 0;
  const hits: DspAnalysisMessage[] = [];
  let threshold: number | null = null;
  function play(count: number, peak = 0, hz = 329.628) {
    for (let i = 0; i < count; i++) {
      const samples = Float32Array.from(
        { length: 1024 },
        (_, j) => peak * Math.sin((2 * Math.PI * hz * (frame + j)) / 48000),
      );
      analyzer.push(samples, frame, (data) => {
        threshold = data.threshold;
        observe?.(data);
        if (data.attackSample !== null) hits.push(data);
      });
      frame += 1024;
    }
    return threshold;
  }
  play(100, room);
  return { analyzer, play, hits };
}

test("seven re-plucked E2 notes settle after sharp attacks without full silence", () => {
  const detector = new TuningPlucks();
  const notes: string[] = [];
  const { analyzer, play, hits } = capture(0, (data) => {
    const hit = detector.push(data, data.endFrame / 48, 5);
    if (hit) notes.push(hit.target.name);
  });
  analyzer.setFloor(TUNER_FLOOR);
  for (let i = 0; i < 7; i++) {
    play(4, 0.02, 83);
    play(14, 0.014, 82.407);
    play(10, 0.003, 82.407);
  }
  play(70, 0.003, 82.407);
  expect(hits.map((hit) => hit.reading?.nearestMidi)).toEqual(
    Array(7).fill(40),
  );
  play(30, 0.02, 83);
  play(30, 0.06, 110);
  expect(notes).toEqual(Array(7).fill("E2"));
  expect(hits.slice(7).map((hit) => hit.reading?.nearestMidi)).toEqual([
    40, 45,
  ]);
});

test("saved named instruments and legacy calibrations keep their own levels", () => {
  const old = restoreTuning(
    JSON.parse('{"active":1,"profiles":[[],[0.003,1]]}'),
  );
  expect(old.active).toBe(0);
  expect(old.profiles[0]?.levels).toEqual([
    0.003,
    null,
    null,
    null,
    null,
    null,
  ]);
  old.profiles.push({ name: "Travel", type: "Electric", levels: [0.004] });
  old.active = 1;
  const saved = restoreTuning(old);
  expect(saved.profiles[saved.active]?.name).toBe("Travel");
  expect(saved.profiles[0]?.levels[0]).toBe(0.003);
});

test("three separate quiet plucks per open string, one attack per sustain", () => {
  const { analyzer, play, hits } = capture();
  analyzer.setFloor(TUNER_FLOOR);
  expect(OPEN_STRINGS.map((s) => s.name)).toEqual([
    "E2",
    "A2",
    "D3",
    "G3",
    "B3",
    "E4",
  ]);
  for (const string of OPEN_STRINGS) {
    hits.length = 0;
    for (let i = 0; i < 3; i++) {
      play(5);
      play(10, 0.0018, string.hz);
    }
    expect(hits).toHaveLength(3);
    let samples: number[] = [];
    for (const hit of hits) {
      expect(hit.clarity).toBeGreaterThanOrEqual(0.9);
      const pitch = hit.reading && tune(hit.reading, null);
      expect(pitch?.target.row).toBe(string.row);
      const learned = learnLevel(samples, pitch?.cents ?? 100, hit.rms);
      expect(learned).not.toBeNull();
      samples = learned?.samples ?? [];
    }
  }
});

test("manual string lock and calibration reject unsuitable plucks", () => {
  const e = frequencyToPitchReading(329.628);
  if (!e) throw new Error("Missing E4 reading");
  expect(tune(e, 5)).toBeNull();
  expect(tune(e, 0)?.cents).toBe(0);
  for (const level of [0, Number.NaN, 0.95])
    expect(learnLevel([], 0, level)).toBeNull();
  expect(learnLevel([], 4, 0.005)).toBeNull();
  expect(learnLevel([0.003, 0.08], -3, 0.004)?.level).toBe(0.004);
  expect(learnLevel([0.003, 0.08, 0.004], 0, 0.005)).toBeNull();
});

test("personalized floor helps quiet E4 while respecting chord and room gates", () => {
  const { analyzer, play, hits } = capture();
  expect(play(8, 0.0018)).toBe(NOTE_FLOOR);
  expect(hits).toHaveLength(0);
  analyzer.setFloor(stringFloor(0.0013));
  play(5);
  expect(play(8, 0.0018)).toBe(TUNER_FLOOR);
  expect(hits).toHaveLength(1);
  analyzer.setMode(true);
  analyzer.setFloor(TUNER_FLOOR);
  expect(play(5)).toBe(0.012);
  const noisy = capture(0.002);
  noisy.analyzer.setFloor(TUNER_FLOOR);
  expect(noisy.play(5, 0.0018)).toBeGreaterThan(NOTE_FLOOR);
  expect(noisy.hits).toHaveLength(0);
});

test("input profiles preserve validated chord samples and drop malformed entries", () => {
  const sample = [48, 52, 55];
  const key = "x,3,2,0,1,0";
  const chords = { [key]: [sample, sample, sample] };
  const profile = {
    name: "Test",
    type: "Mixed strings",
    levels: emptyLevels(),
    chords,
  };
  const data = restoreTuning({
    active: 0,
    profiles: [
      profile,
      { ...profile, chords: { [key]: [sample, sample, [Number.NaN, 60]] } },
    ],
  });
  expect(data.profiles[0]?.chords).toEqual(chords);
  expect(data.profiles[1]?.chords).toBeUndefined();
});

test("tuner-only responses follow stable input and survive local profile restore", () => {
  const readings: DspAnalysisMessage[] = [];
  const { analyzer, play } = capture(0, (f) => readings.push(f));
  play(8, 0.02, 110);
  expect(readings.at(-1)?.tuning).toBeUndefined();
  analyzer.setTuning(true);
  play(12, 0.02, 110);
  const measurement = readings.at(-1)?.tuning;
  if (!measurement) throw Error("no stable measurement");
  expect(measurement.second).toBeLessThan(0.1);
  expect(measurement.third).toBeLessThan(0.1);
  expect(measurement.noise).toBe(0);
  analyzer.setTuning(false);
  play(5, 0.02, 110);
  expect(readings.at(-1)?.tuning).toBeUndefined();
  const values = [0.4, 3, 0.5].map((second, i) => ({
    ...measurement,
    second,
    cents: i,
  }));
  expect(medianResponse(values.slice(0, 2))).toBeNull();
  const r = medianResponse(values);
  expect(r).toMatchObject({ second: 0.5, cents: 1 });
  const data = restoreTuning({
    active: 0,
    profiles: [
      {
        name: "Test",
        type: "Electric",
        levels: [0.02, 0.02],
        response: [r, { ...measurement, cents: 8 }],
      },
    ],
  });
  expect(data.profiles[0]?.response?.[0]).toEqual(r);
  expect(data.profiles[0]?.response?.[1]).toBeNull();
});

test("tuner resolves a dominant fourth partial without folding real E3 or altering practice", () => {
  for (const rate of [44100, 48000]) {
    const a = new CaptureAnalyzer(rate, false);
    let start = 0;
    function feed(seconds: number, wave: (phase: number) => number) {
      const frames: DspAnalysisMessage[] = [];
      const samples = Float32Array.from(
        { length: Math.ceil((rate * seconds) / 1024) * 1024 },
        (_, i) => wave((2 * Math.PI * (440 * 2 ** (-29 / 12)) * i) / rate),
      );
      a.push(samples, start, (f) => frames.push(f));
      start += samples.length;
      return frames;
    }
    feed(2.1, () => 0);
    const bass = (p: number) =>
      0.1 *
      (0.12 * Math.sin(p) +
        0.61 * Math.sin(2 * p) +
        Math.sin(4 * p) +
        0.14 * Math.sin(7 * p) +
        0.11 * Math.sin(9 * p));
    a.setTuning(true);
    const resolved = feed(0.5, bass).slice(-6);
    expect(resolved.map((f) => f.reading?.nearestMidi)).toEqual(
      Array(6).fill(40),
    );
    expect(resolved.every((f) => f.tunerOnly)).toBe(true);
    feed(0.16, () => 0);
    expect(
      feed(0.4, (p) => 0.1 * Math.sin(2 * p))
        .slice(-6)
        .every((f) => f.reading?.nearestMidi === 52),
    ).toBe(true);
    a.setTuning(false);
    feed(0.16, () => 0);
    const practice = feed(0.5, bass);
    expect(practice.every((f) => !f.tunerOnly && !f.tuning)).toBe(true);
    expect(practice.at(-1)?.reading?.nearestMidi).toBe(52);
  }
});
for (const reference of [432, 440, 445]) {
  test(`all six worker targets track direction at A4 = ${reference} Hz`, () => {
    const frames: DspAnalysisMessage[] = [];
    const { analyzer, play } = capture(0, (f) => frames.push(f));
    analyzer.setTuning(true);
    for (const s of tuningStrings("Standard", reference)) {
      for (const cents of [-14, 0, 14]) {
        play(15, 0.09, s.hz * 2 ** (cents / 1200));
        const f = frames.at(-1);
        if (!f?.reading) throw Error("No tuner reading");
        const detected = tune(
          f.reading,
          null,
          tuningStrings("Standard", reference),
          reference,
        );
        expect(detected?.target.row).toBe(s.row);
        expect(Math.abs((detected?.cents ?? 100) - cents)).toBeLessThanOrEqual(
          1,
        );
        if (cents === 0) expect(f.tuning).toBeDefined();
        play(6);
      }
    }
  });
}

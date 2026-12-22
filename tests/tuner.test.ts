import { expect, test } from "bun:test";
import { frequencyToPitchReading } from "../src/engine/theory";
import {
  NOTE_FLOOR,
  OPEN_STRINGS,
  TUNER_FLOOR,
  TuningPlucks,
  emptyLevels,
  learnLevel,
  medianResponse,
  stringFloor,
  tune,
} from "../src/engine/tuner";
import {
  CaptureAnalyzer,
  type DspAnalysisMessage,
} from "../src/workers/capture";

import { restoreTuning } from "../src/storage/tuning";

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

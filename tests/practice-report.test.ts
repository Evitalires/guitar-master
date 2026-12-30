import { expect, test } from "bun:test";
import { frequencyToPitchReading } from "../src/engine/theory";
import { PracticeTrace, sessionReport } from "../src/ui/practice-report";

function start(
  target?: ConstructorParameters<typeof PracticeTrace>[1][number],
) {
  return new PracticeTrace(
    {
      song: "Ode to Joy",
      view: "tab",
      start: 0,
      end: 7,
      lap: 0,
      mode: "Timed",
      mic: "listening",
      delayMs: 30,
      click: false,
      drums: false,
      guitar: false,
      rate: 48000,
      quarterMs: 750,
      feedback: true,
    },
    target
      ? [target]
      : [64, 64, 65, 67, 67, 65, 64, 62].map((midi, beat) => ({
          id: String(beat),
          midi,
          beat,
        })),
    1000,
  );
}
test("fret evidence preserves sharp deviations across semitone boundaries without granting credit", () => {
  const trace = start({
    id: "high-e",
    midi: 76,
    beat: 0,
    expectedString: 1,
    fret: 12,
  });
  for (const [i, cents] of [40, 60, 1200].entries()) {
    const frequency = 440 * 2 ** ((76 - 69 + cents / 100) / 12);
    trace.frame(
      {
        type: "analysis",
        frequency,
        reading: frequencyToPitchReading(frequency),
        clarity: 0.98,
        rms: 0.03,
        threshold: 0.0025,
        attackSample: null,
        endFrame: 1024 * (i + 1),
        chroma: null,
      },
      0.1,
      0.0025,
      1,
      true,
    );
  }
  expect(trace.finish("completed", 2000).notes[0]).toMatchObject({
    fret: 12,
    expectedString: 1,
    meanTargetCents: 50,
    nearTargetFrames: 2,
    outsideToleranceFrames: 2,
    expectedFrames: 0,
    outcome: "ghost",
  });
});

test("a sustained Dm7 confirmation survives repeated feedback and deadline inference", () => {
  const trace = start({ id: "dm7", midi: 50, beat: 0, label: "Dm7" });
  trace.mark(0, "hit", 1400, {
    source: "mic",
    timed: false,
    scored: false,
    offset: 56,
  });
  trace.mark(0, "ghost", 2000);
  expect(trace.finish("completed", 5000).notes[0]).toMatchObject({
    mark: "hit",
    outcome: "pitch only",
    offsetMs: 56,
    deadlineInferred: false,
  });
});

test("a session retains completed loops, independent repeated notes and a partial stop", () => {
  const first = start();
  const second = start();
  const third = start();
  first.mark(0, "hit", 1100, {
    source: "mic",
    timed: false,
    offset: 50,
    scored: false,
  });
  second.mark(0, "missed", 1300);
  third.mark(0, "hit", 1100, {
    source: "tap",
    timed: true,
    offset: 20,
    scored: true,
  });
  const done = [
    first.finish("completed", 7000),
    second.finish("completed", 7000),
  ];
  const paused = sessionReport([...done, third.finish("paused", 1500)]);
  expect(paused.loops[2]?.counts.pending).toBe(6);
  third.resume(1700, "listening", 0.0025);
  third.mark(1, "ghost", 2300);
  const result = sessionReport([...done, third.finish("stopped", 2600)]);
  expect(result.version).toBe(2);
  expect(
    result.loops.map((l) => [l.startMs, l.number, l.matched, l.reviewed]),
  ).toEqual([
    [0, 1, 1, 7],
    [6000, 2, 0, 7],
    [12000, 3, 1, 2],
  ]);
  expect(result.loops[2]?.counts.pending).toBe(5);
  expect(result.matched).toBe(2);
  expect(result.reviewed).toBe(16);
  expect(result.durationMs).toBe(13600);
});
test("input discontinuities and room calibration changes stay with their loop", () => {
  const trace = start();
  const frame = {
    type: "analysis" as const,
    frequency: null,
    reading: null,
    clarity: 0,
    rms: 0.002,
    attackSample: null,
    chroma: null,
  };
  trace.frame(
    { ...frame, threshold: 0.0025, endFrame: 49024 },
    0,
    0.0025,
    1,
    true,
  );
  trace.inputStatus(1200, "calibrating", null);
  trace.frame(
    { ...frame, threshold: null, endFrame: 51072 },
    0.3,
    0.0025,
    1,
    true,
  );
  trace.inputStatus(3200, "listening", 0.05);
  trace.resume(4100, "listening", 0.05);
  trace.frame(
    { ...frame, threshold: 0.05, endFrame: 192000 },
    3,
    0.0025,
    1,
    true,
  );
  const result = trace.finish("stopped", 4800);
  expect(result.input.gaps).toBe(1);
  expect(result.input.maxGapFrames).toBe(1024);
  expect(result.input.events[1]).toEqual({
    atMs: 2200,
    status: "listening",
    threshold: 0.05,
  });
  expect(result.notes[3]?.gates[0]?.threshold).toBe(0.05);
});
test("separates repeated notes, corrections, late display-only hits and unplayed notes", () => {
  const trace = start();
  const hit = {
    source: "mic",
    scored: true,
    timed: true,
    offset: -100,
  } as const;
  trace.mark(0, "missed", 1010);
  trace.mark(0, "hit", 1020, hit);
  trace.mark(1, "hit", 2010, { ...hit, offset: 400, scored: false });
  trace.mark(2, "missed", 2700);
  trace.mark(3, "ghost", 4100);
  trace.mark(4, "hit", 3950, { ...hit, offset: -101 });
  trace.mark(5, "hit", 4850, {
    ...hit,
    timed: false,
    scored: false,
    offset: 25,
  });
  const report = trace.finish("paused", 4900);
  expect(report.counts).toEqual({
    "on time": 1,
    early: 1,
    late: 1,
    missed: 1,
    ghost: 1,
    "pitch only": 1,
    untimed: 0,
    pending: 1,
  });
  expect(report.notes[1]?.scored).toBe(false);
  expect(report.notes[0]?.markMs).toBe(20);
});
test("reports pitch energy without inventing an attack or renderer mark", () => {
  const trace = start();
  trace.stage(1100, 0.13);
  trace.stage(1160, 0.21);
  trace.frame(
    {
      type: "analysis",
      frequency: 329.63,
      reading: frequencyToPitchReading(329.63),
      clarity: 0.99,
      threshold: 0.001,
      rms: 0.002,
      attackSample: null,
      chroma: null,
      endFrame: 55000,
    },
    0.2,
    0.0006,
    1,
    true,
  );
  trace.frame(
    {
      type: "analysis",
      frequency: null,
      reading: null,
      clarity: 0,
      threshold: 0.0025,
      rms: 0.002,
      attackSample: null,
      chroma: null,
      endFrame: 56024,
    },
    0.6,
    0.0025,
    2,
    false,
  );
  const report = trace.finish("completed", 6250);
  expect(report.notes[0]).toMatchObject({
    frames: 2,
    aboveGate: 1,
    expectedFrames: 1,
    mark: null,
    deadlineInferred: true,
  });
  expect(
    report.notes[0]?.gates.map((g) => [g.floorString, g.calibrated]),
  ).toEqual([
    [1, true],
    [2, false],
  ]);
  expect(report.attempts).toHaveLength(0);
  expect(report.stage.maxGapMs).toBe(60);
  expect(report.counts.ghost).toBe(7);
});
test("bounded trace keeps signed timing and clock sample age", () => {
  const trace = start();
  trace.stage(1080, 0.1);
  for (let i = 0; i < 1026; i++) trace.attempt(1100, "Tap", 750);
  const report = trace.finish("reset", 1500);
  expect(report.attempts).toHaveLength(1024);
  expect(report.dropped).toBe(2);
  expect(report.attempts[0]).toMatchObject({ atMs: 100, stageAgeMs: 20 });
});

test("delayed octave decisions keep delivery time separate from stage age", () => {
  const trace = start();
  trace.stage(1500, 0.6);
  const attempt = trace.attempt(
    1100,
    "Pitch only",
    1000,
    {
      type: "analysis",
      frequency: 220,
      reading: frequencyToPitchReading(220),
      threshold: 0.006,
      clarity: 0.99,
      rms: 0.06,
      chroma: null,
      attackSample: 0,
      endFrame: 7168,
      deliveredMs: 1250,
    },
    undefined,
    1510,
  );
  expect(attempt).toMatchObject({
    stageAgeMs: 10,
    deliveryLagMs: 150,
    decisionLagMs: 410,
    heard: "A3",
  });
});

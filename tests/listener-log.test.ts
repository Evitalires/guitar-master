import { expect, test } from "bun:test";
import { ListenerLog } from "../src/engine/listener-log";
import { midiToFrequency } from "../src/engine/theory";
import { GESTURE_STUDY } from "../src/renderer/highway-songs";
import { StudyListener } from "../src/ui/study-feedback";
import {
  CaptureAnalyzer,
  type DspAnalysisMessage,
} from "../src/workers/capture";

test("opt-in attack evidence preserves decisions and contains no PCM", () => {
  const run = (enabled: boolean) => {
    const analyzer = new CaptureAnalyzer(48000, false);
    if (enabled) analyzer.setDiagnostics(true);
    const start = 96 * 1024;
    analyzer.push(new Float32Array(start), 0, () => {});
    const frames: DspAnalysisMessage[] = [];
    analyzer.push(
      Float32Array.from(
        { length: 12000 },
        (_, i) => 0.15 * Math.sin((2 * Math.PI * 110 * i) / 48000),
      ),
      start,
      (f) => frames.push(f),
    );
    return frames;
  };
  const off = run(false);
  const on = run(true);
  expect(on.map(({ diagnostic, ...frame }) => frame)).toEqual(off);
  const attack = on.find((f) => f.attackSample !== null);
  expect(attack?.diagnostic?.peaks.some((p) => p.midi === 45)).toBe(true);
  expect(attack?.diagnostic?.harmonics).toBeTruthy();
  expect(on.filter((f) => f.diagnostic)).toHaveLength(1);
  expect(JSON.stringify(on)).not.toContain('"samples"');
});

test("feedback dispatch records the next stage sample only in its own segment", () => {
  const log = new ListenerLog();
  log.begin(pass, 0);
  log.feedback({ dispatchedMs: 110 });
  log.stage(125);
  log.feedback({ dispatchedMs: 130 });
  log.begin({ ...pass, lap: 1 }, 1);
  log.stage(140);
  expect(log.export([])[0]?.evidence).toEqual([
    { dispatchedMs: 110, stageSampleMs: 125 },
    { dispatchedMs: 130, stageSampleMs: undefined },
  ]);
});

const note = { id: "n", beat: 1, string: 0, fret: 0, midi: 40 };
const pass = {
  entryId: "a",
  segmentId: "s",
  traversal: 2,
  lap: 0,
  start: 0,
  end: 4,
  title: "Scale",
  fromMs: 100,
  rate: 48000,
  targets: [note],
};
test("a seek or A/B start keeps original target indices after filtering", () => {
  const log = new ListenerLog();
  log.begin(
    { ...pass, start: 2, targets: [note, { ...note, id: "b", beat: 2 }] },
    0,
  );
  expect(
    log
      .export([{ notes: [{ index: 1, outcome: "late" }] }])[0]
      ?.targets.map((n) => n.result),
  ).toEqual(["outside range", "late"]);
});
test("capture → StudyListener → export credits all five voices only on the observed lap", () => {
  const analyzer = new CaptureAnalyzer(48000, false);
  analyzer.setStudy(true);
  analyzer.setDiagnostics(true);
  const listener = new StudyListener(GESTURE_STUDY);
  const log = new ListenerLog();
  const observations: {
    lap: number;
    ids: readonly string[];
    matched: boolean;
    feedback: string;
  }[] = [];
  const study = { observations };
  const segment = { ...pass, targets: GESTURE_STUDY.notes, end: 32 };
  log.begin(segment, study);
  analyzer.push(new Float32Array(102400), 0, () => {});
  const samples = Float32Array.from({ length: 12288 }, (_, i) =>
    [48, 52, 55, 60, 64].reduce(
      (value, midi) =>
        value +
        0.1 * Math.sin((2 * Math.PI * midiToFrequency(midi) * i) / 48000),
      0,
    ),
  );
  analyzer.push(samples, 102400, (f) => {
    log.frame(f, 0, f.endFrame / 48);
    if (f.attackSample === null) return;
    const hit = listener.observe(f, 0, 0, 32);
    if (hit)
      observations.push({
        lap: 0,
        ids: hit.group.ids,
        matched: hit.match,
        feedback: hit.text,
      });
  });
  log.begin({ ...segment, lap: 1 }, study);
  const rows = log.export([]);
  expect(rows[0]?.targets.filter((t) => t.result === "matched")).toHaveLength(
    5,
  );
  expect(rows[1]?.targets.every((t) => t.result === "no capture")).toBe(true);
  expect(rows[1]?.study?.observations).toHaveLength(0);
});
test("scale → mixed study → scale retains repeated IDs and accounts for every target", () => {
  const log = new ListenerLog();
  log.begin(pass, 0);
  log.begin(
    {
      ...pass,
      entryId: "b",
      segmentId: "t",
      targets: [note, { ...note, id: "m" }],
    },
    {
      observations: [{ lap: 0, ids: ["n"], matched: true, feedback: "OK" }],
    },
  );
  log.begin({ ...pass, lap: 1 }, 1);
  const rows = log.export([
    { notes: [{ outcome: "early" }] },
    { notes: [{ outcome: "pending" }] },
  ]);
  expect(rows.map((p) => p.targets.map((n) => n.result))).toEqual([
    ["early"],
    ["matched", "no capture"],
    ["pending"],
  ]);
  expect(rows[1]?.targets[0]?.expectedString).toBe(6);
  expect(rows[2]?.lap).toBe(1);
});

test("study gaps distinguish silence, weak input, calibration and excluded targets", () => {
  const log = new ListenerLog();
  for (const [rms, threshold] of [
    [0, 0.01],
    [0.001, 0.01],
    [0.1, null],
  ] as const) {
    log.begin(
      { ...pass, targets: [note, { ...note, id: "excluded", beat: 4 }] },
      { observations: [] },
    );
    log.frame(
      {
        rms,
        threshold,
        attackSample: null,
        endFrame: 9600,
        reading: null,
        clarity: 0,
        frequency: null,
        chroma: null,
        type: "analysis",
      },
      1,
      205,
    );
  }
  expect(log.export([]).map((p) => p.targets.map((n) => n.result))).toEqual([
    ["silence", "outside range"],
    ["weak signal", "outside range"],
    ["calibrating", "outside range"],
  ]);
});
test("a borderline attack must settle before awarding a pitch verdict", () => {
  for (const rate of [44100, 48000]) {
    for (const cents of [0, 33, 43, -43]) {
      const analyzer = new CaptureAnalyzer(rate, false);
      const start = 96 * 1024;
      analyzer.push(new Float32Array(start), 0, () => {});
      const attacks: DspAnalysisMessage[] = [];
      let phase = 0;
      const pluck = Float32Array.from(
        { length: Math.round(rate * 0.19) },
        (_, i) => {
          const offset = i < 3072 ? Math.sign(cents) * 30 : cents;
          phase += (2 * Math.PI * midiToFrequency(40 + offset / 100)) / rate;
          return 0.12 * Math.cos(phase);
        },
      );
      analyzer.push(pluck, start, (f) => {
        if (f.attackSample !== null) attacks.push(f);
      });
      expect(attacks).toHaveLength(1);
      expect(attacks[0]?.attackSample).toBe(start);
      expect(attacks[0]?.reading?.nearestMidi).toBe(40);
      expect(Math.abs(attacks[0]?.reading?.cents ?? 100) <= 35).toBe(
        Math.abs(cents) <= 35,
      );
    }
  }
});

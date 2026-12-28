import { expect, test } from "bun:test";
import { compensatedPitch, learnIntonation } from "../src/engine/intonation";
import { sustainedRevision } from "../src/engine/practice-input";
import { frequencyToPitchReading, midiToFrequency } from "../src/engine/theory";
import { FRET_CHECK, exerciseSong } from "../src/renderer/highway-songs";
import { practiceTarget, sessionNotePickup } from "../src/ui/practice";
import { PracticeTrace } from "../src/ui/practice-report";
import { songChords, sustainedChord } from "../src/ui/study-feedback";
import { supportedBass } from "../src/workers/capture";
import { capture } from "./capture-diagnostics";
import evidence from "./listener-open.json";

function peaks(rows: number[][]) {
  return rows.map(([midi, strength]) => {
    if (midi === undefined || strength === undefined)
      throw Error("missing peak");
    return { midi, strength };
  });
}
test("Listener 2 fifth-fret A2 may revise A3 late but never after a fresh attack", () => {
  // Synthetic reconstruction of the documented transition, not recorded PCM.
  const a = capture((t) => 0.1 * Math.sin(2 * Math.PI * 220 * t), 0.2, false)
    .attacks[0];
  if (!a) throw Error("Missing A3");
  const next = sustainedRevision(a, 45);
  for (let i = 1; i <= 35; i++) {
    const frequency = i <= 31 ? 220 : 110;
    const result = next({
      ...a,
      frequency,
      reading: frequencyToPitchReading(frequency),
      attackSample: null,
      endFrame: a.endFrame + 1024 * i,
    });
    expect(result).toBe(i === 35 ? "confirmed" : "wait");
  }
  expect(next({ ...a, endFrame: a.endFrame + 1024 * 36 })).toBe("stop");
});
test("Listener 3–5 open A spectra require independent odd harmonics", () => {
  for (const [id, expected] of [
    [3, 1],
    [4, 2],
    [5, 3],
  ] as const) {
    const rows = evidence.cases.filter((c) => c.id === id);
    expect(
      rows.filter((c) => supportedBass(c.upper, peaks(c.peaks)) === 45),
    ).toHaveLength(expected);
    for (const c of rows)
      expect(
        supportedBass(
          c.upper,
          peaks(c.peaks).filter((p) => p.midi !== 64),
        ),
      ).toBeUndefined();
  }
  expect(
    supportedBass(57, [
      { midi: 57, strength: 1 },
      { midi: 69, strength: 0.3 },
      { midi: 76, strength: 0.2 },
    ]),
  ).toBeUndefined();
});
test("open bass inference runs without diagnostic capture and preserves a true octave", () => {
  for (const rate of [44100, 48000]) {
    const phase = 2 * Math.PI * 110;
    const upper = capture(
      (t) => 0.1 * Math.sin(phase * 2 * t),
      0.3,
      false,
      rate,
    );
    expect(upper.attacks[0]?.bassCandidate).toBeUndefined();
    const bass = capture(
      (t) =>
        0.1 *
        (Math.sin(phase * 2 * t) +
          0.11 * Math.sin(phase * 3 * t) +
          0.12 * Math.sin(phase * 5 * t) +
          0.13 * Math.sin(phase * 9 * t)),
      0.3,
      false,
      rate,
    );
    expect(bass.attacks).toHaveLength(1);
    const a = bass.attacks[0];
    expect(a?.bassCandidate ?? a?.reading?.nearestMidi).toBe(45);
    expect(a?.diagnostic).toBeUndefined();
  }
});
test("Listener 5 early octave errors do not consume the prior note", () => {
  for (const [beat, midi, index] of [
    [1.988, 55, 1],
    [3.992, 57, 2],
    [55.99, 58, 28],
    [57.966, 60, 29],
  ] as const) {
    expect(
      practiceTarget(
        FRET_CHECK.notes,
        0,
        84,
        beat,
        new Map(),
        beat * 1000,
        midi,
        1000,
      ),
    ).toBe(index);
  }
  expect(
    practiceTarget(FRET_CHECK.notes, 0, 84, 1.8, new Map(), 1800, 55, 1000),
  ).toBe(0);
  const pickup = sessionNotePickup(FRET_CHECK.notes, 0, 108, 107.949, 40, 1000);
  expect(pickup?.index).toBe(0);
  expect(pickup?.beat).toBeCloseTo(-0.051);
  expect(
    sessionNotePickup(FRET_CHECK.notes, 0, 108, 107.8, 40, 1000),
  ).toBeUndefined();
  expect(
    sessionNotePickup(FRET_CHECK.notes, 0, 108, 107.949, 42, 1000),
  ).toBeUndefined();
  expect(
    sessionNotePickup(
      [...FRET_CHECK.notes, { beat: 107.94, midi: 40 }],
      0,
      108,
      107.949,
      40,
      1000,
    ),
  ).toBeUndefined();
});
test("continuous open G can revise a transient but not a second pluck", () => {
  const a = capture(
    (t) => 0.1 * Math.sin(2 * Math.PI * midiToFrequency(55) * t),
    0.5,
    false,
  ).attacks[0];
  if (!a) throw Error("no attack");
  const next = sustainedRevision(a, 55);
  const follow = (i: number) => ({
    ...a,
    endFrame: a.endFrame + i * 1024,
    attackSample: null,
  });
  expect([1, 2, 3, 4].map((i) => next(follow(i)))).toEqual([
    "wait",
    "wait",
    "wait",
    "confirmed",
  ]);
  expect(sustainedRevision(a, 55)({ ...follow(1), attackSample: 1 })).toBe(
    "stop",
  );
  expect(sustainedRevision(a, 55)(follow(2))).toBe("stop");
});
test("Listener 5 Dm7 requires its quiet F and rejects a competing tone", () => {
  const g = songChords(
    exerciseSong({ id: "test", type: "chord", quality: "m7", root: 2 }, 3),
  )[0];
  if (!g) throw Error("Missing Dm7");
  const p = peaks(evidence.dm7);
  expect(sustainedChord(g, p, 0)?.chordEvidence).toMatchObject({
    outcome: "matched",
    voicing: "unconfirmed",
  });
  expect(
    sustainedChord(
      g,
      p.filter((v) => v.midi !== 65),
      0,
    ),
  ).toBeUndefined();
  expect(
    sustainedChord(g, [...p, { midi: 66, strength: 0.22 }], 0),
  ).toBeUndefined();
});
test("calibration requires independent unassisted passes and keeps adjacent pitches separate", () => {
  const pass = (cents: number, click = false) => {
    const trace = new PracticeTrace(
      {
        song: FRET_CHECK.title,
        view: "tab",
        lap: 0,
        start: 0,
        end: 84,
        mode: "Pitch only",
        mic: "listening",
        delayMs: null,
        click,
        drums: false,
        guitar: false,
        rate: 48000,
        quarterMs: 1000,
        feedback: true,
      },
      FRET_CHECK.notes.map((n) => ({ ...n, expectedString: 6 - n.string })),
      0,
    );
    const loop = trace.finish("completed", 84000);
    const note = loop.notes[5];
    if (!note) throw Error("Missing 12th fret");
    Object.assign(note, {
      meanTargetCents: cents,
      nearTargetFrames: 12,
      clearFrames: 13,
    });
    return loop;
  };
  const two = [pass(40), pass(42)];
  expect(learnIntonation([...two, pass(39, true)], FRET_CHECK.title).size).toBe(
    0,
  );
  expect(learnIntonation([...two, pass(10)], FRET_CHECK.title).size).toBe(0);
  const profile = learnIntonation([...two, pass(39)], FRET_CHECK.title);
  const read = (m: number) => frequencyToPitchReading(midiToFrequency(m));
  expect(compensatedPitch(profile, 5, 12, 52, read(52.4))?.cents).toBe(15);
  for (const midi of [51, 53])
    for (let cents = -49; cents <= 49; cents++) {
      expect(
        compensatedPitch(profile, 5, 12, 52, read(midi + cents / 100)),
      ).toBeUndefined();
    }
  expect(compensatedPitch(profile, 5, 12, 52, read(52.6))).toBeUndefined();
  expect(compensatedPitch(profile, 4, 12, 52, read(52.4))).toBeUndefined();
});

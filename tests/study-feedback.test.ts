import { expect, test } from "bun:test";
import { frequencyToPitchReading, midiToFrequency } from "../src/engine/theory";
import {
  COMMON_GROUND,
  EM_STUDY,
  GESTURE_STUDY,
  VOICE_STUDY,
  exerciseSong,
} from "../src/renderer/highway-songs";
import {
  StudyListener,
  assess,
  briefStudyCue,
  calibrationSample,
  chordPickup,
  firstChordLead,
  registerLevels,
  shapeKey,
  songChords,
  studyDisplay,
  studyGoal,
  studyLabel,
  studyProgress,
  sustainedChord,
} from "../src/ui/study-feedback";
import { WRITING_STUDY } from "../src/ui/styleguide-writing";
import {
  CaptureAnalyzer,
  type DspAnalysisMessage,
} from "../src/workers/capture";
import { studyPitches } from "../src/workers/dsp-core";

test("open C sustain tolerates a high E partial but rejects a competing B", () => {
  const c = songChords(COMMON_GROUND).find((g) => g.notes[0]?.chord === "C");
  if (!c) throw Error("missing C");
  const peaks = (
    [
      [48, 0.055],
      [52, 0.313],
      [55, 0.465],
      [60, 1],
      [64, 0.8],
      [67, 0.62],
      [83, 0.283],
    ] as const
  ).map(([midi, strength]) => ({
    midi: Number(midi),
    strength: Number(strength),
  }));
  expect(sustainedChord(c, peaks, c.beat)?.match).toBe(true);
  for (const midi of [59, 71, 83])
    expect(
      sustainedChord(c, [...peaks, { midi, strength: 0.45 }], c.beat),
    ).toBeUndefined();
  expect(
    sustainedChord(
      c,
      peaks.filter((p) => p.midi !== 55),
      c.beat,
    ),
  ).toBeUndefined();
});

function frame(midi: number | null, attack = true): DspAnalysisMessage {
  const frequency = midi === null ? null : midiToFrequency(midi);
  return {
    type: "analysis",
    endFrame: 48000,
    attackSample: attack ? 43000 : null,
    frequency,
    reading: frequency ? frequencyToPitchReading(frequency) : null,
    clarity: midi === null ? 0 : 0.99,
    rms: 0.025,
    threshold: 0.0025,
    chroma: null,
  };
}
test("Dm7 recovers from partial evidence on the original attack", () => {
  const listener = new StudyListener(
    exerciseSong({ type: "chord", id: "dm7", quality: "m7", root: 2 }, 3),
  );
  const initial = { ...frame(57), pitches: [57, 60, 62], strumPending: true };
  listener.observe(initial, 0.056, 0, 4);
  const partial = listener.observe(
    { ...frame(57, false), strum: { onset: 43000, pitches: [60, 62] } },
    0.205,
    0,
    4,
  );
  expect(partial?.match).toBe(false);
  const peaks = [
    [50, 0.11],
    [57, 1],
    [58, 0.05],
    [60, 1],
    [62, 0.7],
    [65, 0.64],
    [69, 0.12],
    [74, 0.07],
    [81, 0.11],
  ] as const;
  const result = listener.observe(
    {
      ...frame(57, false),
      sustain: {
        onset: 43000,
        peaks: peaks.map(([midi, strength]) => ({ midi, strength })),
      },
    },
    0.397,
    0,
    4,
  );
  expect(result).toMatchObject({
    match: true,
    attackBeat: 0.056,
    chordEvidence: { source: "sustain" },
  });
});

test("Am7 accepts a complete pitch-only retry without merging strums or stealing a pickup", () => {
  const song = exerciseSong(
    { type: "chord", id: "test", quality: "m7", root: 9 },
    3,
  );
  const trial = (monitor: boolean, beat: number, pitches: number[]) => {
    const listener = new StudyListener(song);
    const observe = (at: number, ps: number[]) =>
      listener.observe(
        { ...frame(null), attackSample: Math.round(48000 * at), pitches: ps },
        at,
        0,
        4,
        undefined,
        undefined,
        1000,
        "developing",
        monitor,
      );
    expect(observe(0.1, [57, 60])?.match).toBe(false);
    return observe(beat, pitches)?.match;
  };
  const retry = [52, 55, 57, 60, 64, 67];
  expect(trial(true, 2.37, retry)).toBe(true);
  expect(trial(false, 2.37, retry)).not.toBe(true);
  expect(trial(true, 2.37, [52, 55])).not.toBe(true);
  expect(trial(true, 3.9, retry)).not.toBe(true);
});

function sound(notes: number[], rate: number, length = 4096) {
  return Float32Array.from({ length }, (_, i) =>
    notes.reduce(
      (sum, midi) =>
        sum + 0.02 * Math.sin((2 * Math.PI * i * midiToFrequency(midi)) / rate),
      0,
    ),
  );
}
test("study capabilities follow the written material", () => {
  expect(studyLabel(WRITING_STUDY)).toBe("Notes + timing");
  expect(studyLabel(EM_STUDY)).toContain("legato");
  expect(studyLabel(GESTURE_STUDY)).toContain("rhythm");
  expect(studyLabel(VOICE_STUDY)).toContain("simultaneous");
});
test("the worker detects a C strum as one group and leaves ordinary attacks unchanged", () => {
  for (const enabled of [false, true]) {
    const a = new CaptureAnalyzer(48000, false);
    a.setStudy(enabled);
    const hits: DspAnalysisMessage[] = [];
    a.push(new Float32Array(102400), 0, () => {});
    a.push(sound([48, 52, 55, 60, 64], 48000, 12288), 102400, (m) => {
      if (m.attackSample !== null) hits.push(m);
    });
    expect(hits).toHaveLength(1);
    const hit = hits[0];
    if (!hit) throw Error("missing chord");
    if (!enabled) {
      expect(hit.pitches).toBeUndefined();
      continue;
    }
    const listener = new StudyListener(GESTURE_STUDY);
    const result = listener.observe(hit, 0, 0, 32);
    expect(result?.text).toBe("C · chord tones");
    expect(result?.group.ids).toHaveLength(5);
    expect(listener.observe(hit, 0.2, 0, 32)).toBeUndefined();
  }
});
test("full chords, power chords and independent voices require concurrent tones", () => {
  for (const rate of [44100, 48000]) {
    for (const [song, beat, tones] of [
      [EM_STUDY, 12, [40, 47, 52, 55, 59, 64]],
      [EM_STUDY, 16, [40, 47, 52]],
      [VOICE_STUDY, 0, [66, 68]],
      [VOICE_STUDY, 8, [40, 64]],
    ] as const) {
      const listener = new StudyListener(song);
      const observe = (notes: number[]) =>
        listener.observe(
          { ...frame(null), pitches: studyPitches(sound(notes, rate), rate) },
          beat,
          0,
          song.loopBeats,
        );
      expect(observe([tones[0]])?.match).toBe(false);
      expect(observe([...tones])?.match).toBe(true);
    }
  }
});
test("a bend needs motion and retains its original time; silence cannot complete it", () => {
  const listener = new StudyListener(GESTURE_STUDY);
  const observe = (midi: number, beat: number, attack = false) =>
    listener.observe(frame(midi, attack), beat, 0, 32);
  expect(observe(62, 20.1, true)?.match).toBe(false);
  expect(observe(64, 20.3)).toBeUndefined();
  listener.resetInput();
  expect(observe(63, 20.35)).toBeUndefined();
  expect(observe(64, 20.4)).toBeUndefined();
  observe(62, 20.42, true);
  observe(63, 20.6);
  expect(observe(64, 20.9)).toMatchObject({ match: true, attackBeat: 20.42 });
});
test("Ember legato follows changed pitch without another attack; muted strokes only mark rhythm", () => {
  const listener = new StudyListener(EM_STUDY);
  expect(listener.observe(frame(40), 4, 0, 32)?.match).toBe(true);
  expect(listener.observe(frame(43, false), 4.5, 0, 32)?.text).toContain(
    "Pitch change",
  );
  expect(listener.observe(frame(40, false), 5, 0, 32)?.match).toBe(true);
  const rakes = new StudyListener(GESTURE_STUDY);
  expect(rakes.observe(frame(null, false), 3, 0, 32)?.text).toBe(
    "Stroke · rhythm only",
  );
  expect(rakes.observe(frame(null, false), 3.1, 0, 32)).toBeUndefined();
  expect(
    new StudyListener(EM_STUDY).observe(frame(40), 0, 4, 8),
  ).toBeUndefined();
});

function strumFrames(rate: number, keys: number[], spread: number, offset = 0) {
  const analyzer = new CaptureAnalyzer(rate, false);
  analyzer.setStudy(true);
  const frames: DspAnalysisMessage[] = [];
  analyzer.push(new Float32Array(102400), 0, () => {});
  const samples = Float32Array.from(
    { length: Math.ceil(rate * 0.38) },
    (_, i) =>
      keys.reduce((v, m, j) => {
        const t = (i - offset) / rate - (spread * j) / (keys.length - 1);
        return t < 0
          ? v
          : v +
              0.025 *
                Math.sin(2 * Math.PI * midiToFrequency(m) * t) *
                Math.exp(-4 * t);
      }, 0),
  );
  analyzer.push(samples, 102400, (m) => frames.push(m));
  return frames;
}
test("a staggered Em gets one verdict at the original onset, even when the first spectrum misses G", () => {
  const frames = strumFrames(44100, [40, 47, 52, 55, 59, 64], 0.12);
  const attack = frames.find((f) => f.attackSample !== null);
  expect(attack?.pitches).not.toContain(55);
  const listener = new StudyListener(EM_STUDY);
  const results = frames
    .map((f) =>
      listener.observe(
        f,
        12 + ((f.attackSample ?? f.endFrame) - 102400) / 44100,
        0,
        32,
      ),
    )
    .filter(Boolean);
  expect(results).toHaveLength(1);
  expect(results[0]?.initialPeaks).toEqual(attack?.pitches);
  expect(results[0]?.rechecked).toBe(true);
  expect(results[0]).toMatchObject({
    match: true,
    text: "Em · chord tones",
    attackBeat: 12 + ((attack?.attackSample ?? 0) - 102400) / 44100,
  });
});

test("a strum recheck is bounded, cannot repeat a hit and cannot merge incomplete spectra", () => {
  for (const rate of [44100, 48000]) {
    const frames = strumFrames(rate, [64, 59, 55, 52, 47, 40], 0.1);
    const hits = frames.filter((f) => f.attackSample !== null);
    expect(hits).toHaveLength(1);
    const checks = frames.filter((f) => f.strum);
    expect(checks).toHaveLength(1);
    const check = checks[0];
    if (!check?.strum) throw Error("No strum recheck");
    expect(check.attackSample).toBeNull();
    expect(check.strum.onset).toBe(hits[0]?.attackSample ?? -1);
    expect(check.endFrame - check.strum.onset).toBeLessThanOrEqual(0.15 * rate);
    const listener = new StudyListener(EM_STUDY);
    const results = frames
      .map((f) => listener.observe(f, 12 + (f.endFrame - 102400) / rate, 0, 32))
      .filter(Boolean);
    expect(results).toHaveLength(1);
    expect(results[0]?.match).toBe(true);
  }
  const listener = new StudyListener(GESTURE_STUDY);
  const partial = { ...frame(null), pitches: [48, 52], strumPending: true };
  expect(listener.observe(partial, 0, 0, 32)).toBeUndefined();
  expect(
    listener.observe(
      { ...frame(null, false), strum: { onset: 43000, pitches: [52, 55] } },
      0.15,
      0,
      32,
    ),
  ).toMatchObject({ match: false, rechecked: true });
  expect(listener.observe(partial, 0.2, 0, 32)).toBeUndefined();
  listener.resetInput();
  expect(
    listener.observe(
      { ...frame(null, false), strum: { onset: 43000, pitches: [48, 52, 55] } },
      0.3,
      0,
      32,
    ),
  ).toBeUndefined();
});
test("a late spectrum cannot promote an independent voice, a different onset or a muted stroke", () => {
  const listener = new StudyListener(VOICE_STUDY);
  expect(
    listener.observe(
      { ...frame(null), pitches: [66], strumPending: true },
      0,
      0,
      12,
    )?.match,
  ).toBe(false);
  expect(
    listener.observe(
      { ...frame(null, false), strum: { onset: 43000, pitches: [66, 68] } },
      0.1,
      0,
      12,
    ),
  ).toBeUndefined();
  const chords = new StudyListener(GESTURE_STUDY);
  chords.observe(
    { ...frame(null), pitches: [48], strumPending: true },
    0,
    0,
    32,
  );
  expect(
    chords.observe(
      { ...frame(null, false), strum: { onset: 45000, pitches: [48, 52, 55] } },
      0.1,
      0,
      32,
    ),
  ).toBeUndefined();
  expect(
    chords.observe({ ...frame(null, false), rms: 0 }, 0.11, 0, 32),
  ).toBeUndefined();
  expect(
    chords.observe(
      { ...frame(null, false), strum: { onset: 43000, pitches: [48, 52, 55] } },
      0.12,
      0,
      32,
    ),
  ).toBeUndefined();
});

test("a possible third harmonic cannot supply a missing low fifth on recheck", () => {
  const listener = new StudyListener(EM_STUDY);
  listener.observe(
    { ...frame(null), pitches: [40, 55], strumPending: true },
    12,
    0,
    32,
  );
  expect(
    listener.observe(
      {
        ...frame(null, false),
        strum: { onset: 43000, pitches: [52, 55, 59, 64, 71] },
      },
      12.12,
      0,
      32,
    ),
  ).toMatchObject({ match: false, rechecked: true });
});
test("at 48 kHz a late first block cannot extend a strum beyond the rearm boundary", () => {
  const frames = strumFrames(48000, [64, 59, 55, 52, 47, 40], 0.1, 640);
  const onset = frames.find((f) => f.attackSample !== null);
  expect(onset?.attackSample).toBeGreaterThan(102400);
  expect(onset?.strumPending).toBeUndefined();
  expect(frames.some((f) => f.strum)).toBe(false);
});
test("study mode changes, lost samples and silence cancel the second spectrum", () => {
  for (const reset of ["mode", "gap", "silence"]) {
    const analyzer = new CaptureAnalyzer(48000, false);
    analyzer.setStudy(true);
    const frames: DspAnalysisMessage[] = [];
    analyzer.push(new Float32Array(102400), 0, () => {});
    const samples = sound([40, 47, 52, 55, 59, 64], 48000, 8192);
    analyzer.push(samples.subarray(0, 6144), 102400, (m) => frames.push(m));
    expect(frames.some((f) => f.strumPending)).toBe(true);
    if (reset === "mode") analyzer.setStudy(false);
    analyzer.push(
      reset === "silence" ? new Float32Array(2048) : samples.subarray(6144),
      108544 + (reset === "gap" ? 1024 : 0),
      (m) => frames.push(m),
    );
    expect(frames.some((f) => f.strum)).toBe(false);
  }
});

test("Touch & Tone uses identical evidence on either spectrum", () => {
  for (const [pitches, outcome] of [
    [[52, 60, 64, 67], "matched"],
    [[48, 52, 60, 64, 67], "uncertain"],
    [[52, 55, 60, 64], "matched"],
    [[52, 60], "partial"],
    [[50, 54, 57], "conflicting"],
    [[], "uncertain"],
  ] as const) {
    const live = new StudyListener(GESTURE_STUDY).observe(
      { ...frame(null), pitches: [...pitches] },
      2,
      0,
      32,
    );
    const listener = new StudyListener(GESTURE_STUDY);
    listener.observe(
      { ...frame(null), strumPending: true, pitches: [] },
      2,
      0,
      32,
    );
    const late = listener.observe(
      { ...frame(null, false), strum: { onset: 43000, pitches: [...pitches] } },
      2.2,
      0,
      32,
    );
    expect(live?.chordEvidence?.outcome).toBe(outcome);
    if (!live?.chordEvidence) throw Error("missing evidence");
    expect(late?.chordEvidence).toEqual({
      ...live?.chordEvidence,
      source: "recheck",
    });
    expect(late?.match).toBe(outcome === "matched");
    expect(late?.attackBeat).toBe(2);
  }
});
test("diagnostics distinguish absent, weak, silent-onset and interrupted input without grading unfinished targets", () => {
  const listener = new StudyListener(GESTURE_STUDY);
  const gaps = (through: number, reported: number[] = []) =>
    Array.from(listener.unresolved(2, 4, through, new Set(reported)));
  expect(gaps(2.2)).toEqual([]);
  expect(gaps(4)).toMatchObject([
    { targetBeat: 2, reason: "no-input-frames", attackBeat: null },
  ]);
  listener.observe({ ...frame(null, false), rms: 0 }, 2, 2, 4);
  expect(gaps(4)[0]?.reason).toBe("no-usable-signal");
  listener.observe(frame(null, false), 2.1, 2, 4);
  expect(gaps(4)[0]?.reason).toBe("no-attack");
  listener.observe(
    { ...frame(null), pitches: [52], strumPending: true },
    2.2,
    2,
    4,
  );
  listener.resetInput();
  expect(gaps(4)[0]).toMatchObject({
    reason: "incomplete-analysis",
    attackBeat: 2.2,
  });
  expect(gaps(4, [2])).toEqual([]);
});

test("opening chord picks up only near the wrap and keeps signed time", () => {
  const beat = chordPickup(GESTURE_STUDY, 0, 16, 15.9);
  expect(beat).toBeCloseTo(-0.1);
  expect(chordPickup(GESTURE_STUDY, 0, 16, 15.2)).toBeUndefined();
  expect(chordPickup(GESTURE_STUDY, 3, 16, 15.9)).toBeUndefined();
  const next = new StudyListener(GESTURE_STUDY);
  expect(
    next.observe({ ...frame(null), pitches: [48, 52, 55] }, beat ?? 10, 0, 16),
  ).toMatchObject({ match: true, attackBeat: beat });
});
test("F preserves earlier complete evidence and uses repeated tones for identity only", () => {
  for (const late of [
    [53, 65],
    [53, 57, 60, 67, 69],
  ]) {
    const listener = new StudyListener(GESTURE_STUDY);
    listener.observe(
      { ...frame(null), pitches: [53, 57, 60, 65, 67, 69], strumPending: true },
      4,
      0,
      16,
    );
    const r = listener.observe(
      { ...frame(null, false), strum: { onset: 43000, pitches: late } },
      4.1,
      0,
      16,
    );
    expect(r?.match).toBe(late.length > 2);
    expect(r?.chordEvidence?.source).toBe(
      late.length > 2 ? "recheck" : "initial",
    );
    expect(r?.chordEvidence?.voicing).toBe("unconfirmed");
  }
});
test("C F G5 Em: learned shapes never excuse a missing class or a substituted note", () => {
  const groups = [...songChords(GESTURE_STUDY), ...songChords(EM_STUDY)].filter(
    (g) => ["C", "F", "G5", "Em"].includes(g.notes[0]?.chord ?? ""),
  );
  expect(new Set(groups.map(shapeKey)).size).toBe(4);
  for (const group of groups) {
    const written = group.notes.map((n) => n.midi);
    const sample = calibrationSample(group, written);
    if (!sample) throw Error("reference rejected");
    const profiles = { [shapeKey(group)]: [sample, sample, sample] };
    for (const config of [undefined, profiles]) {
      expect(assess(group, written, 0, config).match).toBe(true);
      for (const pc of new Set(written.map((n) => n % 12))) {
        const incomplete = written.filter((n) => n % 12 !== pc);
        for (const wrong of [incomplete, [...incomplete, pc + 49]]) {
          expect(assess(group, wrong, 0, config).match).toBe(false);
          expect(calibrationSample(group, wrong)).toBeUndefined();
        }
      }
    }
    if (group.notes[0]?.chord === "F") {
      const peaks = [53, 57, 60, 65];
      expect(assess(group, peaks, 0).match).toBe(false);
      expect(
        assess(group, peaks, 0, profiles).chordEvidence?.personalized,
      ).toBe(true);
    }
  }
});

test("mixed study display progressively hides detail without changing evidence", () => {
  expect(studyDisplay(undefined)).toEqual({
    detail: "detailed",
    marks: true,
    cue: true,
    timing: true,
  });
  expect(studyDisplay("unknown")).toEqual(studyDisplay("detailed"));
  expect(studyDisplay("brief")).toEqual({
    detail: "brief",
    marks: true,
    cue: true,
    timing: false,
  });
  expect(studyDisplay("marks")).toEqual({
    detail: "marks",
    marks: true,
    cue: false,
    timing: false,
  });
  expect(studyDisplay("off")).toEqual({
    detail: "off",
    marks: false,
    cue: false,
    timing: false,
  });
  const listener = new StudyListener(GESTURE_STUDY);
  const partial = listener.observe(
    { ...frame(null), pitches: [52, 60] },
    0,
    0,
    16,
  );
  if (!partial) throw Error("missing partial");
  expect(briefStudyCue(partial)).toBe("Partial chord");
  expect(partial.text).toContain("G unclear");
  expect(partial.match).toBe(false);
  expect(
    listener.observe(
      { ...frame(null), pitches: [52, 60], strumPending: true },
      0.1,
      0,
      16,
    ),
  ).toBeUndefined();
  expect(listener.pendingStrum).toBe(43000);
  const recovered = listener.observe(
    { ...frame(null, false), strum: { onset: 43000, pitches: [52, 55, 60] } },
    0.2,
    0,
    16,
  );
  if (!recovered) throw Error("missing recheck");
  expect(listener.pendingStrum).toBeUndefined();
  expect(briefStudyCue(recovered)).toBe("Chord heard");
  expect(recovered.match).toBe(true);
  expect(recovered.attackBeat).toBe(0.1);
});

test("late G5 needs independent fundamental support and preserves the attack time", () => {
  const g = songChords(GESTURE_STUDY).find((g) => g.notes[0]?.chord === "G5");
  if (!g) throw Error("G5 missing");
  const peaks = [
    { midi: 55, strength: 1 },
    { midi: 62, strength: 0.72 },
  ];
  expect(sustainedChord(g, peaks, 12)).toBeUndefined();
  const weak = [...peaks, { midi: 50, strength: 0.045 }];
  expect(sustainedChord(g, weak, 12)).toBeUndefined();
  const response = [
    null,
    null,
    null,
    null,
    { second: 1.5, third: 0.3, cents: 0, noise: 0.0001 },
    null,
  ];
  expect(sustainedChord(g, weak, 12, response)?.chordEvidence?.reason).toBe(
    "string-response",
  );
  expect(sustainedChord(g, peaks, 12, response)).toBeUndefined();
  const supported = [...peaks, { midi: 50, strength: 0.1 }];
  const tail = {
    ...frame(null, false),
    sustain: { onset: 43000, peaks: supported },
  };
  for (const stop of ["none", "pause", "silence", "new", "end"]) {
    const l = new StudyListener(GESTURE_STUDY);
    expect(
      l.observe({ ...frame(null), pitches: [55, 62] }, 12.01, 0, 16)?.match,
    ).toBe(false);
    if (stop === "pause") l.resetInput();
    if (stop === "silence")
      l.observe({ ...frame(null, false), rms: 0 }, 12.04, 0, 16);
    if (stop === "new")
      l.observe(
        { ...frame(null), attackSample: 53000, pitches: [55] },
        12.12,
        0,
        16,
      );
    const found = l.observe(tail, stop === "end" ? 14 : 12.18, 0, 16);
    if (stop === "none")
      expect(found).toMatchObject({
        match: true,
        attackBeat: 12.01,
        chordEvidence: { source: "sustain" },
      });
    else expect(found).toBeUndefined();
    expect(l.observe(tail, 12.2, 0, 16)).toBeUndefined();
  }
});
test("long study spectrum is onset-bound, bounded and cancelled on discontinuity", () => {
  for (const rate of [44100, 48000]) {
    for (const stop of ["none", "gap", "mute", "mode"]) {
      const a = new CaptureAnalyzer(rate, false);
      a.setStudy(true);
      a.push(new Float32Array(102400), 0, () => {});
      const input = sound([43, 50, 55], rate, 24000);
      const frames: DspAnalysisMessage[] = [];
      const emit = (f: DspAnalysisMessage) => frames.push(f);
      a.push(input.subarray(0, 10240), 102400, emit);
      if (stop === "mode") a.setStudy(false);
      a.push(
        stop === "mute" ? new Float32Array(13760) : input.subarray(10240),
        112640 + Number(stop === "gap") * 1024,
        emit,
      );
      const tails = frames.filter((f) => f.sustain);
      const onset = frames.find((f) => f.attackSample !== null)?.attackSample;
      if (stop !== "none") {
        expect(tails.some((f) => f.sustain?.onset === onset)).toBe(false);
        if (stop === "mute")
          expect(
            frames.some(
              (f) =>
                f.sustainInterrupted?.onset === onset &&
                f.sustainInterrupted?.reason === "below gate",
            ),
          ).toBe(true);
        continue;
      }
      expect(tails.length).toBe(1);
      const tail = tails[0];
      if (!tail?.sustain) throw Error("No sustain");
      expect(tail.sustain.onset).toBe(onset ?? -1);
      expect(tail.endFrame - tail.sustain.onset).toBeLessThan(0.36 * rate);
      expect(tail.sustain.peaks.map((p) => p.midi)).toContain(50);
    }
  }
});

test("only an on-time pickup for a written first chord survives count-in", () => {
  expect(firstChordLead(COMMON_GROUND, -0.1, 1000)).toBe(true);
  expect(firstChordLead(COMMON_GROUND, -0.101, 1000)).toBe(false);
  expect(firstChordLead(COMMON_GROUND, -0.1, 2000)).toBe(false);
  expect(firstChordLead(COMMON_GROUND, -0.46, 200)).toBe(false);
  expect(firstChordLead(WRITING_STUDY, -0.01, 1000)).toBe(false);
  const listener = new StudyListener(COMMON_GROUND);
  const early = listener.observe(
    { ...frame(null), pitches: [40, 47, 52, 55] },
    -0.08,
    0,
    128,
  );
  expect(early?.group.beat).toBe(0);
  expect(early?.attackBeat).toBe(-0.08);
  expect(early?.match).toBe(true);
});

test("goals separate hearing a strum, chord progress and timed mastery", () => {
  const c = songChords(COMMON_GROUND).find((g) => g.notes[0]?.chord === "C");
  if (!c) throw Error("missing C");
  const partial = assess(c, [48, 52], c.beat);
  const complete = assess(c, [48, 52, 55], c.beat);
  const wrong = assess(c, [50, 54, 57], c.beat);
  const guided = assess(
    { ...c, notes: c.notes.map((n) => ({ ...n, chord: "Unknown" })) },
    [48, 52, 55],
    c.beat,
  );
  expect(studyProgress(guided, "mastery", 5).met).toBeNull();
  expect(studyProgress(guided, "developing", 5).met).toBeNull();
  expect(studyProgress(complete, "mastery", 101).brief).toBe("Late ›");
  expect(studyProgress(complete, "developing", 1).brief).toBe("Hit");
  expect(studyProgress(partial, "developing", null).brief).toBe("Partial");
  expect(studyProgress(partial, "developing", null, true).mark).toBeUndefined();
  expect(studyProgress(partial, "foundation", null, true).mark).toBeUndefined();
  expect(studyProgress(partial, "foundation", 50, true).mark).toBe("hit");
  expect(studyProgress(complete, "developing", null, true).mark).toBe("hit");
  expect(studyGoal("invalid")).toBe("developing");
  expect(studyProgress(wrong, "foundation", 100)).toMatchObject({
    met: true,
    signal: "heard",
  });
  expect(studyProgress(wrong, "foundation", null).met).toBeNull();
  expect(studyProgress(partial, "developing", null)).toMatchObject({
    met: true,
    signal: "partial",
  });
  expect(studyProgress(partial, "developing", null).text).toContain("2/3");
  expect(
    studyProgress(assess(c, [48, 52, 54], c.beat), "developing", 0).met,
  ).toBe(false);
  expect(studyProgress(wrong, "developing", 0).met).toBe(false);
  expect(studyProgress(partial, "mastery", 0).met).toBe(false);
  expect(studyProgress(complete, "mastery", null).met).toBeNull();
  expect(studyProgress(complete, "mastery", -101).met).toBe(false);
  expect(studyProgress(complete, "mastery", 100).met).toBe(true);
  expect(partial.match).toBe(false);
});

test("attacks surface immediately and after-window observations are never harmonic credit", () => {
  const l = new StudyListener(COMMON_GROUND);
  expect(
    l.observe(
      { ...frame(null), strumPending: true, pitches: [52] },
      0.01,
      0,
      128,
    ),
  ).toBeUndefined();
  expect(l.stroke?.group.beat).toBe(0);
  expect(l.stroke?.outside).toBe(false);
  l.observe(
    { ...frame(null, false), strum: { onset: 43000, pitches: [52, 55, 47] } },
    0.15,
    0,
    128,
  );
  expect(l.stroke).toBeUndefined();
  l.observe(frame(null, false), 4, 0, 128);
  expect(l.expired(0, 128, 0.7)).toBeUndefined();
  expect(l.expired(0, 128, 4.6)?.text).toBe("No attack in window");
  expect(
    l.observe({ ...frame(null), pitches: [52, 55, 47] }, 5.1, 0, 128),
  ).toBeUndefined();
  expect(l.stroke?.outside).toBe(true);
  expect(l.stroke?.group.beat).toBe(4);
  expect(l.observe(frame(null), 10.6, 0, 128)).toBeUndefined();
  expect(l.stroke).toBeUndefined();
  expect(
    l.observe(frame(null), 13, 0, 128, undefined, undefined, 2000),
  ).toBeUndefined();
  expect(l.stroke).toBeUndefined();
});

test("E5 requires B2 corroboration and retains the register levels of an unsuccessful check", () => {
  const l = new StudyListener(COMMON_GROUND);
  const peaks = [
    { midi: 52, strength: 0.8 },
    { midi: 59, strength: 1 },
    { midi: 90, strength: 0.1 },
  ];
  const hit = l.observe({ ...frame(null), pitches: [52, 59] }, 64, 0, 128);
  expect(hit?.match).toBe(false);
  expect(
    l.observe(
      { ...frame(null, false), sustain: { onset: 43000, peaks } },
      64.35,
      0,
      128,
    ),
  ).toBeUndefined();
  if (!hit) throw Error("missing E5 assessment");
  expect(studyProgress(hit, "developing", null).met).toBeNull();
  expect(studyProgress(hit, "developing", null).text).toContain("B2 unclear");
  const check = l.sustainCheck;
  if (!check) throw Error("missing diagnostic check");
  const levels = registerLevels(check.group, peaks);
  expect(levels.find((n) => n.midi === 47)?.strength).toBe(0);
  expect(levels.find((n) => n.midi === 59)?.strength).toBe(1);
  expect(levels.some((n) => n.midi === 90)).toBe(false);
  expect(
    sustainedChord(check.group, [...peaks, { midi: 47, strength: 0.12 }], 64)
      ?.match,
  ).toBe(true);
});

test("a recovered Em displays the same verdict as its harmonic evidence", () => {
  const em = songChords(COMMON_GROUND).find((g) => g.notes[0]?.chord === "Em");
  if (!em) throw Error("missing Em");
  const recovered = sustainedChord(
    em,
    [52, 55, 59].map((midi) => ({ midi, strength: 0.7 })),
    0,
  );
  if (!recovered) throw Error("missing sustain assessment");
  expect(recovered.match).toBe(true);
  expect(recovered.chordEvidence?.outcome).toBe("matched");
  expect(studyProgress(recovered, "developing", null).signal).toBe("hit");
});

test("one strum, three timing windows and no fabricated timing in monitor mode", () => {
  const group = songChords(COMMON_GROUND)[0];
  if (!group) throw Error("missing Em");
  const full = assess(group, [40, 47, 52, 55, 59, 64], 0);
  const part = assess(group, [47, 52], 0);
  for (const [goal, limit] of [
    ["foundation", 350],
    ["developing", 200],
    ["mastery", 100],
  ] as const) {
    for (const sign of [-1, 1]) {
      expect(studyProgress(full, goal, sign * limit).mark).toBe("hit");
      const outside = studyProgress(full, goal, sign * (limit + 1));
      expect(outside.met).toBe(false);
      expect(outside.mark).toBeUndefined();
      expect(outside.brief).toBe(sign < 0 ? "‹ Early" : "Late ›");
    }
  }
  expect(studyProgress(part, "foundation", null)).toMatchObject({
    met: null,
    mark: "hit",
  });
  expect(studyProgress(part, "developing", null)).toMatchObject({
    mark: "hit",
    signal: "partial",
  });
  expect(studyProgress(part, "mastery", null).mark).toBeUndefined();
  expect(part.match).toBe(false);
  expect(firstChordLead(COMMON_GROUND, -0.3, 1000, "foundation")).toBe(true);
});
test("only the same complete conflicting triad across both spectra earns coral", () => {
  const other = (second: number[]) => {
    const listener = new StudyListener(GESTURE_STUDY);
    listener.observe(
      { ...frame(null), pitches: [50, 54, 57], strumPending: true },
      2,
      0,
      32,
    );
    const r = listener.observe(
      { ...frame(null, false), strum: { onset: 43000, pitches: second } },
      2.1,
      0,
      32,
    );
    if (!r) throw Error("missing C");
    return r;
  };
  const d = other([62, 54, 57]);
  expect(studyProgress(d, "developing", null)).toMatchObject({
    mark: "missed",
    brief: "Heard D",
  });
  expect(studyProgress(d, "foundation", null).mark).toBe("hit");
  expect(
    studyProgress(other([50, 54]), "developing", null).mark,
  ).toBeUndefined();
  expect(
    studyProgress(other([50, 53, 57]), "mastery", null).mark,
  ).toBeUndefined();
});
test("weak windows warn and recover without marking the player wrong", () => {
  const l = new StudyListener(COMMON_GROUND);
  for (const beat of [0, 4, 8, 12]) {
    l.observe(
      { ...frame(null, false), rms: beat === 8 ? 0.01 : 0.001 },
      beat,
      0,
      128,
    );
    expect(l.expired(0, 128, beat + 1)?.warning).toBe(beat === 4);
  }
  expect([...l.unresolved(0, 128, 5, new Set())][0]).toMatchObject({
    threshold: 0.0025,
    peakRms: 0.001,
    clippedFrames: 0,
  });
});
test("a long chord allows bounded recovery without claiming a later melody", () => {
  for (const goal of ["foundation", "developing", "mastery"] as const) {
    const l = new StudyListener(COMMON_GROUND);
    const result = l.observe(
      { ...frame(null), pitches: [40, 47, 55] },
      0.55,
      0,
      128,
      undefined,
      undefined,
      1000,
      goal,
    );
    expect(result?.match === true).toBe(goal !== "mastery");
    expect(l.stroke?.outside).toBe(goal === "mastery");
  }
});

test("a soft short strum keeps its initial evidence if the recheck goes quiet", () => {
  const l = new StudyListener(COMMON_GROUND);
  l.observe(
    { ...frame(null), strumPending: true, pitches: [47, 52] },
    0,
    0,
    128,
  );
  const r = l.observe({ ...frame(null, false), rms: 0 }, 0.08, 0, 128);
  if (!r) throw Error("lost attack");
  expect(r.attackBeat).toBe(0);
  expect(r.match).toBe(false);
  expect(studyProgress(r, "developing", null).mark).toBe("hit");
  expect(l.pendingStrum).toBeUndefined();
});
test("an attack between targets prevents a misleading microphone warning", () => {
  const l = new StudyListener(COMMON_GROUND);
  l.observe({ ...frame(null, false), rms: 0 }, 0, 0, 128);
  l.expired(0, 128, 1);
  l.observe(frame(null), 2, 0, 128);
  l.observe({ ...frame(null, false), rms: 0 }, 4, 0, 128);
  expect(l.expired(0, 128, 5)).toMatchObject({ between: true, warning: false });
});

test("playlist major and minor exercises assess the written chord at a later entry", () => {
  for (const quality of ["M", "m"] as const) {
    const score = exerciseSong(
      { id: "exercise", type: "chord", quality, root: 0 },
      3,
    );
    const notes = score.notes.map((note) => ({ ...note, beat: note.beat + 4 }));
    const listener = new StudyListener({ ...score, notes });
    const pitches = studyPitches(
      sound(
        notes.map((note) => note.midi),
        48000,
      ),
      48000,
    );
    const result = listener.observe({ ...frame(null), pitches }, 4.04, 0, 8);
    expect(result?.match).toBe(true);
  }
});
test("a quiet Dm7 can resolve in the earlier window without pooling or overriding a competing chord", () => {
  const peaks = (notes: number[]) =>
    notes.map((midi) => ({ midi, strength: 0.8 }));
  function observe(early: number[], late: number[]) {
    const listener = new StudyListener(
      exerciseSong({ type: "chord", id: "dm", quality: "m7", root: 2 }, 3),
    );
    listener.observe({ ...frame(57), pitches: [57, 60] }, 0.05, 0, 4);
    return listener.observe(
      {
        ...frame(57, false),
        sustain: { onset: 43000, earlier: peaks(early), peaks: peaks(late) },
      },
      0.4,
      0,
      4,
    );
  }
  const full = [50, 57, 60, 65];
  expect(observe(full, [57, 60])).toMatchObject({
    match: true,
    attackBeat: 0.05,
    chordEvidence: { reason: "earlier-sustain" },
  });
  expect(observe([50, 57], [60, 65])).toBeUndefined();
  expect(observe(full, [57, 60, 66])).toBeUndefined();
});

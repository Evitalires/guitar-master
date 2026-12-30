import { expect, test } from "bun:test";
import { evaluateTimingFeedback } from "../src/engine/grading";
import { classifyInput, pitchCue } from "../src/engine/practice-input";
import { frequencyToPitchReading } from "../src/engine/theory";
import {
  EM_STUDY,
  GESTURE_STUDY,
  HIGHWAY_SONGS,
  VOICE_STUDY,
} from "../src/renderer/highway-songs";
import { loopBoundary, loopSection } from "../src/renderer/player-lab";
import { PracticePlayer, practiceSong } from "../src/renderer/practice-player";
import { songRhythmChart } from "../src/renderer/rhythm-chart";
import {
  type Lesson,
  availableViews,
  control,
  layerAvailable,
  lessonSpeed,
  lessonTempo,
  noteDeadline,
  practiceTarget,
  projectionClock,
  selectedView,
} from "../src/ui/practice";
import { isPracticeLabPath, isStyleguidePath } from "../src/ui/routing";
import { WRITING_STUDY } from "../src/ui/styleguide-writing";
import { recordedOde } from "./ode-fixture";

test("the written current note wins until matched, even one millisecond before the next onset", () => {
  const notes = [
    { beat: 0, midi: 60 },
    { beat: 2, midi: 62 },
    { beat: 3, midi: 64 },
  ];
  const hits = new Map<number, number>();
  const target = (beat: number) =>
    practiceTarget(notes, 0, 4, beat, hits, beat * 1000);
  expect(target(-0.1)).toBe(-1);
  expect(target(0)).toBe(0);
  expect(target(1.999)).toBe(0);
  expect(target(2)).toBe(1);
  expect(noteDeadline(notes, 0, 4)).toBe(2);
  expect(noteDeadline(notes, 2, 4)).toBe(4);
  expect(noteDeadline(notes, 0, 1)).toBe(1);
  hits.set(0, 50);
  expect(target(0.3)).toBe(1);
  expect(practiceTarget(notes, 0, 2, 1, hits, 1000)).toBe(-1);
  hits.set(1, 300);
  expect(target(1.5)).toBe(-1);
  expect(target(2.01)).toBe(2);
  expect(target(4)).toBe(-1);
  expect(practiceTarget(notes, 2, 4, 1.5, hits, 1500)).toBe(-1);
});

test("two E4 attacks require separation and cannot consume a third note", () => {
  const notes = recordedOde.notes;
  const hits = new Map([[0, 100]]);
  expect(practiceTarget(notes, 0, 4, 0.2, hits, 100)).toBe(-1);
  expect(practiceTarget(notes, 0, 4, 0.3, hits, 249)).toBe(-1);
  expect(practiceTarget(notes, 0, 4, 0.4, hits, 250)).toBe(1);
  hits.set(1, 250);
  expect(practiceTarget(notes, 0, 4, 0.9, hits, 700)).toBe(-1);
});

test("an incoming pitch cannot skip a pending note", () => {
  const notes = recordedOde.notes;
  const events = practiceSong(recordedOde);
  const sample = {
    reading: frequencyToPitchReading(349.23),
    clarity: 0.99,
    rms: 0.12,
    chroma: null,
  };
  const hits = new Map<number, number>();
  const target = () => practiceTarget(notes, 0, 4, 1.9, hits, 1425);
  expect(pitchCue(events[target()], sample).tone).toBe("wrong");
  hits.set(1, 850);
  expect(pitchCue(events[target()], sample).tone).toBe("match");
  expect(evaluateTimingFeedback(-101)).toBe("A bit early");
  expect(evaluateTimingFeedback(-100)).toBe("Perfect!");
  expect(evaluateTimingFeedback(100)).toBe("Perfect!");
  expect(evaluateTimingFeedback(101)).toBe("A bit late");
});

test("live pitch feedback distinguishes octave, tuning, silence and unreliable readings", () => {
  const note = practiceSong(recordedOde)[0];
  const sample = {
    reading: frequencyToPitchReading(329.63),
    clarity: 0.99,
    rms: 0.12,
    chroma: null,
  };
  expect(pitchCue(note, sample)).toEqual({
    tone: "match",
    text: "E4 · Pitch match",
  });
  expect(
    pitchCue(note, { ...sample, reading: frequencyToPitchReading(164.81) }),
  ).toEqual({ tone: "wrong", text: "E3 · Expected E4" });
  expect(pitchCue(undefined, sample).text).toBe("Heard E4");
  expect(
    pitchCue(note, { ...sample, reading: frequencyToPitchReading(337) }).text,
  ).toContain("Check tuning");
  for (const invalid of [
    { clarity: 0.89 },
    { reading: null },
    { rms: 0 },
    { rms: 1 },
  ])
    expect(pitchCue(note, { ...sample, ...invalid }).tone).toBe("neutral");
});

test("pitch monitoring cannot grant timing credit or bypass playback exclusion windows", () => {
  const attack = { attackSample: 24000, deliveredMs: 560 };
  const policy = {
    start: 0,
    wait: false,
    click: false,
    backing: false,
    delay: null as number | null,
    cueUntil: 0,
    blockedUntil: 0,
    allowMonitor: true,
  };
  const check = (change: Partial<typeof policy>) =>
    classifyInput(attack, 48000, { ...policy, ...change });
  expect(check({})).toEqual({ mode: "monitor", at: 500 });
  expect(check({ allowMonitor: false })).toBeNull();
  expect(check({ delay: 40 })).toEqual({ mode: "score", at: 460 });
  expect(check({ click: true, delay: 40, cueUntil: 520 })).toEqual({
    mode: "monitor",
    at: 460,
  });
  expect(check({ click: true, blockedUntil: 501 })).toBeNull();
  expect(check({ backing: true, delay: 40 })).toBeNull();
  expect(check({ cueUntil: 501 })).toBeNull();
  expect(check({ start: 501 })).toBeNull();
  expect(check({ wait: true })).toEqual({ mode: "score", at: 500 });
});

test("Practice Lab opens on its own route while classic and previews remain available", () => {
  for (const path of ["/practice-lab", "/practice-lab/"]) {
    expect(isPracticeLabPath(path)).toBe(true);
    expect(isStyleguidePath(path, "?ui=preview")).toBe(true);
  }
  for (const path of [
    "/",
    "/classic",
    "/classic/",
    "/practice-lab/extra",
    "/uistyleguide",
  ])
    expect(isPracticeLabPath(path)).toBe(false);
  expect(isStyleguidePath("/practice-lab")).toBe(false);
  expect(isStyleguidePath("/practice-lab", "?ui=preview")).toBe(true);
});

test("lesson visibility, availability and locked values are independent", () => {
  const lesson: Lesson = {
    preset: "lesson",
    views: ["tab", "staff", "tab"],
    controls: { microphone: "disabled", speed: "hidden" },
    locks: { view: "staff", speed: 75, tempo: 90 },
  };
  expect(control(lesson, "session")).toBe("hidden");
  expect(control(lesson, "microphone")).toBe("disabled");
  expect(control(lesson, "speed")).toBe("hidden");
  expect(control(lesson, "transport")).toBe("visible");
  expect(availableViews(lesson)).toEqual(["tab", "staff"]);
  expect(selectedView(lesson, "tab")).toBe("staff");
  expect(selectedView({ ...lesson, views: ["notes"] }, "tab")).toBe("notes");
  expect(selectedView({ views: [] }, "tab")).toBe("tab");
  expect(availableViews({})).toContain("classic");
  expect(availableViews({})).not.toContain("lane");
  expect(selectedView({}, "classic")).toBe("classic");
  expect(lessonSpeed(lesson, 125)).toBe(75);
  expect(lessonTempo(lesson, 100)).toBe(90);
  expect(lessonTempo({ locks: { tempo: Number.NaN } }, 100)).toBe(100);
  expect(lessonSpeed({ locks: { speed: 0 } }, 125)).toBe(25);
  expect(lessonSpeed({}, 125)).toBe(125);
});

test("staff and highway share one audio sample per frame across A/B, pause and seek", () => {
  const player = new PracticePlayer({
    total: 16,
    loop: true,
    a: 4,
    b: 8,
    countIn: false,
    from: 4,
    speed: 100,
  });
  let ms = 600;
  let calls = 0;
  const clock = projectionClock(player.clock, () => {
    calls++;
    return ms;
  });
  player.clock.setPlaying(true, 0);
  expect(clock.beatAt(123)).toBe(1);
  ms = 3000;
  expect(clock.loopAt(123).beat).toBe(1);
  expect(clock.progressAt(123)).toBe(0.25);
  expect(calls).toBe(1);
  expect(clock.loopAt(124).lap).toBe(1);
  expect(clock.beatAt(124) + player.start).toBe(player.at(ms).beat);
  player.clock.setPlaying(false, ms);
  ms += 1200;
  expect(clock.beatAt(125)).toBe(1);
  player.clock.seek(2, ms);
  expect(clock.beatAt(126)).toBe(2);
  expect(clock.getTraversalStart()).toBe(2);
});

test("all practice and preview songs preserve source note identity across loop projections", () => {
  for (const song of [
    ...HIGHWAY_SONGS,
    EM_STUDY,
    GESTURE_STUDY,
    VOICE_STUDY,
    WRITING_STUDY,
  ]) {
    expect(loopSection(song, 0, song.loopBeats)).toBe(song);
    const a =
      song.notes.find((n) => n.beat > 0 && loopBoundary(song, n.beat))?.beat ??
      0;
    const section = loopSection(song, a, song.loopBeats);
    expect(songRhythmChart(section).events.length).toBeGreaterThan(0);
    expect(practiceSong(section).map((n) => [n.id, n.beat])).toEqual(
      song.notes.filter((n) => n.beat >= a).map((n) => [n.id, n.beat - a]),
    );
  }
});

test("only expose projection layers that apply to the selected view", () => {
  expect(layerAvailable("staff-tab", "mirror")).toBe(true);
  expect(layerAvailable("staff", "mirror")).toBe(false);
  expect(layerAvailable("staff-fret", "hitLine")).toBe(false);
  expect(layerAvailable("tab", "hitLine")).toBe(true);
  expect(layerAvailable("notes", "diagrams")).toBe(true);
  expect(layerAvailable("classic", "pulse")).toBe(false);
  expect(layerAvailable("classic", "hitLine")).toBe(true);
  expect(layerAvailable("classic", "diagrams")).toBe(false);
  expect(layerAvailable("staff-fret", "counts")).toBe(true);
});

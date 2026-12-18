import { expect, it } from "bun:test";
import {
  BRIDGE_SAMPLES,
  pitchOffset,
  samplePosition,
} from "../src/audio/clean-guitar";
import { LabQueue } from "../src/audio/lab-backing";
import { collectHighwayJumpTargets } from "../src/renderer/highway-mock";
import {
  HIGHWAY_HIT_LATERAL,
  SONG_BEAT_WIDTH,
  SONG_GUTTER,
  SONG_START_X,
  diagramFrames,
  extrusionLimit,
  resolveHighwayProjection,
  songPillSize,
  songPillX,
} from "../src/renderer/highway-projection";
import {
  EM_STUDY,
  STUDY_SHAPES,
  songHighwayScene,
  GESTURE_STUDY as study,
  withDegreeRoot,
} from "../src/renderer/highway-songs";
import { PlaybackClock } from "../src/renderer/playback-clock";
import { labSnapshot, loopSection } from "../src/renderer/player-lab";
import { songRhythmChart } from "../src/renderer/rhythm-chart";
import { landings } from "../src/renderer/tempo-ball";
import {
  C_FINGER_SAMPLE,
  F_BARRE_SAMPLE,
  HIGHWAY_TECHNIQUES,
  shapeDiagram,
} from "../src/ui/styleguide-data";

it("collapses only authored strokes, preserving each member and the eight picked attacks", () => {
  const scene = songHighwayScene(EM_STUDY);
  expect(scene.chords.map((c) => c.beat)).toEqual([
    12, 15, 16, 16.5, 17, 17.5, 19, 20, 20.5, 21, 21.5, 23, 30,
  ]);
  expect(scene.chords.filter((c) => c.diagram).map((c) => c.label)).toEqual([
    "Em",
    "E5",
    "G5",
    "Em",
  ]);
  const arpeggio = new Set(
    EM_STUDY.notes.filter((n) => n.beat >= 8 && n.beat < 12).map((n) => n.id),
  );
  expect(
    scene.notes
      .filter((n) => arpeggio.has(n.id) && !n.slabId)
      .map((n) => n.string),
  ).toEqual([0, 1, 2, 3, 4, 5, 4, 3]);
  expect(collectHighwayJumpTargets(scene)).toHaveLength(
    landings(songRhythmChart(EM_STUDY), "notes").length,
  );
  for (const chord of scene.chords) {
    const members = EM_STUDY.notes.filter((n) => n.beat === chord.beat);
    expect(chord.members).toEqual(members.map((n) => n.id));
    expect(members.at(-1)?.id).toBe(chord.id);
    expect(
      scene.notes.filter((n) => n.slabId === chord.id).map((n) => n.id),
    ).toEqual(members.map((n) => n.id));
    for (const n of members) expect(chord.strum?.frets[n.string]).toBe(n.fret);
    const travel = chord.x - chord.length / 2;
    const x = songPillX(travel, travel - HIGHWAY_HIT_LATERAL, 32, 0);
    expect(x + SONG_GUTTER).toBeCloseTo(SONG_START_X);
    expect(
      songPillX(travel + chord.length, travel - HIGHWAY_HIT_LATERAL, 32, 0) - x,
    ).toBeCloseTo((chord.duration ?? 0) * SONG_BEAT_WIDTH);
  }
  expect(
    EM_STUDY.notes.filter((n) => n.beat === 15).map((n) => n.strumMs),
  ).toEqual([45, 36, 27, 18, 9, 0]);
  expect(scene.chords[2]?.strum).toMatchObject({
    kind: "power",
    palmMute: true,
    direction: "down",
  });
  expect(scene.chords[3]?.strum).toMatchObject({
    kind: "power",
    palmMute: true,
    direction: "up",
  });
});

it("uses the section 05 fingering and evicts the oldest before the third enters", () => {
  expect(C_FINGER_SAMPLE.markers).toEqual([
    "muted",
    "none",
    "none",
    "open",
    "none",
    "open",
  ]);
  expect(shapeDiagram("C", STUDY_SHAPES.C).notes.map((n) => n.finger)).toEqual([
    3, 2, 1,
  ]);
  expect(shapeDiagram("F", STUDY_SHAPES.F).barre).toEqual(F_BARRE_SAMPLE.barre);
  expect(F_BARRE_SAMPLE.notes.map((n) => n.finger)).toEqual([1, 3, 4, 2, 1, 1]);
  const scene = songHighwayScene(study);
  expect(scene.chords.filter((c) => c.diagram).map((c) => c.beat)).toEqual([
    0, 4, 8, 12,
  ]);
  expect(diagramFrames([10, 330, 797], 788, false)[0]?.opacity).toBeCloseTo(
    0.5,
  );
  expect(
    diagramFrames([-10, 30, 70, 110], 788, true, true).map((f) => f.x),
  ).toEqual([30]);
  expect(diagramFrames([10, 330, 797], 788, true)[0]?.opacity).toBe(1);
  expect(diagramFrames([0, 320, 787], 788, true).map((f) => f.x)).toEqual([
    320, 787,
  ]);
  expect(diagramFrames([-85, 320, 788], 788, true).map((f) => f.x)).toEqual([
    320,
  ]);
});

it("carries a pitchless up-rake across a one-beat cut without creating a MIDI note", () => {
  const section = loopSection(study, 7, 8);
  expect(section.notes).toHaveLength(0);
  const chart = songRhythmChart(section);
  expect(chart.events[0]).toMatchObject({
    kind: "mute",
    id: "gestures-dead-7",
    beat: 0,
    attack: true,
  });
  expect(chart.events[0]?.midi).toBeUndefined();
  expect(landings(chart, "notes").map((t) => t.beat)).toEqual([0]);
  const scene = songHighwayScene(section);
  expect(scene.chords[0]?.strum).toMatchObject({
    kind: "dead",
    direction: "up",
  });
  expect(scene.notes).toHaveLength(0);
  const clock = new PlaybackClock({ loopBeats: 1, bpm: 60, playing: true });
  const queue = new LabQueue(
    clock,
    [],
    { gap: false, click: false, drums: false },
    0,
    true,
    section.notes,
    section.rakes,
  );
  const sounds: string[] = [];
  let stopped = 0;
  for (const now of [0, 25, 990, 1001]) {
    queue.fill(now, (voice, _delay, pluck, rake) => {
      expect(pluck).toBeUndefined();
      sounds.push(`${voice}/${rake?.id}`);
      return { stop: () => stopped++, onended: null };
    });
  }
  expect(sounds).toEqual(["rake/gestures-dead-7", "rake/gestures-dead-7"]);
  expect(labSnapshot(section, clock, 1001, "on-time").attack).toMatchObject({
    eventId: "gestures-dead-7",
    midi: null,
    target: 1,
  });
  queue.cancel();
  expect(stopped).toBe(2);
});

it("shares only the explicitly written 0 H 3 P 0, with one timed position per attack", () => {
  const section = loopSection(EM_STUDY, 4, 7);
  const ids = section.notes.map((n) => n.id);
  const chart = songRhythmChart(section);
  expect(
    chart.events.map((e) => [e.beat, e.midi, e.technique, e.strum]),
  ).toEqual([
    [0, 40, undefined, "down"],
    [0.5, 43, "H", undefined],
    [1, 40, "P", undefined],
    [2, undefined, undefined, undefined],
  ]);
  expect(landings(chart, "notes").map((e) => [e.beat, e.gestureFrom])).toEqual([
    [0, undefined],
    [0.5, ids[0]],
    [1, ids[1]],
  ]);
  const scene = songHighwayScene(section);
  expect(scene.attacks?.map((a) => a.id)).toEqual(ids);
  expect(scene.techniques).toHaveLength(1);
  const pill = scene.techniques?.[0];
  expect(pill?.positions.map((p) => [p.id, p.label, p.duration])).toEqual([
    [ids[0], "0", 0.5],
    [ids[1], "3", 0.5],
    [ids[2], "0", 1],
  ]);
  expect(pill).toMatchObject({
    x: 0,
    duration: 2,
    marks: [
      { articulation: "hammer", offset: 0.5 },
      { articulation: "pull", offset: 1 },
    ],
  });
  expect(scene.notes.every((n) => n.gestureId === ids[0])).toBe(true);
  const hammer = songHighwayScene(loopSection(EM_STUDY, 4, 5));
  expect(hammer.techniques).toHaveLength(1);
  expect(hammer.techniques?.[0]).toMatchObject({
    duration: 1,
    positions: [{ label: "0" }, { label: "3" }],
    marks: [{ articulation: "hammer", offset: 0.5 }],
  });
  const pull = songHighwayScene(loopSection(EM_STUDY, 4.5, 7), "fret-above");
  expect(pull.techniques?.[0]).toMatchObject({
    duration: 1.5,
    positions: [
      { label: "3", above: "G" },
      { label: "0", above: "E" },
    ],
    marks: [{ articulation: "pull", offset: 0.5 }],
  });
  expect(songHighwayScene(loopSection(EM_STUDY, 5, 7)).techniques).toEqual([]);
  expect(
    songHighwayScene(EM_STUDY)
      .notes.filter((n) => n.gestureId)
      .map((n) => n.id),
  ).toEqual(ids);
  expect(() =>
    songRhythmChart({
      ...section,
      notes: section.notes.map((n) =>
        n.beat === 1
          ? { ...n, gesture: { articulation: "pull", fromId: ids[0] } }
          : n,
      ),
    }),
  ).toThrow("Invalid gesture");

  const clock = new PlaybackClock({ loopBeats: 3, bpm: 60, playing: true });
  const queue = new LabQueue(
    clock,
    [],
    { click: false, drums: false, gap: false },
    0,
    true,
    section.notes,
  );
  const heard: number[][] = [];
  for (const ms of [0, 500, 1000, 2000]) {
    queue.fill(ms, (_voice, delay, n) => {
      if (n)
        heard.push([
          ms + delay,
          n.midi,
          n.durationMs,
          pitchOffset(n, 0.75, 0.3),
        ]);
      return { onended: null, stop() {} };
    });
  }
  expect(heard).toEqual([
    [0, 40, 500, 0],
    [500, 43, 500, 0],
    [1000, 40, 1000, 0],
  ]);
});

it("projects every Touch & Tone technique without borrowing guide frets or adjoining attacks", () => {
  const scene = songHighwayScene(study);
  const pills = scene.techniques ?? [];
  expect(
    pills.map((p) => [
      p.marks.map((m) => m.articulation),
      p.positions.map((n) => n.label),
    ]),
  ).toEqual([
    [["slide"], ["5", "7"]],
    [["hammer"], ["5", "7"]],
    [["pull"], ["7", "5"]],
    [["bend"], ["7", "9"]],
    [["vibrato"], ["7"]],
    [["tap"], ["7", "12"]],
    [["harmonic"], ["12"]],
    [["palm-mute"], ["5"]],
    [["palm-mute"], ["7"]],
    [["trill"], ["7", "9"]],
  ]);
  for (const p of pills) {
    expect(p.duration).toBe(
      p.positions.reduce((sum, n) => sum + n.duration, 0),
    );
    expect(study.notes.find((n) => n.id === p.id)?.duration).toBe(p.duration);
    expect(scene.notes.filter((n) => n.gestureId === p.id)).toHaveLength(1);
  }
});

it("keeps all authored gestures and their pitch movements independent of color mode", () => {
  const gestures = study.notes.filter((n) => n.gesture);
  expect([...new Set(gestures.map((n) => n.gesture?.articulation))]).toEqual(
    HIGHWAY_TECHNIQUES.map((t) => t.articulation),
  );
  const contour = (q: number, phase: number, seconds = phase) => {
    const n = gestures.find((n) => n.beat === q);
    if (!n) throw Error("Missing gesture");
    return pitchOffset(n, phase, seconds);
  };
  expect(contour(16, 0.4)).toBeGreaterThan(0);
  expect(contour(16, 0.4)).toBeLessThan(2);
  expect(contour(18, 0.49)).toBe(0);
  expect(contour(18, 0.5)).toBe(2);
  expect(contour(19, 0.5)).toBe(-2);
  expect(contour(20, 0.6)).toBe(2);
  expect(contour(20, 1)).toBe(0);
  expect(contour(22, 0.5)).not.toBe(0);
  expect(contour(24, 0.5)).toBe(5);
  expect(contour(30, 0.5, 0.12)).toBe(2);
  expect(contour(30, 0.5, 0.18)).toBe(0);
  const slide = songHighwayScene(study).notes.find((n) => n.gesture);
  const fixed = songHighwayScene(withDegreeRoot(study, 7)).notes.find(
    (n) => n.gesture,
  );
  expect(slide).toMatchObject({ interval: "root", targetInterval: "second" });
  expect(
    songHighwayScene(study, "fret-note").notes.find((n) => n.gesture),
  ).toMatchObject({ label: "5·C", targetLabel: "7·D" });
  expect(
    songHighwayScene(study, "fret-above").notes.find((n) => n.gesture),
  ).toMatchObject({
    label: "5",
    above: "C",
    targetLabel: "7",
    targetAbove: "D",
  });
  const slideNote = gestures.find((n) => n.beat === 16);
  if (!slideNote) throw Error("Missing slide");
  expect(samplePosition({ ...slideNote, gesture: undefined }, 1.5, 1, 2)).toBe(
    1.5,
  );
  expect(samplePosition(slideNote, 1.5, 1, 2)).toBeGreaterThan(1.5);
  expect(fixed).toMatchObject({
    interval: "fourth",
    targetInterval: "fifth",
    x: slide?.x,
  });
});

it("caps relief for both renderers and bundles real FLAC recordings", async () => {
  const config = resolveHighwayProjection({
    width: 788,
    height: 195,
    songLoopBeats: 32,
  });
  expect([-2, 0, 6, 8, 15].map(extrusionLimit)).toEqual([0, 0, 6, 8, 8]);
  expect(songPillSize(config, 8, false).extrusion).toBe(8);
  for (const [, file] of BRIDGE_SAMPLES) {
    const buffer = Bun.file(
      new URL(`../src/audio/freepats/${file}.flac`, import.meta.url),
    );
    expect(await buffer.slice(0, 4).text()).toBe("fLaC");
  }
});

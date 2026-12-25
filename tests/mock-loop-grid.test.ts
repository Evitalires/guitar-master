import { describe, expect, it } from "bun:test";
import type { MockHighwayScene } from "../src/renderer/highway-mock";
import { drawHighwayScene } from "../src/renderer/highway-primitives";
import {
  HIGHWAY_HIT_LATERAL,
  HIGHWAY_TRAVEL_SPAN,
  SONG_BEAT_WIDTH,
  SONG_GUTTER,
  SONG_START_X,
  songGrid,
} from "../src/renderer/highway-projection";
import {
  EM_STUDY,
  GESTURE_STUDY,
  HIGHWAY_SONGS,
  displayBeat,
  getHighwaySong,
  latestAttack,
  songHighwayScene,
} from "../src/renderer/highway-songs";
import { highwayLabelModeFor } from "../src/renderer/lab-transitions";
import { PALETTE } from "../src/renderer/palette";
import { loopSection } from "../src/renderer/player-lab";
import { noteSpans, songRhythmChart } from "../src/renderer/rhythm-chart";
import { type Landing, landings } from "../src/renderer/tempo-ball";
import { PHRASE } from "../src/ui/styleguide-writing";
import { recordedOde } from "./ode-fixture";

const ode = getHighwaySong("ode-to-joy");
const row = getHighwaySong("row-row-row");

// Record actual Canvas path endpoints in staff coordinates, without a browser.
function frame(
  scene: MockHighwayScene,
  length: number,
  q: number,
  targets?: Landing[],
  chordEntryBeat = 0,
  chordViewportBeat?: number,
) {
  const balls: number[] = [];
  const bars: number[] = [];
  const pulses: number[] = [];
  const seams: number[] = [];
  const faces: { start: number; end: number }[] = [];
  const labels: { text: string; x: number }[] = [];
  const gradient = () => ({ addColorStop() {} });
  let path: number[] = [];
  let curves = 0;
  const ctx = {
    lineWidth: 0,
    strokeStyle: "",
    fillStyle: "",
    globalAlpha: 1,
    font: "",
    textAlign: "",
    textBaseline: "",
    save() {},
    restore() {},
    clearRect() {},
    fillRect() {},
    fill() {},
    arc(_x: number, y: number, radius: number) {
      if (radius === 8) balls.push(y);
    },
    ellipse() {},
    closePath() {},
    clip() {},
    measureText(text: string) {
      return { width: text.length * 12 };
    },
    strokeText() {},
    roundRect(x: number, _y: number, w: number, h: number, r: number) {
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThanOrEqual(Math.min(w, h) / 2);
      path = [x + SONG_GUTTER, x + w + SONG_GUTTER];
      curves = 4;
    },
    setLineDash() {},
    createLinearGradient: gradient,
    createRadialGradient: gradient,
    beginPath() {
      path = [];
      curves = 0;
    },
    moveTo(x: number) {
      path.push(x + SONG_GUTTER);
    },
    lineTo(x: number) {
      path.push(x + SONG_GUTTER);
    },
    quadraticCurveTo(cx: number, _cy: number, x: number) {
      curves++;
      path.push(cx + SONG_GUTTER, x + SONG_GUTTER);
    },
    stroke() {
      if (curves === 4) {
        faces.push({ start: Math.min(...path), end: Math.max(...path) });
      } else if (
        path.length === 2 &&
        path[0] === path[1] &&
        path[0] !== undefined
      ) {
        if (this.strokeStyle === PALETTE.textPrimary && this.lineWidth === 2)
          bars.push(path[0]);
        if (this.strokeStyle === PALETTE.textMuted) pulses.push(path[0]);
        if (this.strokeStyle === PALETTE.colorPrimary) seams.push(path[0]);
        if (this.strokeStyle === PALETTE.highwayFretWire)
          throw new Error("Decorative wire on the song grid");
      }
    },
    fillText(text: string, x: number) {
      labels.push({ text, x: x + SONG_GUTTER });
    },
  };
  drawHighwayScene(ctx as unknown as CanvasRenderingContext2D, {
    mode: "scene",
    chordEntryBeat,
    chordViewportBeat,
    width: 840 - SONG_GUTTER,
    height: 220,
    songLoopBeats: length,
    overlayGestures: !!targets,
    ball: targets ? { targets, beat: q, reduced: false } : undefined,
    scene,
    scroll: (q / length) * HIGHWAY_TRAVEL_SPAN - HIGHWAY_HIT_LATERAL,
    showJumpArc: false,
    showTimingBadge: false,
    showHitLine: false,
  });
  return { bars, pulses, seams, faces, labels, balls };
}

describe("Mock Loop written grid", () => {
  it("leaves technique faces to the overlay and lands above the shared chain", () => {
    const scene = songHighwayScene(EM_STUDY);
    const targets = landings(songRhythmChart(EM_STUDY), "notes");
    const first = frame(scene, 32, 4, targets);
    const atPhrase = (face: { start: number }) =>
      face.start >= SONG_START_X - 0.01 &&
      face.start < SONG_START_X + 2 * SONG_BEAT_WIDTH;
    expect(first.faces.filter(atPhrase)).toHaveLength(0);
    expect(frame(scene, 32, 4).faces.filter(atPhrase)).toHaveLength(3);
    const y = first.balls.at(-1);
    if (y === undefined) throw new Error("Missing ball");
    for (const beat of [4.5, 5]) {
      expect(frame(scene, 32, beat, targets).balls.at(-1)).toBeCloseTo(y);
    }
    const lead = songHighwayScene(GESTURE_STUDY);
    const land = landings(songRhythmChart(GESTURE_STUDY), "notes");
    // The previous dead strum remains visible left of the playhead.
    const tails = frame(lead, 32, 16, land).faces;
    expect(tails).toHaveLength(1);
    expect(tails[0]?.start).toBeCloseTo(SONG_START_X - SONG_BEAT_WIDTH);
    expect(tails[0]?.end).toBeCloseTo(SONG_START_X);
    for (const q of [16, 24]) {
      const end = SONG_START_X + (32 - q) * SONG_BEAT_WIDTH;
      expect(
        frame(lead, 32, q, land).faces.filter(
          (face) =>
            face.start >= SONG_START_X - 1e-6 && face.start < end - 1e-6,
        ),
      ).toHaveLength(0);
    }
  });
  it("paints each stroke once with its markers, chord name and exact duration", () => {
    for (const [song, q, end, labels] of [
      [EM_STUDY, 12, 244, ["0", "2", "2", "0", "0", "0", "Em"]],
      [EM_STUDY, 16.5, 124, ["PM"]],
      [GESTURE_STUDY, 0, 244, ["3", "2", "0", "1", "0", "C"]],
      [GESTURE_STUDY, 7, 164, []],
    ] as const) {
      const drawn = frame(songHighwayScene(song), song.loopBeats, q);
      const matching = drawn.faces.filter(
        (f) => Math.abs(f.start - SONG_START_X) < 1e-6,
      );
      expect(matching).toHaveLength(1);
      expect(matching[0]?.end).toBeCloseTo(end);
      expect(
        drawn.labels
          .filter((l) => l.x > SONG_START_X && l.x < end)
          .map((l) => l.text),
      ).toEqual([...labels]);
    }
  });

  it("keeps the pickup at its actual length and groups 6/8 as 3+3", () => {
    for (const [id, downbeats, guides] of [
      ["ode-to-joy", [0, 4], [1, 2, 3]],
      ["amazing-grace", [1, 4], [0, 2, 3]],
      ["row-row-row", [0, 3], [1.5]],
      ["greensleeves", [0.5, 3.5], [2]],
    ] as const) {
      const grid = songGrid(songRhythmChart(getHighwaySong(id)));
      expect(grid.bars.slice(0, 2).map((m) => m.beat)).toEqual([...downbeats]);
      expect(grid.bars[0]?.x).toBe(grid.seamX + downbeats[0] * SONG_BEAT_WIDTH);
      expect(
        grid.pulses.filter((m) => m.beat < downbeats[1]).map((m) => m.beat),
      ).toEqual([...guides]);
    }
    const drawn = frame(songHighwayScene(row), row.loopBeats, 0);
    expect(drawn.bars).toEqual([72, 312, 552, 792]);
    expect(drawn.pulses).toEqual([204, 444, 684]);
  });

  it("fits sixteen sixteenths or one whole note into the same 4/4 bar", () => {
    const e = recordedOde.notes[0];
    if (!e) throw new Error("Missing melody");
    for (const count of [1, 16]) {
      const song = {
        ...recordedOde,
        bars: 1,
        loopBeats: 4,
        notes: Array.from({ length: count }, (_, i) => ({
          ...e,
          id: String(i),
          beat: (i * 4) / count,
          duration: 4 / count,
        })),
      };
      const scene = songHighwayScene(song, "fret-note");
      expect(scene.notes).toHaveLength(count);
      const drawn = frame(scene, 4, 0);
      expect(drawn.bars.slice(0, 2)).toEqual(
        count === 1 ? [72, 392] : [74, 394],
      );
      const first = drawn.faces[0];
      expect(first?.start).toBe(84);
      expect(first?.end).toBe(84 + 320 / count);
      const labels = drawn.labels.filter((l) => l.text !== "Loop");
      expect(drawn.labels.some((l) => l.text === "Loop")).toBe(true);
      expect(drawn.seams[0]).toBeCloseTo(drawn.bars[1] ?? 0);
      expect(labels[0]?.x).toBeLessThanOrEqual(104);
      if (count === 16)
        expect(labels.slice(0, 2)).toEqual([
          { text: "0", x: 94 },
          { text: "E", x: 94 },
        ]);
    }
  });

  it("reserves original bars for downbeats and marks the A/B seam separately", () => {
    const section = loopSection(ode, 6, 10);
    const chart = songRhythmChart(section);
    const scene = songHighwayScene(section);
    expect(chart.firstBar).toBe(2);
    expect(scene.grid?.bars).toEqual([{ beat: 2, x: 232 }]);
    expect(scene.grid?.pulses.map((mark) => mark.beat)).toEqual([0, 1, 3]);
    const drawn = frame(scene, section.loopBeats, 3.75);
    expect(drawn.bars[0]).toBeCloseTo(252);
    expect(drawn.seams[0]).toBeCloseTo(92);
    expect(drawn.faces.some((face) => Math.abs(face.start - 104) < 1e-8)).toBe(
      true,
    );
    expect(scene.attacks?.map((event) => event.id)).toEqual(
      ode.notes.slice(6, 10).map((note) => note.id),
    );
    const short = loopSection(ode, 13.5, 14);
    const tiny = frame(songHighwayScene(short), short.loopBeats, 0);
    expect(tiny.bars).toEqual([]);
    expect(tiny.seams.slice(0, 3)).toEqual([72, 112, 152]);
    expect(tiny.faces.slice(0, 2)).toEqual([
      { start: 84, end: 124 },
      { start: 124, end: 164 },
    ]);
    const compound = songGrid(songRhythmChart(loopSection(row, 4, 7)));
    expect(compound.bars.map((m) => m.beat)).toEqual([2]);
    expect(compound.pulses.map((m) => m.beat)).toEqual([0.5]);
  });

  it("uses Phase 3 ties, rests and reattacks for duration and reduced motion", () => {
    const spans = noteSpans(PHRASE.events);
    expect(spans.slice(-3)).toEqual([
      { id: "eighth", beat: 1.5, duration: 0.5 },
      { id: "hold", beat: 2.5, duration: 1.5 },
      { id: "again", beat: 4, duration: 1 },
    ]);
    for (const events of [PHRASE.events, spans]) {
      expect(displayBeat(events, 2.25, true)).toBe(1.5);
      expect(displayBeat(events, 3.999, true)).toBe(2.5);
      expect(latestAttack(events, 3)?.id).toBe("hold");
      expect(displayBeat(events, 4, true)).toBe(4);
    }
    const e = recordedOde.notes[0];
    if (!e) throw new Error("Missing melody");
    const notes = PHRASE.events.flatMap((event) =>
      event.kind === "note"
        ? [
            {
              ...e,
              id: event.id,
              beat: event.beat,
              duration: event.duration,
              string: event.string ?? e.string,
              fret: event.fret ?? e.fret,
              midi: event.midi ?? e.midi,
              noteName: event.spelling ?? e.noteName,
            },
          ]
        : [],
    );
    const scene = songHighwayScene(
      { ...recordedOde, notes, loopBeats: PHRASE.loopBeats },
      "fret",
      "degree",
      PHRASE,
    );
    expect(scene.attacks).toEqual(spans);
    const drawn = frame(scene, PHRASE.loopBeats, 0);
    const firstLap = drawn.faces
      .filter((face) => face.start < 564)
      .sort((a, b) => a.start - b.start);
    expect(firstLap).toHaveLength(8);
    for (const [index, start, end] of [
      [5, 204, 244],
      [6, 284, 404],
      [7, 404, 484],
    ] as const) {
      expect(firstLap[index]?.start).toBeCloseTo(start, 8);
      expect(firstLap[index]?.end).toBeCloseTo(end, 8);
    }
    expect(drawn.bars[1]).toBe(312);
  });

  it("keeps the four TAB modes aligned through release, wrap and motion steps", () => {
    for (const song of HIGHWAY_SONGS) {
      const chart = songRhythmChart(song);
      for (const mode of [
        "tab",
        "notes",
        "tab-notes",
        "standard-tab",
      ] as const) {
        const scene = songHighwayScene(
          song,
          highwayLabelModeFor(mode),
          "degree",
          chart,
        );
        for (const event of chart.events) {
          const q = event.beat + event.duration * 0.75;
          for (const reduced of [false, true]) {
            const staff = displayBeat(chart.events, q, reduced);
            const tab = displayBeat(scene.attacks ?? [], q, reduced);
            expect(tab).toBe(staff);
            const drawn = frame(scene, chart.loopBeats, tab);
            const x = SONG_START_X + (event.beat - staff) * SONG_BEAT_WIDTH;
            const face = drawn.faces.find((f) => Math.abs(f.start - x) < 1e-8);
            if (event.kind === "rest") {
              expect(face).toBeUndefined();
              continue;
            }
            expect(face?.end).toBeCloseTo(
              x + event.duration * SONG_BEAT_WIDTH,
              8,
            );
            const returnX =
              SONG_START_X + (song.loopBeats - staff) * SONG_BEAT_WIDTH;
            if (returnX < 840)
              expect(
                drawn.faces.some((f) => Math.abs(f.start - returnX) < 1e-8),
              ).toBe(true);
          }
        }
      }
    }
  });
});

it("promotes the first readable stroke after a seek or clipped predecessor and resets on each lap", () => {
  const scene = songHighwayScene(EM_STUDY);
  const labels = (beat: number, start = 0) =>
    frame(scene, 32, beat, undefined, start)
      .labels.filter((l) => l.x > SONG_START_X && l.x < SONG_START_X + 40)
      .map((l) => l.text);
  expect(labels(16.5)).toEqual(["PM"]);
  expect(labels(16.5, 16.5)).toEqual(["0", "2", "2", "E5", "PM"]);
  expect(
    frame(scene, 32, 19).labels.some(
      (l) => l.text === "E5" && l.x > SONG_START_X && l.x < SONG_START_X + 80,
    ),
  ).toBe(true);
  const section = loopSection(EM_STUDY, 16.5, 17.5);
  const repeated = frame(songHighwayScene(section), section.loopBeats, 0);
  const names = repeated.labels.filter((l) => l.text === "E5");
  expect(names.length).toBeGreaterThan(2);
  expect((names[1]?.x ?? 0) - (names[0]?.x ?? 0)).toBeCloseTo(80);
  const clipped = frame(scene, 32, 16.8);
  expect(
    clipped.labels.some((l) => l.text === "E5" && l.x < SONG_START_X + 16),
  ).toBe(true);
});

it("keeps a moving repeat compressed across clipping and restores instructions at viewport entry", () => {
  const scene = songHighwayScene(EM_STUDY);
  // The prior E5 crosses the canvas edge mid-stroke. No second capsule should appear.
  for (const beat of [16.45, 16.5, 16.65, 16.8, 16.99]) {
    const left = SONG_START_X + (16.5 - beat) * SONG_BEAT_WIDTH;
    const inRepeat = (l: { text: string; x: number }) =>
      l.x > left && l.x < left + 40 && l.text !== "PM";
    expect(
      frame(scene, 32, beat, undefined, 0, 0).labels.filter(inRepeat),
    ).toEqual([]);
  }
  const entered = frame(scene, 32, 16.8, undefined, 0, 16.8);
  expect(
    entered.labels.some((l) => l.text === "E5" && l.x < SONG_START_X + 16),
  ).toBe(true);
  const seek = frame(scene, 32, 16.5, undefined, 16.5, 16.5);
  expect(
    seek.labels.some(
      (l) => l.text === "E5" && l.x > SONG_START_X && l.x < SONG_START_X + 40,
    ),
  ).toBe(true);
});

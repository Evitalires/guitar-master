import { expect, test } from "bun:test";
import { readFileSync, readdirSync } from "node:fs";
import { pitchOffset } from "../src/audio/clean-guitar";
import { builtInSongs } from "../src/content/built-in-songs";
import { buildEngraving } from "../src/engraving/engraver";
import { EVALUATION_PROJECTION } from "../src/engraving/temporal";
import {
  tabArticulations,
  tabColumns,
  tabProjection,
} from "../src/renderer/classic-tab";
import { songHighwayScene } from "../src/renderer/highway-songs";
import { songRhythmChart } from "../src/renderer/rhythm-chart";
import { compileSong } from "../src/renderer/song-content";
const data = {
  version: "1.2",
  id: "dense",
  title: "Dense",
  root: "C",
  meter: [2, 4],
  bpm: 80,
  bars: [
    {
      rhythm: [0.75, 0.75, 1.5, 3, 6],
      tab: ["-----[12]", "rest", "-----0", "-----0", "0-----"],
    },
  ],
};
test("isolated 32nd and rest survive notation without changing older contracts", () => {
  const song = compileSong(data);
  const chart = songRhythmChart(song);
  expect(chart.events.slice(0, 2).map((e) => e.value)).toEqual([32, 32]);
  const result = buildEngraving(chart, {
    projection: EVALUATION_PROJECTION,
    staffSpace: 10,
    policy: "full",
  });
  expect(JSON.stringify(result.layers)).toContain("rest32nd");
  expect(JSON.stringify(result.layers)).toContain("flag32nd");
  expect(() => compileSong({ ...data, version: "1.1" })).toThrow();
});
test("written dynamics are engraved once for simultaneous strings", () => {
  const song = compileSong({
    ...data,
    bars: [
      {
        rhythm: [6, 6],
        tab: [{ shape: "0----0", dynamic: "ff", accent: true }, "rest"],
      },
    ],
  });
  const result = buildEngraving(songRhythmChart(song), {
    projection: EVALUATION_PROJECTION,
    staffSpace: 10,
    policy: "full",
  });
  expect(result.layers.annotations.match(/b2-dynamic/g)).toHaveLength(1);
});
test("local spacing preserves silence, cursor interpolation and uncrowded beats", () => {
  const song = compileSong(data);
  const x = tabProjection(song, songRhythmChart(song).events);
  expect(x(0.125)).toBeGreaterThanOrEqual(40);
  expect(x(0.0625)).toBeCloseTo(x(0.125) / 2);
  expect(x(2) - x(1)).toBeCloseTo(100);
});

test("catalogue fret and inline arrival centers maintain clearance on each string", () => {
  const root = "src/content/songs";
  const songs = [
    ...builtInSongs,
    ...readdirSync(root)
      .filter((f) => f.endsWith(".json"))
      .map((f) =>
        compileSong(JSON.parse(readFileSync(`${root}/${f}`, "utf8"))),
      ),
  ];
  for (const song of songs) {
    const chart = songRhythmChart(song);
    const x = tabProjection(song, chart.events);
    const { columns } = tabColumns(chart.events);
    const staff = songRhythmChart(song, undefined, { arrivals: true });
    const byId = new Map(staff.events.map((e) => [e.id, e]));
    for (const event of chart.events) {
      const counterpart = byId.get(event.id);
      expect(counterpart?.beat).toBe(event.beat);
      expect(counterpart?.midi).toBe(event.midi);
      expect(counterpart?.string).toBe(event.string);
      expect(counterpart?.fret).toBe(event.fret);
      expect(counterpart?.expression).toBe(event.expression);
      const arrival = byId.get(`${event.id}-target`);
      expect(
        (counterpart?.duration ?? 0) + (arrival?.duration ?? 0),
      ).toBeCloseTo(event.duration);
      if (arrival) expect(arrival.fret).toBe(event.gesture?.targetFret);
    }

    for (const [i, col] of columns.entries()) {
      const prev = columns[i - 1];
      if (prev) expect(x(col.beat) - x(prev.beat)).toBeGreaterThan(39.99);
    }
    for (const gesture of tabArticulations(song).gestures) {
      if (gesture.target !== undefined)
        expect(x(gesture.end) - x(gesture.beat)).toBeGreaterThan(53.99);
    }
  }
});

for (const [size, token] of [
  [5, "q16"],
  [6, "s16"],
  [7, "sept16"],
] as const) {
  test(`one quarter with ${size} equal subdivisions, including rest`, () => {
    const pattern = {
      rhythm: [...Array(size).fill(token), 6],
      tab: ["rest", ...Array(size).fill("-----5")],
    };
    const song = compileSong({ ...data, bars: [pattern] });
    for (const arrivals of [false, true]) {
      const chart = songRhythmChart(song, undefined, { arrivals });
      const group = chart.events.filter((e) => e.tuplet);
      expect(group.length).toBe(size);
      expect(
        group.every((e, i) => e.tupletSize === size && e.tupletIndex === i),
      ).toBe(true);
      expect(group.reduce((n, e) => n + e.duration, 0)).toBeCloseTo(1);
      expect(chart.events.at(-1)?.beat).toBe(1);
      const engraving = buildEngraving(chart, {
        projection: EVALUATION_PROJECTION,
        staffSpace: 10,
        policy: "full",
      });
      expect(engraving.layers.annotations).toContain("b2-tuplet-number");
    }
    expect(() =>
      compileSong({ ...data, version: "1.1", bars: [pattern] }),
    ).toThrow();
  });
}
test("grace onset keeps one target, independently sustained bass and lead ornament survive both projections", () => {
  const stroke = {
    shape: "0----5",
    direction: "down",
    holds: { "6": 12 },
    gestures: { "1": { articulation: "hammer", targetFret: 7 } },
  };
  const song = compileSong({
    ...data,
    bars: [
      { rhythm: [6, 6], tab: [stroke, { shape: "-----9", graceFret: 7 }] },
    ],
  });
  expect(song.notes.length).toBe(3);
  const [bass, lead, grace] = song.notes;
  if (!bass || !lead || !grace) throw Error();
  expect(bass.gesture).toBeUndefined();
  expect(pitchOffset(lead, 0.75, 0.3)).toBe(2);
  expect(pitchOffset(grace, 0.01, 0.005)).toBe(-2);
  expect(pitchOffset(grace, 0.3, 0.1)).toBe(0);
  const chart = songRhythmChart(song);
  const column = tabColumns(chart.events).columns[0];
  expect(column?.rhythm.id).toBe(lead.id);
  expect(column?.additional[0]?.id).toBe(bass.id);
  expect(tabArticulations(song).gestures[0]?.string).toBe(5);
  expect(() => songHighwayScene(song)).not.toThrow();
  const staff = songRhythmChart(song, undefined, { arrivals: true });
  expect(staff.events.find((e) => e.id === grace.id)?.graceFret).toBe(7);
  expect(staff.events.find((e) => e.gestureFrom === lead.id)?.fret).toBe(7);
  expect(
    buildEngraving(staff, {
      projection: EVALUATION_PROJECTION,
      staffSpace: 10,
      policy: "full",
    }).layers.annotations,
  ).toContain("gr.");
  for (const invalid of [
    { shape: "-----5", graceFret: 5 },
    { shape: "-----5", graceFret: 25 },
    { ...stroke, gestures: { "2": { articulation: "vibrato" } } },
  ])
    expect(() =>
      compileSong({
        ...data,
        bars: [{ rhythm: [6, 6], tab: [invalid, "rest"] }],
      }),
    ).toThrow();
});

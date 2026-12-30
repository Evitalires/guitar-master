import { expect, test } from "bun:test";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { builtInSongs } from "../src/content/built-in-songs";
import {
  type PlaylistEntry,
  createPlaylistEntry,
  createPlaylistState,
  isValidPlaylistEntry,
} from "../src/engine/playlist";
import { buildEngraving } from "../src/engraving/engraver";
import { EVALUATION_PROJECTION } from "../src/engraving/temporal";
import { songHighwayScene } from "../src/renderer/highway-songs";
import { noteSpans, songRhythmChart } from "../src/renderer/rhythm-chart";
import {
  compileSessionTimeline,
  composeSessionScore,
} from "../src/renderer/session-timeline";
import { compileSong, compileSongLibrary } from "../src/renderer/song-content";
import { parseImportedPlaylistJson } from "../src/storage/db";

const dir = "src/content/songs";
const content = compileSongLibrary(
  Object.fromEntries(
    readdirSync(dir)
      .filter((file) => file.endsWith(".json"))
      .map((file) => [file, readFileSync(`${dir}/${file}`, "utf8")]),
  ),
  builtInSongs,
);
const songs = [...builtInSongs, ...content];
for (const song of content)
  test(`song projections: ${song.id}`, () => {
    const entry = createPlaylistEntry({
      category: "song",
      songId: song.id,
      title: song.title,
      config: { bpm: song.bpm },
    });
    const timeline = compileSessionTimeline(createPlaylistState([entry]), {
      resolveSong: (id) => songs.find((item) => item.id === id),
    });
    expect(timeline.totalBeats).toBe(song.loopBeats);
    expect(timeline.segments[0]?.sourceTempo).toBe(song.bpm);
    const score = composeSessionScore(timeline);
    if (!score) throw Error("Missing playlist score");
    const chart = songRhythmChart(score);
    expect(noteSpans(chart.events)).toHaveLength(song.notes.length);
    expect(() =>
      buildEngraving(chart, {
        projection: EVALUATION_PROJECTION,
        staffSpace: 10,
        policy: "full",
      }),
    ).not.toThrow();
    expect(() => songHighwayScene(score)).not.toThrow();
  });

const example = {
  version: 1,
  id: "example",
  title: "Example",
  bpm: 84,
  root: "A",
  meter: [3, 4],
  shapes: { voicing: "-0-220" },
  rhythms: { pulse: [6, 6, 6] },
  marks: { accent: ">" },
  bars: [
    {
      chord: "A",
      rhythm: "pulse",
      tab: ["voicing", "rest", { shape: "-----[12]", mark: "accent" }],
    },
    1,
  ],
};
test("song definitions reuse measures, grips, labels and high frets", () => {
  const score = compileSong(example);
  expect(score.loopBeats).toBe(6);
  expect(score.notes.at(-1)).toMatchObject({
    beat: 5,
    fret: 12,
    technique: ">",
  });
  expect(score.rests).toHaveLength(2);
  expect(new Set(score.notes.map((n) => n.id)).size).toBe(score.notes.length);
});
test("reject malformed, ambiguous and unplayable content before publication", () => {
  for (const change of [
    { id: "local-1" },
    { bpm: 0 },
    { version: 2 },
    { meter: [4, 8] },
    { bars: [1] },
    { bars: [{ rhythm: "missing", tab: [] }] },
    { bars: [{ rhythm: [6], tab: ["0-----"] }] },
    { bars: [{ rhythm: [18], tab: ["rest"] }] },
    { bars: [{ rhythm: [18], tab: ["-----[25]"] }] },
    { bars: [{ rhythm: [18], tab: ["------"] }] },
    {
      bars: [
        { rhythm: [6, 12], tab: [{ shape: "0-----", hold: 12 }, "0-----"] },
      ],
    },
    { bars: [{ rhythm: [18], tab: [{ shape: "0-----", hold: 24 }] }] },
  ]) {
    expect(() => compileSong({ ...example, ...change })).toThrow();
  }
  const json = JSON.stringify(example);
  expect(() => compileSongLibrary({ "other.json": json }, [])).toThrow(
    /Filename/,
  );
  expect(() =>
    compileSongLibrary({ "example.json": json }, [compileSong(example)]),
  ).toThrow(/Duplicate/);
});
const files = [
  "tests/visual/fret-check.json",
  "tests/visual/listener-guitar.json",
  "tests/visual/p3-transition-matrix.json",
];
for (const group of ["presets", "progressions", "exercises"]) {
  const dir = `src/content/${group}`;
  if (existsSync(dir))
    for (const file of readdirSync(dir)) {
      if (file.endsWith(".json")) files.push(`${dir}/${file}`);
    }
}

for (const file of files)
  test(`playable playlist content: ${file}`, () => {
    const text = readFileSync(file, "utf8");
    const raw = JSON.parse(text).playlist;
    const entries: unknown = raw?.entries;
    if (
      !Array.isArray(entries) ||
      !entries.length ||
      !entries.every(isValidPlaylistEntry)
    )
      throw Error("Expected nonempty, valid playlist.entries");
    const ids = entries.map((entry: PlaylistEntry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    if (raw.activeEntryId != null) expect(ids).toContain(raw.activeEntryId);
    const playlist = parseImportedPlaylistJson(text);
    if (!playlist) throw Error("Playlist import failed");
    expect(playlist.entries.map((e) => e.id)).toEqual(ids);
    const timeline = compileSessionTimeline(playlist, {
      resolveSong: (id) => songs.find((s) => s.id === id),
    });
    expect(timeline.segments.map((s) => s.entryId)).toEqual(ids);
    for (const segment of timeline.segments) {
      expect(segment.status).toBe("ready");
      expect(segment.durationBeats).toBeGreaterThan(0);
      expect(Number.isFinite(segment.durationBeats)).toBe(true);
    }
  });
test("v1.1 compound meter, independent bass, direction and fast subdivisions", () => {
  const song = compileSong({
    ...example,
    version: "1.1",
    meter: [6, 8],
    bars: [
      {
        rhythm: [3, 3, 3, 3, 3, 3],
        tab: [
          { shape: "0----0", holds: { "6": 18 }, direction: "up" },
          "----0-",
          "-----0",
          "----0-",
          "-----0",
          "----0-",
        ],
      },
      { rhythm: Array(24).fill(0.75), tab: Array(24).fill("-----0") },
      {
        rhythm: ["t32", "t32", "t32", 1.5, 3, 6, 6],
        tab: Array(7).fill("-----0"),
      },
    ],
  });
  expect(song.timeSignature).toEqual([6, 8]);
  expect(song.loopBeats).toBe(9);
  expect(song.notes[0]).toMatchObject({
    duration: 3,
    strum: { direction: "up" },
  });
  expect(song.notes[1]?.duration).toBe(0.5);
  const chart = songRhythmChart(song);
  expect(chart.events.filter((e) => e.value === 32)).toHaveLength(27);
  expect(chart.events.filter((e) => e.triplet)).toHaveLength(3);
  buildEngraving(chart, {
    projection: EVALUATION_PROJECTION,
    staffSpace: 10,
    policy: "full",
  });
  for (const stroke of [
    { direction: "sideways" },
    { holds: { "5": 6 } },
    { holds: { "1": 12 } },
  ])
    expect(() =>
      compileSong({
        ...example,
        version: "1.1",
        bars: [
          {
            rhythm: "pulse",
            tab: [{ shape: "0----0", ...stroke }, "-----0", "rest"],
          },
        ],
      }),
    ).toThrow();
});
test("v1.1 preserves a supplied hammer and rejects reversed destinations", () => {
  const from = (targetFret: number) =>
    compileSong({
      ...example,
      version: "1.1",
      bars: [
        {
          rhythm: "pulse",
          tab: [
            {
              shape: "-----3",
              gesture: { articulation: "hammer", targetFret },
            },
            "rest",
            "rest",
          ],
        },
      ],
    });
  expect(from(5).notes[0]?.gesture).toEqual({
    articulation: "hammer",
    targetFret: 5,
  });
  expect(() => from(2)).toThrow(/destination/);
});

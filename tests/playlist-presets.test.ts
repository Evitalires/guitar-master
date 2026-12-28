import { expect, test } from "bun:test";
import {
  createPlaylistState,
  duplicatePlaylistEntry,
  movePlaylistEntry,
  playlistEntryTitle,
  removePlaylistEntry,
} from "../src/engine/playlist";
import {
  bluesInA,
  expandPreset,
  presetCatalogItem,
} from "../src/engine/playlist-presets";
import { compileSessionTimeline } from "../src/renderer/session-timeline";
import {
  defaultAppState,
  exportSessionJson,
  migratePersistedPlaylist,
  parseImportedPlaylistJson,
} from "../src/storage/db";

test("Blues in A compiles one dominant seventh per bar including final turnaround", () => {
  const entries = expandPreset(bluesInA);
  const timeline = compileSessionTimeline(createPlaylistState(entries));
  expect(entries.map(playlistEntryTitle).join(" ")).toBe(
    "A7 A7 A7 A7 D7 D7 A7 A7 E7 D7 A7 E7",
  );
  expect(timeline.totalBeats).toBe(48);
  expect((timeline.totalBeats * 60) / bluesInA.bpm).toBe(32);
  expect(presetCatalogItem(bluesInA).meta).toBe(
    "12 bars · 4/4 · 90 BPM · 32 s",
  );
  for (const [i, s] of timeline.segments.entries()) {
    expect(s).toMatchObject({
      startBeat: i * 4,
      durationBeats: 4,
      sourceTempo: 90,
      meter: { beatsPerBar: 4, beatUnit: 4 },
    });
    expect(s.events).toHaveLength(1);
    expect(s.events[0]?.event).toMatchObject({
      kind: "chord",
      name: s.title,
      duration: 4,
    });
  }
});

test("Repeated bars have independent IDs and edited order survives save and export", () => {
  const entries = expandPreset({ ...bluesInA, repetitions: 2 });
  expect(new Set(entries.map((e) => e.id)).size).toBe(24);
  const initial = createPlaylistState(entries);
  expect(compileSessionTimeline(initial).totalBeats).toBe(96);
  const fourth = entries[3];
  const fifth = entries[4];
  if (!fourth || !fifth) throw Error("Missing bars");
  const moved = movePlaylistEntry(initial, fifth.id, -1);
  const copy = duplicatePlaylistEntry(moved, fifth.id);
  const playlist = removePlaylistEntry(copy, fifth.id);
  expect(playlist.entries[3]?.artifact).toEqual(fifth.artifact);
  expect(playlist.entries[3]?.id).not.toBe(fifth.id);
  expect(expandPreset(bluesInA)[3]?.artifact).toEqual(fourth.artifact);
  const state = { ...defaultAppState(), playlist };
  expect(migratePersistedPlaylist(JSON.parse(JSON.stringify(state)))).toEqual(
    playlist,
  );
  expect(parseImportedPlaylistJson(exportSessionJson(state, []))).toEqual(
    playlist,
  );
  expect(() => expandPreset({ ...bluesInA, repetitions: 0 })).toThrow();
});

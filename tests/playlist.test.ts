import { describe, expect, it } from "bun:test";
import {
  PLAYLIST_CATEGORIES,
  type PlaylistArtifact,
  appendPlaylistEntries,
  clearPlaylist,
  createPlaylistEntry,
  createPlaylistState,
  duplicatePlaylistEntry,
  getActivePlaylistEntry,
  getActivePlaylistIndex,
  getPlaylistCount,
  getUpcomingPlaylistEntries,
  insertPlaylistEntry,
  isPlaylistEmpty,
  isValidPlaylistArtifact,
  movePlaylistEntry,
  normalizePlaylistState,
  playlistEntryArtifactKey,
  playlistEntryTitle,
  playlistEntryToQueueItem,
  playlistToLegacyQueue,
  queueItemToPlaylistEntry,
  removePlaylistEntry,
  reorderPlaylistEntries,
  resolvePlaylistAfterHydration,
  selectPlaylistEntry,
  updatePlaylistEntryConfig,
} from "../src/engine/playlist";
import type { QueueItem } from "../src/engine/types";
import {
  CURRENT_PLAYLIST_VERSION,
  defaultAppState,
  exportSessionJson,
  migratePersistedPlaylist,
  parseImportedPlaylistJson,
} from "../src/storage/db";

const odeSong: PlaylistArtifact = {
  category: "song",
  songId: "ode-to-joy",
  title: "Ode to Joy",
  subtitle: "120 BPM",
  config: { bpm: 120, speed: 100, loop: true },
};

const cMajorScale: PlaylistArtifact = {
  category: "scale",
  root: 0,
  scale: "Major (Ionian)",
  stage: 3,
};

const gMajorChord: PlaylistArtifact = {
  category: "chord",
  root: 7,
  quality: "M",
};

const altPicking: PlaylistArtifact = {
  category: "technique",
  drillId: "pentatonic-picking-am",
  title: "Alternate picking",
  subtitle: "Picking drill",
  items: [{ type: "scale", root: 9, scale: "Minor pentatonic" }],
};

const eighthStrum: PlaylistArtifact = {
  category: "rhythm",
  drillId: "eighth-strumming",
  title: "Eighth-note strumming",
  subtitle: "4/4",
};

const bluesGenre: PlaylistArtifact = {
  category: "genre",
  drillId: "blues-a-12bar",
  title: "12-Bar Blues",
  subtitle: "Blues in A",
  items: [
    { type: "chord", root: 9, quality: "7" },
    { type: "scale", root: 9, scale: "Blues" },
  ],
};

const intervalEar: PlaylistArtifact = {
  category: "ear",
  drillId: "interval-recognition",
  title: "Interval recognition",
  subtitle: "Pitch drill",
};

const chromaticWarmup: PlaylistArtifact = {
  category: "warmup",
  drillId: "chromatic-warmup",
  title: "Chromatic warm-up",
  subtitle: "Coordination",
};

function makeIdGenerator() {
  let next = 0;
  return (category: string) => `test_${category}_${++next}`;
}

describe("playlist domain model", () => {
  it("supports all eight approved artifact categories and titles", () => {
    const idGenerator = makeIdGenerator();
    const artifacts: readonly PlaylistArtifact[] = [
      odeSong,
      cMajorScale,
      gMajorChord,
      altPicking,
      eighthStrum,
      bluesGenre,
      intervalEar,
      chromaticWarmup,
    ];
    expect(artifacts.map((a) => a.category)).toEqual([...PLAYLIST_CATEGORIES]);
    for (const artifact of artifacts) {
      expect(isValidPlaylistArtifact(artifact)).toBe(true);
    }

    const entries = artifacts.map((artifact) =>
      createPlaylistEntry(artifact, { idGenerator }),
    );
    const playlist = appendPlaylistEntries(createPlaylistState(), entries);
    expect(getPlaylistCount(playlist)).toBe(8);
    expect(entries.map((entry) => playlistEntryTitle(entry))).toEqual([
      "Ode to Joy",
      "C Major (Ionian)",
      "G Major",
      "Alternate picking",
      "Eighth-note strumming",
      "12-Bar Blues",
      "Interval recognition",
      "Chromatic warm-up",
    ]);
  });

  it("assigns stable unique IDs and allows duplicate artifacts", () => {
    const first = createPlaylistEntry(odeSong, { id: "entry_1" });
    const second = createPlaylistEntry(odeSong, { id: "entry_2" });
    expect(first.id).not.toBe(second.id);
    expect(playlistEntryArtifactKey(first.artifact)).toBe(
      playlistEntryArtifactKey(second.artifact),
    );

    const state = appendPlaylistEntries(createPlaylistState(), [first, second]);
    expect(getPlaylistCount(state)).toBe(2);

    const duplicated = duplicatePlaylistEntry(state, first.id, {
      id: "entry_1_copy",
    });
    expect(duplicated.entries.map((entry) => entry.id)).toEqual([
      "entry_1",
      "entry_1_copy",
      "entry_2",
    ]);
    expect(duplicated.activeEntryId).toBe("entry_1");
  });

  it("normalizes colliding entry IDs without dropping duplicate artifacts", () => {
    const a = createPlaylistEntry(cMajorScale, { id: "dup" });
    const b = createPlaylistEntry(cMajorScale, { id: "dup" });
    const normalized = normalizePlaylistState(
      { entries: [a, b], activeEntryId: "dup", intentionallyEmpty: false },
      { idGenerator: makeIdGenerator() },
    );
    expect(normalized.entries.length).toBe(2);
    expect(normalized.entries[0]?.id).toBe("dup");
    expect(normalized.entries[1]?.id).not.toBe("dup");
    expect(normalized.activeEntryId).toBe("dup");
  });

  it("distinguishes default empty from intentionally empty without auto-seeding", () => {
    const fresh = createPlaylistState();
    expect(isPlaylistEmpty(fresh)).toBe(true);
    expect(fresh.intentionallyEmpty).toBe(false);
    expect(getActivePlaylistEntry(fresh)).toBeUndefined();
    expect(getActivePlaylistIndex(fresh)).toBe(-1);

    const populated = appendPlaylistEntries(fresh, [
      createPlaylistEntry(odeSong, { id: "s1" }),
    ]);
    expect(populated.intentionallyEmpty).toBe(false);
    expect(populated.activeEntryId).toBe("s1");

    const cleared = clearPlaylist(populated);
    expect(isPlaylistEmpty(cleared)).toBe(true);
    expect(cleared.activeEntryId).toBeNull();
    expect(cleared.intentionallyEmpty).toBe(true);

    const readded = appendPlaylistEntries(cleared, [
      createPlaylistEntry(gMajorChord, { id: "c1" }),
    ]);
    expect(readded.intentionallyEmpty).toBe(false);
    expect(readded.activeEntryId).toBe("c1");
  });

  it("keeps activeEntryId stable across append, insert, reorder, move, and non-active removal", () => {
    const e1 = createPlaylistEntry(odeSong, { id: "e1" });
    const e2 = createPlaylistEntry(cMajorScale, { id: "e2" });
    const e3 = createPlaylistEntry(gMajorChord, { id: "e3" });
    const e4 = createPlaylistEntry(altPicking, { id: "e4" });

    let state = appendPlaylistEntries(createPlaylistState(), [e1, e2, e3]);
    state = selectPlaylistEntry(state, "e2");
    expect(state.activeEntryId).toBe("e2");
    expect(getUpcomingPlaylistEntries(state).map((e) => e.id)).toEqual(["e3"]);

    state = insertPlaylistEntry(state, e4, 0);
    expect(state.entries.map((e) => e.id)).toEqual(["e4", "e1", "e2", "e3"]);
    expect(state.activeEntryId).toBe("e2");

    state = reorderPlaylistEntries(state, 2, 0);
    expect(state.entries.map((e) => e.id)).toEqual(["e2", "e4", "e1", "e3"]);
    expect(state.activeEntryId).toBe("e2");
    expect(getActivePlaylistIndex(state)).toBe(0);

    state = movePlaylistEntry(state, "e1", -1);
    expect(state.entries.map((e) => e.id)).toEqual(["e2", "e1", "e4", "e3"]);
    expect(state.activeEntryId).toBe("e2");

    state = removePlaylistEntry(state, "e4");
    expect(state.entries.map((e) => e.id)).toEqual(["e2", "e1", "e3"]);
    expect(state.activeEntryId).toBe("e2");

    state = removePlaylistEntry(state, "e2");
    expect(state.entries.map((e) => e.id)).toEqual(["e1", "e3"]);
    expect(state.activeEntryId).toBe("e1");

    state = removePlaylistEntry(state, "e1");
    state = removePlaylistEntry(state, "e3");
    expect(isPlaylistEmpty(state)).toBe(true);
    expect(state.intentionallyEmpty).toBe(true);
  });

  it("updates per-entry playback config without mutating siblings or activeEntryId", () => {
    const e1 = createPlaylistEntry(odeSong, { id: "s1" });
    const e2 = createPlaylistEntry(cMajorScale, { id: "sc1" });
    const state = appendPlaylistEntries(createPlaylistState(), [e1, e2]);
    const updated = updatePlaylistEntryConfig(state, "sc1", {
      bpm: 92,
      speed: 80,
      loop: false,
    });
    expect(updated.entries[0]?.artifact.config).toEqual(odeSong.config);
    expect(updated.entries[1]?.artifact.config).toEqual({
      bpm: 92,
      speed: 80,
      loop: false,
    });
    expect(updated.activeEntryId).toBe("s1");

    const clearedConfig = updatePlaylistEntryConfig(updated, "sc1", undefined);
    expect(clearedConfig.entries[1]?.artifact.config).toBeUndefined();
  });

  it("preserves edits made before hydration completes", () => {
    const pending = appendPlaylistEntries(createPlaylistState(), [
      createPlaylistEntry(altPicking, { id: "pending_1" }),
    ]);
    const restored = appendPlaylistEntries(createPlaylistState(), [
      createPlaylistEntry(odeSong, { id: "restored_1" }),
    ]);
    expect(resolvePlaylistAfterHydration(restored, pending, true)).toEqual(
      pending,
    );
    expect(resolvePlaylistAfterHydration(restored, pending, false)).toEqual(
      restored,
    );
  });

  it("rejects malformed artifact payloads", () => {
    expect(
      isValidPlaylistArtifact({ category: "song", songId: "", title: "X" }),
    ).toBe(false);
    expect(
      isValidPlaylistArtifact({ category: "scale", root: 12, scale: "Dorian" }),
    ).toBe(false);
    expect(
      isValidPlaylistArtifact({ category: "scale", root: 0, scale: "Unknown" }),
    ).toBe(false);
    expect(
      isValidPlaylistArtifact({ category: "chord", root: 0, quality: "dim7" }),
    ).toBe(false);
    expect(
      isValidPlaylistArtifact({
        category: "song",
        songId: "ode-to-joy",
        title: "Ode",
        config: { bpm: -10 },
      }),
    ).toBe(false);
    expect(
      isValidPlaylistArtifact({ category: "unknown", title: "Nope" }),
    ).toBe(false);
  });

  it("converts between legacy QueueItem and PlaylistEntry cleanly", () => {
    const scaleItem: QueueItem = {
      id: "legacy_sc",
      type: "scale",
      root: 2,
      scale: "Dorian",
    };
    const chordItem: QueueItem = {
      id: "legacy_ch",
      type: "chord",
      root: 9,
      quality: "7",
    };
    const songEntry = createPlaylistEntry(odeSong, { id: "song_1" });
    const convertedScale = queueItemToPlaylistEntry(scaleItem);
    const convertedChord = queueItemToPlaylistEntry(chordItem);

    expect(playlistEntryToQueueItem(convertedScale)).toEqual(scaleItem);
    expect(playlistEntryToQueueItem(convertedChord)).toEqual(chordItem);
    expect(playlistEntryToQueueItem(songEntry)).toBeNull();

    const mixed = appendPlaylistEntries(createPlaylistState(), [
      convertedScale,
      songEntry,
      convertedChord,
    ]);
    expect(playlistToLegacyQueue(mixed)).toEqual([scaleItem, chordItem]);
  });
});

describe("playlist persistence and Routine migration", () => {
  it("defaults to an empty playlist at the current playlist version", () => {
    const state = defaultAppState();
    expect(state.playlistVersion).toBe(CURRENT_PLAYLIST_VERSION);
    expect(state.queue).toEqual([]);
    expect(state.playlist).toEqual({
      entries: [],
      activeEntryId: null,
      intentionallyEmpty: false,
    });
  });

  it("migrates legacy Routine items while preserving IDs and order", () => {
    const legacyQueue: QueueItem[] = [
      { id: "q1", type: "scale", root: 0, scale: "Major (Ionian)" },
      { id: "q2", type: "chord", root: 7, quality: "7" },
    ];
    const migrated = migratePersistedPlaylist({
      queue: legacyQueue,
      queueVersion: 1,
      playlistVersion: 0,
    });
    expect(migrated.entries.map((e) => e.id)).toEqual(["q1", "q2"]);
    expect(migrated.activeEntryId).toBe("q1");
    expect(migrated.intentionallyEmpty).toBe(false);
    expect(playlistToLegacyQueue(migrated)).toEqual(legacyQueue);
  });

  it("clears built-in starter queues from queueVersion 0 and keeps empty v1 intentional", () => {
    const starter: QueueItem[] = [
      {
        id: "default_c_major",
        type: "scale",
        root: 0,
        scale: "Major (Ionian)",
      },
    ];
    expect(
      migratePersistedPlaylist({
        queue: starter,
        queueVersion: 0,
        playlistVersion: 0,
      }),
    ).toEqual({
      entries: [],
      activeEntryId: null,
      intentionallyEmpty: false,
    });

    expect(
      migratePersistedPlaylist({
        queue: [],
        queueVersion: 1,
        playlistVersion: 0,
      }),
    ).toEqual({
      entries: [],
      activeEntryId: null,
      intentionallyEmpty: true,
    });
  });

  it("round-trips heterogeneous and intentionally empty playlists via JSON export/import", () => {
    const playlist = appendPlaylistEntries(createPlaylistState(), [
      createPlaylistEntry(odeSong, { id: "s1" }),
      createPlaylistEntry(odeSong, { id: "s2" }),
      createPlaylistEntry(altPicking, { id: "t1" }),
      createPlaylistEntry(chromaticWarmup, { id: "w1" }),
    ]);
    const exported = exportSessionJson(
      {
        ...defaultAppState(),
        playlistVersion: CURRENT_PLAYLIST_VERSION,
        playlist,
      },
      [],
    );
    const imported = parseImportedPlaylistJson(exported);
    expect(imported).toEqual(playlist);

    const emptyExport = exportSessionJson(
      {
        ...defaultAppState(),
        playlistVersion: CURRENT_PLAYLIST_VERSION,
        playlist: clearPlaylist(playlist),
      },
      [],
    );
    expect(parseImportedPlaylistJson(emptyExport)).toEqual({
      entries: [],
      activeEntryId: null,
      intentionallyEmpty: true,
    });
  });

  it("imports legacy Routine JSON exports and rejects malformed payloads", () => {
    const legacyJson = JSON.stringify({
      state: {
        queue: [{ id: "q9", type: "chord", root: 4, quality: "m" }],
      },
    });
    const imported = parseImportedPlaylistJson(legacyJson);
    expect(imported?.entries.length).toBe(1);
    expect(imported?.entries[0]?.id).toBe("q9");
    expect(imported?.entries[0]?.artifact.category).toBe("chord");

    const colliding = JSON.stringify({
      state: {
        playlist: {
          entries: [
            { id: "same", artifact: odeSong },
            { id: "same", artifact: odeSong },
          ],
          activeEntryId: "same",
          intentionallyEmpty: false,
        },
      },
    });
    const deduped = parseImportedPlaylistJson(colliding);
    expect(deduped?.entries.length).toBe(2);
    expect(deduped?.entries[0]?.id).toBe("same");
    expect(deduped?.entries[1]?.id).not.toBe("same");

    expect(parseImportedPlaylistJson("not json")).toBeNull();
    expect(parseImportedPlaylistJson(JSON.stringify({}))).toBeNull();
    expect(
      parseImportedPlaylistJson(
        JSON.stringify({ state: { playlist: { entries: [{ bad: true }] } } }),
      ),
    ).toBeNull();
  });
});

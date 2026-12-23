import { describe, expect, it } from "bun:test";
import {
  type PlaylistArtifact,
  appendPlaylistEntries,
  clearPlaylist,
  createPlaylistEntry,
  createPlaylistState,
  movePlaylistEntry,
  removePlaylistEntry,
  reorderPlaylistEntries,
} from "../src/engine/playlist";
import {
  EMPTY_ACTIVE_PLAYBACK,
  completionMessageForReason,
  createDetachedPlaybackRef,
  createPlaylistPlaybackRef,
  detachPlaybackAfterClear,
  detachPlaybackAfterRemoval,
  getScorablePlaylistEntryId,
  resolvePlaylistEntryPlayable,
  resolveProgressionAfterPass,
  shouldRebuildAfterPlaylistMutation,
} from "../src/engine/playlist-playback";

const ode: PlaylistArtifact = {
  category: "song",
  songId: "ode-to-joy",
  title: "Ode to Joy",
};

const cScale: PlaylistArtifact = {
  category: "scale",
  root: 0,
  scale: "Major (Ionian)",
};

const gChord: PlaylistArtifact = {
  category: "chord",
  root: 7,
  quality: "M",
};

const bluesDrill: PlaylistArtifact = {
  category: "genre",
  drillId: "blues-a-12bar",
  title: "12-Bar Blues",
  items: [
    { type: "chord", root: 9, quality: "7" },
    { type: "scale", root: 9, scale: "Blues" },
  ],
};

describe("playlist playback continuity", () => {
  it("never rebuilds active playback on append, insert, duplicate, reorder, move, or config update", () => {
    const e1 = createPlaylistEntry(cScale, { id: "e1" });
    const active = createPlaylistPlaybackRef(e1);

    for (const mutation of [
      "append",
      "insert",
      "duplicate",
      "reorder",
      "move",
      "update-config",
    ] as const) {
      expect(
        shouldRebuildAfterPlaylistMutation({
          isPlaying: true,
          active,
          mutation,
        }),
      ).toBe(false);
      expect(
        shouldRebuildAfterPlaylistMutation({
          isPlaying: false,
          active,
          mutation,
        }),
      ).toBe(false);
    }
  });

  it("never rebuilds when removing a non-active entry, and defers rebuilding when removing or clearing during playback", () => {
    const e1 = createPlaylistEntry(cScale, { id: "e1" });
    const active = createPlaylistPlaybackRef(e1);

    expect(
      shouldRebuildAfterPlaylistMutation({
        isPlaying: true,
        active,
        mutation: "remove",
        targetEntryId: "e2",
      }),
    ).toBe(false);
    expect(
      shouldRebuildAfterPlaylistMutation({
        isPlaying: false,
        active,
        mutation: "remove",
        targetEntryId: "e2",
      }),
    ).toBe(false);

    // Active removal/clear while playing preserves continuity.
    expect(
      shouldRebuildAfterPlaylistMutation({
        isPlaying: true,
        active,
        mutation: "remove",
        targetEntryId: "e1",
      }),
    ).toBe(false);
    expect(
      shouldRebuildAfterPlaylistMutation({
        isPlaying: true,
        active,
        mutation: "clear",
      }),
    ).toBe(false);

    // Active removal/clear while paused rebuilds immediately.
    expect(
      shouldRebuildAfterPlaylistMutation({
        isPlaying: false,
        active,
        mutation: "remove",
        targetEntryId: "e1",
      }),
    ).toBe(true);
    expect(
      shouldRebuildAfterPlaylistMutation({
        isPlaying: false,
        active,
        mutation: "clear",
      }),
    ).toBe(true);
  });

  it("follows live order after reordering upcoming entries and advances through songs", () => {
    const e1 = createPlaylistEntry(ode, { id: "e1" });
    const e2 = createPlaylistEntry(cScale, { id: "e2" });
    const e3 = createPlaylistEntry(gChord, { id: "e3" });
    let playlist = appendPlaylistEntries(createPlaylistState(), [e1, e2, e3]);
    const active = createPlaylistPlaybackRef(e1);

    // Move e3 ahead of e2 while e1 is playing.
    playlist = movePlaylistEntry(playlist, "e3", -1);
    expect(playlist.entries.map((e) => e.id)).toEqual(["e1", "e3", "e2"]);

    // Progression picks the new next entry (e3), even though e1 is a song.
    expect(resolveProgressionAfterPass(playlist, active, false)).toEqual({
      action: "advance",
      nextEntry: e3,
    });
    expect(resolveProgressionAfterPass(playlist, active, true)).toEqual({
      action: "repeat",
    });

    // Moving active entry to the end makes this pass the final entry.
    playlist = reorderPlaylistEntries(playlist, 0, 2);
    expect(resolveProgressionAfterPass(playlist, active, false)).toEqual({
      action: "finish",
      reason: "completed-final-entry",
    });
  });

  it("advances cleanly to the captured successor if the active entry is removed mid-play", () => {
    const e1 = createPlaylistEntry(cScale, { id: "e1" });
    const e2 = createPlaylistEntry(ode, { id: "e2" });
    const e3 = createPlaylistEntry(gChord, { id: "e3" });
    const before = appendPlaylistEntries(createPlaylistState(), [e1, e2, e3]);
    const active = createPlaylistPlaybackRef(e1);

    const detached = detachPlaybackAfterRemoval(active, before, "e1");
    const after = removePlaylistEntry(before, "e1");

    expect(detached.detached).toBe(true);
    expect(detached.artifact).toEqual(cScale);
    expect(detached.fallbackNextEntryId).toBe("e2");
    expect(getScorablePlaylistEntryId(detached, after)).toBeNull();
    expect(resolveProgressionAfterPass(after, detached, false)).toEqual({
      action: "advance",
      nextEntry: e2,
    });

    // If the captured successor was also removed, finish cleanly instead of jumping back.
    const withoutSuccessor = removePlaylistEntry(after, "e2");
    expect(
      resolveProgressionAfterPass(withoutSuccessor, detached, false),
    ).toEqual({
      action: "finish",
      reason: "detached",
    });
  });

  it("handles clearing during playback without crashing or jumping backward", () => {
    const e1 = createPlaylistEntry(cScale, { id: "e1" });
    const e2 = createPlaylistEntry(gChord, { id: "e2" });
    const before = appendPlaylistEntries(createPlaylistState(), [e1, e2]);
    const active = createPlaylistPlaybackRef(e1);

    expect(getScorablePlaylistEntryId(active, before)).toBe("e1");

    const detached = detachPlaybackAfterClear(active);
    const cleared = clearPlaylist(before);

    expect(detached.detached).toBe(true);
    expect(detached.artifact).toEqual(cScale);
    expect(getScorablePlaylistEntryId(detached, cleared)).toBeNull();
    expect(resolveProgressionAfterPass(cleared, detached, false)).toEqual({
      action: "finish",
      reason: "cleared",
    });
    expect(completionMessageForReason("cleared")).toBe(
      "Playlist cleared · playback ended",
    );
  });

  it("keeps scoring tied to the executing entry ID and excludes songs and detached previews", () => {
    const s1 = createPlaylistEntry(ode, { id: "s1" });
    const sc1 = createPlaylistEntry(cScale, { id: "sc1" });
    const playlist = appendPlaylistEntries(createPlaylistState(), [s1, sc1]);

    expect(
      getScorablePlaylistEntryId(createPlaylistPlaybackRef(s1), playlist),
    ).toBeNull();
    expect(
      getScorablePlaylistEntryId(createPlaylistPlaybackRef(sc1), playlist),
    ).toBe("sc1");
    expect(
      getScorablePlaylistEntryId(
        createDetachedPlaybackRef("catalog"),
        playlist,
      ),
    ).toBeNull();
    expect(
      getScorablePlaylistEntryId(EMPTY_ACTIVE_PLAYBACK, playlist),
    ).toBeNull();

    expect(
      resolveProgressionAfterPass(
        playlist,
        createDetachedPlaybackRef("catalog", ode),
        false,
      ),
    ).toEqual({ action: "finish", reason: "non-playlist" });
  });

  it("resolves heterogeneous playlist entries into playable songs or queue items", () => {
    const songEntry = createPlaylistEntry(
      { ...ode, pattern: "One downstroke" },
      { id: "s1" },
    );
    expect(resolvePlaylistEntryPlayable(songEntry)).toEqual({
      kind: "song",
      songId: "ode-to-joy",
      pattern: "One downstroke",
    });

    const scaleEntry = createPlaylistEntry(cScale, { id: "sc1" });
    expect(resolvePlaylistEntryPlayable(scaleEntry)).toEqual({
      kind: "queue",
      items: [{ id: "sc1", type: "scale", root: 0, scale: "Major (Ionian)" }],
    });

    const drillEntry = createPlaylistEntry(bluesDrill, { id: "d1" });
    expect(resolvePlaylistEntryPlayable(drillEntry)).toEqual({
      kind: "queue",
      items: [
        { id: "d1_0", type: "chord", root: 9, quality: "7" },
        { id: "d1_1", type: "scale", root: 9, scale: "Blues" },
      ],
    });

    const placeholder = createPlaylistEntry(
      { category: "warmup", drillId: "empty-warmup", title: "Warm-up" },
      { id: "w1" },
    );
    expect(resolvePlaylistEntryPlayable(placeholder)).toEqual({
      kind: "missing",
      reason: "Warm-up is not playable yet",
    });
  });

  it("keeps duplicate artifacts unambiguous during progression and removal", () => {
    const first = createPlaylistEntry(cScale, { id: "dup_1" });
    const second = createPlaylistEntry(cScale, { id: "dup_2" });
    const playlist = appendPlaylistEntries(createPlaylistState(), [
      first,
      second,
    ]);
    const active = createPlaylistPlaybackRef(first);

    // Removing the second copy does not affect the first executing copy.
    const afterRemove = removePlaylistEntry(playlist, "dup_2");
    expect(
      shouldRebuildAfterPlaylistMutation({
        isPlaying: true,
        active,
        mutation: "remove",
        targetEntryId: "dup_2",
      }),
    ).toBe(false);
    expect(getScorablePlaylistEntryId(active, afterRemove)).toBe("dup_1");
    expect(resolveProgressionAfterPass(afterRemove, active, false)).toEqual({
      action: "finish",
      reason: "completed-final-entry",
    });
  });
});

import {
  type PlaylistArtifact,
  type PlaylistEntry,
  type PlaylistState,
  getActivePlaylistIndex,
  playlistEntryToQueueItem,
} from "./playlist";
import type { QueueItem } from "./types";

export type ActivePlaybackSource = "playlist" | "catalog" | "preview" | "none";

/**
 * Snapshot of the currently executing exercise, intentionally decoupled from
 * live edits to PlaylistState so queue mutations never corrupt playback,
 * input recognition, or pass scoring.
 */
export interface ActivePlaybackRef {
  readonly entryId: string | null;
  readonly artifact: PlaylistArtifact | null;
  readonly source: ActivePlaybackSource;
  /** True when the entry was removed or cleared while playback was active. */
  readonly detached: boolean;
  /** Entry that followed this one at the moment it was removed mid-play. */
  readonly fallbackNextEntryId: string | null;
}

export const EMPTY_ACTIVE_PLAYBACK: ActivePlaybackRef = {
  entryId: null,
  artifact: null,
  source: "none",
  detached: false,
  fallbackNextEntryId: null,
};

export function createPlaylistPlaybackRef(
  entry: PlaylistEntry,
): ActivePlaybackRef {
  return {
    entryId: entry.id,
    artifact: entry.artifact,
    source: "playlist",
    detached: false,
    fallbackNextEntryId: null,
  };
}

export function createDetachedPlaybackRef(
  source: "catalog" | "preview",
  artifact: PlaylistArtifact | null = null,
): ActivePlaybackRef {
  return {
    entryId: null,
    artifact,
    source,
    detached: false,
    fallbackNextEntryId: null,
  };
}

/**
 * Detaches an executing playlist playback ref when its entry is removed or
 * when the playlist is cleared during playback, preserving its snapshot and
 * recording which entry should follow after the current pass finishes.
 */
export function detachPlaybackAfterRemoval(
  active: ActivePlaybackRef,
  playlistBefore: PlaylistState,
  removedEntryId: string,
): ActivePlaybackRef {
  if (active.source !== "playlist" || active.entryId !== removedEntryId) {
    return active;
  }
  const index = playlistBefore.entries.findIndex(
    (entry) => entry.id === removedEntryId,
  );
  const nextEntry =
    index >= 0 ? (playlistBefore.entries[index + 1] ?? null) : null;
  return {
    ...active,
    detached: true,
    fallbackNextEntryId: nextEntry?.id ?? null,
  };
}

/** Detaches active playback when the entire playlist is cleared mid-play. */
export function detachPlaybackAfterClear(
  active: ActivePlaybackRef,
): ActivePlaybackRef {
  if (active.source !== "playlist" || !active.entryId) {
    return active;
  }
  return {
    ...active,
    detached: true,
    fallbackNextEntryId: null,
  };
}

/**
 * Pure check for whether a playlist mutation must rebuild the active pass.
 * Non-active edits, appends, inserts, duplicates, reorders, and clearing while
 * actively playing NEVER interrupt or rebuild the executing pass.
 */
export function shouldRebuildAfterPlaylistMutation(options: {
  readonly isPlaying: boolean;
  readonly active: ActivePlaybackRef;
  readonly mutation:
    | "append"
    | "insert"
    | "duplicate"
    | "reorder"
    | "move"
    | "remove"
    | "clear"
    | "update-config";
  readonly targetEntryId?: string;
}): boolean {
  const { isPlaying, active, mutation, targetEntryId } = options;
  if (active.source !== "playlist") return false;
  if (
    mutation === "append" ||
    mutation === "insert" ||
    mutation === "duplicate" ||
    mutation === "reorder" ||
    mutation === "move" ||
    mutation === "update-config"
  ) {
    return false;
  }
  if (mutation === "clear") {
    return !isPlaying;
  }
  // mutation === "remove"
  if (!targetEntryId || active.entryId !== targetEntryId) return false;
  return !isPlaying;
}

export type ProgressionDecision =
  | { readonly action: "repeat" }
  | { readonly action: "advance"; readonly nextEntry: PlaylistEntry }
  | {
      readonly action: "finish";
      readonly reason:
        | "completed-final-entry"
        | "cleared"
        | "detached"
        | "empty"
        | "non-playlist";
    };

/**
 * Resolves what should happen when the current pass completes.
 * Uses the active entry's live position in the playlist so mid-play reorders
 * are respected while detached/cleared runs finish cleanly without errors.
 */
export function resolveProgressionAfterPass(
  playlist: PlaylistState,
  active: ActivePlaybackRef,
  loopEnabled: boolean,
): ProgressionDecision {
  if (loopEnabled) {
    return { action: "repeat" };
  }
  if (active.source !== "playlist" || !active.entryId) {
    return { action: "finish", reason: "non-playlist" };
  }
  if (playlist.entries.length === 0) {
    return {
      action: "finish",
      reason:
        active.detached || playlist.intentionallyEmpty ? "cleared" : "empty",
    };
  }

  const liveIndex = playlist.entries.findIndex(
    (entry) => entry.id === active.entryId,
  );
  if (liveIndex >= 0) {
    const nextEntry = playlist.entries[liveIndex + 1];
    if (nextEntry) {
      return { action: "advance", nextEntry };
    }
    return { action: "finish", reason: "completed-final-entry" };
  }

  // The active entry was removed mid-play; honor the captured successor first.
  if (active.fallbackNextEntryId) {
    const fallback = playlist.entries.find(
      (entry) => entry.id === active.fallbackNextEntryId,
    );
    if (fallback) {
      return { action: "advance", nextEntry: fallback };
    }
  }

  // Otherwise finish cleanly instead of unexpectedly jumping backward.
  if (active.detached) {
    return { action: "finish", reason: "detached" };
  }

  const activeIndex = getActivePlaylistIndex(playlist);
  const current = activeIndex >= 0 ? playlist.entries[activeIndex] : undefined;
  return current
    ? { action: "advance", nextEntry: current }
    : { action: "finish", reason: "empty" };
}

export type ResolvedPlaylistPlayable =
  | {
      readonly kind: "song";
      readonly songId: string;
      readonly pattern?: string;
    }
  | { readonly kind: "queue"; readonly items: readonly QueueItem[] }
  | { readonly kind: "missing"; readonly reason: string };

/**
 * Resolves a heterogeneous PlaylistEntry into a playable song reference or
 * sequence of QueueItems suitable for `buildPassFromQueue`.
 */
export function resolvePlaylistEntryPlayable(
  entry: PlaylistEntry,
): ResolvedPlaylistPlayable {
  const { artifact } = entry;
  if (artifact.category === "song") {
    return {
      kind: "song",
      songId: artifact.songId,
      ...(artifact.pattern ? { pattern: artifact.pattern } : {}),
    };
  }
  if (artifact.category === "scale" || artifact.category === "chord") {
    const item = playlistEntryToQueueItem(entry);
    return item
      ? { kind: "queue", items: [item] }
      : { kind: "missing", reason: "Unable to build exercise" };
  }
  if (artifact.items && artifact.items.length > 0) {
    return {
      kind: "queue",
      items: artifact.items.map((draft, index) => ({
        ...draft,
        id: `${entry.id}_${index}`,
      })),
    };
  }
  return {
    kind: "missing",
    reason: `${artifact.title} is not playable yet`,
  };
}

/**
 * Returns the scoring key for SRS/bestScores only when the completed pass
 * belongs to a live, non-detached playlist scale/chord entry.
 */
export function getScorablePlaylistEntryId(
  active: ActivePlaybackRef,
  playlist: PlaylistState,
  resultsEntryId: string | null = active.entryId,
): string | null {
  if (active.entryId !== resultsEntryId) return null;
  if (active.source !== "playlist" || !active.entryId || active.detached) {
    return null;
  }
  if (active.artifact?.category === "song") return null;
  if (!playlist.entries.some((entry) => entry.id === active.entryId)) {
    return null;
  }
  return active.entryId;
}

/**
 * Resolves the next or previous heterogeneous playlist entry index relative
 * to the currently executing entry, falling back to the selected index.
 */
export function getAdjacentPlaylistEntryIndex(
  playlist: PlaylistState,
  active: ActivePlaybackRef,
  direction: -1 | 1,
): number | null {
  if (playlist.entries.length === 0) return null;
  const liveActiveIndex =
    active.source === "playlist" && active.entryId
      ? playlist.entries.findIndex((entry) => entry.id === active.entryId)
      : -1;
  const currentIndex =
    liveActiveIndex >= 0 ? liveActiveIndex : getActivePlaylistIndex(playlist);
  if (currentIndex < 0) return null;
  const targetIndex = currentIndex + direction;
  if (targetIndex < 0 || targetIndex >= playlist.entries.length) return null;
  return targetIndex;
}

/**
 * Manual Playlist selection preserves the caller's play/pause state: resume
 * only when playback was already active and the target entry loaded cleanly.
 */
export function shouldPreservePlaybackOnManualSelection(
  wasPlaying: boolean,
  loaded: boolean,
): boolean {
  return wasPlaying && loaded;
}

/**
 * Returns whether editing browsing/builder controls may replace the active
 * stage material directly (false in Practice Lab while playing or queued).
 */
export function shouldReplaceStageOnBrowse(
  lab: boolean,
  isPlaying: boolean,
  hasPlaylistEntries: boolean,
): boolean {
  if (!lab) return false;
  return !isPlaying && !hasPlaylistEntries;
}

/** Formats the completion notice when playback finishes without looping. */
export function completionMessageForReason(
  reason: Extract<ProgressionDecision, { action: "finish" }>["reason"],
): string {
  switch (reason) {
    case "completed-final-entry":
      return "Playlist complete";
    case "cleared":
      return "Playlist cleared · playback ended";
    case "detached":
      return "Current exercise removed · playback ended";
    default:
      return "Pass complete";
  }
}

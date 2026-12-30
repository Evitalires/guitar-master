import {
  type GridName,
  isChordPattern,
  isScalePattern,
} from "./rhythm-presets";
import { CHORD_TYPES, ROOT_NAMES, SCALE_FORMULAS } from "./theory";
import type {
  ChordQualityId,
  QueueItem,
  QueueItemDraft,
  ScaffoldingStage,
  ScaleName,
} from "./types";

export type PlaylistCategory =
  | "song"
  | "scale"
  | "chord"
  | "technique"
  | "rhythm"
  | "genre"
  | "ear"
  | "warmup";

export const PLAYLIST_CATEGORIES: readonly PlaylistCategory[] = [
  "song",
  "scale",
  "chord",
  "technique",
  "rhythm",
  "genre",
  "ear",
  "warmup",
];

/** Optional per-entry playback configuration overrides. */
export interface PlaylistArtifactPlaybackConfig {
  readonly bpm?: number;
  readonly speed?: number;
  readonly loop?: boolean;
}

export interface SongArtifact {
  readonly category: "song";
  readonly songId: string;
  readonly title: string;
  readonly subtitle?: string;
  readonly pattern?: string;
  readonly config?: PlaylistArtifactPlaybackConfig;
}

export interface ScaleArtifact {
  readonly category: "scale";
  readonly root: number; // 0..11
  readonly scale: ScaleName;
  readonly pattern?: GridName;
  readonly title?: string;
  readonly subtitle?: string;
  readonly stage?: ScaffoldingStage;
  readonly config?: PlaylistArtifactPlaybackConfig;
}

export interface ChordArtifact {
  readonly category: "chord";
  readonly root: number; // 0..11
  readonly quality: ChordQualityId;
  readonly pattern?: GridName;
  readonly title?: string;
  readonly subtitle?: string;
  readonly config?: PlaylistArtifactPlaybackConfig;
}

export type CatalogDrillCategory =
  | "technique"
  | "rhythm"
  | "genre"
  | "ear"
  | "warmup";

export interface CatalogDrillArtifact {
  readonly category: CatalogDrillCategory;
  readonly drillId: string;
  readonly title: string;
  readonly subtitle?: string;
  readonly items?: readonly QueueItemDraft[];
  readonly config?: PlaylistArtifactPlaybackConfig;
}

export type PlaylistArtifact =
  | SongArtifact
  | ScaleArtifact
  | ChordArtifact
  | CatalogDrillArtifact;

/** One playlist entry with a stable, unique identity (duplicates allowed). */
export interface PlaylistEntry {
  readonly id: string;
  readonly artifact: PlaylistArtifact;
}

/**
 * Unified playlist state.
 * `intentionallyEmpty` distinguishes a playlist emptied by the user (or an
 * explicitly empty saved playlist) from a fresh untouched default state.
 * Neither state auto-populates built-in starter exercises.
 */
export interface PlaylistState {
  readonly entries: readonly PlaylistEntry[];
  readonly activeEntryId: string | null;
  readonly intentionallyEmpty: boolean;
}

export interface CreatePlaylistEntryOptions {
  readonly id?: string;
  readonly idGenerator?: (category: PlaylistCategory) => string;
}

let entrySequence = 0;

/** Generates a unique playlist entry ID suitable for duplicate artifacts. */
export function createPlaylistEntryId(
  category: PlaylistCategory,
  now = Date.now(),
): string {
  entrySequence += 1;
  return `pl_${category}_${now.toString(36)}_${entrySequence.toString(36)}`;
}

function clonePlaybackConfig(
  config: PlaylistArtifactPlaybackConfig | undefined,
): PlaylistArtifactPlaybackConfig | undefined {
  if (!config) return undefined;
  const next: { bpm?: number; speed?: number; loop?: boolean } = {};
  if (config.bpm !== undefined) next.bpm = config.bpm;
  if (config.speed !== undefined) next.speed = config.speed;
  if (config.loop !== undefined) next.loop = config.loop;
  return Object.keys(next).length > 0 ? next : undefined;
}

function cloneArtifact(artifact: PlaylistArtifact): PlaylistArtifact {
  const config = clonePlaybackConfig(artifact.config);
  switch (artifact.category) {
    case "song":
      return {
        ...artifact,
        ...(config ? { config } : {}),
      };
    case "scale":
      return {
        ...artifact,
        ...(config ? { config } : {}),
      };
    case "chord":
      return {
        ...artifact,
        ...(config ? { config } : {}),
      };
    default:
      return {
        ...artifact,
        ...(artifact.items
          ? { items: artifact.items.map((item) => ({ ...item })) }
          : {}),
        ...(config ? { config } : {}),
      };
  }
}

/** Creates a playlist entry with a stable, unique ID and cloned artifact. */
export function createPlaylistEntry(
  artifact: PlaylistArtifact,
  options: CreatePlaylistEntryOptions = {},
): PlaylistEntry {
  const trimmedId = options.id?.trim();
  const id =
    trimmedId && trimmedId.length > 0
      ? trimmedId
      : options.idGenerator
        ? options.idGenerator(artifact.category)
        : createPlaylistEntryId(artifact.category);
  return {
    id,
    artifact: cloneArtifact(artifact),
  };
}

/** Returns a fresh empty playlist state (never seeds starter items). */
export function createPlaylistState(
  entries: readonly PlaylistEntry[] = [],
  options: {
    readonly activeEntryId?: string | null;
    readonly intentionallyEmpty?: boolean;
  } = {},
): PlaylistState {
  if (entries.length === 0) {
    return {
      entries: [],
      activeEntryId: null,
      intentionallyEmpty: options.intentionallyEmpty ?? false,
    };
  }
  const copied = entries.map((entry) => ({
    id: entry.id,
    artifact: cloneArtifact(entry.artifact),
  }));
  const requested = options.activeEntryId;
  const activeEntryId =
    requested && copied.some((entry) => entry.id === requested)
      ? requested
      : (copied[0]?.id ?? null);
  return {
    entries: copied,
    activeEntryId,
    intentionallyEmpty: false,
  };
}

/**
 * Ensures unique entry IDs (while preserving duplicate artifacts) and repairs
 * dangling activeEntryId references.
 */
export function normalizePlaylistState(
  candidate: Partial<PlaylistState> | null | undefined,
  options: {
    readonly fallbackIntentionallyEmpty?: boolean;
    readonly idGenerator?: (category: PlaylistCategory) => string;
  } = {},
): PlaylistState {
  if (!candidate || !Array.isArray(candidate.entries)) {
    return createPlaylistState([], {
      intentionallyEmpty: options.fallbackIntentionallyEmpty ?? false,
    });
  }

  const seenIds = new Set<string>();
  const entries: PlaylistEntry[] = [];
  for (const raw of candidate.entries) {
    if (!isValidPlaylistEntry(raw)) continue;
    let id = raw.id;
    if (seenIds.has(id)) {
      do {
        id = options.idGenerator
          ? options.idGenerator(raw.artifact.category)
          : createPlaylistEntryId(raw.artifact.category);
      } while (seenIds.has(id));
    }
    seenIds.add(id);
    entries.push({
      id,
      artifact: cloneArtifact(raw.artifact),
    });
  }

  if (entries.length === 0) {
    return {
      entries: [],
      activeEntryId: null,
      intentionallyEmpty:
        candidate.entries.length === 0
          ? (candidate.intentionallyEmpty ??
            options.fallbackIntentionallyEmpty ??
            false)
          : (options.fallbackIntentionallyEmpty ?? false),
    };
  }

  const requestedActive =
    typeof candidate.activeEntryId === "string"
      ? candidate.activeEntryId
      : null;
  const activeEntryId =
    requestedActive && entries.some((entry) => entry.id === requestedActive)
      ? requestedActive
      : (entries[0]?.id ?? null);

  return {
    entries,
    activeEntryId,
    intentionallyEmpty: false,
  };
}

/** Appends entries while preserving the currently active entry ID. */
export function appendPlaylistEntries(
  state: PlaylistState,
  additions: readonly PlaylistEntry[],
): PlaylistState {
  if (additions.length === 0) return state;
  const existingIds = new Set(state.entries.map((entry) => entry.id));
  const normalizedAdditions: PlaylistEntry[] = [];
  for (const entry of additions) {
    let id = entry.id.trim();
    if (!id || existingIds.has(id)) {
      do {
        id = createPlaylistEntryId(entry.artifact.category);
      } while (existingIds.has(id));
    }
    existingIds.add(id);
    normalizedAdditions.push({
      id,
      artifact: cloneArtifact(entry.artifact),
    });
  }
  const entries = [...state.entries, ...normalizedAdditions];
  const activeEntryId =
    state.activeEntryId &&
    state.entries.some((entry) => entry.id === state.activeEntryId)
      ? state.activeEntryId
      : (entries[0]?.id ?? null);
  return {
    entries,
    activeEntryId,
    intentionallyEmpty: false,
  };
}

/** Inserts an entry at a clamped index while preserving activeEntryId. */
export function insertPlaylistEntry(
  state: PlaylistState,
  entry: PlaylistEntry,
  index: number,
): PlaylistState {
  const existingIds = new Set(state.entries.map((item) => item.id));
  let id = entry.id.trim();
  if (!id || existingIds.has(id)) {
    do {
      id = createPlaylistEntryId(entry.artifact.category);
    } while (existingIds.has(id));
  }
  const cloned: PlaylistEntry = {
    id,
    artifact: cloneArtifact(entry.artifact),
  };
  const clamped = Math.max(0, Math.min(state.entries.length, index));
  const entries = [
    ...state.entries.slice(0, clamped),
    cloned,
    ...state.entries.slice(clamped),
  ];
  const activeEntryId =
    state.activeEntryId &&
    state.entries.some((item) => item.id === state.activeEntryId)
      ? state.activeEntryId
      : (entries[0]?.id ?? null);
  return {
    entries,
    activeEntryId,
    intentionallyEmpty: false,
  };
}

/** Duplicates an entry immediately after itself with a new unique ID. */
export function duplicatePlaylistEntry(
  state: PlaylistState,
  entryId: string,
  options: CreatePlaylistEntryOptions = {},
): PlaylistState {
  const index = state.entries.findIndex((entry) => entry.id === entryId);
  if (index < 0) return state;
  const source = state.entries[index];
  if (!source) return state;
  const copy = createPlaylistEntry(source.artifact, options);
  return insertPlaylistEntry(state, copy, index + 1);
}

/** Selects the active entry by stable ID. */
export function selectPlaylistEntry(
  state: PlaylistState,
  entryId: string,
): PlaylistState {
  if (state.activeEntryId === entryId) return state;
  if (!state.entries.some((entry) => entry.id === entryId)) return state;
  return {
    ...state,
    activeEntryId: entryId,
  };
}

/**
 * Removes an entry by stable ID.
 * Preserves activeEntryId when removing another entry; advances safely when
 * removing the active entry; sets intentionallyEmpty when removing the last one.
 */
export function removePlaylistEntry(
  state: PlaylistState,
  entryId: string,
): PlaylistState {
  const index = state.entries.findIndex((entry) => entry.id === entryId);
  if (index < 0) return state;
  const entries = state.entries.filter((entry) => entry.id !== entryId);
  if (entries.length === 0) {
    return {
      entries: [],
      activeEntryId: null,
      intentionallyEmpty: true,
    };
  }
  const activeEntryId =
    state.activeEntryId === entryId
      ? (entries[Math.min(index, entries.length - 1)]?.id ?? null)
      : state.activeEntryId;
  return {
    entries,
    activeEntryId,
    intentionallyEmpty: false,
  };
}

/** Reorders entries by index (for drag-and-drop) while preserving activeEntryId. */
export function reorderPlaylistEntries(
  state: PlaylistState,
  fromIndex: number,
  toIndex: number,
): PlaylistState {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= state.entries.length ||
    toIndex >= state.entries.length ||
    fromIndex === toIndex
  ) {
    return state;
  }
  const entries = [...state.entries];
  const [moved] = entries.splice(fromIndex, 1);
  if (!moved) return state;
  entries.splice(toIndex, 0, moved);
  return {
    ...state,
    entries,
  };
}

/** Moves an entry one slot earlier or later while preserving activeEntryId. */
export function movePlaylistEntry(
  state: PlaylistState,
  entryId: string,
  direction: -1 | 1,
): PlaylistState {
  const index = state.entries.findIndex((entry) => entry.id === entryId);
  if (index < 0) return state;
  return reorderPlaylistEntries(state, index, index + direction);
}

/** Updates optional playback config overrides for one entry by stable ID. */
export function updatePlaylistEntryConfig(
  state: PlaylistState,
  entryId: string,
  config: PlaylistArtifactPlaybackConfig | undefined,
): PlaylistState {
  const index = state.entries.findIndex((entry) => entry.id === entryId);
  if (index < 0) return state;
  const target = state.entries[index];
  if (!target) return state;
  const clonedConfig = clonePlaybackConfig(config);
  const { config: _previous, ...artifactBase } = target.artifact;
  const nextArtifact = (
    clonedConfig ? { ...artifactBase, config: clonedConfig } : artifactBase
  ) as PlaylistArtifact;
  const entries = [...state.entries];
  entries[index] = {
    ...target,
    artifact: nextArtifact,
  };
  return {
    ...state,
    entries,
  };
}

/** Clears the playlist and records that emptiness was intentional. */
export function clearPlaylist(state: PlaylistState): PlaylistState {
  if (state.entries.length === 0 && state.intentionallyEmpty) return state;
  return {
    entries: [],
    activeEntryId: null,
    intentionallyEmpty: true,
  };
}

/** Replaces the entire playlist state (e.g., on JSON import). */
export function replacePlaylistEntries(
  entries: readonly PlaylistEntry[],
  options: {
    readonly activeEntryId?: string | null;
    readonly intentionallyEmpty?: boolean;
  } = {},
): PlaylistState {
  return normalizePlaylistState(
    {
      entries,
      activeEntryId: options.activeEntryId ?? null,
      intentionallyEmpty: options.intentionallyEmpty ?? false,
    },
    { fallbackIntentionallyEmpty: options.intentionallyEmpty ?? false },
  );
}

/** Preserves user edits made before asynchronous hydration completes. */
export function resolvePlaylistAfterHydration(
  restored: PlaylistState,
  current: PlaylistState,
  hasPendingEdits: boolean,
): PlaylistState {
  return hasPendingEdits ? current : normalizePlaylistState(restored);
}

export function getActivePlaylistIndex(state: PlaylistState): number {
  if (state.entries.length === 0) return -1;
  if (!state.activeEntryId) return 0;
  const found = state.entries.findIndex(
    (entry) => entry.id === state.activeEntryId,
  );
  return found >= 0 ? found : 0;
}

export function getActivePlaylistEntry(
  state: PlaylistState,
): PlaylistEntry | undefined {
  const index = getActivePlaylistIndex(state);
  return index >= 0 ? state.entries[index] : undefined;
}

export function getUpcomingPlaylistEntries(
  state: PlaylistState,
  limit?: number,
): PlaylistEntry[] {
  const activeIndex = getActivePlaylistIndex(state);
  if (activeIndex < 0) return [];
  const start = activeIndex + 1;
  if (limit === undefined) return state.entries.slice(start);
  return state.entries.slice(start, start + Math.max(0, limit));
}

export function getPlaylistCount(state: PlaylistState): number {
  return state.entries.length;
}

export function isPlaylistEmpty(state: PlaylistState): boolean {
  return state.entries.length === 0;
}

/** Human-readable title for any playlist entry. */
export function playlistEntryTitle(entry: PlaylistEntry): string {
  const { artifact } = entry;
  if (artifact.title && artifact.title.trim().length > 0) {
    return artifact.title;
  }
  const root =
    ROOT_NAMES[
      artifact.category === "scale" || artifact.category === "chord"
        ? artifact.root
        : 0
    ] ?? "C";
  if (artifact.category === "scale") {
    return `${root} ${artifact.scale}`;
  }
  if (artifact.category === "chord") {
    return `${root} ${CHORD_TYPES[artifact.quality].name}`;
  }
  return artifact.title;
}

/** Canonical artifact key ignoring entry ID (useful for duplicate checks). */
export function playlistEntryArtifactKey(artifact: PlaylistArtifact): string {
  switch (artifact.category) {
    case "song":
      return `song:${artifact.songId}:${artifact.pattern ?? ""}`;
    case "scale":
      return `scale:${artifact.root}:${artifact.scale}:${artifact.stage ?? ""}${artifact.pattern ? `:${artifact.pattern}` : ""}`;
    case "chord":
      return `chord:${artifact.root}:${artifact.quality}${artifact.pattern ? `:${artifact.pattern}` : ""}`;
    default:
      return `${artifact.category}:${artifact.drillId}`;
  }
}

/** Converts a legacy Routine QueueItem into a PlaylistEntry preserving its ID. */
export function queueItemToPlaylistEntry(item: QueueItem): PlaylistEntry {
  if (item.type === "scale") {
    return {
      id: item.id,
      artifact: {
        category: "scale",
        root: item.root,
        scale: item.scale,
        ...(item.pattern ? { pattern: item.pattern } : {}),
      },
    };
  }
  return {
    id: item.id,
    artifact: {
      category: "chord",
      root: item.root,
      quality: item.quality,
      ...(item.pattern ? { pattern: item.pattern } : {}),
    },
  };
}

/** Converts a scale/chord PlaylistEntry back to legacy QueueItem; null otherwise. */
export function playlistEntryToQueueItem(
  entry: PlaylistEntry,
): QueueItem | null {
  const { artifact } = entry;
  if (artifact.category === "scale") {
    return {
      id: entry.id,
      type: "scale",
      root: artifact.root,
      scale: artifact.scale,
      ...(artifact.pattern ? { pattern: artifact.pattern } : {}),
    };
  }
  if (artifact.category === "chord") {
    return {
      id: entry.id,
      type: "chord",
      root: artifact.root,
      quality: artifact.quality,
      ...(artifact.pattern ? { pattern: artifact.pattern } : {}),
    };
  }
  return null;
}

/** Projects scale/chord entries back into the legacy QueueItem array. */
export function playlistToLegacyQueue(state: PlaylistState): QueueItem[] {
  const items: QueueItem[] = [];
  for (const entry of state.entries) {
    const legacy = playlistEntryToQueueItem(entry);
    if (legacy) items.push(legacy);
  }
  return items;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isValidRoot(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value < 12
  );
}

function isValidPlaybackConfig(
  value: unknown,
): value is PlaylistArtifactPlaybackConfig {
  if (value === undefined) return true;
  if (typeof value !== "object" || value === null) return false;
  const obj = value as Record<string, unknown>;
  if (
    obj.bpm !== undefined &&
    (typeof obj.bpm !== "number" || !Number.isFinite(obj.bpm) || obj.bpm <= 0)
  ) {
    return false;
  }
  if (
    obj.speed !== undefined &&
    (typeof obj.speed !== "number" ||
      !Number.isFinite(obj.speed) ||
      obj.speed <= 0)
  ) {
    return false;
  }
  if (obj.loop !== undefined && typeof obj.loop !== "boolean") {
    return false;
  }
  return true;
}

function isValidQueueItemDraft(value: unknown): value is QueueItemDraft {
  if (typeof value !== "object" || value === null) return false;
  const obj = value as Record<string, unknown>;
  if (!isValidRoot(obj.root)) return false;
  if (obj.type === "scale") {
    return (
      (obj.pattern === undefined || isScalePattern(obj.pattern)) &&
      typeof obj.scale === "string" &&
      Object.hasOwn(SCALE_FORMULAS, obj.scale)
    );
  }
  if (obj.type === "chord") {
    return (
      (obj.pattern === undefined || isChordPattern(obj.pattern)) &&
      typeof obj.quality === "string" &&
      Object.hasOwn(CHORD_TYPES, obj.quality)
    );
  }
  return false;
}

export function isValidPlaylistCategory(
  value: unknown,
): value is PlaylistCategory {
  return (
    typeof value === "string" &&
    (PLAYLIST_CATEGORIES as readonly string[]).includes(value)
  );
}

export function isValidPlaylistArtifact(
  value: unknown,
): value is PlaylistArtifact {
  if (typeof value !== "object" || value === null) return false;
  const obj = value as Record<string, unknown>;
  if (!isValidPlaylistCategory(obj.category)) return false;
  if (!isValidPlaybackConfig(obj.config)) return false;
  if (obj.subtitle !== undefined && typeof obj.subtitle !== "string") {
    return false;
  }
  switch (obj.category) {
    case "song":
      return (
        isNonEmptyString(obj.songId) &&
        isNonEmptyString(obj.title) &&
        (obj.pattern === undefined || typeof obj.pattern === "string")
      );
    case "scale":
      return (
        isValidRoot(obj.root) &&
        (obj.pattern === undefined || isScalePattern(obj.pattern)) &&
        typeof obj.scale === "string" &&
        Object.hasOwn(SCALE_FORMULAS, obj.scale) &&
        (obj.title === undefined || typeof obj.title === "string") &&
        (obj.stage === undefined ||
          obj.stage === 1 ||
          obj.stage === 2 ||
          obj.stage === 3)
      );
    case "chord":
      return (
        isValidRoot(obj.root) &&
        (obj.pattern === undefined || isChordPattern(obj.pattern)) &&
        typeof obj.quality === "string" &&
        Object.hasOwn(CHORD_TYPES, obj.quality) &&
        (obj.title === undefined || typeof obj.title === "string")
      );
    default:
      return (
        isNonEmptyString(obj.drillId) &&
        isNonEmptyString(obj.title) &&
        (obj.items === undefined ||
          (Array.isArray(obj.items) && obj.items.every(isValidQueueItemDraft)))
      );
  }
}

export function isValidPlaylistEntry(value: unknown): value is PlaylistEntry {
  if (typeof value !== "object" || value === null) return false;
  const obj = value as Record<string, unknown>;
  return isNonEmptyString(obj.id) && isValidPlaylistArtifact(obj.artifact);
}

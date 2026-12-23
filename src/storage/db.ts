import { type DBSchema, type IDBPDatabase, openDB } from "idb";
import {
  type PlaylistEntry,
  type PlaylistState,
  createPlaylistState,
  isValidPlaylistEntry,
  normalizePlaylistState,
  queueItemToPlaylistEntry,
} from "../engine/playlist";
import { CHORD_TYPES, SCALE_FORMULAS } from "../engine/theory";
import type { Exercise, QueueItem, SrsCardState } from "../engine/types";

export interface PersistedAppState {
  readonly id: "main";
  readonly queueVersion: number;
  readonly playlistVersion?: number;
  readonly bestScores: Record<string, number>;
  readonly speed: number;
  readonly micThreshold: number;
  readonly studyGoal?: "foundation" | "developing" | "mastery";
  readonly studyDetail?: "detailed" | "brief" | "marks" | "off";
  readonly theme: "dark" | "light";
  readonly queue: QueueItem[];
  readonly playlist?: PlaylistState;
}

interface GuitarMasterDbSchema extends DBSchema {
  appState: {
    key: string;
    value: PersistedAppState;
  };
  srsCards: {
    key: string;
    value: SrsCardState;
  };
  customExercises: {
    key: string;
    value: Exercise;
  };
}

const DB_NAME = "guitar-master-db";
const DB_VERSION = 1;
const FALLBACK_STORAGE_KEY = "guitar-master-v1";
export const CURRENT_QUEUE_VERSION = 1;
export const CURRENT_PLAYLIST_VERSION = 2;

let dbPromise: Promise<IDBPDatabase<GuitarMasterDbSchema>> | null = null;

function getDb(): Promise<IDBPDatabase<GuitarMasterDbSchema>> | null {
  if (typeof indexedDB === "undefined") {
    return null;
  }
  if (!dbPromise) {
    dbPromise = openDB<GuitarMasterDbSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("appState")) {
          db.createObjectStore("appState", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("srsCards")) {
          db.createObjectStore("srsCards", { keyPath: "itemId" });
        }
        if (!db.objectStoreNames.contains("customExercises")) {
          db.createObjectStore("customExercises", { keyPath: "id" });
        }
      },
    });
  }
  return dbPromise;
}

export function defaultAppState(): PersistedAppState {
  return {
    id: "main",
    queueVersion: CURRENT_QUEUE_VERSION,
    playlistVersion: CURRENT_PLAYLIST_VERSION,
    bestScores: {},
    speed: 100,
    micThreshold: 0.015,
    theme: "dark",
    queue: [],
    playlist: createPlaylistState(),
  };
}

const legacyStarterQueue: readonly QueueItem[] = [
  { id: "default_c_major", type: "scale", root: 0, scale: "Major (Ionian)" },
  { id: "starter_g_mixolydian", type: "scale", root: 7, scale: "Mixolydian" },
  { id: "starter_d_dorian", type: "scale", root: 2, scale: "Dorian" },
  {
    id: "starter_a_minor",
    type: "scale",
    root: 9,
    scale: "Natural minor (Aeolian)",
  },
  {
    id: "starter_e_minor_pentatonic",
    type: "scale",
    root: 4,
    scale: "Minor pentatonic",
  },
  { id: "starter_a7", type: "chord", root: 9, quality: "7" },
];

const legacyScreenshotQueue: readonly QueueItem[] = [
  { id: "legacy_g_mixolydian", type: "scale", root: 7, scale: "Mixolydian" },
  {
    id: "legacy_c_major",
    type: "scale",
    root: 0,
    scale: "Major (Ionian)",
  },
  { id: "legacy_d_dorian", type: "scale", root: 2, scale: "Dorian" },
  {
    id: "legacy_a_minor",
    type: "scale",
    root: 9,
    scale: "Natural minor (Aeolian)",
  },
  {
    id: "legacy_e_minor_pentatonic",
    type: "scale",
    root: 4,
    scale: "Minor pentatonic",
  },
  { id: "legacy_a7", type: "chord", root: 9, quality: "7" },
  { id: "legacy_dm7", type: "chord", root: 2, quality: "m7" },
  { id: "legacy_g7", type: "chord", root: 7, quality: "7" },
];

function isSameExercise(first: QueueItem, second: QueueItem): boolean {
  if (first.type !== second.type) return false;
  if (first.type === "scale" && second.type === "scale") {
    return first.root === second.root && first.scale === second.scale;
  }
  return (
    first.type === "chord" &&
    second.type === "chord" &&
    first.root === second.root &&
    first.quality === second.quality
  );
}

/** Clears only known, built-in starter queues from older versions. */
export function clearLegacyStarterQueue(
  queue: readonly QueueItem[],
): QueueItem[] {
  const onlyItem = queue[0];
  const firstStarter = legacyStarterQueue[0];
  if (
    queue.length === 1 &&
    onlyItem &&
    firstStarter &&
    onlyItem.id === firstStarter.id &&
    isSameExercise(onlyItem, firstStarter)
  ) {
    return [];
  }
  if (
    queue.length === legacyStarterQueue.length &&
    queue.every((item, index) => {
      const starter = legacyStarterQueue[index];
      return (
        starter !== undefined &&
        item.id === starter.id &&
        isSameExercise(item, starter)
      );
    })
  ) {
    return [];
  }
  if (
    queue.length === legacyScreenshotQueue.length &&
    queue.every((item, index) => {
      const starter = legacyScreenshotQueue[index];
      return starter !== undefined && isSameExercise(item, starter);
    })
  ) {
    return [];
  }
  return [...queue];
}

/** Applies built-in queue cleanup once, then preserves user-authored queues. */
export function migratePersistedQueue(
  queue: readonly QueueItem[],
  queueVersion: number,
): QueueItem[] {
  return queueVersion < 1 ? clearLegacyStarterQueue(queue) : [...queue];
}

/**
 * Migrates persisted Routine or Playlist state into a normalized PlaylistState.
 * Preserves user-authored entries, duplicate artifacts, and intentionally empty
 * playlists; never injects built-in starter exercises.
 */
export function migratePersistedPlaylist(
  saved:
    | Pick<
        PersistedAppState,
        "queue" | "queueVersion" | "playlist" | "playlistVersion"
      >
    | null
    | undefined,
  options: { readonly hadPersistedState?: boolean } = {},
): PlaylistState {
  if (!saved) return createPlaylistState();
  const playlistVersion = saved.playlistVersion ?? 0;
  if (playlistVersion >= CURRENT_PLAYLIST_VERSION && saved.playlist) {
    return normalizePlaylistState(saved.playlist);
  }
  const legacyQueue = Array.isArray(saved.queue) ? saved.queue : [];
  const queueVersion = saved.queueVersion ?? 0;
  const cleaned = migratePersistedQueue(legacyQueue, queueVersion);
  const entries = cleaned.map(queueItemToPlaylistEntry);
  if (entries.length === 0) {
    const wasExplicitlyEmpty =
      queueVersion >= 1 &&
      legacyQueue.length === 0 &&
      (options.hadPersistedState ?? true);
    return createPlaylistState([], { intentionallyEmpty: wasExplicitlyEmpty });
  }
  return normalizePlaylistState({
    entries,
    activeEntryId: entries[0]?.id ?? null,
    intentionallyEmpty: false,
  });
}

/** Loads persisted app state from IndexedDB with localStorage fallback. */
export async function loadAppState(): Promise<PersistedAppState> {
  try {
    const promise = getDb();
    if (promise) {
      const db = await promise;
      const saved = await db.get("appState", "main");
      if (saved) {
        return {
          ...defaultAppState(),
          ...saved,
          queueVersion: saved.queueVersion ?? 0,
          playlistVersion: saved.playlistVersion ?? 0,
          ...(saved.playlist ? { playlist: saved.playlist } : {}),
        };
      }
    }
  } catch {
    // Fallback to localStorage below
  }

  try {
    const raw = localStorage.getItem(FALLBACK_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedAppState>;
      return {
        ...defaultAppState(),
        ...parsed,
        id: "main",
        queueVersion: parsed.queueVersion ?? 0,
        playlistVersion: parsed.playlistVersion ?? 0,
        ...(parsed.playlist ? { playlist: parsed.playlist } : {}),
      };
    }
  } catch {
    // Ignore storage parse failures
  }

  return defaultAppState();
}

/** Persists app state to IndexedDB and localStorage mirror. */
export async function saveAppState(state: PersistedAppState): Promise<void> {
  try {
    localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }

  try {
    const promise = getDb();
    if (promise) {
      const db = await promise;
      await db.put("appState", state);
    }
  } catch {
    // Ignore IndexedDB failures in restricted contexts
  }
}

/** Loads all SRS card records from IndexedDB. */
export async function loadAllSrsCards(): Promise<SrsCardState[]> {
  try {
    const promise = getDb();
    if (!promise) return [];
    const db = await promise;
    return await db.getAll("srsCards");
  } catch {
    return [];
  }
}

/** Upserts an SRS card record into IndexedDB. */
export async function saveSrsCard(card: SrsCardState): Promise<void> {
  try {
    const promise = getDb();
    if (!promise) return;
    const db = await promise;
    await db.put("srsCards", card);
  } catch {
    // Ignore IndexedDB errors
  }
}

/** Serializes the current session queue, playlist, and stats to formatted JSON. */
export function exportSessionJson(
  state: PersistedAppState,
  srsCards: readonly SrsCardState[],
): string {
  const normalizedState: PersistedAppState = {
    ...state,
    playlistVersion: state.playlistVersion ?? CURRENT_PLAYLIST_VERSION,
    playlist: state.playlist ?? migratePersistedPlaylist(state),
  };
  return JSON.stringify(
    {
      app: "Guitar Master",
      version: 1,
      exportedAt: new Date().toISOString(),
      state: normalizedState,
      srsCards,
    },
    null,
    2,
  );
}

function isValidLegacyQueueItem(item: unknown): item is QueueItem {
  if (typeof item !== "object" || item === null) return false;
  const obj = item as Record<string, unknown>;
  return (
    typeof obj.id === "string" &&
    typeof obj.root === "number" &&
    Number.isInteger(obj.root) &&
    obj.root >= 0 &&
    obj.root < 12 &&
    ((obj.type === "scale" &&
      typeof obj.scale === "string" &&
      Object.hasOwn(SCALE_FORMULAS, obj.scale)) ||
      (obj.type === "chord" &&
        typeof obj.quality === "string" &&
        Object.hasOwn(CHORD_TYPES, obj.quality)))
  );
}

/** Validates and extracts a QueueItem array from imported session JSON. */
export function parseImportedSessionJson(rawJson: string): QueueItem[] | null {
  try {
    const parsed = JSON.parse(rawJson) as {
      state?: { queue?: unknown };
      queue?: unknown;
    };
    const candidate = parsed.state?.queue ?? parsed.queue;
    if (!Array.isArray(candidate)) return null;

    const valid: QueueItem[] = [];
    for (const item of candidate) {
      if (isValidLegacyQueueItem(item)) {
        valid.push(item);
      }
    }
    return valid.length > 0 ? valid : null;
  } catch {
    return null;
  }
}

/**
 * Validates and extracts a unified PlaylistState from imported JSON.
 * Supports both the unified `playlist` schema (including intentionally empty
 * playlists) and legacy Routine `queue` exports.
 */
export function parseImportedPlaylistJson(
  rawJson: string,
): PlaylistState | null {
  try {
    const parsed = JSON.parse(rawJson) as {
      state?: { playlist?: unknown; queue?: unknown };
      playlist?: unknown;
      queue?: unknown;
    };
    const playlistCandidate = parsed.state?.playlist ?? parsed.playlist;
    if (typeof playlistCandidate === "object" && playlistCandidate !== null) {
      const obj = playlistCandidate as {
        entries?: unknown;
        activeEntryId?: unknown;
        intentionallyEmpty?: unknown;
      };
      if (!Array.isArray(obj.entries)) return null;
      if (obj.entries.length === 0) {
        return createPlaylistState([], {
          intentionallyEmpty:
            typeof obj.intentionallyEmpty === "boolean"
              ? obj.intentionallyEmpty
              : true,
        });
      }
      const validEntries: PlaylistEntry[] = [];
      for (const entry of obj.entries) {
        if (isValidPlaylistEntry(entry)) {
          validEntries.push(entry);
        }
      }
      if (validEntries.length === 0) return null;
      return normalizePlaylistState({
        entries: validEntries,
        activeEntryId:
          typeof obj.activeEntryId === "string" ? obj.activeEntryId : null,
        intentionallyEmpty: false,
      });
    }

    const queueCandidate = parsed.state?.queue ?? parsed.queue;
    if (!Array.isArray(queueCandidate)) return null;
    if (queueCandidate.length === 0) {
      return createPlaylistState([], { intentionallyEmpty: true });
    }
    const validLegacy: QueueItem[] = [];
    for (const item of queueCandidate) {
      if (isValidLegacyQueueItem(item)) {
        validLegacy.push(item);
      }
    }
    if (validLegacy.length === 0) return null;
    const entries = validLegacy.map(queueItemToPlaylistEntry);
    return normalizePlaylistState({
      entries,
      activeEntryId: entries[0]?.id ?? null,
      intentionallyEmpty: false,
    });
  } catch {
    return null;
  }
}

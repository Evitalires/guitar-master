import { varySong } from "../engine/song-rhythm";
import { arrangeSong, arrangement } from "./accompaniment";
/**
 * Unified Session Timeline (P2 · ADR-015).
 *
 * Pure, deterministic compiler that projects an editable `PlaylistState` into
 * an immutable sequence of normalized musical segments reusing existing
 * generators (`buildPassFromQueue`, `exerciseSong`, `practiceSong`,
 * `HIGHWAY_SONGS`). No DOM, no Svelte, no wall-clock reads, no audio clock.
 */

import {
  type PlaylistEntry,
  type PlaylistState,
  playlistEntryTitle,
} from "../engine/playlist";
import { resolvePlaylistEntryPlayable } from "../engine/playlist-playback";
import { buildPassFromQueue } from "../engine/theory";
import type {
  QueueItem,
  ScaffoldingStage,
  TimelineEvent,
} from "../engine/types";
import {
  COMMON_GROUND,
  COMMON_PATTERNS,
  HIGHWAY_SONGS,
  type HighwaySong,
  commonGround,
  exerciseSong,
} from "./highway-songs";
import { practiceSong } from "./practice-player";

export type SessionSegmentKind = "scale" | "chord" | "song" | "drill";

export type SessionSegmentStatus =
  | "ready"
  | "unavailable"
  | "invalid"
  | "zero-duration";

export type TimelineLayerRole = "lead" | "chords" | "backing" | "click";

export interface SegmentMeter {
  readonly beatsPerBar: number;
  readonly beatUnit: number;
  readonly pickupBeats: number;
}

export interface SessionTimelineEvent {
  /** Stable identifier unique within the segment. */
  readonly id: string;
  /** Segment-local beat offset in `[0, durationBeats)`. */
  readonly localBeat: number;
  /** Global session beat offset in `[segment.startBeat, segment.endBeat)`. */
  readonly beat: number;
  /** Written duration in quarter-note beats (preserves sustained notes). */
  readonly duration: number;
  /** Canonical TimelineEvent shifted to the session beat coordinate. */
  readonly event: TimelineEvent;
}

export interface TimelineLayer {
  readonly id: string;
  readonly role: TimelineLayerRole;
  readonly events: readonly SessionTimelineEvent[];
  /**
   * Explicit scoring eligibility policy. Songs default to `false` for backward
   * compatibility with `getScorablePlaylistEntryId()`, without hardcoding them
   * as permanently unscorable in the timeline contract.
   */
  readonly scorable: boolean;
}

export interface SessionSegment {
  readonly segmentId: string;
  readonly entryId: string;
  readonly index: number;
  readonly kind: SessionSegmentKind;
  readonly title: string;
  readonly status: SessionSegmentStatus;
  readonly reason?: string;
  /** Half-open interval `[startBeat, endBeat)` in quarter-note beats. */
  readonly startBeat: number;
  readonly durationBeats: number;
  readonly endBeat: number;
  /** Preserved source metadata (does not silently override session tempo). */
  readonly sourceTempo: number | null;
  readonly meter: SegmentMeter | null;
  /** Future-compatible container for overlapping musical layers (P6+). */
  readonly layers: readonly TimelineLayer[];
  /** Convenience reference to the primary layer's events. */
  readonly events: readonly SessionTimelineEvent[];
  /** Underlying HighwaySong score for downstream Stage/audio adapters. */
  readonly score?: HighwaySong;
}

export interface SessionTimeline {
  readonly version: 1;
  readonly totalBeats: number;
  readonly segments: readonly SessionSegment[];
  readonly playableSegmentCount: number;
  readonly skippedSegmentCount: number;
}

export interface CompileSessionTimelineOptions {
  /** Scaffolding stage for scale/chord/drill pass generation (default: 3). */
  readonly stage?: ScaffoldingStage;
  /** Optional custom song resolver (defaults to `HIGHWAY_SONGS`). */
  readonly resolveSong?: (
    songId: string,
    pattern?: string,
  ) => HighwaySong | undefined;
  /** Default scoring eligibility for song segments (default: false). */
  readonly songsScorable?: boolean;
}

function defaultResolveSong(
  songId: string,
  pattern?: string,
): HighwaySong | undefined {
  if (songId === COMMON_GROUND.id)
    return commonGround(COMMON_PATTERNS.find((name) => name === pattern));
  return HIGHWAY_SONGS.find((song) => song.id === songId);
}

function segmentKindForEntry(entry: PlaylistEntry): SessionSegmentKind {
  switch (entry.artifact.category) {
    case "scale":
      return "scale";
    case "chord":
      return "chord";
    case "song":
      return "song";
    default:
      return "drill";
  }
}

function makeSkippedSegment(params: {
  readonly entry: PlaylistEntry;
  readonly index: number;
  readonly startBeat: number;
  readonly status: Exclude<SessionSegmentStatus, "ready">;
  readonly reason: string;
  readonly sourceTempo?: number | null;
  readonly meter?: SegmentMeter | null;
}): SessionSegment {
  const { entry, index, startBeat, status, reason } = params;
  return {
    segmentId: `seg_${entry.id}`,
    entryId: entry.id,
    index,
    kind: segmentKindForEntry(entry),
    title: playlistEntryTitle(entry),
    status,
    reason,
    startBeat,
    durationBeats: 0,
    endBeat: startBeat,
    sourceTempo: params.sourceTempo ?? null,
    meter: params.meter ?? null,
    layers: [],
    events: [],
  };
}

function shiftEventBeat(
  event: TimelineEvent,
  sessionBeat: number,
): TimelineEvent {
  return {
    ...event,
    beat: sessionBeat,
  };
}

function isValidEventTiming(event: TimelineEvent): boolean {
  return (
    Number.isFinite(event.beat) &&
    event.beat >= 0 &&
    Number.isFinite(event.duration) &&
    event.duration > 0
  );
}

function normalizeLayerEvents(
  segmentId: string,
  startBeat: number,
  durationBeats: number,
  rawEvents: readonly (TimelineEvent & { readonly id?: string })[],
):
  | { ok: true; events: SessionTimelineEvent[] }
  | { ok: false; reason: string } {
  const events: SessionTimelineEvent[] = [];
  for (let i = 0; i < rawEvents.length; i++) {
    const raw = rawEvents[i];
    if (!raw || !isValidEventTiming(raw)) {
      return {
        ok: false,
        reason: `Invalid event timing at index ${i}`,
      };
    }
    // Enforce half-open [0, durationBeats) attack ownership without
    // truncating sustained event durations that extend past the boundary.
    if (raw.beat >= durationBeats) {
      return {
        ok: false,
        reason: `Event attack at beat ${raw.beat} exceeds segment boundary ${durationBeats}`,
      };
    }
    const { id: rawId, ...eventData } = raw;
    const eventId = rawId && rawId.trim().length > 0 ? rawId : `ev_${i}`;
    const sessionBeat = startBeat + raw.beat;
    events.push({
      id: `${segmentId}:${eventId}`,
      localBeat: raw.beat,
      beat: sessionBeat,
      duration: raw.duration,
      event: shiftEventBeat(eventData, sessionBeat),
    });
  }
  return { ok: true, events };
}

function meterFromSong(song: HighwaySong): SegmentMeter {
  const beatUnit = song.beatsPerBar === 6 ? 8 : 4;
  return {
    beatsPerBar: song.beatsPerBar,
    beatUnit,
    pickupBeats: song.pickup,
  };
}

function buildReadySegment(params: {
  readonly entry: PlaylistEntry;
  readonly index: number;
  readonly startBeat: number;
  readonly durationBeats: number;
  readonly role: TimelineLayerRole;
  readonly scorable: boolean;
  readonly sourceTempo: number | null;
  readonly meter: SegmentMeter | null;
  readonly rawEvents: readonly (TimelineEvent & { readonly id?: string })[];
  readonly score?: HighwaySong;
}): SessionSegment {
  const { entry, index, startBeat, durationBeats, role, scorable } = params;
  const segmentId = `seg_${entry.id}`;

  if (!Number.isFinite(durationBeats) || durationBeats < 0) {
    return makeSkippedSegment({
      entry,
      index,
      startBeat,
      status: "invalid",
      reason: "Segment duration must be a finite non-negative number",
      sourceTempo: params.sourceTempo,
      meter: params.meter,
    });
  }

  if (durationBeats === 0) {
    return makeSkippedSegment({
      entry,
      index,
      startBeat,
      status: "zero-duration",
      reason: "Segment has zero playable duration",
      sourceTempo: params.sourceTempo,
      meter: params.meter,
    });
  }

  const normalized = normalizeLayerEvents(
    segmentId,
    startBeat,
    durationBeats,
    params.rawEvents,
  );
  if (!normalized.ok) {
    return makeSkippedSegment({
      entry,
      index,
      startBeat,
      status: "invalid",
      reason: normalized.reason,
      sourceTempo: params.sourceTempo,
      meter: params.meter,
    });
  }

  const primaryLayer: TimelineLayer = {
    id: `${segmentId}:layer:${role}`,
    role,
    events: normalized.events,
    scorable,
  };

  return {
    segmentId,
    entryId: entry.id,
    index,
    kind: segmentKindForEntry(entry),
    title: playlistEntryTitle(entry),
    status: "ready",
    startBeat,
    durationBeats,
    endBeat: startBeat + durationBeats,
    sourceTempo: params.sourceTempo,
    meter: params.meter,
    layers: [primaryLayer],
    events: primaryLayer.events,
    ...(params.score ? { score: params.score } : {}),
  };
}

function adaptQueueItems(
  entry: PlaylistEntry,
  index: number,
  startBeat: number,
  items: readonly QueueItem[],
  stage: ScaffoldingStage,
): SessionSegment {
  const pass = buildPassFromQueue(items, stage);
  const first = items[0];
  const score =
    items.length === 1 && first ? exerciseSong(first, stage) : undefined;
  const primaryRole: TimelineLayerRole =
    entry.artifact.category === "chord" || pass.events[0]?.kind === "chord"
      ? "chords"
      : "lead";
  const sourceTempo = entry.artifact.config?.bpm ?? score?.bpm ?? null;
  const meter: SegmentMeter = score
    ? meterFromSong(score)
    : { beatsPerBar: 4, beatUnit: 4, pickupBeats: 0 };

  return buildReadySegment({
    entry,
    index,
    startBeat,
    durationBeats: pass.totalBeats,
    role: primaryRole,
    scorable: true,
    sourceTempo,
    meter,
    rawEvents: pass.events,
    ...(score ? { score } : {}),
  });
}

function adaptSongEntry(
  entry: PlaylistEntry,
  index: number,
  startBeat: number,
  songId: string,
  pattern: string | undefined,
  options: CompileSessionTimelineOptions,
): SessionSegment {
  const resolver = options.resolveSong ?? defaultResolveSong;
  const source = arrangement(songId, pattern) ?? resolver(songId, pattern);
  const song = source && varySong(arrangeSong(source, pattern), pattern);
  if (!song) {
    return makeSkippedSegment({
      entry,
      index,
      startBeat,
      status: "unavailable",
      reason: `Song "${songId}" is unavailable`,
    });
  }
  return buildReadySegment({
    entry,
    index,
    startBeat,
    durationBeats: song.loopBeats,
    role: "lead",
    scorable: options.songsScorable ?? false,
    sourceTempo: entry.artifact.config?.bpm ?? song.bpm,
    meter: meterFromSong(song),
    rawEvents: practiceSong(song),
    score: song,
  });
}

/**
 * Adapts a single PlaylistEntry into a normalized SessionSegment positioned at
 * `startBeat`. Never mutates the entry or reads wall-clock/UI state.
 */
export function adaptPlaylistEntryToSegment(
  entry: PlaylistEntry,
  index: number,
  startBeat: number,
  options: CompileSessionTimelineOptions = {},
): SessionSegment {
  const stage = options.stage ?? 3;
  const playable = resolvePlaylistEntryPlayable(entry);

  if (playable.kind === "missing") {
    return makeSkippedSegment({
      entry,
      index,
      startBeat,
      status: "unavailable",
      reason: playable.reason,
    });
  }

  if (playable.kind === "song") {
    return adaptSongEntry(
      entry,
      index,
      startBeat,
      playable.songId,
      playable.pattern,
      options,
    );
  }

  return adaptQueueItems(entry, index, startBeat, playable.items, stage);
}

/**
 * Compiles an editable `PlaylistState` into a pure, immutable `SessionTimeline`.
 * Skipped segments (`unavailable`, `invalid`, `zero-duration`) consume zero
 * timeline beats so continuous playback never stalls on broken entries.
 */
export function compileSessionTimeline(
  playlist: PlaylistState,
  options: CompileSessionTimelineOptions = {},
): SessionTimeline {
  const segments: SessionSegment[] = [];
  let cursorBeat = 0;
  let playableSegmentCount = 0;
  let skippedSegmentCount = 0;

  for (let i = 0; i < playlist.entries.length; i++) {
    const entry = playlist.entries[i];
    if (!entry) continue;
    const segment = adaptPlaylistEntryToSegment(entry, i, cursorBeat, options);
    segments.push(segment);
    if (segment.status === "ready") {
      playableSegmentCount += 1;
      cursorBeat = segment.endBeat;
    } else {
      skippedSegmentCount += 1;
    }
  }

  return {
    version: 1,
    totalBeats: cursorBeat,
    segments,
    playableSegmentCount,
    skippedSegmentCount,
  };
}

/** Returns whether a session beat falls inside `[segment.startBeat, segment.endBeat)`. */
export function segmentOwnsBeat(
  segment: SessionSegment,
  sessionBeat: number,
): boolean {
  return (
    segment.status === "ready" &&
    sessionBeat >= segment.startBeat &&
    sessionBeat < segment.endBeat
  );
}

/** Finds the playable segment owning `sessionBeat` under `[startBeat, endBeat)`. */
export function findSegmentAtBeat(
  timeline: SessionTimeline,
  sessionBeat: number,
): SessionSegment | null {
  if (!Number.isFinite(sessionBeat) || sessionBeat < 0) return null;
  for (const segment of timeline.segments) {
    if (segmentOwnsBeat(segment, sessionBeat)) {
      return segment;
    }
  }
  return null;
}

/** Metadata describing a boundary between consecutive playable segments. */
export interface SessionSegmentBoundary {
  readonly segmentId: string;
  readonly entryId: string;
  readonly kind: SessionSegmentKind;
  readonly title: string;
  readonly startBeat: number;
  readonly endBeat: number;
}

/** Pure boundary metadata (kept decoupled from visual styling pending P4 review). */
export function getSessionSegmentBoundaries(
  timeline: SessionTimeline,
): readonly SessionSegmentBoundary[] {
  return timeline.segments
    .filter((segment) => segment.status === "ready")
    .map((segment) => ({
      segmentId: segment.segmentId,
      entryId: segment.entryId,
      kind: segment.kind,
      title: segment.title,
      startBeat: segment.startBeat,
      endBeat: segment.endBeat,
    }));
}

/** Event results use entry-local indexes while the display uses session beats. */
export function practiceNotesForSegment(
  score: HighwaySong,
  segment?: SessionSegment,
) {
  return segment
    ? score.notes.filter(
        (note) => note.beat >= segment.startBeat && note.beat < segment.endBeat,
      )
    : score.notes;
}

/**
 * Composes all `ready` segments of a `SessionTimeline` into ONE continuous
 * `HighwaySong` so `PracticeStage` and `HighwayCanvas` render single-note
 * pills, chord slabs, and bare-X muted strings across segment boundaries
 * with zero remounting and zero duplicated rendering logic.
 */
export function composeSessionScore(
  timeline: SessionTimeline,
  options: { readonly bpm?: number; readonly title?: string } = {},
): HighwaySong | null {
  const ready = timeline.segments.filter(
    (segment) => segment.status === "ready" && segment.score !== undefined,
  );
  const firstScore = ready[0]?.score;
  if (!firstScore || timeline.totalBeats <= 0) return null;

  const notes: HighwaySong["notes"][number][] = [];
  const rakes: NonNullable<HighwaySong["rakes"]>[number][] = [];
  const rests: NonNullable<HighwaySong["rests"]>[number][] = [];
  const chords: string[] = [];

  const sections = [];
  for (const segment of ready) {
    const score = segment.score;
    if (!score) continue;
    const offset = segment.startBeat;
    const prefix = `${segment.segmentId}:`;

    sections.push({ score, startBeat: offset, prefix });
    for (const note of score.notes) {
      notes.push({
        ...note,
        id: `${prefix}${note.id}`,
        chordId: note.chordId && prefix + note.chordId,
        continuationId: note.continuationId && prefix + note.continuationId,
        beat: note.beat + offset,
        ...(note.gesture?.fromId
          ? {
              gesture: {
                ...note.gesture,
                fromId: `${prefix}${note.gesture.fromId}`,
              },
            }
          : {}),
      });
    }
    if (score.rakes) {
      for (const rake of score.rakes) {
        rakes.push({
          ...rake,
          id: `${prefix}${rake.id}`,
          beat: rake.beat + offset,
        });
      }
    }
    if (score.rests) {
      for (const rest of score.rests) {
        rests.push({
          ...rest,
          id: `${prefix}${rest.id}`,
          beat: rest.beat + offset,
        });
      }
    }
    for (const chord of score.chords) {
      chords.push(chord);
    }
  }

  notes.sort((a, b) => a.beat - b.beat);
  rakes.sort((a, b) => a.beat - b.beat);
  rests.sort((a, b) => a.beat - b.beat);

  const beatsPerBar = firstScore.beatsPerBar || 4;
  return {
    id: `session-timeline-${timeline.version}-${ready.length}`,
    sections,
    title: options.title ?? "Session Playlist",
    subtitle: `${ready.length} segment${ready.length === 1 ? "" : "s"}`,
    timeSignature: firstScore.timeSignature,
    bpm: options.bpm ?? firstScore.bpm,
    pickup: 0,
    beatsPerBar,
    bars: Math.max(1, Math.ceil(timeline.totalBeats / beatsPerBar)),
    loopBeats: timeline.totalBeats,
    chords,
    notes,
    ...(rakes.length > 0 ? { rakes } : {}),
    ...(rests.length > 0 ? { rests } : {}),
  };
}

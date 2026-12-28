import { describe, expect, it } from "bun:test";
import {
  type PlaylistArtifact,
  createPlaylistEntry,
  createPlaylistState,
} from "../src/engine/playlist";
import {
  FRET_CHECK,
  HIGHWAY_SONGS,
  type HighwaySong,
} from "../src/renderer/highway-songs";
import {
  compileSessionTimeline,
  findSegmentAtBeat,
  segmentOwnsBeat,
} from "../src/renderer/session-timeline";
import { parseImportedPlaylistJson } from "../src/storage/db";
import fretPlaylist from "./visual/fret-check.json";

it("plays seven two-second targets per string then six four-beat chords", () => {
  const playlist = parseImportedPlaylistJson(JSON.stringify(fretPlaylist));
  if (!playlist) throw Error("Invalid fret check");
  const timeline = compileSessionTimeline(playlist, {
    stage: 3,
    resolveSong: (id) => (id === FRET_CHECK.id ? FRET_CHECK : undefined),
  });
  expect(timeline.totalBeats).toBe(108);
  expect(timeline.segments.map((s) => s.startBeat)).toEqual([
    0, 84, 88, 92, 96, 100, 104,
  ]);
  const notes = timeline.segments[0]?.score?.notes;
  expect(FRET_CHECK.bpm).toBe(60);
  expect(notes).toHaveLength(42);
  [40, 45, 50, 55, 59, 64].forEach((open, string) => {
    [0, 3, 5, 7, 9, 12, 15].forEach((fret, i) => {
      const index = string * 7 + i;
      expect(notes?.[index]).toMatchObject({
        string,
        fret,
        midi: open + fret,
        beat: index * 2,
        duration: 2,
      });
    });
  });
  expect(
    timeline.segments.slice(1).map((s) => s.score?.notes[0]?.chord),
  ).toEqual(["C", "Em", "G", "G5", "Am7", "Dm7"]);
});

const scaleArtifact: PlaylistArtifact = {
  category: "scale",
  root: 0,
  scale: "Major (Ionian)",
};

const chordArtifact: PlaylistArtifact = {
  category: "chord",
  root: 9,
  quality: "7",
};

const amazingGraceArtifact: PlaylistArtifact = {
  category: "song",
  songId: "amazing-grace",
  title: "Amazing Grace",
};

const odeArtifact: PlaylistArtifact = {
  category: "song",
  songId: "ode-to-joy",
  title: "Ode to Joy",
};

const drillArtifact: PlaylistArtifact = {
  category: "genre",
  drillId: "blues-pair",
  title: "Blues Pair",
  items: [
    { type: "chord", root: 9, quality: "7" },
    { type: "scale", root: 9, scale: "Blues" },
  ],
};

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Object.keys(value as Record<string, unknown>)) {
      deepFreeze((value as Record<string, unknown>)[key]);
    }
  }
  return value;
}

describe("session timeline compiler (P2 · ADR-015)", () => {
  it("adapts scale, chord, song, and drill entries onto one normalized timeline", () => {
    const playlist = createPlaylistState([
      createPlaylistEntry(scaleArtifact, { id: "e_scale" }),
      createPlaylistEntry(chordArtifact, { id: "e_chord" }),
      createPlaylistEntry(amazingGraceArtifact, { id: "e_song" }),
      createPlaylistEntry(drillArtifact, { id: "e_drill" }),
    ]);

    const timeline = compileSessionTimeline(playlist, { stage: 2 });

    expect(timeline.version).toBe(1);
    expect(timeline.playableSegmentCount).toBe(4);
    expect(timeline.skippedSegmentCount).toBe(0);

    const [scaleSeg, chordSeg, songSeg, drillSeg] = timeline.segments;
    expect(scaleSeg?.kind).toBe("scale");
    expect(scaleSeg?.status).toBe("ready");
    expect(scaleSeg?.startBeat).toBe(0);
    expect(scaleSeg?.layers[0]?.role).toBe("lead");
    expect(scaleSeg?.layers[0]?.scorable).toBe(true);
    expect(scaleSeg?.score).toBeDefined();
    expect(scaleSeg?.events.length).toBeGreaterThan(0);

    expect(chordSeg?.kind).toBe("chord");
    expect(chordSeg?.startBeat).toBe(scaleSeg?.endBeat);
    expect(chordSeg?.layers[0]?.role).toBe("chords");
    expect(chordSeg?.layers[0]?.scorable).toBe(true);
    expect(chordSeg?.events[0]?.event.kind).toBe("chord");

    expect(songSeg?.kind).toBe("song");
    expect(songSeg?.startBeat).toBe(chordSeg?.endBeat);
    expect(songSeg?.durationBeats).toBe(13);
    expect(songSeg?.sourceTempo).toBe(60);
    expect(songSeg?.meter).toEqual({
      beatsPerBar: 3,
      beatUnit: 4,
      pickupBeats: 1,
    });
    expect(songSeg?.layers[0]?.role).toBe("lead");
    // Backward compatible default: songs start unscorable unless policy enables it.
    expect(songSeg?.layers[0]?.scorable).toBe(false);

    expect(drillSeg?.kind).toBe("drill");
    expect(drillSeg?.startBeat).toBe(songSeg?.endBeat);
    expect(drillSeg?.layers[0]?.scorable).toBe(true);
    expect(timeline.totalBeats).toBe(drillSeg?.endBeat ?? -1);
  });

  it("handles all nine ordered heterogeneous adjacency combinations with exact cumulative offsets", () => {
    const entries = {
      scale: () => scaleArtifact,
      chord: () => chordArtifact,
      song: () => amazingGraceArtifact,
    } as const;
    const kinds = ["scale", "chord", "song"] as const;

    for (const fromKind of kinds) {
      for (const toKind of kinds) {
        const playlist = createPlaylistState([
          createPlaylistEntry(entries[fromKind](), { id: "a" }),
          createPlaylistEntry(entries[toKind](), { id: "b" }),
        ]);
        const timeline = compileSessionTimeline(playlist, { stage: 1 });
        expect(timeline.playableSegmentCount).toBe(2);
        const [first, second] = timeline.segments;
        expect(first?.kind).toBe(fromKind);
        expect(second?.kind).toBe(toKind);
        expect(first?.startBeat).toBe(0);
        expect(second?.startBeat).toBe(first?.endBeat);
        expect(timeline.totalBeats).toBe(second?.endBeat ?? -1);
        expect(second?.events[0]?.beat).toBeGreaterThanOrEqual(
          second?.startBeat ?? Number.POSITIVE_INFINITY,
        );
      }
    }
  });

  it("enforces half-open [startBeat, endBeat) ownership at exact segment boundaries", () => {
    const playlist = createPlaylistState([
      createPlaylistEntry(chordArtifact, { id: "first" }),
      createPlaylistEntry(amazingGraceArtifact, { id: "second" }),
    ]);
    const timeline = compileSessionTimeline(playlist, { stage: 1 });
    const [first, second] = timeline.segments;
    if (!first || !second) throw new Error("Expected two segments");

    const boundary = first.endBeat;
    expect(second.startBeat).toBe(boundary);
    expect(segmentOwnsBeat(first, 0)).toBe(true);
    expect(segmentOwnsBeat(first, boundary - 0.001)).toBe(true);
    expect(segmentOwnsBeat(first, boundary)).toBe(false);
    expect(segmentOwnsBeat(second, boundary)).toBe(true);
    expect(segmentOwnsBeat(second, second.endBeat)).toBe(false);

    expect(findSegmentAtBeat(timeline, 0)?.segmentId).toBe(first.segmentId);
    expect(findSegmentAtBeat(timeline, boundary)?.segmentId).toBe(
      second.segmentId,
    );
    expect(findSegmentAtBeat(timeline, timeline.totalBeats)).toBeNull();
    expect(findSegmentAtBeat(timeline, -1)).toBeNull();
  });

  it("preserves source tempo, meter, pickup, and per-entry config tempo override metadata", () => {
    const playlist = createPlaylistState([
      createPlaylistEntry(
        {
          ...odeArtifact,
          config: { bpm: 92 },
        },
        { id: "ode_custom" },
      ),
      createPlaylistEntry(
        {
          category: "song",
          songId: "greensleeves",
          title: "Greensleeves",
        },
        { id: "green" },
      ),
    ]);

    const timeline = compileSessionTimeline(playlist);
    const [odeSeg, greenSeg] = timeline.segments;

    expect(odeSeg?.sourceTempo).toBe(92);
    expect(odeSeg?.meter).toEqual({
      beatsPerBar: 4,
      beatUnit: 4,
      pickupBeats: 0,
    });
    expect(greenSeg?.sourceTempo).toBe(76);
    expect(greenSeg?.meter).toEqual({
      beatsPerBar: 3,
      beatUnit: 4,
      pickupBeats: 0.5,
    });
  });

  it("keeps duplicate playlist entries as distinct segments with unique event IDs", () => {
    const playlist = createPlaylistState([
      createPlaylistEntry(scaleArtifact, { id: "dup_1" }),
      createPlaylistEntry(scaleArtifact, { id: "dup_2" }),
    ]);

    const timeline = compileSessionTimeline(playlist, { stage: 1 });
    const [first, second] = timeline.segments;
    if (!first || !second) throw new Error("Expected two duplicate segments");

    expect(first.entryId).toBe("dup_1");
    expect(second.entryId).toBe("dup_2");
    expect(first.segmentId).not.toBe(second.segmentId);
    expect(second.startBeat).toBe(first.endBeat);

    const firstIds = new Set(first.events.map((e) => e.id));
    for (const event of second.events) {
      expect(firstIds.has(event.id)).toBe(false);
    }
  });

  it("preserves legitimate sustained note duration crossing a segment boundary without truncating it", () => {
    const baseSong = HIGHWAY_SONGS[1];
    const firstNote = baseSong?.notes[0];
    if (!baseSong || !firstNote) throw new Error("Missing song fixture");

    const sustainedSong: HighwaySong = {
      ...baseSong,
      id: "sustained-fixture",
      loopBeats: 2,
      notes: [
        {
          ...firstNote,
          id: "sus_1",
          beat: 1,
          duration: 3, // extends to beat 4, crossing the loopBeats=2 boundary
        },
      ],
    };

    const playlist = createPlaylistState([
      createPlaylistEntry(
        { category: "song", songId: "sustained-fixture", title: "Sustained" },
        { id: "sus_entry" },
      ),
      createPlaylistEntry(chordArtifact, { id: "next_chord" }),
    ]);

    const timeline = compileSessionTimeline(playlist, {
      resolveSong: (id) =>
        id === "sustained-fixture" ? sustainedSong : undefined,
    });

    const [susSeg, nextSeg] = timeline.segments;
    expect(susSeg?.status).toBe("ready");
    expect(susSeg?.endBeat).toBe(2);
    expect(nextSeg?.startBeat).toBe(2);
    expect(susSeg?.events[0]?.beat).toBe(1);
    expect(susSeg?.events[0]?.duration).toBe(3);
    expect(susSeg?.events[0]?.event.duration).toBe(3);
  });

  it("handles missing, invalid, and zero-duration entries deterministically without stalling offsets", () => {
    const baseSong = HIGHWAY_SONGS[1];
    const firstNote = baseSong?.notes[0];
    if (!baseSong || !firstNote) throw new Error("Missing song fixture");

    const zeroSong: HighwaySong = {
      ...baseSong,
      id: "zero-song",
      loopBeats: 0,
      notes: [],
    };
    const negativeSong: HighwaySong = {
      ...baseSong,
      id: "neg-song",
      loopBeats: -4,
      notes: [],
    };
    const badEventSong: HighwaySong = {
      ...baseSong,
      id: "bad-event-song",
      loopBeats: 4,
      notes: [{ ...firstNote, beat: 4, duration: 1 }], // attack at boundary
    };

    const playlist = createPlaylistState([
      createPlaylistEntry(
        { category: "song", songId: "missing-song", title: "Missing" },
        { id: "m1" },
      ),
      createPlaylistEntry(
        { category: "warmup", drillId: "empty", title: "Empty Warmup" },
        { id: "w1" },
      ),
      createPlaylistEntry(
        { category: "song", songId: "zero-song", title: "Zero" },
        { id: "z1" },
      ),
      createPlaylistEntry(
        { category: "song", songId: "neg-song", title: "Negative" },
        { id: "n1" },
      ),
      createPlaylistEntry(
        { category: "song", songId: "bad-event-song", title: "Bad Event" },
        { id: "b1" },
      ),
      createPlaylistEntry(chordArtifact, { id: "ok1" }),
    ]);

    const timeline = compileSessionTimeline(playlist, {
      stage: 1,
      resolveSong: (id) =>
        id === "zero-song"
          ? zeroSong
          : id === "neg-song"
            ? negativeSong
            : id === "bad-event-song"
              ? badEventSong
              : undefined,
    });

    expect(timeline.segments.map((s) => s.status)).toEqual([
      "unavailable",
      "unavailable",
      "zero-duration",
      "invalid",
      "invalid",
      "ready",
    ]);
    expect(timeline.playableSegmentCount).toBe(1);
    expect(timeline.skippedSegmentCount).toBe(5);
    expect(timeline.segments[5]?.startBeat).toBe(0);
    expect(timeline.totalBeats).toBe(timeline.segments[5]?.endBeat ?? -1);
  });

  it("handles empty and entirely unavailable playlists cleanly", () => {
    const empty = compileSessionTimeline(createPlaylistState());
    expect(empty).toEqual({
      version: 1,
      totalBeats: 0,
      segments: [],
      playableSegmentCount: 0,
      skippedSegmentCount: 0,
    });

    const allMissing = compileSessionTimeline(
      createPlaylistState([
        createPlaylistEntry(
          { category: "song", songId: "does-not-exist", title: "Gone" },
          { id: "g1" },
        ),
      ]),
    );
    expect(allMissing.totalBeats).toBe(0);
    expect(allMissing.playableSegmentCount).toBe(0);
    expect(allMissing.skippedSegmentCount).toBe(1);
    expect(findSegmentAtBeat(allMissing, 0)).toBeNull();
  });

  it("allows scoring eligibility policy to mark songs scorable without schema changes", () => {
    const playlist = createPlaylistState([
      createPlaylistEntry(amazingGraceArtifact, { id: "s1" }),
    ]);

    const defaultTimeline = compileSessionTimeline(playlist);
    const scorableTimeline = compileSessionTimeline(playlist, {
      songsScorable: true,
    });

    expect(defaultTimeline.segments[0]?.layers[0]?.scorable).toBe(false);
    expect(scorableTimeline.segments[0]?.layers[0]?.scorable).toBe(true);
  });

  it("never mutates input playlist state and compiles deterministically", () => {
    const playlist = deepFreeze(
      createPlaylistState([
        createPlaylistEntry(scaleArtifact, { id: "s1" }),
        createPlaylistEntry(chordArtifact, { id: "c1" }),
        createPlaylistEntry(amazingGraceArtifact, { id: "g1" }),
      ]),
    );

    const first = compileSessionTimeline(playlist, { stage: 2 });
    const second = compileSessionTimeline(playlist, { stage: 2 });

    expect(first).toEqual(second);
  });
});

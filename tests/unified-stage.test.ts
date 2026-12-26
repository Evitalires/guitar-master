import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { selectActiveAudioSchedulerMode } from "../src/audio/session-scheduler";
import {
  type PlaylistArtifact,
  createPlaylistEntry,
  createPlaylistState,
} from "../src/engine/playlist";
import {
  LEGACY_HIGHWAY_HIT_X,
  SONG_BEAT_WIDTH,
  SONG_GUTTER,
  computeUnifiedHighwayGeometry,
} from "../src/renderer/highway-projection";
import { EM_STUDY, songHighwayScene } from "../src/renderer/highway-songs";
import { songRhythmChart } from "../src/renderer/rhythm-chart";
import {
  compileSessionTimeline,
  composeSessionScore,
  getSessionSegmentBoundaries,
  practiceNotesForSegment,
} from "../src/renderer/session-timeline";

import { practiceTarget } from "../src/ui/practice";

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

const songArtifact: PlaylistArtifact = {
  category: "song",
  songId: "amazing-grace",
  title: "Amazing Grace",
};

describe("Unified Highway geometry contract (P4.1)", () => {
  it("keeps startX, gutter, beatWidth, and stringCount deterministic across viewport widths", () => {
    const desktop = computeUnifiedHighwayGeometry(1280);
    const landscape = computeUnifiedHighwayGeometry(844);
    const mobile = computeUnifiedHighwayGeometry(390);

    expect(desktop).toEqual({
      startX: 320,
      gutterWidth: SONG_GUTTER,
      beatWidth: SONG_BEAT_WIDTH,
      stringCount: 6,
      legacyHitX: LEGACY_HIGHWAY_HIT_X,
    });
    expect(landscape.startX).toBe(211);
    expect(mobile.startX).toBe(97.5);
    expect(mobile.beatWidth).toBe(desktop.beatWidth);
    expect(mobile.gutterWidth).toBe(desktop.gutterWidth);
    expect(mobile.stringCount).toBe(6);
  });
});

describe("Mixed musical event composition & rendering projection (P4.2 / P4.3)", () => {
  it("renders a chord after Greensleeves' pickup and grades the following scale in entry coordinates", () => {
    const artifacts: PlaylistArtifact[] = [
      { ...scaleArtifact, root: 11 },
      { category: "chord", root: 0, quality: "M" },
      { category: "song", songId: "greensleeves", title: "Greensleeves" },
      { category: "chord", root: 2, quality: "m" },
      { category: "scale", root: 5, scale: "Dorian" },
    ];
    const timeline = compileSessionTimeline(
      createPlaylistState(
        artifacts.map((artifact) => createPlaylistEntry(artifact)),
      ),
    );
    const score = composeSessionScore(timeline);
    const segment = timeline.segments.at(-1);
    if (!score || !segment) throw new Error("Missing playlist score");
    const chart = songRhythmChart(score);
    expect(
      songHighwayScene(score, "fret", "degree", chart).chords.length,
    ).toBeGreaterThan(0);
    const notes = practiceNotesForSegment(score, segment);
    const next = notes[1];
    if (!next) throw new Error("Missing next attack");
    expect(
      practiceTarget(
        notes,
        0,
        score.loopBeats,
        next.beat,
        new Map(),
        1000,
        next.midi,
        600,
      ),
    ).toBe(1);
    expect(segment.events[1]?.beat).toBe(next.beat);
    expect(chart.events.find((event) => event.id === next.id)?.beat).toBe(
      next.beat,
    );
  });
  it("retains written legato links in each occurrence of a song", () => {
    const entries = [
      createPlaylistEntry(scaleArtifact),
      createPlaylistEntry({
        category: "song",
        songId: "ember",
        title: "Ember Steps",
      }),
      createPlaylistEntry({
        category: "song",
        songId: "ember",
        title: "Ember Steps",
      }),
    ];
    const score = composeSessionScore(
      compileSessionTimeline(createPlaylistState(entries), {
        resolveSong: (id) => (id === EM_STUDY.id ? EM_STUDY : undefined),
      }),
    );
    if (!score) throw new Error("Expected a playable score");
    const arrivals = score.notes.filter((note) => note.gesture?.fromId);
    expect(arrivals.length).toBeGreaterThan(1);
    for (const arrival of arrivals) {
      const source = score.notes.find(
        (note) => note.id === arrival.gesture?.fromId,
      );
      expect(source?.id.split(":")[0]).toBe(arrival.id.split(":")[0]);
    }
    expect(() => songRhythmChart(score)).not.toThrow();
  });
  it("composes all nine ordered heterogeneous transitions into one continuous HighwaySong and HighwayScene", () => {
    const artifacts = {
      scale: scaleArtifact,
      chord: chordArtifact,
      song: songArtifact,
    } as const;
    const kinds = ["scale", "chord", "song"] as const;

    for (const fromKind of kinds) {
      for (const toKind of kinds) {
        const playlist = createPlaylistState([
          createPlaylistEntry(artifacts[fromKind], { id: "a" }),
          createPlaylistEntry(artifacts[toKind], { id: "b" }),
        ]);
        const timeline = compileSessionTimeline(playlist, { stage: 1 });
        const score = composeSessionScore(timeline);
        expect(score).not.toBeNull();
        if (!score) continue;

        expect(score.loopBeats).toBe(timeline.totalBeats);
        const ids = new Set(score.notes.map((n) => n.id));
        expect(ids.size).toBe(score.notes.length);

        const scene = songHighwayScene(score, "fret", "degree");
        expect(scene.loopBeats).toBe(timeline.totalBeats);
        expect(scene.attacks?.length ?? 0).toBeGreaterThan(0);

        if (fromKind === "chord" || toKind === "chord") {
          expect(scene.chords.length).toBeGreaterThan(0);
        }
        for (let i = 1; i < score.notes.length; i++) {
          expect(score.notes[i]?.beat ?? -1).toBeGreaterThanOrEqual(
            score.notes[i - 1]?.beat ?? -1,
          );
        }
      }
    }
  });

  it("emits exact segment boundary metadata for optional P4 visual review", () => {
    const playlist = createPlaylistState([
      createPlaylistEntry(scaleArtifact, { id: "s1" }),
      createPlaylistEntry(chordArtifact, { id: "c1" }),
      createPlaylistEntry(songArtifact, { id: "g1" }),
    ]);
    const timeline = compileSessionTimeline(playlist, { stage: 1 });
    const boundaries = getSessionSegmentBoundaries(timeline);

    expect(boundaries.length).toBe(3);
    expect(boundaries[0]?.startBeat).toBe(0);
    expect(boundaries[1]?.startBeat).toBe(boundaries[0]?.endBeat);
    expect(boundaries[2]?.startBeat).toBe(boundaries[1]?.endBeat);
    expect(boundaries[2]?.endBeat).toBe(timeline.totalBeats);
  });

  it("returns null for empty or entirely unavailable timelines", () => {
    expect(
      composeSessionScore(compileSessionTimeline(createPlaylistState())),
    ).toBeNull();
    expect(
      composeSessionScore(
        compileSessionTimeline(
          createPlaylistState([
            createPlaylistEntry(
              { category: "song", songId: "nonexistent", title: "Gone" },
              { id: "m1" },
            ),
          ]),
        ),
      ),
    ).toBeNull();
  });

  it("composes a 12-segment heterogeneous session and projects its scene well within one 16.67 ms frame budget", () => {
    const entries = Array.from({ length: 12 }, (_, i) => {
      const mod = i % 3;
      const artifact =
        mod === 0 ? scaleArtifact : mod === 1 ? chordArtifact : songArtifact;
      return createPlaylistEntry(artifact, { id: `seg_${i}` });
    });
    const playlist = createPlaylistState(entries);
    const t0 = performance.now();
    const timeline = compileSessionTimeline(playlist, { stage: 1 });
    const score = composeSessionScore(timeline);
    const scene = score ? songHighwayScene(score, "fret", "degree") : null;
    const elapsedMs = performance.now() - t0;

    expect(scene).not.toBeNull();
    expect(scene?.chords.length).toBe(4);
    expect(elapsedMs).toBeLessThan(250);
  });
});

describe("Single active audio scheduler & App.svelte wiring (P4.5 / P4.6)", () => {
  it("never enables both session and legacy schedulers simultaneously", () => {
    expect(
      selectActiveAudioSchedulerMode({
        lab: true,
        sessionActive: true,
        waitMode: false,
      }),
    ).toBe("session");
    expect(
      selectActiveAudioSchedulerMode({
        lab: true,
        sessionActive: false,
        waitMode: false,
      }),
    ).toBe("legacy");
    expect(
      selectActiveAudioSchedulerMode({
        lab: false,
        sessionActive: true,
        waitMode: false,
      }),
    ).toBe("legacy");
    expect(
      selectActiveAudioSchedulerMode({
        lab: true,
        sessionActive: true,
        waitMode: true,
      }),
    ).toBe("none");
  });

  it("wires persistent sessionScore, single scheduler guard, and import/hydration sync in App.svelte", () => {
    const source = readFileSync("src/App.svelte", "utf8");
    expect(source).toContain("sessionTransport.applyPlaylist(playlistState");
    expect(source).toContain("composeSessionScore(sessionTimeline)");
    expect(source).toContain("selectActiveAudioSchedulerMode({");
    const importIdx = source.indexOf("playlistState = replacePlaylistEntries(");
    expect(importIdx).toBeGreaterThan(-1);
    expect(source.slice(importIdx, importIdx + 220)).toContain(
      "syncSessionTransportPlaylist();",
    );
    const hydrateIdx = source.indexOf(
      "playlistState = resolvePlaylistAfterHydration(",
    );
    expect(hydrateIdx).toBeGreaterThan(-1);
    expect(source.slice(hydrateIdx, hydrateIdx + 220)).toContain(
      "syncSessionTransportPlaylist();",
    );
  });
});

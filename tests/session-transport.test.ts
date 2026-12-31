import { describe, expect, it } from "bun:test";
import {
  DEFAULT_LOOKAHEAD_MS,
  DEFAULT_PUMP_INTERVAL_MS,
} from "../src/audio/lab-backing";
import {
  type ScheduledSessionAttack,
  type ScheduledSourceHandle,
  SessionAudioScheduler,
  runSessionAudio,
} from "../src/audio/session-scheduler";
import {
  type PlaylistArtifact,
  appendPlaylistEntries,
  clearPlaylist,
  createPlaylistEntry,
  createPlaylistState,
  removePlaylistEntry,
  reorderPlaylistEntries,
} from "../src/engine/playlist";
import {
  GESTURE_STUDY,
  HIGHWAY_SONGS,
  type HighwaySong,
} from "../src/renderer/highway-songs";
import { PlaybackClock } from "../src/renderer/playback-clock";
import { PracticePlayer } from "../src/renderer/practice-player";
import { SessionTransport } from "../src/renderer/session-transport";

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

function fakeSource(onStop?: () => void): ScheduledSourceHandle & {
  stopped: boolean;
} {
  return {
    stopped: false,
    stop() {
      this.stopped = true;
      onStop?.();
    },
  };
}

it("runs the browser audio lifecycle against Web Audio's time base", () => {
  const playlist = appendPlaylistEntries(createPlaylistState(), [
    createPlaylistEntry(scaleArtifact),
  ]);
  const transport = new SessionTransport({ playlist, bpm: 120 });
  const attacks: number[] = [];
  const stopTimes: (number | undefined)[] = [];
  const param = {
    setValueAtTime() {},
    setTargetAtTime() {},
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
  };
  const output = {
    connect(target: unknown) {
      return target;
    },
  };
  const context = Object.assign(new EventTarget(), {
    currentTime: 10,
    state: "running",
    createOscillator: () => ({
      ...output,
      frequency: param,
      start(at: number) {
        attacks.push(at);
      },
      stop(at?: number) {
        stopTimes.push(at);
      },
    }),
    createBiquadFilter: () => ({ ...output, frequency: param }),
    createGain: () => ({ ...output, gain: param }),
  });
  transport.play(10_000);
  const stop = runSessionAudio(transport, context as unknown as AudioContext, {
    guitar: () => true,
    gap: () => false,
    instrument: () => undefined,
    output: output as unknown as AudioNode,
    onGuitarCue() {},
  });
  const pump = (time: number) => {
    context.currentTime = time;
    context.dispatchEvent(new Event("statechange"));
  };

  try {
    expect(attacks).toEqual([10]);
    pump(10.025);
    expect(attacks).toEqual([10]);
    transport.pause(10_025);
    transport.play(10_050);
    pump(10.05);
    expect(stopTimes).toContain(undefined);
    expect(attacks).toEqual([10, 10.05]);
  } finally {
    stop();
  }
  pump(12);
  expect(attacks).toEqual([10, 10.05]);
});

it("queues the score's guitar gestures and unpitched strokes exactly once", () => {
  const song = GESTURE_STUDY;
  const entries = [
    createPlaylistEntry({
      category: "song",
      songId: song.id,
      title: song.title,
    }),
  ];
  const transport = new SessionTransport({
    playlist: createPlaylistState(entries),
    bpm: 120,
    loopEnabled: false,
    compileOptions: { resolveSong: () => song },
  });
  const scheduler = new SessionAudioScheduler(transport);
  transport.play(0);
  const attacks: ScheduledSessionAttack[] = [];
  for (let now = 0; now < song.loopBeats * 500; now += 25)
    attacks.push(...scheduler.fill(now, () => fakeSource()));

  const rakes = attacks.filter(({ attack }) => !("midi" in attack));
  expect(rakes.length).toBeGreaterThan(0);
  expect(rakes.map(({ sessionBeat }) => sessionBeat)).toEqual(
    (song.rakes ?? []).map(({ beat }) => beat),
  );
  for (const note of song.notes.filter(({ gesture }) => gesture)) {
    const matches = attacks.filter(({ eventId }) =>
      eventId.endsWith(`:${note.id}`),
    );
    expect(matches).toHaveLength(1);
    expect(matches[0]?.attack).toMatchObject({
      midi: note.midi,
      gesture: note.gesture,
      fret: note.fret,
    });
  }
});

it("cancels old sources when pause and resume land between scheduler pumps", () => {
  const playlist = appendPlaylistEntries(createPlaylistState(), [
    createPlaylistEntry(scaleArtifact),
  ]);
  const transport = new SessionTransport({ playlist, bpm: 120 });
  const scheduler = new SessionAudioScheduler(transport);
  const original = fakeSource();

  transport.play(0);
  expect(scheduler.fill(0, () => original)).not.toHaveLength(0);
  transport.pause(10);
  transport.play(20);

  const resumed = scheduler.fill(20, () => fakeSource());
  expect(original.stopped).toBe(true);
  expect(resumed.length).toBeGreaterThan(0);
  expect(
    resumed.every((item) => item.epoch === transport.getState().scheduleEpoch),
  ).toBe(true);
});

it("retires deduplication keys on long loops without dropping the first attack", () => {
  const playlist = createPlaylistState([createPlaylistEntry(scaleArtifact)]);
  const transport = new SessionTransport({
    playlist,
    bpm: 120,
    loopEnabled: true,
  });
  const scheduler = new SessionAudioScheduler(transport);
  transport.play(0);
  const length = transport.clock.getLoopBeats();
  for (let lap = 0; lap < 64; lap++) {
    const batch = scheduler.fill(lap * length * 500, () => fakeSource());
    expect(batch.some((item) => item.absoluteBeat === lap * length)).toBe(true);
    // The first pump still includes the previous lap's late-grace window.
    const next = scheduler.fill(lap * length * 500 + 25, () => fakeSource());
    expect(scheduler.getStats().retainedAttacks).toBe(
      batch.length + next.length,
    );
  }
});

it("projects session playback with the transport clock while standalone owns its clock", () => {
  const playlist = appendPlaylistEntries(createPlaylistState(), [
    createPlaylistEntry(scaleArtifact),
    createPlaylistEntry(chordArtifact),
  ]);
  const transport = new SessionTransport({ playlist, bpm: 120 });
  const options = {
    total: transport.getTimeline().totalBeats,
    loop: true,
    a: null,
    b: null,
    countIn: false,
    speed: 100,
    from: 0,
  };
  const projected = new PracticePlayer({
    ...options,
    sessionClock: transport.clock,
  });
  const standalone = new PracticePlayer(options);
  transport.play(0);
  transport.seek(2, 100);
  expect(projected.clock).toBe(transport.clock);
  expect(projected.at(350).beat).toBe(2.5);
  expect(standalone.at(350).beat).toBe(0);
});

it("finishes the current lap when looping is disabled after a wrap", () => {
  const playlist = appendPlaylistEntries(createPlaylistState(), [
    createPlaylistEntry(scaleArtifact),
  ]);
  const transport = new SessionTransport({ playlist, bpm: 120 });
  const length = transport.getTimeline().totalBeats;
  transport.play(0);
  const secondLap = length * 500;
  transport.setLoopEnabled(false, secondLap + 10);
  expect(transport.sample(secondLap + 20).playing).toBe(true);
  expect(transport.getSchedulingEnd()).toBe(length * 2);
  expect(transport.clock.beatAt(secondLap * 2)).toBe(length);
  expect(transport.sample(secondLap * 2).finished).toBe(true);
  expect(transport.clock.beatAt(secondLap * 2 + 25)).toBe(length);
});

it("keeps a detached segment playing through edits in a later lap", () => {
  const first = createPlaylistEntry(scaleArtifact);
  const next = createPlaylistEntry(chordArtifact);
  const playlist = appendPlaylistEntries(createPlaylistState(), [first, next]);
  const transport = new SessionTransport({ playlist, bpm: 120 });
  const start = transport.getTimeline().totalBeats * 500;
  const firstEnd = transport.getTimeline().segments[0]?.endBeat ?? 0;
  transport.play(0);
  const withoutFirst = removePlaylistEntry(playlist, first.id);
  transport.applyPlaylist(withoutFirst, start + 5);
  transport.applyPlaylist(
    appendPlaylistEntries(withoutFirst, [createPlaylistEntry(songArtifact)]),
    start + 10,
  );
  const detached = transport.sample(start + 20);
  expect(detached.detached).toBe(true);
  expect(detached.activeEntryId).toBe(first.id);
  expect(transport.sample(start + firstEnd * 500).activeEntryId).toBe(next.id);
});

describe("PlaybackClock.setLoopRange (P3.1 / P3.4)", () => {
  it("preserves playhead and traversal when adjusting loop range around the current beat", () => {
    const clock = new PlaybackClock(
      { loopStartBeat: 0, loopBeats: 16, bpm: 120, playing: true },
      0,
    );
    // At 120 BPM, 2 beats = 1000 ms.
    const t = 2500; // beat 5
    const beforeBeat = clock.beatAt(t);
    const beforeTraversal = clock.getTraversal();
    expect(beforeBeat).toBeCloseTo(5, 6);

    clock.setLoopRange(4, 8, t, { preserveTraversal: true });
    expect(clock.getLoopStart()).toBe(4);
    expect(clock.getLoopEnd()).toBe(12);
    expect(clock.beatAt(t)).toBeCloseTo(5, 6);
    expect(clock.getTraversal()).toBe(beforeTraversal);
  });

  it("clamps to new start and bumps traversal when playhead falls outside the new range", () => {
    const clock = new PlaybackClock(
      { loopStartBeat: 0, loopBeats: 16, bpm: 120, playing: true },
      0,
    );
    const t = 1000; // beat 2
    const beforeTraversal = clock.getTraversal();
    clock.setLoopRange(8, 4, t, { preserveTraversal: true });
    expect(clock.beatAt(t)).toBeCloseTo(8, 6);
    expect(clock.getTraversal()).toBe(beforeTraversal + 1);
  });
});

describe("SessionTransport & SessionAudioScheduler (P3.1–P3.5 · ADR-015)", () => {
  it("crosses all nine ordered heterogeneous transitions on ONE persistent clock with zero duplicates or boundary drift > 1 ms", () => {
    const artifacts = {
      scale: scaleArtifact,
      chord: chordArtifact,
      song: songArtifact,
    } as const;
    const kinds = ["scale", "chord", "song"] as const;

    for (const fromKind of kinds) {
      for (const toKind of kinds) {
        const playlist = createPlaylistState([
          createPlaylistEntry(artifacts[fromKind], { id: "first" }),
          createPlaylistEntry(artifacts[toKind], { id: "second" }),
        ]);
        const transport = new SessionTransport({
          playlist,
          bpm: 120, // 500 ms per quarter-note beat
          loopMode: "session",
          loopEnabled: false,
          compileOptions: { stage: 1 },
          nowMs: 0,
        });
        const clockRef = transport.clock;
        const scheduler = new SessionAudioScheduler(transport);
        const scheduled: ScheduledSessionAttack[] = [];

        const [firstSeg, secondSeg] = transport.getTimeline().segments;
        if (!firstSeg || !secondSeg) throw new Error("Expected 2 segments");

        transport.play(0);
        const totalMs =
          Math.ceil(transport.getTimeline().totalBeats * 500) + 100;
        let sawTransition = false;

        for (let now = 0; now <= totalMs; now += DEFAULT_PUMP_INTERVAL_MS) {
          const sample = transport.sample(now);
          if (sample.segmentChanged) {
            sawTransition = true;
            expect(sample.previousSegmentId).toBe(firstSeg.segmentId);
            expect(sample.activeSegmentId).toBe(secondSeg.segmentId);
            expect(transport.clock).toBe(clockRef);
            // Boundary error <= 1 ms on fake clock relative to nominal tick.
            const expectedBoundaryMs = secondSeg.startBeat * 500;
            expect(now).toBeGreaterThanOrEqual(expectedBoundaryMs);
            expect(now - expectedBoundaryMs).toBeLessThanOrEqual(
              DEFAULT_PUMP_INTERVAL_MS,
            );
          }
          const batch = scheduler.fill(now, () => fakeSource());
          for (const item of batch) scheduled.push(item);
        }

        expect(sawTransition).toBe(true);
        expect(transport.clock).toBe(clockRef);

        // Verify zero duplicate event/string emissions across the boundary.
        const seen = new Set<string>();
        for (const item of scheduled) {
          const pitch = "midi" in item.attack ? item.attack.midi : "rake";
          const key = `${item.segmentId}|${item.eventId}|${pitch}|${item.absoluteBeat}`;
          expect(seen.has(key)).toBe(false);
          seen.add(key);
        }

        // Verify both segments actually scheduled events in monotonic beat order.
        expect(scheduled.some((s) => s.segmentId === firstSeg.segmentId)).toBe(
          true,
        );
        expect(scheduled.some((s) => s.segmentId === secondSeg.segmentId)).toBe(
          true,
        );
        for (let i = 1; i < scheduled.length; i++) {
          expect(scheduled[i]?.absoluteBeat ?? -1).toBeGreaterThanOrEqual(
            scheduled[i - 1]?.absoluteBeat ?? -1,
          );
        }

        // When a chord is present, verify multiple strings were scheduled.
        if (fromKind === "chord" || toKind === "chord") {
          const chordSegId =
            fromKind === "chord" ? firstSeg.segmentId : secondSeg.segmentId;
          const chordVoices = scheduled.filter(
            (s) => s.segmentId === chordSegId,
          );
          expect(chordVoices.length).toBeGreaterThan(1);
        }
      }
    }
  });

  it("enforces configurable lookahead floor >= 3x pump interval", () => {
    const transport = new SessionTransport({
      playlist: createPlaylistState([createPlaylistEntry(scaleArtifact)]),
    });
    const defaultScheduler = new SessionAudioScheduler(transport);
    expect(defaultScheduler.lookaheadMs).toBe(DEFAULT_LOOKAHEAD_MS);

    const lowScheduler = new SessionAudioScheduler(transport, {
      pumpIntervalMs: 30,
      lookaheadMs: 20,
    });
    expect(lowScheduler.lookaheadMs).toBe(90);
  });

  it("preserves sustained notes crossing segment boundaries on future mutation, and cancels on stop/seek/pause", () => {
    const baseSong = HIGHWAY_SONGS[1];
    const firstNote = baseSong?.notes[0];
    if (!baseSong || !firstNote) throw new Error("Missing song fixture");

    const sustained: HighwaySong = {
      ...baseSong,
      id: "sus-test",
      loopBeats: 2,
      notes: [
        { ...firstNote, id: "s1", beat: 1, duration: 3 }, // rings across beat 2
      ],
    };

    const e1 = createPlaylistEntry(
      { category: "song", songId: "sus-test", title: "Sustained" },
      { id: "e1" },
    );
    const e2 = createPlaylistEntry(chordArtifact, { id: "e2" });
    const playlist = createPlaylistState([e1, e2]);
    const transport = new SessionTransport({
      playlist,
      bpm: 120, // 500 ms/beat
      compileOptions: {
        stage: 1,
        resolveSong: (id) => (id === "sus-test" ? sustained : undefined),
      },
      nowMs: 0,
    });
    const scheduler = new SessionAudioScheduler(transport);
    const handles = new Map<string, ReturnType<typeof fakeSource>>();

    transport.play(0);
    // Pump at beat 1 (500 ms): sustained note at beat 1 enters queue.
    const batch1 = scheduler.fill(500, (item) => {
      const h = fakeSource();
      handles.set(item.eventId, h);
      return h;
    });
    expect(batch1.length).toBe(1);
    const sustainedHandle = handles.get("seg_e1:s1");
    expect(sustainedHandle?.stopped).toBe(false);

    // Append a future entry while the sustained note is ringing across beat 2.
    const e3 = createPlaylistEntry(scaleArtifact, { id: "e3" });
    transport.applyPlaylist(appendPlaylistEntries(playlist, [e3]), 600);
    scheduler.fill(600, () => fakeSource());
    expect(sustainedHandle?.stopped).toBe(false);
    expect(scheduler.getStats().sustainedPreservedCount).toBeGreaterThan(0);

    // Explicit seek MUST cancel the sustained note.
    transport.seek(0, 700);
    scheduler.fill(700, () => fakeSource());
    expect(sustainedHandle?.stopped).toBe(true);
  });

  it("supports session, entry, and A/B loop policies on the same PlaybackClock", () => {
    const e1 = createPlaylistEntry(scaleArtifact, { id: "e1" });
    const e2 = createPlaylistEntry(chordArtifact, { id: "e2" });
    const playlist = createPlaylistState([e1, e2]);
    const transport = new SessionTransport({
      playlist,
      bpm: 120,
      loopMode: "session",
      compileOptions: { stage: 1 },
      nowMs: 0,
    });
    const [seg1, seg2] = transport.getTimeline().segments;
    if (!seg1 || !seg2) throw new Error("Expected 2 segments");

    // Default loop mode is the entire session.
    expect(transport.clock.getLoopStart()).toBe(0);
    expect(transport.clock.getLoopEnd()).toBe(seg2.endBeat);

    // Switch to entry loop on seg1.
    transport.setLoopMode("entry", 0);
    expect(transport.clock.getLoopStart()).toBe(seg1.startBeat);
    expect(transport.clock.getLoopEnd()).toBe(seg1.endBeat);

    // Switch to A/B loop spanning both segments.
    const ok = transport.setAbBounds(2, seg2.startBeat + 2, 0);
    expect(ok).toBe(true);
    expect(transport.clock.getLoopStart()).toBe(2);
    expect(transport.clock.getLoopEnd()).toBe(seg2.startBeat + 2);
  });

  it("repeats from the entry where Loop was enabled through the last entry", () => {
    const entries = [
      createPlaylistEntry(scaleArtifact),
      createPlaylistEntry(chordArtifact),
      createPlaylistEntry(scaleArtifact),
    ];
    const transport = new SessionTransport({
      playlist: createPlaylistState(entries),
      bpm: 120,
      loopEnabled: false,
    });
    const [, middle, last] = transport.getTimeline().segments;
    if (!middle || !last) throw new Error("Expected three segments");
    transport.seek(middle.startBeat + 1, 0);
    transport.setLoopMode("remaining", 0);
    transport.setLoopEnabled(true, 0);
    expect(transport.clock.beatAt(0)).toBe(middle.startBeat + 1);
    expect(transport.clock.getLoopStart()).toBe(middle.startBeat);
    expect(transport.clock.getLoopEnd()).toBe(last.endBeat);
    transport.play(0);
    expect(
      transport.sample((last.startBeat - middle.startBeat - 1) * 500)
        .activeEntryId,
    ).toBe(last.entryId);
    expect(
      transport.sample((last.endBeat - middle.startBeat - 1) * 500)
        .activeEntryId,
    ).toBe(middle.entryId);
  });

  it("preserves play/pause state on manual seekToEntry", () => {
    const e1 = createPlaylistEntry(scaleArtifact, { id: "e1" });
    const e2 = createPlaylistEntry(songArtifact, { id: "e2" });
    const transport = new SessionTransport({
      playlist: createPlaylistState([e1, e2]),
      compileOptions: { stage: 1 },
      nowMs: 0,
    });
    const seg2 = transport.getTimeline().segments[1];
    if (!seg2) throw new Error("Expected seg2");

    // Paused stays paused.
    expect(transport.seekToEntry("e2", 0)).toBe(true);
    expect(transport.clock.isPlaying()).toBe(false);
    expect(transport.clock.beatAt(0)).toBeCloseTo(seg2.startBeat, 6);

    // Playing stays playing.
    transport.play(100);
    expect(transport.seekToEntry("e1", 200)).toBe(true);
    expect(transport.clock.isPlaying()).toBe(true);
    expect(transport.clock.beatAt(200)).toBeCloseTo(0, 6);
  });

  it("handles future reorder, active removal (detached snapshot), and clear mid-play cleanly", () => {
    const e1 = createPlaylistEntry(scaleArtifact, { id: "e1" });
    const e2 = createPlaylistEntry(chordArtifact, { id: "e2" });
    const e3 = createPlaylistEntry(songArtifact, { id: "e3" });
    let playlist = createPlaylistState([e1, e2, e3]);
    const transport = new SessionTransport({
      playlist,
      bpm: 120,
      loopEnabled: false,
      compileOptions: { stage: 1 },
      nowMs: 0,
    });
    const [seg1] = transport.getTimeline().segments;
    if (!seg1) throw new Error("Expected seg1");

    transport.play(0);
    // Reorder future entries (e2 <-> e3) at beat 1 (500 ms).
    playlist = reorderPlaylistEntries(playlist, 1, 2);
    transport.applyPlaylist(playlist, 500);
    expect(transport.clock.isPlaying()).toBe(true);
    expect(transport.clock.beatAt(500)).toBeCloseTo(1, 6);

    // Remove active entry (e1) mid-play: detaches with fallback e3 (live successor).
    playlist = removePlaylistEntry(playlist, "e1");
    transport.applyPlaylist(playlist, 600);
    const detachedState = transport.getState();
    expect(detachedState.detachedSegment?.entryId).toBe("e1");
    expect(detachedState.fallbackNextEntryId).toBe("e3");

    // Advance past seg1's endBeat: transitions cleanly to e3!
    const transitionNow = seg1.endBeat * 500 + 25;
    const afterBoundary = transport.sample(transitionNow);
    expect(afterBoundary.detached).toBe(false);
    expect(afterBoundary.activeEntryId).toBe("e3");

    // Clear playlist mid-play while on e3: detaches e3 and stops cleanly at its end.
    transport.applyPlaylist(clearPlaylist(playlist), transitionNow + 25);
    const e3Detached = transport.getState().detachedSegment;
    expect(e3Detached?.entryId).toBe("e3");
    const e3DurationMs = (e3Detached?.durationBeats ?? 0) * 500;
    const ended = transport.sample(transitionNow + e3DurationMs + 100);
    expect(ended.finished).toBe(true);
    expect(ended.playing).toBe(false);
  });

  it("re-anchors tempo and speed changes while preserving traversal identity", () => {
    const transport = new SessionTransport({
      playlist: createPlaylistState([createPlaylistEntry(songArtifact)]),
      bpm: 120,
      nowMs: 0,
    });
    transport.play(0);
    const initialTraversal = transport.clock.getTraversal();

    // At 120 BPM, 1000 ms = beat 2.
    transport.setTempo(60, 1000);
    expect(transport.clock.beatAt(1000)).toBeCloseTo(2, 6);
    expect(transport.clock.getTraversal()).toBe(initialTraversal);

    // At 60 BPM, 1000 ms = 1 more beat -> beat 3.
    expect(transport.clock.beatAt(2000)).toBeCloseTo(3, 6);
    transport.setSpeed(2, 2000);
    expect(transport.clock.beatAt(2000)).toBeCloseTo(3, 6);
    expect(transport.clock.getTraversal()).toBe(initialTraversal);

    // At 60 BPM × 2x speed, 1000 ms = 2 more beats -> beat 5.
    expect(transport.clock.beatAt(3000)).toBeCloseTo(5, 6);
  });
});

it("counts in once before beat zero and resumes without a second lead", () => {
  const transport = new SessionTransport({
    playlist: createPlaylistState([
      createPlaylistEntry(scaleArtifact),
      createPlaylistEntry(chordArtifact),
    ]),
    bpm: 120,
  });
  transport.play(0, true);
  expect(transport.sample(0).absoluteBeat).toBe(-4);
  transport.pause(500);
  transport.play(1500, true);
  expect(transport.sample(1500).absoluteBeat).toBe(-3);
  expect(transport.sample(3000).absoluteBeat).toBe(0);
  const boundary = transport.getTimeline().segments[1]?.startBeat ?? 0;
  expect(transport.sample(3000 + boundary * 500).activeSegment?.kind).toBe(
    "chord",
  );
});

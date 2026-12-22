import { expect, it } from "bun:test";
import { midiToNotation } from "../src/engine/notation";
import { STANDARD_TUNING } from "../src/engine/technique";
import {
  EM_STUDY,
  GESTURE_STUDY,
  HIGHWAY_SONGS,
  VOICE_STUDY,
  buildSong,
  songHighwayScene,
} from "../src/renderer/highway-songs";
import { PlaybackClock } from "../src/renderer/playback-clock";
import { loopBoundary, loopSection } from "../src/renderer/player-lab";
import {
  noteSpans,
  projectRhythmEvents,
  songRhythmChart,
} from "../src/renderer/rhythm-chart";
import { engrave, techniqueRanges } from "../src/ui/components/engraving";
import { markProjection } from "../src/ui/components/projection-marker";
import { layoutStaff, staffMetrics } from "../src/ui/components/staff";
import { FIGURES, PHRASE, WRITING_STUDY } from "../src/ui/styleguide-writing";

it("distinguishes an omitted duration from malformed or unplayable tokens without moving the catalog", () => {
  const parse = (token: string) =>
    buildSong({ ...HIGHWAY_SONGS[0], notes: `E4 ${token}` });
  expect(parse("F4").notes.map((n) => n.duration)).toEqual([1, 1]);
  for (const token of [
    "H4",
    "E1",
    "E7",
    "F4/",
    "F4/0",
    "F4/.5s",
    "F4/0.6",
    "F4/1/bad/extra",
  ]) {
    expect(() => parse(token)).toThrow(`token 2 (${token})`);
  }
  expect(HIGHWAY_SONGS.flatMap((s) => s.notes)).toHaveLength(131);
  const meter = { pickup: 0, beatsPerBar: 3, mainPulseOffsets: [0, 1, 2] };
  expect(() =>
    projectRhythmEvents(
      [{ id: "third", kind: "rest", beat: 0, duration: 1 / 3 }],
      meter,
    ),
  ).toThrow("at third");
});

it("moves written positions only, for both spacings, open strings, capo, enharmonics and unisons", () => {
  const meter = { pickup: 0, beatsPerBar: 4, mainPulseOffsets: [0, 1, 2, 3] };
  for (const capo of [0, 2]) {
    const notes = STANDARD_TUNING.map((open, string) => ({
      id: String(string),
      kind: "note" as const,
      string,
      fret: 0,
      midi: open + capo,
      beat: string,
      duration: 1,
    }));
    const chart = projectRhythmEvents(notes, meter, { capo });
    const events = notes.map((n) => ({
      ...n,
      value: 4 as const,
      pitchClass: n.midi % 12,
      octave: midiToNotation(n.midi).octave,
    }));
    const guitar = layoutStaff(events, { staffPitch: "guitar" });
    const concert = layoutStaff(events, { staffPitch: "concert" });
    for (const [i, n] of guitar.events.entries()) {
      const other = concert.events[i];
      expect(other?.x).toBe(n.x);
      expect(other?.y).toBe(n.y + 28);
      expect(other?.event).toBe(n.event);
    }
    for (const example of [chart, FIGURES.events, PHRASE.events]) {
      const snapshot = structuredClone(example);
      const a = engrave(example, "concert", 6);
      const b = engrave(example, "guitar", 6);
      for (const e of example) {
        if (e.kind !== "note") continue;
        expect(a.get(e.id)?.step).toBe(e.step);
        expect(b.get(e.id)?.step).toBe((e.step ?? 0) + 7);
        expect(a.get(e.id)?.position).toBe(b.get(e.id)?.position);
      }
      expect(example).toEqual(snapshot);
    }
  }
  expect(PHRASE.events[0]?.spelling).toBe("D♭");
  for (const gap of [6, 8]) {
    const m = staffMetrics(gap);
    expect(m.step * 2).toBe(gap);
    expect(m.ledgerRadius).toBeGreaterThan(m.rx);
    expect(m.accidentalOffset - 4).toBeGreaterThan(m.rx);
    expect(m.stemOffset + m.stemWidth / 2).toBeGreaterThan(m.rx);
    expect(m.dotOffset - 2).toBeGreaterThan(m.rx);
    expect(m.tieMargin).toBeGreaterThan(m.ry);
    expect(m.stemLength).toBeGreaterThanOrEqual(3 * gap);
  }
});

it("engraves explicit stacks while independent voices retain separate durations and rests", () => {
  const { events } = songRhythmChart(VOICE_STUDY);
  for (const pitch of ["concert", "guitar"] as const) {
    const p = engrave(events, pitch, 6);
    for (const beat of [0, 4, 6, 8]) {
      const notes = events.filter((e) => e.beat === beat);
      const group = notes.map((n) => p.get(n.id));
      expect(group.filter((g) => g?.stem)).toHaveLength(beat === 8 ? 2 : 1);
      const ledgers = group.flatMap((g) => g?.ledgers ?? []);
      expect(new Set(ledgers).size).toBe(ledgers.length);
      if (beat === 0) {
        expect(notes.map((n) => n.accidental)).toEqual([1, 1]);
        expect(group[0]?.head).not.toBe(group[1]?.head);
        expect(group[0]?.accidental).not.toBe(group[1]?.accidental);
      } else if (beat === 8) {
        expect(group[0]?.down).not.toBe(group[1]?.down);
        expect(notes.map((n) => n.duration)).toEqual([2, 1]);
      } else {
        expect(notes).toHaveLength(6);
        expect(
          notes.every((e) => e.strum === (beat === 4 ? "down" : "up")),
        ).toBe(true);
        expect(group.filter((g) => g?.picking)).toHaveLength(1);
      }
    }
    expect(events.find((e) => e.id === "upper-rest")).toMatchObject({
      voice: "upper",
      attack: false,
    });
  }
});

it("clips legato links and muted ranges by membership, never treating internal targets as attacks", () => {
  const links = techniqueRanges(
    songRhythmChart(loopSection(EM_STUDY, 4, 7)).events,
  );
  expect(links.map((l) => [l.kind, l.start, l.end])).toEqual([
    ["link", 0, 0.5],
    ["link", 0.5, 1],
  ]);
  expect(links[0]?.members[1]).toBe(links[1]?.members[0]);
  expect(
    songRhythmChart(loopSection(EM_STUDY, 4.5, 7)).events[0]?.strum,
  ).toBeUndefined();
  const cut = techniqueRanges(
    songRhythmChart(loopSection(EM_STUDY, 4.5, 7)).events,
  );
  expect(cut.map((r) => r.label)).toEqual(["P"]);
  const mutes = techniqueRanges(
    songRhythmChart(loopSection(EM_STUDY, 16.5, 17.5)).events,
  );
  expect(mutes).toHaveLength(1);
  expect(mutes[0]?.members).toHaveLength(2);
  expect(mutes[0]?.end).toBe(1);
  const gestures = songRhythmChart(loopSection(GESTURE_STUDY, 16, 24)).events;
  expect(
    techniqueRanges(gestures).map((r) => [r.kind, r.members.length]),
  ).toEqual(gestures.map(() => ["internal", 1]));
  expect(gestures).toHaveLength(5);
});

it("replays the writing specimen with a single tied attack and complete triplets only", () => {
  const s = WRITING_STUDY;
  const chart = songRhythmChart(s);
  expect(chart.events.filter((e) => e.tuplet).map((e) => e.beat)).toEqual([
    0,
    1 / 3,
    2 / 3,
  ]);
  expect(chart.events.find((e) => e.tieFrom)).toMatchObject({
    beat: 3,
    tieFrom: "hold",
    attack: false,
    strum: undefined,
  });
  expect(noteSpans(chart.events)).toEqual(noteSpans(PHRASE.events));
  expect(loopBoundary(s, 1 / 3)).toBe(false);
  expect(loopBoundary(s, 2 / 3)).toBe(false);
  for (const a of s.notes)
    for (const b of [...s.notes.map((n) => n.beat), s.loopBeats]) {
      if (a.beat < b && loopBoundary(s, a.beat) && loopBoundary(s, b))
        expect(() => songRhythmChart(loopSection(s, a.beat, b))).not.toThrow();
    }
});

it("compares scheduled and first observed Staff, TAB and neck IDs over two laps and a tempo change", () => {
  for (const song of [
    WRITING_STUDY,
    HIGHWAY_SONGS[1],
    VOICE_STUDY,
    loopSection(EM_STUDY, 4.5, 7),
  ]) {
    if (!song) throw Error("Missing fixture");
    const chart = songRhythmChart(song);
    const scene = songHighwayScene(song);
    const clock = new PlaybackClock({ ...song, bpm: 80 });
    const views = [chart.events, scene.attacks ?? [], song.notes];
    const end = song.loopBeats * 750;
    for (const lap of [0, 1]) {
      if (lap) clock.configure(song.loopBeats, 120, end);
      const ms = clock.millisecondsPerQuarter();
      for (const [i, note] of song.notes.entries()) {
        if (note.beat === song.notes[i + 1]?.beat) continue;
        const target = lap * end + note.beat * ms;
        const frame = Math.ceil(target / 16.67) * 16.67;
        expect(frame - target).toBeLessThan(16.67);
        const position = clock.loopAt(frame);
        for (const events of views) {
          const marker = { dataset: {} };
          markProjection(marker, events, position);
          expect(marker.dataset).toMatchObject({
            eventId: note.id,
            lap: String(lap),
            traversal: "0",
          });
        }
      }
    }
  }
});

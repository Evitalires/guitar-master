import { describe, expect, it } from "bun:test";
import {
  HIGHWAY_HIT_LATERAL,
  HIGHWAY_TRAVEL_SPAN,
  SONG_GUTTER,
  projectTravelPoint,
  resolveHighwayProjection,
  wrapLateral,
} from "../src/renderer/highway-projection";
import {
  HIGHWAY_OPEN_MIDI,
  HIGHWAY_SONGS,
  displayBeat,
  getHighwaySong,
  highwayNoteLabel,
  latestAttack,
  notationValueForBeats,
  songBarVoicing,
  songHighwayScene,
  songScrollSpeed,
  songStaffEvents,
  withDegreeRoot,
} from "../src/renderer/highway-songs";
import { PlaybackClock } from "../src/renderer/playback-clock";
import { songRhythmChart } from "../src/renderer/rhythm-chart";

describe("highway songs", () => {
  it("shares event identity, degree and attack position across two laps of all five melodies", () => {
    const degrees = [
      "1",
      "b2",
      "2",
      "b3",
      "3",
      "4",
      "b5",
      "5",
      "b6",
      "6",
      "b7",
      "7",
    ];
    const families = [
      "root",
      "second",
      "third",
      "fourth",
      "fifth",
      "sixth",
      "seventh",
    ] as const;
    let count = 0;
    for (const song of HIGHWAY_SONGS) {
      const start = 60547.72727272727;
      const clock = new PlaybackClock(song, start);
      const staff = songRhythmChart(song);
      const scene = songHighwayScene(song);
      const projection = resolveHighwayProjection({
        width: 760,
        songLoopBeats: song.loopBeats,
      });
      for (const lap of [0, 1]) {
        for (const [index, note] of song.notes.entries()) {
          const now =
            start + ((lap * song.loopBeats + note.beat) * 60000) / song.bpm;
          const position = clock.loopAt(now);
          expect(position.lap).toBe(lap);
          const cell = song.notes.filter(
            (other) => note.fret === other.fret && note.string === other.string,
          );
          const current = latestAttack(cell, position.beat);
          const pill = scene.notes[index];
          if (!current || !pill) throw new Error(note.id);
          expect(current.id).toBe(note.id);
          expect(staff.events[index]?.id).toBe(note.id);
          expect(pill.id).toBe(note.id);
          const degree = degrees[(note.pitchClass - note.chordRoot + 12) % 12];
          const family = families[Number(degree?.at(-1)) - 1];
          if (!degree || !family) throw new Error(note.id);
          expect(current.degree).toBe(degree);
          expect(pill.interval).toBe(family);
          const scroll =
            clock.progressAt(now) * HIGHWAY_TRAVEL_SPAN - HIGHWAY_HIT_LATERAL;
          expect(
            projectTravelPoint(pill.x, pill.z, scroll, projection).x +
              SONG_GUTTER,
          ).toBeCloseTo(84, 8);
          for (const events of [staff.events, scene.attacks ?? []]) {
            expect(displayBeat(events, position.beat, true)).toBe(note.beat);
            expect(displayBeat(events, note.beat + 0.3, true)).toBe(note.beat);
            expect(displayBeat(events, note.beat + 0.3, false)).toBe(
              note.beat + 0.3,
            );
          }
          count++;
        }
      }
    }
    expect(count).toBe(120);
  });

  it("separates Ode's two open E attacks, and changes the G degree only with chord reference", () => {
    const ode = HIGHWAY_SONGS[0];
    const fixed = withDegreeRoot(ode, 0);
    const first = latestAttack(ode.notes, 0);
    expect(latestAttack(ode.notes, 0.999)).toBe(first);
    expect(latestAttack(ode.notes, 1)?.id).not.toBe(first?.id);
    expect(ode.notes.slice(3, 5).map((n) => n.degree)).toEqual(["5", "1"]);
    expect(fixed.notes.slice(3, 5).map((n) => n.degree)).toEqual(["5", "5"]);
    expect(songHighwayScene(fixed, "fret", "layers").notes[2]?.layer).toBe(
      "scale",
    );
    expect(songHighwayScene(ode).notes[2]?.interval).toBe("fourth");
    const projection = resolveHighwayProjection({
      width: 600,
      songLoopBeats: ode.loopBeats,
    });
    const f = (2 * HIGHWAY_TRAVEL_SPAN) / ode.loopBeats;
    for (const z of [0, 0.5, 1]) {
      expect(
        projectTravelPoint(f, z, -HIGHWAY_HIT_LATERAL, projection).x +
          SONG_GUTTER,
      ).toBeCloseTo(84 + 160, 8);
      const last =
        (15 * HIGHWAY_TRAVEL_SPAN) / ode.loopBeats - HIGHWAY_HIT_LATERAL;
      expect(
        projectTravelPoint(0, z, last, projection).x + SONG_GUTTER,
      ).toBeCloseTo(84 + 80, 8);
    }
  });

  it("keeps every string/fret pair on the written pitch", () => {
    for (const song of HIGHWAY_SONGS) {
      expect(song.notes.length).toBeGreaterThan(0);

      for (const note of song.notes) {
        expect(note.string).toBeGreaterThanOrEqual(0);
        expect(note.string).toBeLessThanOrEqual(5);
        expect(note.fret).toBeGreaterThanOrEqual(0);
        expect(note.fret).toBeLessThanOrEqual(8);
        expect((HIGHWAY_OPEN_MIDI[note.string] ?? 0) + note.fret).toBe(
          note.midi,
        );
        expect(note.beat).toBeGreaterThanOrEqual(0);
        expect(note.beat).toBeLessThan(song.loopBeats);
        expect(note.duration).toBeGreaterThan(0);
        expect(note.noteName.length).toBeGreaterThan(0);
      }
    }
  });

  it("spaces notes by beat and derives a tempo-correct scroll speed", () => {
    for (const song of HIGHWAY_SONGS) {
      const scene = songHighwayScene(song, "fret");
      expect(scene.notes).toHaveLength(song.notes.length);
      expect(scene.chords).toHaveLength(0);

      for (let index = 0; index < song.notes.length; index += 1) {
        const note = song.notes[index];
        const pill = scene.notes[index];
        if (!note || !pill) {
          continue;
        }
        expect(pill.x).toBeCloseTo(
          (note.beat / song.loopBeats) * HIGHWAY_TRAVEL_SPAN,
          10,
        );
      }

      expect(songScrollSpeed(song)).toBeGreaterThan(0);
    }

    // Ode to Joy: 80 BPM over 16 beats is a 12-second loop.
    const ode = getHighwaySong("ode-to-joy");
    expect(songScrollSpeed(ode)).toBeCloseTo(HIGHWAY_TRAVEL_SPAN / 12, 10);

    // One beat of travel takes exactly one beat of real time.
    const oneBeatTravel = (1 / ode.loopBeats) * HIGHWAY_TRAVEL_SPAN;
    expect(oneBeatTravel / songScrollSpeed(ode)).toBeCloseTo(60 / ode.bpm, 10);
  });

  it("puts every note on the hit line exactly on its beat", () => {
    for (const song of HIGHWAY_SONGS) {
      const scene = songHighwayScene(song, "fret");
      const clock = new PlaybackClock(
        { loopBeats: song.loopBeats, bpm: song.bpm, playing: false },
        0,
      );

      for (let index = 0; index < song.notes.length; index += 1) {
        const note = song.notes[index];
        const pill = scene.notes[index];
        if (!note || !pill) {
          continue;
        }
        clock.seek(note.beat, 0);
        const scroll =
          clock.progressAt(0) * HIGHWAY_TRAVEL_SPAN - HIGHWAY_HIT_LATERAL;
        expect(wrapLateral(pill.x, scroll)).toBeCloseTo(
          HIGHWAY_HIT_LATERAL,
          10,
        );
      }
    }
  });

  it("swaps labels without moving the scene", () => {
    const song = getHighwaySong("ode-to-joy");
    const first = song.notes[0];
    expect(first).toBeDefined();
    if (!first) {
      return;
    }

    const tab = songHighwayScene(song, "fret");
    const notes = songHighwayScene(song, "note");
    const both = songHighwayScene(song, "fret-note");

    expect(tab.notes[0]?.label).toBe(String(first.fret));
    expect(notes.notes[0]?.label).toBe(first.noteName);
    expect(both.notes[0]?.label).toBe(`${first.fret}·${first.noteName}`);
    expect(notes.notes[0]?.x).toBe(tab.notes[0]?.x);
    expect(both.notes[0]?.x).toBe(tab.notes[0]?.x);

    expect(highwayNoteLabel(first, "interval")).toBe(
      first.interval === "root"
        ? "R"
        : first.interval === "third"
          ? "3"
          : first.interval === "fifth"
            ? "5"
            : "7",
    );
  });

  it("windows each bar and keeps frets inside the diagram", () => {
    for (const song of HIGHWAY_SONGS) {
      for (let bar = 0; bar < song.bars; bar += 1) {
        const voicing = songBarVoicing(song, bar);
        expect(voicing.startFret).toBeGreaterThanOrEqual(1);
        expect(voicing.fretCount).toBeGreaterThanOrEqual(5);

        for (const note of voicing.notes) {
          expect(note.fret).toBeGreaterThanOrEqual(1);
          expect(note.fret).toBeLessThanOrEqual(voicing.fretCount);
          expect(
            ((HIGHWAY_OPEN_MIDI[note.string] ?? 0) + note.absoluteFret) % 12,
          ).toBe(note.pitchClass);
        }
      }
    }

    // Ode to Joy opens on the high e string, so bar one has an open string.
    const firstBar = songBarVoicing(getHighwaySong("ode-to-joy"), 0);
    expect(firstBar.openStrings.length).toBeGreaterThan(0);
  });

  it("maps beat durations to drawable note values", () => {
    expect(notationValueForBeats(4)).toEqual({ value: 1, dotted: false });
    expect(notationValueForBeats(3)).toEqual({ value: 2, dotted: true });
    expect(notationValueForBeats(2)).toEqual({ value: 2, dotted: false });
    expect(notationValueForBeats(1.5)).toEqual({ value: 4, dotted: true });
    expect(notationValueForBeats(1)).toEqual({ value: 4, dotted: false });
    expect(notationValueForBeats(0.5)).toEqual({ value: 8, dotted: false });
    expect(notationValueForBeats(0.25)).toEqual({ value: 16, dotted: false });
  });

  it("writes the staff in concert pitch with the tab position", () => {
    for (const song of HIGHWAY_SONGS) {
      const events = songStaffEvents(song);
      expect(events).toHaveLength(song.notes.length);

      for (let index = 0; index < events.length; index += 1) {
        const event = events[index];
        const note = song.notes[index];
        if (!event || !note) {
          continue;
        }
        const duration = notationValueForBeats(note.duration);
        expect(event.kind).toBe("note");
        if (event.kind !== "note") {
          continue;
        }
        expect(event.pitchClass).toBe(note.pitchClass);
        expect(event.octave).toBe(note.octave);
        expect(event.string).toBe(note.string);
        expect(event.fret).toBe(note.fret);
        expect(event.value).toBe(duration.value);
        expect(event.dotted).toBe(duration.dotted);
      }
    }

    // Open high e and B-string fret one both read as C4/E4 concert pitch.
    const ode = songStaffEvents(getHighwaySong("ode-to-joy"));
    expect(ode[0]).toMatchObject({ pitchClass: 4, octave: 4, fret: 0 });
  });

  it("projects every note onto the scrolling rhythm chart", () => {
    for (const song of HIGHWAY_SONGS) {
      const chart = songRhythmChart(song);
      expect(chart.title).toBe(song.title);
      expect(chart.bpm).toBe(song.bpm);
      expect(chart.timeSignature).toEqual(song.timeSignature);
      expect(chart.beatsPerBar).toBe(song.beatsPerBar);
      expect(chart.pickup).toBe(song.pickup);
      expect(chart.bars).toBe(song.bars);
      expect(chart.loopBeats).toBe(song.loopBeats);
      expect(chart.events).toHaveLength(song.notes.length);
      expect(chart.chords).toHaveLength(song.bars);

      for (let index = 0; index < chart.events.length; index += 1) {
        const event = chart.events[index];
        const note = song.notes[index];
        if (!event || !note) {
          continue;
        }
        const duration = notationValueForBeats(note.duration);
        expect(event.kind).toBe("note");
        expect(event.beat).toBeCloseTo(note.beat, 10);
        expect(event.duration).toBeCloseTo(note.duration, 10);
        expect(event.value).toBe(duration.value);
        expect(event.dotted).toBe(duration.dotted);
        expect(event.syllable ?? "").toBe(note.syllable);
        // Concert pitch travels with every note so the staff can engrave it.
        expect(event.midi).toBe(note.midi);
        const letterIndex = "CDEFGAB".indexOf(note.noteName.charAt(0));
        expect(letterIndex).toBeGreaterThanOrEqual(0);
        expect(event.step).toBe(note.octave * 7 + letterIndex);
      }
    }
  });

  it("keeps written values, beams and strums on the rhythm staff", () => {
    const ode = songRhythmChart(getHighwaySong("ode-to-joy"));
    expect(ode.events.find((event) => event.beat === 12)).toMatchObject({
      value: 4,
      dotted: true,
      strum: "down",
    });
    expect(ode.events.find((event) => event.beat === 13.5)).toMatchObject({
      value: 8,
      dotted: false,
      strum: "up",
    });
    // Ode to Joy is all quarters, so nothing is beamed.
    expect(ode.events.some((event) => event.beam)).toBe(false);

    const amazing = songRhythmChart(getHighwaySong("amazing-grace"));
    expect(amazing.pickup).toBe(1);
    expect(amazing.beatsPerBar).toBe(3);
    // The pickup note sits before bar one and carries the tail count.
    expect(amazing.events[0]).toMatchObject({ beat: 0, strum: "down" });
    expect(amazing.counts[0]).toMatchObject({ beat: 0, text: "3" });
    // "ing grace" is two eighths sharing one beam.
    const beamed = amazing.events.filter((event) => event.beam);
    expect(beamed).toHaveLength(2);
    expect(beamed[0]?.beam).toBe(beamed[1]?.beam);
    expect(beamed.map((event) => event.value)).toEqual([8, 8]);

    const row = songRhythmChart(getHighwaySong("row-row-row"));
    expect(row.beatsPerBar).toBe(3);
    // 6/8 counts six eighths per bar: 1 2 3 4 5 6.
    const firstBar = row.counts.filter(
      (count) => count.beat >= 0 && count.beat < 3,
    );
    expect(firstBar.map((count) => count.text)).toEqual([
      "1",
      "2",
      "3",
      "4",
      "5",
      "6",
    ]);
    // Alternating strums follow the eighth-note pulse.
    expect(row.events.find((event) => event.beat === 4)).toMatchObject({
      value: 8,
      strum: "down",
    });
    expect(row.events.find((event) => event.beat === 4.5)).toMatchObject({
      value: 4,
      strum: "up",
    });

    // Greensleeves starts with a half-beat pickup in 6/8.
    const greensleeves = songRhythmChart(getHighwaySong("greensleeves"));
    expect(greensleeves.pickup).toBe(0.5);
    expect(greensleeves.bars).toBe(4);
    expect(greensleeves.events[0]?.beat).toBe(0);
    expect(greensleeves.counts[0]).toMatchObject({ beat: 0, text: "6" });

    // Jingle Bells closes on a whole note; Amazing Grace has half notes.
    const jingle = songRhythmChart(getHighwaySong("jingle-bells"));
    expect(jingle.events[jingle.events.length - 1]).toMatchObject({
      value: 1,
      dotted: false,
    });
    const amazingHalves = songRhythmChart(
      getHighwaySong("amazing-grace"),
    ).events.filter((event) => event.value === 2);
    expect(amazingHalves.length).toBeGreaterThan(0);
  });
});

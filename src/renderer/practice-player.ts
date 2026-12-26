import { guitarString } from "../engine/technique";
import type { NoteEvent } from "../engine/types";
import type { HighwaySong } from "./highway-songs";
import { PlaybackClock } from "./playback-clock";
import { type LabPulse, labPulses } from "./player-lab";
import { songRhythmChart } from "./rhythm-chart";

export function practiceSong(
  song: HighwaySong,
): (NoteEvent & { id: string })[] {
  return song.notes.map((note) => {
    const degree = Number(note.degree.replace(/^[b#]/, ""));
    const syllable = ["Do", "Re", "Mi", "Fa", "Sol", "La", "Si"][degree - 1];
    return {
      kind: "note",
      id: note.id,
      beat: note.beat,
      duration: note.duration,
      pitchClass: note.pitchClass,
      row: guitarString(note).row,
      fret: note.fret,
      noteName: note.noteName,
      degree,
      intervalLabel: note.degree,
      solfege:
        (syllable ?? "") +
        (note.degree.startsWith("b")
          ? "♭"
          : note.degree.startsWith("#")
            ? "♯"
            : ""),
    };
  });
}

/** Clock and cue planner operate relative to A. The lane and roll retain
 * original event positions and indices. No drawing callback owns time. */
export class PracticePlayer {
  readonly clock: PlaybackClock;
  readonly pulses: LabPulse[];
  readonly start: number;
  readonly end: number;
  readonly loop: boolean;
  private readonly session: boolean;

  constructor(options: {
    song?: HighwaySong;
    total: number;
    loop: boolean;
    a: number | null;
    b: number | null;
    countIn: boolean;
    speed: number;
    from: number;
    sessionClock?: PlaybackClock;
  }) {
    const { song, total, loop, a, b, countIn, speed, from, sessionClock } =
      options;
    this.session = sessionClock !== undefined;
    this.start = loop ? (a ?? 0) : 0;
    this.end = loop ? (b ?? total) : total;
    this.loop = loop;
    const startBeat =
      from >= this.start && from < this.end ? from - this.start : 0;
    const lead =
      countIn && !this.start && !startBeat
        ? song
          ? song.beatsPerBar - song.pickup
          : 4
        : 0;
    this.clock =
      sessionClock ??
      new PlaybackClock({
        loopBeats: this.end - this.start,
        bpm: song?.bpm ?? 100,
        playing: false,
        startBeat,
        countInBeats: lead,
      });
    if (!sessionClock) this.clock.setSpeed(speed / 100, 0);
    const source = song
      ? labPulses(songRhythmChart(song))
      : Array.from({ length: Math.ceil(total) + 4 }, (_, i) => ({
          beat: i - 4,
          count: String(1 + (i % 4)),
          downbeat: i % 4 === 0,
        }));
    this.pulses = source
      .filter(
        (pulse) => pulse.beat >= this.start - lead && pulse.beat < this.end,
      )
      .map((pulse) => ({ ...pulse, beat: pulse.beat - this.start }));
  }

  at(ms: number) {
    const { lap, absoluteBeat, beat } = this.clock.loopAt(ms);
    const finished = !this.loop && lap > 0;
    if (this.session)
      return { lap, finished, beat: finished ? this.end : beat };
    return {
      lap,
      finished,
      beat: finished
        ? this.end
        : this.start + (absoluteBeat < 0 ? absoluteBeat : beat),
    };
  }

  usesSessionClock(): boolean {
    return this.session;
  }

  includes(beat: number) {
    return beat >= this.start && beat < this.end;
  }
}

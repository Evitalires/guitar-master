import { FULL_NECK, type NeckProfile } from "../engine/instrument";
import {
  type SongSource,
  buildSong,
  songStaffEvents,
} from "../renderer/highway-songs";
import { songRhythmChart } from "../renderer/rhythm-chart";

export interface Melody {
  version: 1;
  title: string;
  bpm: number;
  meter: string;
  pickup: number;
  chords: string;
  notes: string;
  neck: NeckProfile;
}

export function newMelody(): Melody {
  return {
    version: 1,
    title: "My melody",
    bpm: 80,
    meter: "4/4",
    pickup: 0,
    chords: "C",
    notes: "E4 F4 G4 E4",
    neck: { ...FULL_NECK },
  };
}

export function readMelody(raw: unknown, id: string) {
  if (!raw || typeof raw !== "object") throw Error("Expected a melody file");
  const { version, title, bpm, meter, pickup, chords, notes, neck } =
    raw as Melody;
  if (
    version !== 1 ||
    typeof title !== "string" ||
    !title.trim() ||
    title.length > 80 ||
    typeof notes !== "string" ||
    !notes.trim() ||
    notes.length > 16000 ||
    notes.trim().split(/\s+/).length > 512
  )
    throw Error("Use version 1, a title and 1–512 melody notes");
  if (
    !Number.isInteger(bpm) ||
    bpm < 40 ||
    bpm > 200 ||
    typeof meter !== "string" ||
    !["2/4", "3/4", "4/4", "6/8"].includes(meter)
  )
    throw Error("Choose a meter and a tempo of 40–200 BPM");
  const [n = 4, d = 4] = meter.split("/").map(Number);
  if (
    !Number.isFinite(pickup) ||
    pickup < 0 ||
    pickup >= (n * 4) / d ||
    !Number.isInteger(pickup * 4)
  )
    throw Error(
      "Use a pickup shorter than one measure in quarter-beat increments",
    );
  if (
    typeof chords !== "string" ||
    chords.length > 4000 ||
    !chords
      .trim()
      .split(/\s+/)
      .every((c) => /^[A-G][b#]?(m|7|m7|maj7)?$/.test(c))
  )
    throw Error("Use chord names such as C G Am F");
  if (!neck || typeof neck !== "object") throw Error("Choose a fret range");
  const data: Melody = {
    version,
    title: title.trim(),
    bpm,
    meter,
    pickup,
    chords: chords.trim(),
    notes: notes.trim(),
    neck: { frets: neck.frets, preferred: neck.preferred },
  };
  const source: SongSource = {
    id,
    title: data.title,
    subtitle: "My songs",
    bpm,
    timeSignature: [n, d],
    pickup,
    chords: data.chords.split(/\s+/),
    notes: data.notes,
    neck: data.neck,
  };
  const song = buildSong(source);
  const end = song.notes.at(-1);
  if (
    !end ||
    Math.abs(
      Math.max(
        end.beat + end.duration,
        ...(song.rests ?? []).map((r) => r.beat + r.duration),
      ) - song.loopBeats,
    ) > 1e-6 ||
    source.chords.length > song.bars
  )
    throw Error(
      "Fill complete measures after the pickup and use at most one chord per measure",
    );
  songStaffEvents(song);
  songRhythmChart(song);
  return { data, song };
}
export const songsKey = "guitar-master.melodies.v1";
export type Entry = ReturnType<typeof readMelody>;
export function readLibrary(json: string): Entry[] {
  const list: unknown = JSON.parse(json);
  if (!Array.isArray(list) || list.length > 50)
    throw Error("Invalid song library");
  const seen = new Set<string>();
  return list.map(({ id, data }) => {
    if (
      typeof id !== "string" ||
      !/^local-[a-z0-9-]{1,60}$/.test(id) ||
      seen.has(id)
    )
      throw Error("Invalid song ID");
    seen.add(id);
    return readMelody(data, id);
  });
}

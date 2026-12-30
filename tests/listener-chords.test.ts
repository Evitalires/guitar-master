import { expect, test } from "bun:test";
import { CHORD_TYPES } from "../src/engine/theory";
import {
  COMMON_GROUND,
  type HighwaySong,
  exerciseSong,
} from "../src/renderer/highway-songs";
import { StudyListener, songChords } from "../src/ui/study-feedback";
import { capture, chordReport } from "./capture-diagnostics";

function play(song: HighwaySong, beat: number, notes: number[], weak?: number) {
  const listener = new StudyListener(song);
  const { messages, start } = capture(
    (t) =>
      notes.reduce(
        (v, m) =>
          v +
          (weak === m ? 0.015 : 0.09) *
            Math.sin(2 * Math.PI * 440 * 2 ** ((m - 69) / 12) * t),
        0,
      ),
    0.38,
    false,
    48000,
    true,
  );
  return messages.flatMap((f) => {
    const result = listener.observe(
      f,
      beat + ((f.attackSample ?? f.endFrame) - start) / 24000,
      beat,
      beat + 4,
    );
    return result?.match ? [result] : [];
  });
}
test("open and inverted Em reach the standalone chroma gate at both supported rates", () => {
  for (const row of chordReport().filter(
    (r) => r.rate <= 48000 && ["open", "inversion"].includes(r.name),
  ))
    expect(row.accepted).toBe(1);
});
for (const { id } of Object.values(CHORD_TYPES))
  test(`all 12 roots of ${id} through capture and playlist assessment`, () => {
    for (let root = 0; root < 12; root++) {
      const song = exerciseSong(
        { type: "chord", id: "fixture", quality: id, root },
        3,
      );
      expect(
        play(
          song,
          0,
          song.notes.map((n) => n.midi),
        ),
      ).toHaveLength(1);
    }
  }, 30000);
test("all Common Ground shapes, including quiet sevenths and missing or conflicting voices", () => {
  const groups = songChords(COMMON_GROUND);
  expect(groups).toHaveLength(17);
  for (const g of groups) {
    const pitches = g.notes.map((n) => n.midi);
    expect(play(COMMON_GROUND, g.beat, pitches)).toHaveLength(1);
    if (new Set(pitches.map((m) => m % 12)).size !== 4) continue;
    const seventh = pitches.find((m) =>
      [10, 11].includes((m - (pitches[0] ?? 0)) % 12),
    );
    if (!seventh) throw Error("Missing seventh");
    const without = pitches.filter((m) => m !== seventh);
    expect(play(COMMON_GROUND, g.beat, without)).toHaveLength(0);
    expect(play(COMMON_GROUND, g.beat, [...without, seventh - 1])).toHaveLength(
      0,
    );
    expect(play(COMMON_GROUND, g.beat, pitches, seventh)).toHaveLength(1);
  }
}, 30000);
test("Listener 6 G and G5 match in isolation and reject the adjacent chord", () => {
  for (const quality of ["M", "5"] as const) {
    const song = exerciseSong({ type: "chord", id: "g", quality, root: 7 }, 3);
    const notes = song.notes.map((n) => n.midi);
    expect(
      play(
        song,
        0,
        notes.map((m) => m + 1),
      ),
    ).toHaveLength(0);
    expect(play(song, 0, notes)).toHaveLength(1);
  }
});

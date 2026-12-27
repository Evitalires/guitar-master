import { expect, test } from "bun:test";
import { VOICE_STUDY } from "../src/renderer/highway-songs";
import { StudyListener } from "../src/ui/study-feedback";
import { capture } from "./capture-diagnostics";

for (const rate of [44100, 48000])
  test(`independent bass and soprano vs low E partials at ${rate}`, () => {
    function replay(
      bass: number,
      upper: number,
      delay: number,
      partials: boolean,
      octaves = 2,
    ) {
      const song = {
        ...VOICE_STUDY,
        notes: VOICE_STUDY.notes.map((n) =>
          n.beat === 8 && n.midi === 64 && octaves === 1
            ? { ...n, midi: 52, string: 2, fret: 2 }
            : n,
        ),
      };
      const listener = new StudyListener(song);
      const { messages, start } = capture(
        (t) => {
          const w = 2 * Math.PI * 82.407 * t;
          return (
            0.1 *
            (bass * Math.sin(w) +
              (partials ? 0.29 * Math.sin(2 * w) + 0.26 * Math.sin(3 * w) : 0) +
              (t >= delay ? upper * Math.sin(2 ** octaves * w) : 0))
          );
        },
        0.4,
        false,
        rate,
        true,
      );
      return messages.flatMap((f) => {
        const result = listener.observe(
          f,
          8 + ((f.attackSample ?? f.endFrame) - start) / (rate / 2),
          0,
          12,
        );
        return result?.match ? [result] : [];
      });
    }
    expect(replay(1, 0, 0, false)).toHaveLength(0);
    expect(replay(0, 1, 0, false)).toHaveLength(0);
    expect(replay(1, 1, 0, false)).toHaveLength(1);
    expect(replay(1, 1, 0, false, 1)).toHaveLength(1);
    expect(replay(1, 0.33, 0, true)).toHaveLength(0);
    expect(replay(1, 0.33, 0.058, true)).toHaveLength(1);
    expect(replay(1, 0.33, 0.19, true)).toHaveLength(0);
  });

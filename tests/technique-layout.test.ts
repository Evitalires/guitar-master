import { expect, it } from "bun:test";
import {
  HIGHWAY_TRAVEL_SPAN,
  SONG_BEAT_WIDTH,
  resolveHighwayProjection,
  stringDepth,
  techniqueFrame,
  techniqueRoom,
} from "../src/renderer/highway-projection";
import { GESTURE_STUDY, songHighwayScene } from "../src/renderer/highway-songs";
import { techniqueSize } from "../src/ui/components/technique-pill";

it("fits the whole design in a lane at either camera limit", () => {
  expect(techniqueSize(1)).toEqual({
    width: 132,
    height: 51,
    face: 44,
    lift: 7,
  });
  expect(techniqueSize(2)).toEqual(techniqueSize(1));
  expect(techniqueSize(3).width).toBe(198);
  for (const height of [120, 195, 240, 360]) {
    for (const pitch of [0, 0.18, 1]) {
      for (const vanishingY of [0.12, 0.26]) {
        const config = resolveHighwayProjection({
          height,
          pitch,
          vanishingY,
          songLoopBeats: 8,
        });
        let limit = height;
        for (let i = 0; i < 6; i++) {
          const frame = techniqueFrame(
            config,
            stringDepth(i),
            techniqueSize(2),
            160,
          );
          expect(frame.top + frame.height + 2).toBeLessThanOrEqual(
            limit + 1e-6,
          );
          expect(frame.width / frame.height).toBeCloseTo(132 / 51);
          limit = frame.top - 2;
        }
        expect(limit).toBeGreaterThanOrEqual(-1e-6);
      }
    }
  }
});

it("uses attack clearance across a loop seam independently of duration and neighboring strings", () => {
  const scene = songHighwayScene(GESTURE_STUDY);
  const pill = scene.techniques?.[0];
  const note = scene.notes.find((n) => n.id === pill?.id);
  if (!pill || !note) throw new Error("Missing slide");
  const x = (HIGHWAY_TRAVEL_SPAN * 3.5) / 4;
  const next = { ...note, gestureId: undefined, x: 0 };
  const adjacent = { ...next, z: stringDepth(2), x: x + 0.01 };
  const loop = { notes: [next, adjacent], chords: [] };
  for (const duration of [0.25, 0.5, 1, 2, 4]) {
    const room = techniqueRoom(loop, { ...pill, x, duration }, 4);
    expect(room).toBeCloseTo(SONG_BEAT_WIDTH / 2 - 6);
    const frame = techniqueFrame(
      resolveHighwayProjection(),
      pill.z,
      techniqueSize(2),
      room,
    );
    expect(frame.width).toBeCloseTo(room);
    expect(frame.width / frame.height).toBeCloseTo(132 / 51);
  }
});

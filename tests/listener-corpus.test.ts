import { expect, test } from "bun:test";
import {
  controls,
  matrix,
  progression,
  replayTake,
  validateTakes,
} from "./listener-corpus";

test("LS.2 replays recorded PCM through feedback and rejects truncated audio", async () => {
  const audio = await Bun.file(
    new URL("../src/audio/samples/steel/43.wav", import.meta.url),
  ).arrayBuffer();
  const correct = replayTake(audio, 5, 3);
  const wrong = replayTake(audio, 5, 0);
  expect(correct.attacks.map((a) => a.cue)).toEqual(["match"]);
  expect(wrong.attacks.map((a) => a.cue)).toEqual(["wrong"]);
  expect(correct.digest).toBe(wrong.digest);
  expect(() => replayTake(audio.slice(0, 100), 5, 3)).toThrow("sample length");
});

for (const string of [1, 2, 3, 4, 5, 6])
  test(`LS.2 protects string ${string} across 16 frets and five intensities`, () => {
    const rows = matrix(string);
    expect(new Set(rows.map((r) => r.id)).size).toBe(80);
    expect(
      rows.filter(
        (r) => r.heard !== r.expected || r.cue !== "match" || r.attacks !== 1,
      ),
    ).toEqual([]);
  }, 30000);

test("LS.2 rejects negative controls and recovers after errors without duplicating holds", () => {
  expect(controls()).toEqual({
    silence: [],
    noise: [],
    held: ["match"],
    repeated: ["match", "match"],
    recovery: ["wrong", "match"],
    octave: ["wrong"],
  });
});

test("LS.2 checks every chord change against the written study", () => {
  expect(progression()).toEqual([true, true, true, true]);
});

test("LS.2 does not allow calibration audio into evaluation under a new name", () => {
  const take = { split: "calibration", digest: "abc", id: "one" };
  expect(() =>
    validateTakes([take, { ...take, split: "evaluation", id: "two" }]),
  ).toThrow("Duplicate");
});

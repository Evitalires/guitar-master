import { expect, test } from "bun:test";
import { performanceCue, pitchCue } from "../src/engine/practice-input";
import { frequencyToPitchReading } from "../src/engine/theory";

test("mic feedback uses the captured offset and respects the chosen timing tolerance", () => {
  expect(
    [-101, -100, 0, 100, 101].map((ms) => performanceCue("match", ms)?.text),
  ).toEqual(["Early", "On time", "On time", "On time", "Late"]);
  expect(performanceCue("match", 200, 200)?.text).toBe("On time");
  expect(performanceCue("match", 201, 200)?.text).toBe("Late");
  expect(performanceCue("match", null)?.text).toBe("Correct");
  expect(performanceCue("wrong", -200)?.text).toBe("Incorrect");
});
test("uncertainty is diagnostic only and never becomes incorrect or a timing verdict", () => {
  const uncertain = pitchCue(undefined, {
    clarity: 0.2,
    reading: frequencyToPitchReading(110),
    rms: 0.1,
    chroma: null,
  });
  expect(uncertain.text).toBe("Pitch unclear");
  expect(performanceCue(uncertain.tone, 0)).toBeUndefined();
  expect(performanceCue("neutral", null)).toBeUndefined();
});

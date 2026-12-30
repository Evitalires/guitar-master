import { expect, test } from "bun:test";
import { musicalGridFor } from "../src/renderer/rhythm-chart";

test("Deep Dark reuses the chart counts without duplicating measures or pulses", () => {
  const grid = {
    bars: [{ beat: 0 }, { beat: 4 }],
    pulses: [{ beat: 1 }, { beat: 2 }, { beat: 3 }],
  };
  const chart = {
    counts: [0, 1 / 3, 2 / 3, 1, 2, 2.5, 3, 4].map((beat) => ({
      beat,
      text: String(beat),
    })),
  };
  expect(musicalGridFor(grid, chart)?.subdivisionBeats).toEqual([
    1 / 3,
    2 / 3,
    2.5,
  ]);
  expect(musicalGridFor(undefined, chart)).toBeUndefined();
  expect(chart.counts.length).toBe(8);
});

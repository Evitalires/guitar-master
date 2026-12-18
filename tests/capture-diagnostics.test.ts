import { expect, it } from "bun:test";
import { confidentMatch } from "../src/engine/practice-input";
import { createChordEvent } from "../src/engine/theory";
import { chordReport, legatoReport, routeReport } from "./capture-diagnostics";

it("identical normalized chromas only establish harmonic compatibility", () => {
  const chroma = Array.from({ length: 12 }, (_, i) =>
    [4, 7, 11].includes(i) ? 1 / 3 : 0,
  );
  const chord = createChordEvent(4, "m", 0);
  const input = { chroma, reading: null, clarity: 0, rms: 0.2 };
  for (const frets of [
    [0, 2, 2, 0, 0, 0],
    [3, 2, 2, 0, 0, 0],
    [null, null, 2, 0, 0, null],
  ]) {
    expect(confidentMatch({ ...chord, frets }, input)).toBe(true);
  }
  expect(confidentMatch(chord, { ...input, rms: 1 })).toBe(false);
  expect(
    confidentMatch(chord, {
      ...input,
      chroma: chroma.map((_, pc) => ([4, 11].includes(pc) ? 0.5 : 0)),
    }),
  ).toBe(false);
  const rows = chordReport();
  expect(rows.length).toBe(21);
  for (const row of rows) {
    expect(row.attacks).toBe(1);
    expect(row.chromas).toBe(row.rate > 48000 ? 0 : 1);
    if (
      row.rate > 48000 ||
      ["absent", "dominant", "noise", "clipped"].includes(row.name)
    )
      expect(row.accepted).toBe(0);
  }
  expect(
    rows.find((r) => r.rate === 48000 && r.name === "partial")?.accepted,
  ).toBe(1);
});

it("exposes pitch transitions separately from physical attacks and slide ambiguities", () => {
  const [connected, picked, sustain, vibrato, slide] = legatoReport();
  expect(connected?.missed).toBe(2);
  expect(connected?.changes.map((c) => c.midi)).toEqual([40, 43, 40]);
  expect(picked?.changes.map((c) => c.midi)).toEqual([40, 43, 40]);
  expect(picked?.missed).toBe(0);
  for (const control of [sustain, vibrato, slide])
    expect(control?.detected).toHaveLength(1);
  expect(sustain?.changes).toHaveLength(1);
  expect(vibrato?.changes).toHaveLength(1);
  expect(slide?.changes.length).toBeGreaterThan(1);
});

it("reports synthetic spill before masking and blocks even the muted lap", () => {
  const rows = routeReport();
  expect(rows.find((r) => r.name === "silence")?.detected).toBe(0);
  const guitar = rows.find((r) => r.name === "guitar");
  expect(guitar?.accepted).toBe(4);
  expect(guitar?.signedMs.every((ms) => Math.abs(ms) < 0.1)).toBe(true);
  for (const row of rows.slice(2)) {
    expect(row.detected).toBe(4);
    expect(row.excluded).toBe(4);
    expect(row.accepted).toBe(0);
  }
});

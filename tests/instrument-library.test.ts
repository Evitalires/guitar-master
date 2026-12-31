import { test } from "bun:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cleanString } from "../src/audio/clean-guitar";
import {
  INSTRUMENTS,
  InstrumentLibrary,
  NYLON_ROOTS,
  STEEL_ROOTS,
  instrumentId,
  nearestSampleRoot,
} from "../src/audio/instrument-library";

test("all three instrument IDs are stable, with electric as the legacy default", () => {
  assert.deepEqual(
    INSTRUMENTS.map((entry) => entry.id),
    ["electric", "steel", "nylon"],
  );
  assert.equal(instrumentId(null), "electric");
  assert.equal(instrumentId("unknown"), "electric");
  assert.equal(instrumentId("steel"), "steel");
  assert.equal(instrumentId("nylon"), "nylon");
});

test("acoustic roots cover standard guitar MIDI range with close pitch centers", () => {
  for (const roots of [STEEL_ROOTS, NYLON_ROOTS]) {
    for (let midi = 40; midi <= 88; midi++) {
      const root = nearestSampleRoot(midi, roots);
      assert.notEqual(root, undefined);
      assert.ok(Math.abs(midi - (root ?? 0)) <= 5);
    }
  }
  assert.equal(nearestSampleRoot(42, [44, 40]), 40);
  assert.equal(nearestSampleRoot(40, []), undefined);
});

test("every acoustic sample is bundled with the correct file format", () => {
  for (const [kind, roots, extension, signature] of [
    ["steel", STEEL_ROOTS, "wav", "RIFF"],
    ["nylon", NYLON_ROOTS, "flac", "fLaC"],
  ] as const) {
    for (const midi of roots) {
      const file = readFileSync(
        new URL(
          `../src/audio/samples/${kind}/${midi}.${extension}`,
          import.meta.url,
        ),
      );
      assert.ok(file.length > 1000);
      assert.equal(file.subarray(0, 4).toString(), signature);
    }
  }
});

test("loading deduplicates requests but isolates instruments and audio contexts", async () => {
  let calls = 0;
  const library = new InstrumentLibrary(async (_context, id) => {
    calls++;
    return { id, bank: new Map() };
  });
  const first = {} as BaseAudioContext;
  const second = {} as BaseAudioContext;
  const steel = library.load(first, "steel");
  assert.equal(library.load(first, "steel"), steel);
  assert.equal((await steel).id, "steel");
  assert.equal((await library.load(first, "nylon")).id, "nylon");
  assert.notEqual(library.load(second, "steel"), steel);
  await library.load(second, "steel");
  assert.equal(calls, 3);
});

test("failed acoustic loads can be retried instead of caching a rejection", async () => {
  let attempts = 0;
  const library = new InstrumentLibrary(async (_context, id) => {
    if (++attempts === 1) throw new Error("Decode failed");
    return { id, bank: new Map() };
  });
  const context = {} as BaseAudioContext;
  await assert.rejects(library.load(context, "nylon"), /Decode failed/);
  assert.equal((await library.load(context, "nylon")).id, "nylon");
  assert.equal(attempts, 2);
});

test("acoustic notes keep the recorded attack even when the note outlasts the sample", () => {
  let kind = "";
  let connectedDestination: unknown;
  const ended: (() => void)[] = [];
  let disconnected = 0;
  const parameter = () => ({
    value: 0,
    setValueAtTime() {},
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
    setValueCurveAtTime() {},
  });
  const output = {};
  const node = () => ({
    addEventListener(type: string, listener: () => void) {
      if (type === "ended") ended.push(listener);
    },
    disconnect() {
      disconnected++;
    },
    connect(next: unknown) {
      connectedDestination = next;
      return next;
    },
    start() {},
    stop() {},
    detune: parameter(),
  });
  const context = {
    destination: {},
    createBufferSource() {
      kind = "sample";
      return { ...node(), buffer: null, playbackRate: parameter() };
    },
    createOscillator() {
      kind = "oscillator";
      return { ...node(), type: "triangle", frequency: parameter() };
    },
    createBiquadFilter() {
      return { ...node(), Q: parameter(), frequency: parameter(), type: "" };
    },
    createGain() {
      return { ...node(), gain: parameter() };
    },
  } as unknown as BaseAudioContext;
  const bank = new Map([[64, { duration: 1 } as AudioBuffer]]);
  const note = {
    beat: 0,
    midi: 64,
    duration: 4,
    durationMs: 2000,
    elapsedMs: 0,
    carry: false,
  };
  cleanString(context, bank, note, 0, "steel", output as AudioNode);
  assert.equal(kind, "sample");
  assert.equal(connectedDestination, output);
  assert.equal(disconnected, 0);
  for (const listener of ended) listener();
  assert.equal(disconnected, 2);
  cleanString(context, bank, note, 0);
  assert.equal(kind, "oscillator");
});

import { dirname, join } from "node:path";
import { pitchCue } from "../src/engine/practice-input";
import type { NoteEvent } from "../src/engine/types";
import { GESTURE_STUDY } from "../src/renderer/highway-songs";
import { StudyListener } from "../src/ui/study-feedback";
import { capture } from "./capture-diagnostics";
import { steelNotes } from "./listener-baseline";

// Independent labels in high-to-low string order. Never derive truth from the detector.
const opens = [64, 59, 55, 50, 45, 40];
const tone = (midi: number, t: number) =>
  Math.sin(2 * Math.PI * 440 * 2 ** ((midi - 69) / 12) * t);
function target(row: number, fret: number): NoteEvent {
  const open = opens[row];
  if (open === undefined || !Number.isInteger(fret) || fret < 0 || fret > 15)
    throw Error("Invalid position");
  return {
    kind: "note",
    row,
    fret,
    beat: 0,
    duration: 1,
    pitchClass: (open + fret) % 12,
    degree: 1,
    intervalLabel: "",
    noteName: "",
    solfege: "",
  };
}

export function matrix(string?: number) {
  return opens.flatMap((open, row) =>
    string !== undefined && row + 1 !== string
      ? []
      : Array.from({ length: 16 }, (_, fret) =>
          [0.012, 0.03, 0.08, 0.16, 0.32].map((level, i) => {
            const expected = open + fret;
            const { attacks } = capture(
              (t) =>
                level *
                Math.exp(-2 * t) *
                (tone(expected, t) +
                  0.28 * tone(expected + 12, t) +
                  0.12 * tone(expected + 19.01955, t)),
              0.25,
              false,
            );
            const first = attacks[0];
            return {
              id: `s${row + 1}-f${fret}-v${i}`,
              expected,
              level,
              heard: first?.reading?.nearestMidi ?? null,
              attacks: attacks.length,
              cue: first ? pitchCue(target(row, fret), first).tone : null,
            };
          }),
        ).flat(),
  );
}

export function controls() {
  const cues = (signal: (t: number) => number) =>
    capture(signal, 0.8, false).attacks.map(
      (f) => pitchCue(target(5, 0), f).tone,
    );
  let seed = 123;
  const pair = (first: number) =>
    cues((t) =>
      t < 0.2 ? 0.1 * tone(first, t) : t >= 0.4 ? 0.1 * tone(40, t - 0.4) : 0,
    );
  return {
    silence: cues(() => 0),
    noise: cues(() => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return 0.002 * (seed / 2 ** 32 - 0.5);
    }),
    held: cues((t) => 0.1 * tone(40, t)),
    repeated: pair(40),
    recovery: pair(43),
    octave: cues((t) => 0.1 * tone(52, t)),
  };
}

export function progression() {
  const voices = [
    [48, 52, 55, 60, 64],
    [41, 48, 53, 57, 60, 65],
    [48, 52, 55, 60, 64],
    [43, 50, 55],
  ];
  const listener = new StudyListener(GESTURE_STUDY);
  const { messages, start } = capture(
    (t) => {
      const local = t % 2;
      if (local >= 0.3) return 0;
      return (
        voices[Math.floor(t / 2)]?.reduce(
          (sum, m) => sum + 0.1 * tone(m, local),
          0,
        ) ?? 0
      );
    },
    8,
    false,
    48000,
    true,
  );
  const matched = voices.map(() => false);
  for (const f of messages) {
    const beat = ((f.attackSample ?? f.endFrame) - start) / 24000;
    const result = listener.observe(f, beat, 0, 16);
    if (result?.match) matched[result.group.beat / 4] = true;
  }
  return matched;
}

export function validateTakes(
  takes: readonly { id: string; digest: string; split: string }[],
) {
  const ids = new Set<string>();
  const digests = new Set<string>();
  for (const take of takes) {
    if (!take.id || !["calibration", "evaluation"].includes(take.split))
      throw Error("Invalid take");
    if (ids.has(take.id) || digests.has(take.digest))
      throw Error("Duplicate take or audio");
    ids.add(take.id);
    digests.add(take.digest);
  }
}

export function replayTake(buffer: ArrayBuffer, row: number, fret: number) {
  const event = target(row, fret);
  const data = new DataView(buffer);
  if (
    buffer.byteLength < 44 ||
    data.getUint32(0) !== 0x52494646 ||
    data.getUint32(8) !== 0x57415645 ||
    data.getUint32(12) !== 0x666d7420 ||
    data.getUint32(16, true) !== 16 ||
    data.getUint16(20, true) !== 1 ||
    data.getUint16(22, true) !== 1 ||
    data.getUint16(34, true) !== 16 ||
    data.getUint32(36) !== 0x64617461
  )
    throw Error("Expected canonical mono PCM16 WAV");
  const rate = data.getUint32(24, true);
  const bytes = data.getUint32(40, true);
  if (
    ![44100, 48000, 96000].includes(rate) ||
    bytes < rate / 2 ||
    bytes > rate * 20 ||
    bytes % 2 ||
    bytes + 44 > buffer.byteLength
  )
    throw Error("Invalid rate or sample length");
  const pcm = new Uint8Array(buffer, 44, bytes);
  const digest = new Bun.CryptoHasher("sha256").update(pcm).digest("hex");
  const { attacks, start } = capture(
    (t) => {
      const offset = 2 * Math.round(t * rate);
      return offset < bytes ? data.getInt16(44 + offset, true) / 32768 : 0;
    },
    bytes / (2 * rate),
    false,
    rate,
  );
  return {
    digest,
    rate,
    attacks: attacks.map((f) => ({
      atMs: (((f.attackSample ?? start) - start) * 1000) / rate,
      heard: f.reading?.nearestMidi ?? null,
      cue: pitchCue(event, f).tone,
    })),
  };
}

export async function voluntary(path: string) {
  const manifest: unknown = await Bun.file(path).json();
  if (!Array.isArray(manifest) || !manifest.length)
    throw Error("Expected labelled takes");
  const rows = [];
  for (const item of manifest) {
    if (
      !item ||
      typeof item.id !== "string" ||
      !/^[a-zA-Z0-9_-]+$/.test(item.id) ||
      !Number.isInteger(item.string) ||
      !Number.isInteger(item.fret) ||
      typeof item.device !== "string" ||
      !item.device ||
      !["match", "wrong", "silence"].includes(item.expected) ||
      !["calibration", "evaluation"].includes(item.split)
    )
      throw Error("Invalid label");
    const file = Bun.file(join(dirname(path), `${item.id}.wav`));
    if (file.size > 2000000) throw Error("Take too large");
    const replay = replayTake(
      await file.arrayBuffer(),
      item.string - 1,
      item.fret,
    );
    const pass =
      item.expected === "silence"
        ? replay.attacks.length === 0
        : replay.attacks.length === 1 &&
          replay.attacks[0]?.cue === item.expected;
    rows.push({
      id: String(item.id),
      split: String(item.split),
      device: String(item.device),
      string: Number(item.string),
      fret: Number(item.fret),
      expected: String(item.expected),
      pass,
      ...replay,
    });
  }
  validateTakes(rows);
  return {
    calibration: rows.filter((r) => r.split === "calibration"),
    evaluation: rows.filter((r) => r.split === "evaluation"),
  };
}

if (import.meta.main) {
  const takes = Bun.argv[2] ? await voluntary(Bun.argv[2]) : null;
  console.log(
    JSON.stringify({
      version: 1,
      synthetic: {
        notes: matrix(),
        controls: controls(),
        progression: progression(),
      },
      recorded: { steel: await steelNotes(), voluntary: takes },
    }),
  );
  if (takes?.evaluation.some((r) => !r.pass)) process.exitCode = 1;
}

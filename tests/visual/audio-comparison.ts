import {
  BRIDGE_SAMPLES,
  cleanString,
  deadRake,
  loadBridge,
} from "../../src/audio/clean-guitar";
import {
  EM_STUDY,
  GESTURE_STUDY,
  type HighwaySong,
} from "../../src/renderer/highway-songs";
import { computeRms, detectPitchMpm } from "../../src/workers/dsp-core";

const rate = 48000;
const round = (n: number) => Number(n.toFixed(4));
function analyze(buffer: AudioBuffer) {
  const samples = buffer.getChannelData(0);
  const rms = computeRms(samples);
  const hz = (phase: number) => {
    const start = Math.floor((samples.length - 4096) * phase);
    const result = detectPitchMpm(samples.subarray(start, start + 4096), rate);
    return result && result.clarity >= 0.9 ? round(result.frequency) : null;
  };
  const onset = samples.findIndex((v) => Math.abs(v) > 0.001);
  const peak = samples.reduce((a, b) => Math.max(a, Math.abs(b)), 0);
  return {
    rms: round(rms),
    peak: round(peak),
    firstMs: onset < 0 ? null : round((onset * 1000) / rate),
    attackRms: round(computeRms(samples.subarray(0, 2400))),
    tailRms: round(computeRms(samples.subarray(-2400))),
    pitchHz: [hz(0.1), hz(0.5), hz(0.9)],
  };
}

/** Offline analysis only. No microphone, output, practice state or network beyond bundled samples. */
export async function audioComparison() {
  const bank = await loadBridge(new OfflineAudioContext(1, rate, rate));
  const references = [];
  for (const [midi, file] of BRIDGE_SAMPLES) {
    const raw = bank.get(midi);
    if (raw) references.push({ midi, file, ...analyze(raw) });
  }
  const cases: ({
    song: string;
    q: number;
    bpm: number;
    skip: number;
    sources: string[];
  } & ReturnType<typeof analyze>)[] = [];
  async function render(
    song: HighwaySong,
    q: number,
    bpm: number,
    skip: number,
  ) {
    const notes = song.notes.filter((n) => n.beat === q);
    const rake = song.rakes?.find((r) => r.beat === q);
    const duration = ((notes[0]?.duration ?? rake?.duration ?? 0) * 60) / bpm;
    const context = new OfflineAudioContext(
      1,
      Math.ceil(rate * duration * (1 - skip)),
      rate,
    );
    const sources: string[] = [];
    for (const n of notes) {
      const src = cleanString(
        context,
        bank,
        {
          ...n,
          carry: skip > 0,
          elapsedMs: skip * duration * 1000,
          durationMs: (1 - skip) * duration * 1000,
        },
        0,
      );
      sources.push(
        "buffer" in src
          ? (BRIDGE_SAMPLES.find(([m]) => bank.get(m) === src.buffer)?.[1] ??
              "unknown")
          : src.type,
      );
    }
    if (rake) {
      deadRake(context, 0, rake.strum.direction, duration);
      sources.push("rake");
    }
    const metrics = analyze(await context.startRendering());
    cases.push({ song: song.id, q, bpm, skip, sources, ...metrics });
  }
  const groups: [HighwaySong, number[]][] = [
    [EM_STUDY, [0, 0.5, 4, 4.5, 5, 12, 15, 16]],
    [
      GESTURE_STUDY,
      [
        ...new Set(
          [...GESTURE_STUDY.notes, ...(GESTURE_STUDY.rakes ?? [])].map(
            (n) => n.beat,
          ),
        ),
      ].sort((a, b) => a - b),
    ],
  ];
  for (const [song, beats] of groups)
    for (const q of beats) {
      await render(song, q, 80, 0);
      await render(song, q, 40, 0);
      if (song.notes.some((n) => n.beat === q && n.gesture))
        await render(song, q, 80, 0.5);
    }
  return { rate, references, cases };
}

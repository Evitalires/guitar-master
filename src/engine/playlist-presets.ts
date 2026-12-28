import {
  type ChordArtifact,
  type PlaylistEntry,
  createPlaylistEntry,
} from "./playlist";
import { CHORD_TYPES, ROOT_NAMES } from "./theory";

// One native chord exercise per bar. Other meters need a different compiler.
export interface ChordPreset {
  readonly id: string;
  readonly title: string;
  readonly bpm: number;
  readonly meter: readonly [4, 4];
  readonly repetitions: number;
  readonly bars: readonly Pick<ChordArtifact, "root" | "quality">[];
}

const a7 = { root: 9, quality: "7" } as const;
const d7 = { root: 2, quality: "7" } as const;
const e7 = { root: 4, quality: "7" } as const;

export const bluesInA = {
  id: "preset:blues-in-a",
  title: "12-Bar Blues in A",
  bpm: 90,
  meter: [4, 4],
  repetitions: 1,
  bars: [a7, a7, a7, a7, d7, d7, a7, a7, e7, d7, a7, e7],
} as const satisfies ChordPreset;

export function expandPreset(preset: ChordPreset): PlaylistEntry[] {
  const { bars, bpm, repetitions } = preset;
  if (
    !Number.isSafeInteger(repetitions) ||
    repetitions < 1 ||
    !bars.length ||
    !Number.isFinite(bpm) ||
    bpm <= 0
  )
    throw new RangeError("Invalid preset length or tempo");
  return Array.from({ length: repetitions }, () =>
    bars.map(({ root, quality }) =>
      createPlaylistEntry({
        category: "chord",
        root,
        quality,
        title: `${ROOT_NAMES[root]}${CHORD_TYPES[quality].suffix}`,
        config: { bpm },
      }),
    ),
  ).flat();
}

export function presetCatalogItem(preset: ChordPreset) {
  const bars = preset.bars.length * preset.repetitions;
  const beats = bars * preset.meter[0];
  return {
    id: preset.id,
    title: preset.title,
    category: "warmup" as const,
    meta: [
      `${bars} bars`,
      preset.meter.join("/"),
      `${preset.bpm} BPM`,
      `${Math.round((60 * beats) / preset.bpm)} s`,
    ].join(" · "),
  };
}

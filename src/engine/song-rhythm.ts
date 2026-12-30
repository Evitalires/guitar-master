import type { HighwaySong, HighwaySongNote } from "../renderer/highway-songs";
import { type GridName, chordGrids } from "./rhythm-presets";

export const songFeels = [
  "Long-short pairs",
  "Short-long pairs",
  "Even pairs",
  "Pulse accents",
  "Offbeat accents",
] as const;
export type SongFeel = (typeof songFeels)[number];
export function isSongFeel(value: unknown): value is SongFeel {
  return songFeels.some((name) => name === value);
}

const tags: Partial<Record<GridName | SongFeel, string>> = {
  "Swing comping": "jazz",
  "Blues shuffle": "jazz",
  Tresillo: "latin",
  "Triplet strum": "blues",
  "Folk gallop": "country",
  "Folk syncopation": "acoustic",
  "Pop ballad": "acoustic",
  "Rock eighths": "punk",
  "Punk doubles": "rock",
  "Ska chops": "reggae",
  "Reggae offbeats": "ska",
  "Pulse accents": "song melody",
  "Offbeat accents": "song melody syncopation",
  "Even pairs": "song melody straight",
  "Long-short pairs": "song melody dotted",
  "Short-long pairs": "song melody dotted",
};
export function rhythmMatches(name: GridName | SongFeel, query: string) {
  const haystack = [
    name,
    tags[name],
    Object.hasOwn(chordGrids, name) ? "strum" : "",
  ]
    .join(" ")
    .toLowerCase();
  return query
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .every((token) => haystack.includes(token));
}

const protectedNote = (n: HighwaySongNote) =>
  n.group ||
  n.swing ||
  n.gesture ||
  n.continuationId ||
  n.graceFret !== undefined ||
  n.slideToFret !== undefined;

// Always derive from the source score. Identity denotes an incompatible/no-op feel.
export function varySong(score: HighwaySong, feel: unknown): HighwaySong {
  if (!isSongFeel(feel) || score.sections) return score;
  const changes = new Map<HighwaySongNote, HighwaySongNote>();
  const pulse =
    score.timeSignature[1] === 8 && score.timeSignature[0] % 3 === 0
      ? 1.5
      : 4 / score.timeSignature[1];
  if (feel === "Pulse accents" || feel === "Offbeat accents") {
    const offset = feel === "Pulse accents" ? 0 : 0.5;
    for (const n of score.notes) {
      const position = (n.beat - score.pickup) / pulse - offset;
      if (
        !n.accent &&
        !n.continuationId &&
        Math.abs(position - Math.round(position)) < 1e-7
      )
        changes.set(n, { ...n, accent: true });
    }
  } else {
    const attacks = new Map<number, HighwaySongNote[]>();
    for (const n of score.notes) {
      const group = attacks.get(n.beat) ?? [];
      group.push(n);
      attacks.set(n.beat, group);
    }
    const beats = [...attacks.keys()].sort((a, b) => a - b);
    const blocked = [...(score.rests ?? []), ...(score.rakes ?? [])].sort(
      (a, b) => a.beat - b.beat,
    );
    let blockIndex = 0;
    let blockedUntil = Number.NEGATIVE_INFINITY;
    let heldUntil = Number.NEGATIVE_INFINITY;
    const held = new Set<number>();
    for (const beat of beats) {
      if (heldUntil > beat) held.add(beat);
      for (const n of attacks.get(beat) ?? [])
        heldUntil = Math.max(heldUntil, n.beat + n.duration);
    }
    for (let i = 0; i + 1 < beats.length; i++) {
      const start = beats[i];
      const second = beats[i + 1];
      if (start === undefined || second === undefined) break;
      const a = attacks.get(start) ?? [];
      const b = attacks.get(second) ?? [];
      const left = a[0];
      const right = b[0];
      if (!left || !right) continue;
      const width = left.duration + right.duration;
      if (
        ![0.5, 1, 2].includes(width) ||
        left.bar !== right.bar ||
        start < score.pickup ||
        left.duration + start !== second ||
        (beats[i + 2] ?? Number.POSITIVE_INFINITY) < start + width ||
        ((start - score.pickup) % score.beatsPerBar) + width >
          score.beatsPerBar ||
        a.some((n) => protectedNote(n) || n.duration !== left.duration) ||
        b.some((n) => protectedNote(n) || n.duration !== right.duration) ||
        ![0.25, 0.5, 0.75].includes(left.duration / width)
      )
        continue;
      const split =
        width *
        (feel === "Even pairs"
          ? 0.5
          : feel === "Long-short pairs"
            ? 0.75
            : 0.25);
      i++;
      if (split === left.duration) continue;
      // Never move an attack through a held voice, a rest or a dead stroke.
      while (blockIndex < blocked.length) {
        const e = blocked[blockIndex];
        if (!e || e.beat >= start + width) break;
        blockIndex++;
        blockedUntil = Math.max(blockedUntil, e.beat + e.duration);
      }
      if (blockedUntil > start || held.has(start)) continue;
      for (const n of a) changes.set(n, { ...n, duration: split });
      for (const n of b)
        changes.set(n, { ...n, beat: start + split, duration: width - split });
    }
  }
  return changes.size
    ? { ...score, notes: score.notes.map((n) => changes.get(n) ?? n) }
    : score;
}

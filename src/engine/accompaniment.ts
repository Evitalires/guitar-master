import { CHORD_TYPES, ROOT_NAMES, createChordEvent } from "./theory";
import type { ChordQualityId } from "./types";

export const progressions = {
  pop: ["Pop cycle", "C Am F G"],
  axis: ["Four chords", "G D Em C"],
  minor: ["Minor descent", "Am G F E7"],
  turnaround: ["Turnaround", "Cmaj7 Am7 Dm7 G7"],
  jazz: ["Major ii–V–I", "Dm7 G7 Cmaj7 Cmaj7"],
  folk: ["Folk cadence", "G C D G"],
  blues: ["Twelve-bar blues", "A7 A7 A7 A7 D7 D7 A7 A7 E7 D7 A7 E7"],
  rock: ["Power chords", "E5 G5 A5 C5"],
  latin: ["Minor cadence", "Am Dm E7 Am"],
  suspended: ["Suspended resolution", "D Dsus4 D Dsus2"],
  soul: ["Seventh cycle", "Am7 Dm7 G7 Cmaj7"],
  fifths: ["Descending fifths", "Em Am D G C F"],
} as const;

export type Harmony = readonly [number, ChordQualityId];
export function harmony(id: string): Harmony[] {
  const row = Object.hasOwn(progressions, id)
    ? progressions[id as keyof typeof progressions]
    : undefined;
  if (!row) {
    const [root, suffix] = id.split("_");
    const q = suffix === "major" ? "M" : suffix;
    if (
      !/^(?:[0-9]|1[01])_[a-zA-Z0-9]+$/.test(id) ||
      !q ||
      !Object.hasOwn(CHORD_TYPES, q)
    )
      return [];
    return [[Number(root), q as ChordQualityId]];
  }
  return row[1]
    .split(" ")
    .map((name) => [
      ROOT_NAMES.indexOf(name[0] ?? ""),
      (name.slice(1) || "M") as ChordQualityId,
    ]);
}

// D/U sweep, B/b alternating bass, 1..4 from the treble end, T upper chord.
export const grooves = [
  ["Pop", "Ballad", 4, "D...D.U..U..D.U.", "D..UD.U..U.UD..."],
  ["Rock", "Drive", 4, "D.D.D.D.D.D.D.D.", "D.DUD.D.D.DUD.DU"],
  ["Blues", "Slow six", 6, "B.DT.U", "B.Tb.T"],
  ["Jazz", "Charleston", 4, "D..U....", "D..U..D."],
  ["Funk", "Sixteenths", 4, "D..U..D..U.U..D.", "D.U..U.D..U.D..U"],
  ["Reggae", "Skank", 4, ".U.U.U.U", "..DU..DU..DU..DU"],
  ["Country", "Boom chick", 4, "B.D.b.D.", "B.DUb.DU"],
  ["Brazilian", "Bossa", 4, "B.T..TB.T.B..T..", "B..T.bT.B.T..bT."],
  ["Brazilian", "Samba", 4, "B.Tb.TBT", "BT.bT.BT"],
  ["Latin", "Bolero", 4, "B.32123.", "B.32b.21"],
  ["Andean", "Huayno", 2, "B.DUD.U.", "B..UD.DU"],
  ["Colombian", "Cumbia", 4, "B.U.b.U.", "B.UDb.U."],
  ["Colombian", "Bambuco", 6, "B.Tb.T", "B.T.Tb"],
  ["Spanish", "Rumba", 4, "D.UD.UDU", "D.U.UD.U"],
  ["Classical", "Broken chord", 4, "B3212321", "B1232123"],
  ["Classical", "Tremolo", 4, "B111b111B111b111", "B222b222B222b222"],
  ["Folk", "Alternating bass", 4, "B2b1B3b1", "B3b2B1b2"],
  ["Metal", "Gallop", 4, "D.DUD.DUD.DUD.DU", "DUD.DUD.DUD.DUD."],
  ["Waltz", "Three beats", 3, "B.D.D.", "B32b21"],
  ["Reggaeton", "Dembow", 4, "B..TB.T.", "B..TB.TU"],
  ["Caribbean", "Calypso", 4, "D..UD.UD", "B.UTb.UT"],
  ["Practice", "Arpeggio", 6, "B43212", "1234B2"],
] as const;
export const styles = grooves.flatMap(([genre, name, meter, a, b]) =>
  [a, b].map((cells, i) => ({
    id: `${name.toLowerCase().replaceAll(" ", "-")}-${i + 1}`,
    genre,
    name,
    meter,
    cells,
    variation: i + 1,
    level:
      cells.length > 8
        ? "Advanced"
        : /[bT]/.test(cells)
          ? "Intermediate"
          : "Beginner",
  })),
);
export type Style = (typeof styles)[number];
export function meterLabel(style: Style) {
  return style.meter === 6 ? "6/8" : `${style.meter}/4`;
}
export function strokes(style: Style, shape: Harmony) {
  return voicingSteps(style, createChordEvent(...shape, 0).frets);
}
export function voicingSteps(
  style: Style,
  fretsIn: readonly (number | null)[],
) {
  const chord = { frets: fretsIn };
  const active = chord.frets.flatMap((f, i) => (f === null ? [] : [i]));
  return Array.from(style.cells, (cell, i) => {
    const index =
      cell === "B"
        ? active[0]
        : cell === "b"
          ? active[1]
          : active.at(-Math.min(Number(cell), active.length));
    const sweep = cell === "D" || cell === "U";
    const strings =
      cell === "."
        ? []
        : sweep
          ? active
          : cell === "T"
            ? active.slice(-3)
            : active.filter((s) => s === index);
    const symbol =
      cell === "."
        ? "·"
        : sweep
          ? cell === "D"
            ? "↑"
            : "↓"
          : cell === "T"
            ? "T"
            : String(6 - (strings[0] ?? 0));
    const frets = chord.frets.map((f, s) => (strings.includes(s) ? f : null));
    const tab = frets
      .map((f) => (f === null ? "-" : f > 9 ? `[${f}]` : String(f)))
      .join("");
    return {
      symbol,
      cell,
      i,
      tab:
        cell === "."
          ? "rest"
          : {
              shape: tab,
              ...(sweep ? { direction: cell === "D" ? "down" : "up" } : {}),
            },
    };
  });
}

// Only replace a full-bar chord bed. Never infer accompaniment from a melody.
export function chordBed(
  score: import("../renderer/highway-songs").HighwaySong,
) {
  if (
    score.pickup ||
    score.sections ||
    score.rakes?.length ||
    score.rests?.length ||
    score.chords.length !== score.bars ||
    score.chords.some((c) => !/^[A-G][#♯b♭]?[^\s]*$/.test(c))
  )
    return;
  const bars = Array.from({ length: score.bars }, () =>
    Array<number | null>(6).fill(null),
  );
  for (const note of score.notes) {
    const row = bars[note.bar];
    if (
      !row ||
      !note.chordId ||
      note.gesture ||
      note.continuationId ||
      note.group ||
      note.swing ||
      note.releaseMs !== undefined ||
      note.dynamic ||
      note.accent ||
      note.technique ||
      note.palmMute ||
      note.graceFret !== undefined ||
      note.slideToFret !== undefined ||
      note.syllable ||
      note.beat !== note.bar * score.beatsPerBar ||
      note.duration !== score.beatsPerBar ||
      row[note.string] !== null
    )
      return;
    row[note.string] = note.fret;
  }
  if (bars.every((row) => row.filter((f) => f !== null).length >= 2))
    return bars;
}
export function compatibleStyle(
  score: import("../renderer/highway-songs").HighwaySong,
  style: Style,
) {
  return (
    score.timeSignature.join("/") === meterLabel(style) && !!chordBed(score)
  );
}

/** Fixed harmony makes it possible to compare styles without changing chords. */
export const rhythmCatalog = styles.map((style) => ({
  id: `rhythm:${style.id}`,
  category: "rhythm" as const,
  title: `${style.name} · ${style.variation}`,
  meta: `${style.genre} · ${meterLabel(style)} · ${progressions.pop[1]} · ${style.level}`,
}));
export function arrangementExercise(
  key: string,
  pattern: string,
  title: string,
) {
  const chord = harmony(key)[0];
  if (!chord) return;
  return pattern
    ? {
        category: "song" as const,
        songId: `rhythm-${key.replace(/_M$/, "_major")}--${pattern}`,
        title,
      }
    : { category: "chord" as const, root: chord[0], quality: chord[1] };
}

export function rhythmExercise(id: string) {
  const item = rhythmCatalog.find((r) => r.id === id);
  if (!item) return;
  return {
    category: "song" as const,
    songId: `rhythm-pop--${item.id.slice(7)}`,
    title: `${item.title} · ${progressions.pop[1]}`,
  };
}

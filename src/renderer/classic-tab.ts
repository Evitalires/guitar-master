import { ornamentLabel } from "../engine/ornaments";
import { GESTURE_MIDPOINT } from "../engine/technique";
import { chordChevronDirection } from "./highway-primitives";
import type { HighwaySong } from "./highway-songs";
import type { RhythmChartEvent } from "./rhythm-chart";

/** Use authored harmony, never infer a chord from the key or fret shape. */
export function tabChordNames(song: HighwaySong) {
  const names: { beat: number; name: string }[] = [];
  for (const { score, startBeat } of song.sections ?? [
    { score: song, startBeat: 0 },
  ]) {
    let previous: { bar: number; name: string } | undefined;
    for (const note of score.notes) {
      if (!note.chordId || !note.chord || note.beat >= score.loopBeats)
        continue;
      if (previous?.bar === note.bar && previous.name === note.chord) continue;
      names.push({ beat: startBeat + note.beat, name: note.chord });
      previous = { bar: note.bar, name: note.chord };
    }
  }
  return names;
}

/** One visual column per onset. Keep all string positions, even on held voices. */
export function tabColumns(events: readonly RhythmChartEvent[]) {
  const groups = new Map<number, RhythmChartEvent[]>();
  for (const event of events) {
    const key = Math.round(event.beat * 1e7);
    const group = groups.get(key);
    if (group) group.push(event);
    else groups.set(key, [event]);
  }
  const columns = Array.from(groups.values(), (group) => {
    const notes = group.filter((e) => e.kind === "note");
    const rhythm =
      group
        .filter((e) => e.attack && e.kind === "note")
        .sort(
          (a, b) =>
            a.duration - b.duration ||
            Number(b.voice === "melody") - Number(a.voice === "melody"),
        )[0] ??
      group.find((e) => e.attack) ??
      group[0];
    if (!rhythm) throw Error("Empty TAB column");
    return {
      beat: rhythm.beat,
      notes,
      rhythm,
      additional: Array.from(
        new Map(
          notes
            .filter((n) => n.duration !== rhythm.duration)
            .map((n) => [n.duration, n]),
        ).values(),
      ),
      label:
        [
          group.find((e) => e.expression)?.expression,
          group.find(
            (e) =>
              e.kind === "mute" &&
              ["Body tap", "Slap"].includes(e.technique ?? ""),
          )?.technique,
          group.find(
            (e) =>
              e.kind === "note" &&
              e.technique &&
              !e.gesture &&
              e.graceFret === undefined,
          )?.technique,
        ]
          .filter(Boolean)
          .join(" ") || undefined,
    };
  }).sort((a, b) => a.beat - b.beat);
  let gap = 0.5;
  for (const [i, c] of columns.entries()) {
    const prev = columns[i - 1];
    if (prev) gap = Math.min(gap, c.beat - prev.beat);
  }
  return { columns, spacing: Math.max(88, Math.min(360, 28 / gap)) };
}
/** Expand only crowded intervals. Every layer and the clock use the same map. */
export function tabProjection(
  song: HighwaySong,
  events: readonly RhythmChartEvent[],
  harmony: readonly { beat: number; name: string }[] = [],
) {
  const lead = new Map(
    harmony.map((c) => [
      Math.round(c.beat * 1e7) / 1e7,
      c.name.length * 14 + 6,
    ]),
  );
  const widths = new Map<number, number>();
  function reserve(beat: number, width: number) {
    const key = Math.round(beat * 1e7) / 1e7;
    widths.set(key, Math.max(width, widths.get(key) ?? 0));
  }
  reserve(0, 0);
  reserve(song.loopBeats, 0);
  for (const bar of tabBars(song)) reserve(bar.beat, 0);
  for (const col of tabColumns(events).columns)
    reserve(col.beat, Math.max(40, (col.label?.length ?? 0) * 9 + 24));
  for (const g of tabArticulations(song).gestures)
    if (g.kind === "harmonic" && g.symbol.length > 1) reserve(g.beat, 76);
    else if (g.target !== undefined) {
      reserve(g.beat, g.shapedBend ? 76 : 54);
      reserve(g.end, g.vibrato !== undefined ? 62 : 40);
    }
  const points = Array.from(widths.keys()).sort((a, b) => a - b);
  const graces = new Set(
    events
      .filter((e) => e.graceFret !== undefined)
      .map((e) => Math.round(e.beat * 1e7) / 1e7),
  );
  let x = 0;
  const positions = points.map((beat, i) => {
    const prev = points[i - 1];
    if (prev !== undefined)
      x += Math.max(
        100 * (beat - prev),
        (widths.get(prev) ?? 0) +
          (lead.get(beat) ?? 0) +
          (graces.has(beat) ? 26 : 0),
      );
    return x;
  });
  return (beat: number) => {
    let lo = 0;
    let hi = points.length - 1;
    while (hi - lo > 1) {
      const mid = (hi + lo) >> 1;
      if ((points[mid] ?? 0) <= beat) lo = mid;
      else hi = mid;
    }
    const a = points[lo] ?? 0;
    const b = points[hi] ?? a;
    const left = positions[lo] ?? 0;
    const right = positions[hi] ?? left;
    return b === a ? left : left + ((beat - a) * (right - left)) / (b - a);
  };
}
export function tabBeams(event: RhythmChartEvent, next?: RhythmChartEvent) {
  if (!event.beam || event.beam !== next?.beam || event.voice !== next.voice)
    return 0;
  return Math.max(0, Math.log2(Math.min(event.value, next.value) / 4));
}

/** Use each segment's own meter and exclude end markers at the next join. */
export function tabBars(song: HighwaySong) {
  const bars: { beat: number; number: number }[] = [];
  for (const { score, startBeat } of song.sections ?? [
    { score: song, startBeat: 0 },
  ]) {
    for (let i = 0; i < score.bars; i++) {
      const local = score.pickup + i * score.beatsPerBar;
      if (local >= score.loopBeats) break;
      bars.push({
        beat: startBeat + local,
        number: (score.firstBar ?? 0) + i + 1,
      });
    }
  }
  return bars;
}

/** Numbers restart per entry. The transport always seeks in session beats. */
export function measureBeat(song: HighwaySong, number: number, offset = 0) {
  if (!Number.isInteger(number)) return undefined;
  const local = tabBars(song).find((bar) => bar.number === number);
  return local === undefined ? undefined : offset + local.beat;
}

const symbols = {
  hammer: "H",
  pull: "P",
  slide: "S",
  bend: "B",
  tap: "T",
  vibrato: "∿",
  harmonic: "◇",
  "palm-mute": "PM",
  trill: "tr",
};
export function tabArticulations(song: HighwaySong) {
  const arrows = new Map<number, "up" | "down">();
  const notes = new Map(song.notes.map((n) => [n.id, n]));
  for (const n of [...song.notes, ...(song.rakes ?? [])]) {
    if (n.strum && !n.strum.percussion) arrows.set(n.beat, n.strum.direction);
  }
  const strokes = Array.from(arrows, ([beat, direction]) => ({
    beat,
    direction,
    arrow: chordChevronDirection(direction) === "up" ? "↑" : "↓",
  }));
  const gestures = song.notes.flatMap((n) => {
    const g = n.gesture;
    if (!g) return [];
    const source = g.fromId ? notes.get(g.fromId) : n;
    if (!source || source.string !== n.string) return [];
    const target = g.fromId ? n.fret : g.targetFret;
    const end = g.fromId
      ? n.beat
      : n.beat + n.duration * (g.arrival ?? GESTURE_MIDPOINT);
    return [
      {
        beat: source.beat,
        end,
        string: n.string,
        fret: source.fret,
        target,
        inline: !g.fromId,
        kind: g.articulation,
        symbol: g.harmonicKind
          ? (ornamentLabel(g, n.fret) ?? "◇")
          : symbols[g.articulation],
        preBend: g.preBend,
        release: g.release,
        vibrato: g.vibratoAt,
        shapedBend:
          g.articulation === "bend" && ornamentLabel(g, n.fret) !== undefined,
      },
    ];
  });
  return { strokes, gestures };
}

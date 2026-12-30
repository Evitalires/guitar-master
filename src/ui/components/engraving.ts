import { STRING_LABELS } from "../../engine/technique";
import type { RhythmChartEvent } from "../../renderer/rhythm-chart";
import { type StaffPitch, staffMetrics, writtenStep } from "./staff";

export interface Placement {
  step?: number;
  head: number;
  accidental: number;
  dot: number;
  stem: boolean;
  down: boolean;
  endStep?: number;
  ledgers: number[];
  restOffset: number;
  picking: boolean;
  accent: boolean;
  position: string;
  positionRow: number;
  finger: string;
}

/** Distances relative to the immutable attack. Only an explicit chord shares a stem. */
export function engrave(
  events: readonly RhythmChartEvent[],
  pitch: StaffPitch,
  gap: number,
  bottomStep = 30,
  beatWidth = 80,
) {
  const m = staffMetrics(gap);
  const output = new Map<string, Placement>();
  const onsets = new Map<number, RhythmChartEvent[]>();
  for (const e of events) {
    const onset = onsets.get(e.beat) ?? [];
    onset.push(e);
    onsets.set(e.beat, onset);
  }
  const positionEnds: number[] = [];
  for (const onset of onsets.values()) {
    const positions = onset.filter((e) => e.string !== undefined);
    const label =
      positions.length >= 3
        ? STRING_LABELS.map(
            (_, i) => positions.find((n) => n.string === i)?.fret ?? "·",
          ).join("")
        : positions
            .map((n) => `${STRING_LABELS[n.string ?? 0]}${n.fret}`)
            .join(" ");
    const center = (onset[0]?.beat ?? 0) * beatWidth;
    const radius = label.length * 3.7 + 2;
    const free = positionEnds.findIndex((end) => end <= center - radius);
    const positionRow = free < 0 ? positionEnds.length : free;
    if (label) positionEnds[positionRow] = center + radius;
    const groups = new Map<string, RhythmChartEvent[]>();
    for (const e of onset) {
      const key =
        e.chordId && e.kind === "note"
          ? JSON.stringify([e.chordId, e.duration, e.tieFrom !== undefined])
          : `voice:${e.id}`;
      const group = groups.get(key) ?? [];
      group.push(e);
      groups.set(key, group);
    }
    const usedLines = new Set<number>();
    const alterations: number[][] = [];
    const heads: { step: number; dx: number }[] = [];
    const ordered = [...groups.values()].sort(
      (a, b) => (b[0]?.step ?? 0) - (a[0]?.step ?? 0),
    );
    for (const [index, group] of ordered.entries()) {
      const sorted = [...group].sort((a, b) => (a.step ?? 0) - (b.step ?? 0));
      const low = sorted[0]?.step;
      const high = sorted.at(-1)?.step;
      const down =
        ordered.length > 1
          ? index > 0
          : low !== undefined &&
            high !== undefined &&
            writtenStep((low + high) / 2, pitch) >= bottomStep + 4;
      if (down) sorted.reverse();
      let right = 0;
      for (const [i, e] of sorted.entries()) {
        const step =
          e.step === undefined ? undefined : writtenStep(e.step, pitch);
        let head = 0;
        const ledgers: number[] = [];
        let column = 0;
        if (step !== undefined) {
          const conflicts = (dx: number) =>
            heads.some(
              (h) =>
                Math.abs(h.dx - dx) < 2 * m.rx &&
                Math.abs(h.step - step) * m.step < 2 * m.ry,
            );
          while (conflicts(head)) head += (down ? -1 : 1) * 2 * m.rx;
          heads.push({ step, dx: head });
          right = Math.max(right, head);
          for (const sign of [-1, 1]) {
            const line = bottomStep + (sign === 1 ? 8 : 0);
            for (
              let l = line + 2 * sign;
              (step - l) * sign >= 0;
              l += 2 * sign
            ) {
              if (!usedLines.has(l)) ledgers.push(l);
              usedLines.add(l);
            }
          }
          if (e.natural || e.accidental) {
            while (
              alterations[column]?.some((s) => Math.abs(s - step) * m.step < 14)
            )
              column++;
            const occupied = alterations[column] ?? [];
            occupied.push(step);
            alterations[column] = occupied;
          }
        }
        output.set(e.id, {
          step,
          head,
          ledgers,
          stem: i === 0,
          down,
          endStep:
            high === undefined || low === undefined
              ? undefined
              : writtenStep(down ? low : high, pitch),
          accidental: -m.accidentalOffset - column * 11,
          dot: m.dotOffset,
          restOffset:
            e.kind === "rest" && ordered.length > 1
              ? (down ? 1 : -1) * gap * 3
              : 0,
          picking: i === 0 && index === 0,
          accent: e === onset[0],
          position: e === onset[0] ? label : "",
          positionRow,
          finger:
            e === onset[0]
              ? onset
                  .map((n) => (n.finger === "open" ? "0" : (n.finger ?? "")))
                  .join(" ")
                  .trim()
              : "",
        });
      }
      for (const e of group) {
        const p = output.get(e.id);
        if (p) p.dot += right;
      }
    }
    const left = Math.min(0, ...heads.map((h) => h.dx));
    for (const e of onset) {
      const p = output.get(e.id);
      if (p) p.accidental += left;
    }
  }
  return output;
}

export interface TechniqueRange {
  kind: "link" | "internal" | "mute" | "mark";
  members: string[];
  start: number;
  end: number;
  label: string;
}

/** Derive ranges after A/B projection so links never reach outside the section. */
export function techniqueRanges(events: readonly RhythmChartEvent[]) {
  const byId = new Map(events.map((e) => [e.id, e]));
  const ranges: TechniqueRange[] = [];
  for (const e of events) {
    if (!e.technique || !e.attack) continue;
    const from = e.gestureFrom ? byId.get(e.gestureFrom) : undefined;
    const previous = ranges.at(-1);
    const pm = e.technique === "PM";
    if (
      pm &&
      previous?.kind === "mute" &&
      previous.end === e.beat &&
      byId.get(previous.members[0] ?? "")?.voice === e.voice
    ) {
      previous.end = e.beat + e.duration;
      previous.members.push(e.id);
      continue;
    }
    const target = e.gesture?.targetFret;
    ranges.push({
      kind: pm ? "mute" : from ? "link" : e.gesture ? "internal" : "mark",
      start: from?.beat ?? e.beat,
      end: from ? e.beat : e.beat + e.duration,
      members: from ? [from.id, e.id] : [e.id],
      label:
        target === undefined
          ? e.technique
          : `${e.technique} ${target}${e.gesture?.articulation === "bend" && e.technique === "b" ? " ↘" : ""}`,
    });
  }
  return ranges;
}

import {
  chordBed,
  harmony,
  meterLabel,
  progressions,
  strokes,
  styles,
  voicingSteps,
} from "../engine/accompaniment";
import { createChordEvent } from "../engine/theory";
import { compileSong } from "./song-content";

export function arrangement(id: string, pattern?: string) {
  if (!id.startsWith("rhythm-")) return;
  const [key = "", base] = id.slice(7).split("--");
  const shapes = harmony(key);
  const style = styles.find((s) => s.id === (pattern ?? base));
  const first = shapes[0];
  if (!first || !style) return;
  const title = Object.hasOwn(progressions, key)
    ? progressions[key as keyof typeof progressions][0]
    : createChordEvent(...first, 0).name;
  const score = compileSong({
    version: "1.3",
    id: id.replace(/_M$/, "_major"),
    title,
    subtitle: style.name,
    bpm: 80,
    root: "C",
    meter: style.meter === 6 ? [6, 8] : [style.meter, 4],
    bars: shapes.map((shape) => {
      const cells = strokes(style, shape);
      return {
        chord: createChordEvent(...shape, 0).name,
        rhythm: cells.map(
          () => (6 * (style.meter === 6 ? 3 : style.meter)) / cells.length,
        ),
        tab: cells.map((c) => c.tab),
      };
    }),
  });
  return {
    ...score,
    generatedGrid: true,
    gridShapes: shapes.map((shape) => createChordEvent(...shape, 0).frets),
  };
}

export function arrangeSong(
  source: import("./highway-songs").HighwaySong,
  pattern?: string,
) {
  const style = styles.find((s) => pattern === `groove:${s.id}`);
  if (!style || meterLabel(style) !== source.timeSignature.join("/"))
    return source;
  const bed = chordBed(source);
  if (!bed) return source;
  const generated = compileSong({
    version: "1.3",
    id: "accompaniment",
    title: source.title,
    bpm: 80,
    root: "C",
    meter: source.timeSignature,
    bars: bed.map((frets, i) => {
      const cells = voicingSteps(style, frets);
      return {
        chord: source.chords[i],
        rhythm: cells.map(() => (6 * source.beatsPerBar) / cells.length),
        tab: cells.map((c) => c.tab),
      };
    }),
  });
  return {
    ...generated,
    generatedGrid: true,
    gridShapes: bed,
    id: source.id,
    bpm: source.bpm,
    subtitle: source.subtitle,
  };
}

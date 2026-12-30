import { compileSong } from "../src/renderer/song-content";

type Row = { tab: unknown[] };
function rows(raw: string) {
  const data = JSON.parse(raw) as {
    version: string | number;
    bars: (Row | number)[];
  };
  const resolved: Row[] = [];
  for (const bar of data.bars) {
    const row = typeof bar === "number" ? resolved[bar - 1] : bar;
    if (!row) throw Error("Invalid bar reference");
    resolved.push(row);
  }
  return { data, resolved };
}

/** Materialize only references which would inherit an unintended edit. */
export function replaceStroke(
  raw: string,
  bar: number,
  slot: number,
  replacement: unknown,
) {
  compileSong(JSON.parse(raw));
  const { data, resolved } = rows(raw);
  const original = resolved[bar - 1];
  if (
    !original ||
    !Number.isInteger(slot) ||
    slot < 1 ||
    slot > original.tab.length
  )
    throw Error("Invalid bar or TAB slot");
  const edited = structuredClone(original);
  edited.tab[slot - 1] = replacement;
  data.bars = data.bars.map((row, i) =>
    i === bar - 1 ? edited : row === bar ? original : row,
  );
  data.version = "1.3";
  compileSong(data);
  return `${JSON.stringify(data, null, 2)}\n`;
}

export function reviewSong(raw: string, suggest: boolean) {
  const song = compileSong(JSON.parse(raw));
  const { resolved } = rows(raw);
  const messages: string[] = [];
  const byBeat = new Map<number, (typeof song.notes)[number]>();
  for (const n of song.notes) if (!byBeat.has(n.beat)) byBeat.set(n.beat, n);
  const beats = Array.from(
    new Set([
      ...byBeat.keys(),
      ...(song.rests ?? []).map((n) => n.beat),
      ...(song.rakes ?? []).map((n) => n.beat),
    ]),
  ).sort((a, b) => a - b);
  let index = 0;
  let previous: (typeof song.notes)[number] | undefined;
  for (const [b, row] of resolved.entries()) {
    for (const [i, item] of row.tab.entries()) {
      const loc = `Bar ${b + 1}, slot ${i + 1}: `;
      const stroke = (typeof item === "string" ? {} : item) as Record<
        string,
        unknown
      >;
      const beat = beats[index];
      index += Number(stroke.tremolo ?? 1);
      if (beat === undefined) throw Error("Missing onset");
      const note = byBeat.get(beat);
      if (note?.chordId && !stroke.direction)
        messages.push(`${loc}no direction specified`);
      if (stroke.mark && !stroke.gesture && !stroke.palmMute)
        messages.push(`${loc}text mark only, no performed technique`);
      if (
        suggest &&
        previous &&
        note &&
        !previous.chordId &&
        !note.chordId &&
        !previous.gesture &&
        !note.gesture &&
        !previous.palmMute &&
        !note.palmMute &&
        previous.string === note.string &&
        previous.fret !== note.fret &&
        Math.abs(previous.beat + previous.duration - note.beat) < 1e-7
      ) {
        const delta = note.fret - previous.fret;
        messages.push(
          `${loc}check source for ${Math.abs(delta) > 3 ? "slide" : delta > 0 ? "hammer" : "pull"} from previous note`,
        );
      }
      previous = note;
    }
  }
  return messages;
}

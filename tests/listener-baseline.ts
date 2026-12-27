import { confidentMatch } from "../src/engine/practice-input";
import { STANDARD_TUNING_MIDI } from "../src/engine/theory";
import { capture, chordReport } from "./capture-diagnostics";

export function probe(
  row: number,
  fret: number,
  rate: number,
  signal: (t: number) => number,
) {
  const open = STANDARD_TUNING_MIDI[row];
  if (open === undefined) throw new Error("Unknown string");
  const midi = open + fret;
  const { attacks } = capture(signal, 0.25, false, rate);
  const first = attacks[0];
  const accepted =
    !!first &&
    confidentMatch(
      {
        kind: "note",
        row,
        fret,
        pitchClass: midi % 12,
        beat: 0,
        duration: 1,
        degree: 1,
        intervalLabel: "",
        noteName: "",
        solfege: "",
      },
      first,
    );
  return {
    row,
    fret,
    midi,
    rate,
    attacks: attacks.length,
    heard: first?.reading?.nearestMidi ?? null,
    accepted,
  };
}

export function cleanNotes(rates = [44100, 48000], onlyRow?: number) {
  return rates.flatMap((rate) =>
    STANDARD_TUNING_MIDI.flatMap((open, row) =>
      onlyRow !== undefined && onlyRow !== row
        ? []
        : Array.from({ length: 16 }, (_, fret) => {
            const hz = 440 * 2 ** ((open + fret - 69) / 12);
            return probe(
              row,
              fret,
              rate,
              (t) => 0.1 * Math.sin(2 * Math.PI * hz * t),
            );
          }),
    ),
  );
}

// Fixed PCM layout of the repository's steel samples only.
export async function steelNotes() {
  const results = [];
  for (const midi of [
    40, 43, 46, 49, 52, 55, 58, 61, 64, 68, 71, 74, 77, 80, 83,
  ]) {
    const file = Bun.file(
      new URL(`../src/audio/samples/steel/${midi}.wav`, import.meta.url),
    );
    const data = new DataView(await file.arrayBuffer());
    const rate = data.getUint32(24, true);
    if (
      data.getUint32(36) !== 0x64617461 ||
      data.getUint16(20, true) !== 1 ||
      data.getUint16(22, true) !== 1 ||
      data.getUint16(34, true) !== 16
    )
      throw new Error(`Unexpected WAV layout for ${midi}`);
    const row = STANDARD_TUNING_MIDI.findIndex((pitch) => pitch <= midi);
    const open = STANDARD_TUNING_MIDI[row];
    if (open === undefined) throw new Error("Out of range");
    results.push(
      probe(
        row,
        midi - open,
        rate,
        (t) => data.getInt16(44 + 2 * Math.round(t * rate), true) / 32768,
      ),
    );
  }
  return results;
}

if (import.meta.main) {
  console.log(
    JSON.stringify({
      clean: cleanNotes(),
      steel: await steelNotes(),
      em: chordReport(),
    }),
  );
}

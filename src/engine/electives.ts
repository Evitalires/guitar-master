import type { ElectiveTemplate, QueueItem } from "./types";

export const ELECTIVE_CATALOG: readonly ElectiveTemplate[] = [
  {
    id: "blues-a-12bar",
    category: "Genres",
    title: "12-Bar Blues in A",
    description: "A7 – D7 – E7 dominant groove with A Blues scale",
    items: [
      { type: "chord", root: 9, quality: "7" },
      { type: "chord", root: 2, quality: "7" },
      { type: "chord", root: 9, quality: "7" },
      { type: "chord", root: 4, quality: "7" },
      { type: "chord", root: 2, quality: "7" },
      { type: "chord", root: 9, quality: "7" },
      { type: "scale", root: 9, scale: "Blues" },
    ],
  },
  {
    id: "jazz-ii-v-i-c",
    category: "Genres",
    title: "Jazz ii–V–I in C",
    description: "Dm7 – G7 – Cmaj7 with Dorian & Ionian overlays",
    items: [
      { type: "chord", root: 2, quality: "m7" },
      { type: "chord", root: 7, quality: "7" },
      { type: "chord", root: 0, quality: "maj7" },
      { type: "scale", root: 2, scale: "Dorian" },
    ],
  },
  {
    id: "rock-power-e",
    category: "Genres",
    title: "Rock Power Chords in E",
    description: "E5 – G5 – A5 – D5 driving riff",
    items: [
      { type: "chord", root: 4, quality: "5" },
      { type: "chord", root: 7, quality: "5" },
      { type: "chord", root: 9, quality: "5" },
      { type: "chord", root: 2, quality: "5" },
    ],
  },
  {
    id: "chords-in-pairs-cg",
    category: "Techniques",
    title: "Chords in Pairs (C ↔ G)",
    description: "Clean open-chord transition drill",
    items: [
      { type: "chord", root: 0, quality: "M" },
      { type: "chord", root: 7, quality: "M" },
      { type: "chord", root: 0, quality: "M" },
      { type: "chord", root: 7, quality: "M" },
    ],
  },
  {
    id: "pentatonic-picking-am",
    category: "Techniques",
    title: "A Minor Pentatonic Picking",
    description: "2-octave alternate picking workout",
    items: [{ type: "scale", root: 9, scale: "Minor pentatonic" }],
  },
  {
    id: "ear-mixolydian-g",
    category: "Ear Training",
    title: "G Mixolydian Ear Drill",
    description: "Practice b7 color against G7 (use Hide labels)",
    items: [
      { type: "chord", root: 7, quality: "7" },
      { type: "scale", root: 7, scale: "Mixolydian" },
    ],
  },
];

/** Instantiates QueueItems with unique IDs from an elective template. */
export function instantiateElective(template: ElectiveTemplate): QueueItem[] {
  const stamp = Date.now();
  return template.items.map((item, idx) => ({
    ...item,
    id: `el_${template.id}_${stamp}_${idx}`,
  }));
}

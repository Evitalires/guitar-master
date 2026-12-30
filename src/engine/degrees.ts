/** Shared pitch-class degrees and pedagogical layers. */

export type DegreeLayer = "triad" | "pentatonic" | "scale";

const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11] as const;
const FLAT_DEGREES: Record<number, string> = {
  1: "b2",
  3: "b3",
  6: "b5",
  8: "b6",
  10: "b7",
};

/** Degree token (1..7 or b2..b7) for a pitch class relative to the key. */
export function degreeForPitchClass(
  pitchClass: number,
  rootPitchClass: number,
): string {
  const relative = (((pitchClass - rootPitchClass) % 12) + 12) % 12;
  const majorIndex = MAJOR_STEPS.indexOf(
    relative as (typeof MAJOR_STEPS)[number],
  );
  if (majorIndex >= 0) {
    return String(majorIndex + 1);
  }
  return FLAT_DEGREES[relative] ?? "";
}

export function isDegreeLabel(label: string): boolean {
  return /^b?[1-7]$/.test(label);
}

/**
 * SPJ layer for a degree: triad 1/3/5, pentatonic 2/6, full-scale 4/7.
 * Flats keep their natural degree layer (b3 is still a triad color).
 */
export function layerForDegree(degree: string): DegreeLayer {
  const natural = degree.replace(/^[b#]/, "");
  if (natural === "1" || natural === "3" || natural === "5") {
    return "triad";
  }
  if (natural === "2" || natural === "6") {
    return "pentatonic";
  }
  return "scale";
}

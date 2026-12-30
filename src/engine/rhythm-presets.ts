/** One cell per subdivision. D/U are physical strokes, x is a dead
 * downstroke, . is silence and - extends the preceding event. */
export const chordGrids = {
  "Straight eighths": "DU DU DU DU",
  "Straight sixteenths": "DUDU DUDU DUDU DUDU",
  "Triplet strum": "DUD UDU DUD UDU",
  "Blues shuffle": "D-U D-U D-U D-U",
  "Swing comping": "D-- D-U D-- D-U",
  "Dotted eighths": "D--U D--U D--U D--U",
  "Pop ballad": "D- DU -- DU",
  "Folk syncopation": "D- DU -U DU",
  "Rock eighths": "DD DD DD DD",
  "Punk doubles": "DD D. DD D.",
  "Reggae offbeats": ".U .U .U .U",
  "Ska chops": ".U D. .U D.",
  "Funk sixteenths": "D.xU .U.. x.DU .U..",
  "Disco upstrokes": "xU xU xU xU",
  "Country backbeat": "D. DU D. DU",
  "Soul backbeat": ".. D- .. DU",
  Tresillo: "D- -U -- D-",
  "Folk gallop": "D-DU D-DU D-DU D-DU",
} as const;
export type GridName = keyof typeof chordGrids;

export function chordBar(name: GridName) {
  const cells = chordGrids[name].replaceAll(" ", "");
  const steps: {
    beat: number;
    duration: number;
    stroke: "down" | "up" | "dead" | "rest";
  }[] = [];
  for (let i = 0; i < cells.length; ) {
    const cell = cells[i];
    if (cell !== "D" && cell !== "U" && cell !== "x" && cell !== ".")
      throw Error("Invalid rhythm cell");
    const start = i;
    do {
      i++;
    } while (cells[i] === "-");
    steps.push({
      beat: (start * 4) / cells.length,
      duration: ((i - start) * 4) / cells.length,
      stroke:
        cell === "."
          ? "rest"
          : cell === "x"
            ? "dead"
            : cell === "D"
              ? "down"
              : "up",
    });
  }
  return steps;
}
export function isChordPattern(value: unknown): value is GridName {
  return (
    typeof value === "string" &&
    Object.hasOwn(chordGrids, value) &&
    !chordGrids[value as GridName].includes("x")
  );
}
export function isScalePattern(value: unknown): value is GridName {
  return (
    value === "Straight eighths" ||
    value === "Straight sixteenths" ||
    value === "Dotted eighths"
  );
}

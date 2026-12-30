export interface GestureShape {
  start?: number;
  arrival?: number;
  release?: number;
  preBend?: boolean;
  vibratoAt?: number;
  harmonicKind?: "natural" | "artificial" | "pinch";
}
export function gestureShape(g: Record<string, unknown>): GestureShape {
  const {
    start,
    arrival,
    release,
    preBend,
    vibratoAt,
    harmonicKind,
    articulation: k,
  } = g;
  const result: GestureShape = {};
  const bend = k === "bend";
  const glide = bend || k === "slide";
  const moves = glide || k === "hammer" || k === "pull" || k === "tap";
  function phase(v: unknown): v is number {
    return typeof v === "number" && v >= 0 && v < 1;
  }
  if (
    g.fromPrevious !== undefined &&
    [start, arrival, release, preBend, vibratoAt, harmonicKind].some(
      (x) => x !== undefined,
    )
  )
    throw Error("Linked gestures use written timing");
  if (preBend !== undefined) {
    if (
      !bend ||
      preBend !== true ||
      start !== undefined ||
      arrival !== undefined
    )
      throw Error("Invalid pre-bend");
    result.preBend = true;
  }
  if (arrival !== undefined) {
    if (!moves || !phase(arrival) || arrival === 0)
      throw Error("Invalid arrival");
    result.arrival = arrival;
  }
  const reached = preBend ? 0 : (result.arrival ?? 0.5);
  if (start !== undefined) {
    if (!glide || !phase(start) || start >= reached)
      throw Error("Invalid glide start");
    result.start = start;
  }
  if (release !== undefined) {
    if (!bend || !phase(release) || release <= reached)
      throw Error("Invalid bend release");
    result.release = release;
  }
  if (vibratoAt !== undefined) {
    if (
      !moves ||
      !phase(vibratoAt) ||
      vibratoAt < reached ||
      vibratoAt >= (result.release ?? 1)
    )
      throw Error("Invalid vibrato onset");
    result.vibratoAt = vibratoAt;
  }
  if (harmonicKind !== undefined) {
    if (
      k !== "harmonic" ||
      (harmonicKind !== "natural" &&
        harmonicKind !== "artificial" &&
        harmonicKind !== "pinch")
    )
      throw Error("Invalid harmonic");
    result.harmonicKind = harmonicKind;
  }
  return result;
}
export function ornamentLabel(
  g: GestureShape & { articulation: string; targetFret?: number },
  fret: number,
) {
  if (g.harmonicKind)
    return { natural: "N.H.", artificial: "A.H.", pinch: "P.H." }[
      g.harmonicKind
    ];
  const wave = g.vibratoAt === undefined ? "" : "∿";
  if (
    g.articulation === "bend" &&
    (g.preBend ||
      g.start !== undefined ||
      g.arrival !== undefined ||
      g.release !== undefined ||
      wave)
  ) {
    const steps = ((g.targetFret ?? fret) - fret) / 2;
    return `${g.preBend ? "pre-bend" : "bend"} ${steps === 0.5 ? "½" : steps === 1 ? "full" : steps}${wave ? " vibrato" : ""}${g.release === undefined ? "" : " release"}`;
  }
  if (wave) return `${g.articulation} vibrato`;
  return undefined;
}

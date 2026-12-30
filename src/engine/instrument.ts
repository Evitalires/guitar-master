export const MAX_FRET = 24;
export const STANDARD_TUNING = [40, 45, 50, 55, 59, 64] as const;

/** String indices run from low E (0) to high e (5) in all authored events. */
export interface NeckProfile {
  frets: number;
  preferred: number | null;
}
export const FULL_NECK: NeckProfile = { frets: MAX_FRET, preferred: null };

export function positionFor(
  midi: number,
  neck: NeckProfile = FULL_NECK,
  explicit?: number,
  previous?: number,
) {
  const { frets, preferred } = neck;
  if (
    !Number.isInteger(frets) ||
    frets < 1 ||
    frets > MAX_FRET ||
    (preferred !== null &&
      (!Number.isInteger(preferred) || preferred < 0 || preferred > frets))
  )
    throw new RangeError("Invalid neck or preferred position");
  const options = STANDARD_TUNING.map((open, string) => ({
    string,
    fret: midi - open,
  })).filter(
    (p) =>
      p.fret >= 0 &&
      p.fret <= frets &&
      Number.isInteger(p.fret) &&
      (explicit === undefined || p.string === explicit),
  );
  const cost = (f: number) =>
    preferred === null
      ? f
      : Math.abs(f - preferred) * 2 + Math.abs(f - (previous ?? preferred));
  return options.sort(
    (a, b) => cost(a.fret) - cost(b.fret) || a.fret - b.fret,
  )[0];
}

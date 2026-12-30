const levels = { pp: 0.42, p: 0.6, mp: 0.8, mf: 1, f: 1.12, ff: 1.24 };
export interface Expression {
  readonly graceFret?: number;
  readonly dynamic?: keyof typeof levels;
  readonly accent?: boolean;
  readonly releaseMs?: number;
}
export function isDynamic(value: unknown): value is keyof typeof levels {
  return typeof value === "string" && Object.hasOwn(levels, value);
}
export function expressionGain(note: Expression) {
  return levels[note.dynamic ?? "mf"] * (note.accent ? 1.15 : 1);
}

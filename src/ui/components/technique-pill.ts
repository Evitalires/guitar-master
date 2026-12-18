import type { TechniqueNote } from "./types";

export type TechniqueState = "default" | "active" | "hit" | "missed" | "ghost";
export interface TechniquePosition extends TechniqueNote {
  readonly id?: string;
  readonly above?: string;
}

/** Design pixels. A written chain adds a slot for each additional fret. */
export function techniqueSize(count: number) {
  const face = 44;
  const lift = 7;
  return { width: 66 * Math.max(2, count), height: face + lift, face, lift };
}

export interface TechniqueFeedback {
  eventId: string;
  state: "hit" | "missed";
}

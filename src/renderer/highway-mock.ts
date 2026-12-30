/**
 * Deterministic mock data for the 3D highway prototype.
 *
 * The scene is intentionally independent from the Web Audio engine: the
 * styleguide can animate a repeatable horizontal loop without a microphone
 * or an exercise. `x` is an unbounded travel coordinate on the right-to-left
 * axis; `z` is the static lane depth of a string.
 *
 * One loop reads
 * `[notes][small space][chord][notes][small space][chord][chord]`. Each note
 * still sits inside its own fret cell following
 * `[fret] [space] [note] [small space] [fret]`, and every element shares the
 * same scroll offset as the fret wires.
 */

import type { DegreeLayer } from "../engine/degrees";
import type { BarreShape } from "../engine/technique";
import type { Articulation, FretFinger } from "../engine/types";
import {
  HIGHWAY_FRET_COUNT,
  HIGHWAY_TRAVEL_SPAN,
  type songGrid,
  sortFarToNear,
  stringDepth,
  wrapTravel,
} from "./highway-projection";

export const INTERVALS = [
  "root",
  "second",
  "third",
  "fourth",
  "fifth",
  "sixth",
  "seventh",
] as const;
export type NoteInterval = (typeof INTERVALS)[number];

import type { GestureShape } from "../engine/ornaments";
export interface GuitarGesture extends GestureShape {
  articulation: Articulation;
  /** A second pitch within the same gesture, without a second pick. */
  targetFret?: number;
  /** Written destination. The source has its own score ID and duration. */
  fromId?: string;
}

export interface StrumShape {
  kind: "full" | "power" | "dead";
  frets: readonly (number | null | "x")[];
  fingers?: readonly (FretFinger | null)[];
  barre?: BarreShape;
}

export interface Strum extends StrumShape {
  percussion?: "body" | "slap";
  direction: "up" | "down";
  palmMute?: boolean;
}

export interface MockHighwayNote {
  /** Only the overlay owns the face of a written technique member. */
  readonly gestureId?: string;
  readonly gesture?: GuitarGesture;
  readonly targetLabel?: string;
  readonly targetAbove?: string;
  readonly slabId?: string;
  readonly targetInterval?: NoteInterval;
  readonly targetLayer?: DegreeLayer;
  readonly above?: string;
  /** Sounding quarter notes, including tied continuations. */
  readonly duration?: number;
  readonly id: string;
  readonly label: string;
  readonly interval: NoteInterval;
  readonly layer?: DegreeLayer;
  /** Zero-based string index, from low E (0, near) to high e (5, far). */
  readonly string: number;
  /** Lane depth derived from the string (0 near .. 1 far). */
  readonly z: number;
  /** Horizontal travel position of the note inside its fret cell. */
  readonly x: number;
}

export interface TechniquePill {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  duration: number;
  readonly positions: {
    id?: string;
    label: string;
    above?: string;
    interval: NoteInterval;
    layer?: DegreeLayer;
    duration: number;
  }[];
  /** Quarter-note offsets within this capsule, one per authored gesture. */
  readonly marks: { articulation: Articulation; offset: number }[];
}

export interface MockHighwayChord {
  readonly adjacentToPrevious?: boolean;
  readonly strum?: Strum;
  readonly beat?: number;
  readonly duration?: number;
  readonly members?: readonly string[];
  readonly diagram?: boolean;
  readonly id: string;
  readonly label: string;
  /** Horizontal travel position of the slab center. */
  readonly x: number;
  /** Horizontal travel length of the slab. */
  readonly length: number;
  /** Lane depth used to place the center label. */
  readonly z: number;
}

export interface MockHighwayScene {
  readonly techniques?: readonly TechniquePill[];
  readonly loopBeats?: number;
  readonly grid?: ReturnType<typeof songGrid>;
  readonly attacks?: readonly { readonly beat: number; readonly id: string }[];
  readonly notes: readonly MockHighwayNote[];
  readonly chords: readonly MockHighwayChord[];
}

/** One endpoint of a parabolic jump between two moments in the loop. */
export interface MockHighwayJumpTarget {
  readonly id: string;
  readonly kind: "note" | "chord";
  /** Travel position of the guide ball anchor (chord center for chords). */
  readonly x: number;
  /** Travel position where the event starts (chord leading edge). */
  readonly startX: number;
  /** Lane depth used to project the endpoint. */
  readonly z: number;
}

/** Width of one fret cell in travel units. */
export const HIGHWAY_FRET_STEP = HIGHWAY_TRAVEL_SPAN / HIGHWAY_FRET_COUNT;

/** Position of a note inside its cell, measured from the left fret wire. */
export const HIGHWAY_NOTE_IN_CELL = 0.72;

/**
 * One thirteen-cell loop reads
 * `[notes][space][chord][notes][space][chord][chord]`.
 * The final pair of chords is contiguous and sits immediately before the next
 * loop's notes, so the last chord hands its jump arc to the incoming notes.
 */
export const HIGHWAY_NOTES_CELLS = 4;
export const HIGHWAY_SMALL_GAP_CELLS = 1;
export const HIGHWAY_CHORD_CELLS = 1;
export const HIGHWAY_END_GAP_CELLS = 0;

const FIRST_CHORD_CELL = HIGHWAY_NOTES_CELLS + HIGHWAY_SMALL_GAP_CELLS;
const SECOND_NOTES_CELL = FIRST_CHORD_CELL + HIGHWAY_CHORD_CELLS;
const SECOND_CHORD_CELL =
  SECOND_NOTES_CELL + HIGHWAY_NOTES_CELLS + HIGHWAY_SMALL_GAP_CELLS;
const THIRD_CHORD_CELL = SECOND_CHORD_CELL + HIGHWAY_CHORD_CELLS;

function cellTravel(cell: number): number {
  return cell * HIGHWAY_FRET_STEP + HIGHWAY_FRET_STEP * HIGHWAY_NOTE_IN_CELL;
}

const NOTE_LABELS: Record<NoteInterval, string> = {
  root: "R",
  second: "2",
  fourth: "4",
  sixth: "6",
  third: "3",
  fifth: "5",
  seventh: "7",
};

/** Intervals in order, paired with the string each group voices. */
const VOICING: readonly NoteInterval[] = ["root", "third", "fifth", "seventh"];

interface NoteGroup {
  readonly prefix: string;
  /** Zero-based string per interval, from low E (0, near) to high e (5, far). */
  readonly strings: readonly number[];
  readonly startCell: number;
}

const NOTE_GROUPS: readonly NoteGroup[] = [
  { prefix: "phrase-g", strings: [1, 2, 3, 4], startCell: 0 },
  {
    prefix: "phrase-g-repeat",
    strings: [0, 1, 2, 3],
    startCell: SECOND_NOTES_CELL,
  },
];

const CHORDS: readonly { id: string; label: string; cell: number }[] = [
  { id: "chord-g", label: "G", cell: FIRST_CHORD_CELL },
  { id: "chord-c", label: "C", cell: SECOND_CHORD_CELL },
  { id: "chord-d", label: "D", cell: THIRD_CHORD_CELL },
];

function buildNotes(group: NoteGroup): MockHighwayNote[] {
  return VOICING.map((interval, index) => {
    const string = group.strings[index] ?? 0;
    return {
      id: `${group.prefix}-${interval}`,
      label: NOTE_LABELS[interval],
      interval,
      string,
      z: stringDepth(string),
      x: cellTravel(group.startCell + index),
    };
  });
}

export const HIGHWAY_MOCK_SCENE: MockHighwayScene = {
  chords: CHORDS.map(({ id, label, cell }) => ({
    id,
    label,
    x: (cell + HIGHWAY_CHORD_CELLS / 2) * HIGHWAY_FRET_STEP,
    length: HIGHWAY_CHORD_CELLS * HIGHWAY_FRET_STEP,
    z: 0.42,
  })),
  notes: NOTE_GROUPS.flatMap(buildNotes),
};

/**
 * Orders every jump endpoint from left to right. `x` is the anchor the guide
 * ball lands on (the middle of a chord); `startX` is when the event begins, so
 * a chord starts landing the ball as its leading fret edge reaches the line.
 */
export function collectHighwayJumpTargets(
  scene: MockHighwayScene,
): MockHighwayJumpTarget[] {
  return [
    ...scene.notes
      .filter((note) => !note.slabId)
      .map((note) => ({
        id: note.id,
        kind: "note" as const,
        x: note.x,
        startX: note.x,
        z: note.z,
      })),
    ...scene.chords.map((chord) => ({
      id: chord.id,
      kind: "chord" as const,
      x: chord.x,
      startX: chord.x - chord.length / 2,
      z: chord.z,
    })),
  ].sort((a, b) => a.startX - b.startX);
}

/**
 * Scrolls the scene along the x axis. A positive offset moves every note and
 * chord to the left; wrapping into `[-span/2, span/2)` keeps a seamless loop.
 */
export function scrollHighwayScene(
  scene: MockHighwayScene,
  offset: number,
): MockHighwayScene {
  const wrap = (value: number): number =>
    wrapTravel(value - offset + HIGHWAY_TRAVEL_SPAN / 2, HIGHWAY_TRAVEL_SPAN) -
    HIGHWAY_TRAVEL_SPAN / 2;

  return {
    notes: scene.notes.map((note) => ({ ...note, x: wrap(note.x) })),
    chords: scene.chords.map((chord) => ({ ...chord, x: wrap(chord.x) })),
  };
}

const songLayers = new WeakMap<MockHighwayScene, MockHighwayScene>();

/** Song pills and strums use clock projection directly. Only legacy slabs wrap.
 * A new immutable scene (including a relabel or queue edit) gets its own order. */
export function songPaintLayers(
  scene: MockHighwayScene,
  scroll: number,
): MockHighwayScene {
  let layers = songLayers.get(scene);
  if (!layers) {
    layers = {
      notes: sortFarToNear(scene.notes.filter((n) => !n.slabId)),
      chords: sortFarToNear(scene.chords.filter((c) => !c.strum)),
    };
    songLayers.set(scene, layers);
  }
  if (!layers.chords.length) return layers;
  return {
    notes: layers.notes,
    chords: scrollHighwayScene({ notes: [], chords: layers.chords }, scroll)
      .chords,
  };
}

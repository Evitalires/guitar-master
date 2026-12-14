/**
 * Rhythm-chart projection of a song for `RhythmNotationView`.
 *
 * The styleguide's note-value / strum staff keeps its written rhythm (quarter,
 * dotted half, eighth…) plus strum direction, counts, lyric and chord label,
 * and it also carries the concert pitch of every melody note so the staff can
 * place the head on the right line or space (with ledgers and accidentals).
 * This module stays pure data so the chart can be tested without a DOM.
 */

import {
  type SpelledPitch,
  measureAccidental,
  midiToNotation,
  writtenPitch,
} from "../engine/notation";
import { type LeftFinger, guitarPosition } from "../engine/technique";
import type { PickDirection } from "../engine/types";
import { type HighwaySong, notationValueForBeats } from "./highway-songs";

export type RhythmChartKind = "note" | "mute" | "rest" | "ghost";
export type RhythmChartStrum = "down" | "up" | "mute" | "ghost";

interface WrittenTime {
  readonly id: string;
  readonly voice?: string;
  readonly beat: number;
  readonly duration: number;
  readonly syllable?: string;
}

export type WrittenEvent = WrittenTime &
  (
    | {
        readonly kind: "note";
        readonly midi: number;
        readonly pitchClass?: number;
        readonly noteName?: string;
        readonly octave?: number;
        readonly string: number;
        readonly fret: number;
        readonly finger?: LeftFinger;
        readonly pick?: PickDirection;
        readonly tieFrom?: string;
      }
    | { readonly kind: "rest" | "mute" | "ghost" }
  );

export interface RhythmChartEvent {
  readonly voice: string;
  readonly attack: boolean;
  readonly tieFrom?: string;
  readonly finger?: LeftFinger;
  readonly stringNumber?: number;
  readonly spelling?: string;
  readonly inferredSpelling?: boolean;
  readonly natural?: boolean;
  readonly tuplet?: string;
  readonly id: string;
  /** Absolute position in quarter-note beats from the start of the song. */
  readonly beat: number;
  /** Duration in quarter-note beats. */
  readonly duration: number;
  readonly value: 1 | 2 | 4 | 8 | 16;
  readonly kind: RhythmChartKind;
  /** Shared id for events that should share one beam. */
  readonly beam?: string;
  readonly dotted?: boolean;
  readonly strum?: RhythmChartStrum;
  readonly accent?: boolean;
  readonly staccato?: boolean;
  readonly triplet?: boolean;
  readonly syllable?: string;
  /** Written guitar position, from low E (0) to high e (5). */
  readonly string?: number;
  readonly fret?: number;
  /** Concert-pitch MIDI of the melody note (absent on rests and mutes). */
  readonly midi?: number;
  /** Diatonic staff step, `octave * 7 + letterIndex` (C4 = 28). */
  readonly step?: number;
  /** Accidental needed next to the head (-1 flat, 1 sharp). */
  readonly accidental?: -2 | -1 | 0 | 1 | 2;
}

export interface RhythmChartChord {
  /** Zero-based bar; the pickup region has no chord label. */
  readonly bar: number;
  readonly name: string;
}

export interface RhythmChartCount {
  readonly beat: number;
  readonly text: string;
}

export interface RhythmChart {
  readonly title: string;
  readonly badge: string;
  readonly bpm: number;
  readonly timeSignature: readonly [number, number];
  /** Main pulse offsets in quarter notes from the start of a full bar. */
  readonly mainPulseOffsets: readonly number[];
  /** Quarter-note beats in one measure (6/8 -> 3). */
  readonly beatsPerBar: number;
  readonly pickup: number;
  readonly bars: number;
  /** Quarter-note beats in one full loop, pickup included. */
  readonly loopBeats: number;
  readonly events: readonly RhythmChartEvent[];
  readonly chords: readonly RhythmChartChord[];
  readonly counts: readonly RhythmChartCount[];
}

const EPSILON = 1e-6;

function barForBeat(beat: number, pickup: number, beatsPerBar: number): number {
  if (beat < pickup - EPSILON) {
    return -1;
  }
  return Math.floor((beat - pickup) / beatsPerBar + EPSILON);
}

function beatInBar(beat: number, pickup: number, beatsPerBar: number): number {
  const bar = barForBeat(beat, pickup, beatsPerBar);
  if (bar < 0) {
    return beat;
  }
  return beat - pickup - bar * beatsPerBar;
}

/** Down on a pulse, up on a subdivision. */
function strumFor(beatInMeasure: number): RhythmChartStrum {
  return Math.abs(beatInMeasure - Math.round(beatInMeasure)) < EPSILON
    ? "down"
    : "up";
}

type Meter = Pick<RhythmChart, "pickup" | "beatsPerBar" | "mainPulseOffsets">;
interface Arrangement {
  readonly tuning?: readonly number[];
  readonly capo?: number;
}

function pulseAt(beat: number, meter: Meter) {
  const { pickup, beatsPerBar, mainPulseOffsets } = meter;
  const bar = barForBeat(beat, pickup, beatsPerBar);
  const start = pickup + bar * beatsPerBar;
  let pulse = start;
  for (const offset of mainPulseOffsets) {
    if (start + offset > beat + EPSILON) break;
    pulse = start + offset;
  }
  return pulse;
}

/** Resolve a single voice in order. Never infer a tie from repeated pitches. */
function projectVoice(
  source: WrittenEvent[],
  meter: Meter,
  arrangement: Arrangement,
): RhythmChartEvent[] {
  const { pickup, beatsPerBar } = meter;
  const events: RhythmChartEvent[] = [];
  const alterations = new Map<number, SpelledPitch["accidental"]>();
  let runStart = 0;
  let triplet: RhythmChartEvent[] = [];
  function finishBeam() {
    if (events.length - runStart > 1) {
      const beam = events[runStart]?.id;
      for (let i = runStart; i < events.length; i++) {
        const member = events[i];
        if (member) events[i] = { ...member, beam };
      }
    }
    runStart = events.length;
  }

  for (const item of source) {
    const { id, beat, duration, kind } = item;
    const previous = events.at(-1);
    const gap = previous ? beat - (previous.beat + previous.duration) : beat;
    const bar = barForBeat(beat, pickup, beatsPerBar);
    const newBar =
      !previous || bar !== barForBeat(previous.beat, pickup, beatsPerBar);
    if (
      !Number.isFinite(beat) ||
      beat < 0 ||
      gap < -EPSILON ||
      beat + duration > pickup + (bar + 1) * beatsPerBar + EPSILON
    )
      throw new RangeError(`Overlap or unsplit bar crossing at ${id}`);
    if (newBar) alterations.clear();
    const contiguous = previous && Math.abs(gap) < EPSILON && !newBar;
    const isTriplet = duration === 1 / 3;
    if (triplet.length && (!isTriplet || !contiguous))
      throw new RangeError("Incomplete eighth triplet");
    const figure = isTriplet
      ? { value: 8 as const, dotted: false }
      : notationValueForBeats(duration);
    const inBar = beatInBar(beat, pickup, beatsPerBar);
    let event: RhythmChartEvent = {
      id,
      beat,
      duration,
      kind,
      ...figure,
      voice: item.voice ?? "melody",
      syllable: item.syllable || undefined,
      attack:
        kind === "mute" || (kind === "note" && item.tieFrom === undefined),
      triplet: isTriplet,
      tuplet: isTriplet ? (triplet[0]?.id ?? id) : undefined,
      strum: kind === "rest" || kind === "note" ? undefined : kind,
    };
    if (item.kind === "note") {
      const position = guitarPosition(
        { string: item.string },
        item.fret,
        arrangement.tuning,
        arrangement.capo,
      );
      const inferredSpelling =
        item.noteName === undefined || item.octave === undefined;
      const pitch =
        item.noteName !== undefined
          ? writtenPitch(
              item.noteName,
              item.octave ??
                (item.midi - writtenPitch(item.noteName, 0).midi) / 12,
            )
          : item.tieFrom === previous?.id &&
              previous?.spelling &&
              previous.step !== undefined
            ? writtenPitch(previous.spelling, Math.floor(previous.step / 7))
            : midiToNotation(item.midi);
      if (
        position.midi !== item.midi ||
        (item.pitchClass !== undefined && item.pitchClass !== item.midi % 12) ||
        pitch.midi !== item.midi ||
        (item.octave !== undefined && pitch.octave !== item.octave)
      )
        throw new RangeError(`Incompatible pitch and position at ${id}`);
      if (
        item.finger !== undefined &&
        (item.finger === "open") !== (item.fret === 0)
      )
        throw new RangeError(`Incompatible finger at ${id}`);
      if (
        item.tieFrom !== undefined &&
        (!previous ||
          previous.id !== item.tieFrom ||
          Math.abs(gap) >= EPSILON ||
          previous.midi !== item.midi ||
          previous.step !== pitch.step ||
          previous.string !== item.string ||
          previous.fret !== item.fret)
      )
        throw new RangeError(`Invalid tie at ${id}`);
      const accidental = event.attack
        ? measureAccidental(alterations, pitch)
        : undefined;
      event = {
        ...event,
        string: item.string,
        stringNumber: position.number,
        fret: item.fret,
        finger: item.finger,
        tieFrom: item.tieFrom,
        midi: item.midi,
        step: pitch.step,
        spelling: pitch.name,
        inferredSpelling,
        accidental: accidental ?? 0,
        natural: accidental === 0,
        strum: event.attack ? (item.pick ?? strumFor(inBar)) : undefined,
        accent: event.attack && bar >= 0 && Math.abs(inBar) < EPSILON,
      };
    }
    if (isTriplet) {
      triplet.push(event);
      if (triplet.length === 3) triplet = [];
    }
    const eligible = kind === "note" && figure.value >= 8;
    if (
      !eligible ||
      !contiguous ||
      previous.tuplet !== event.tuplet ||
      (!isTriplet && pulseAt(previous.beat, meter) !== pulseAt(beat, meter))
    )
      finishBeam();
    events.push(event);
    if (!eligible) runStart = events.length;
  }
  if (triplet.length) throw new RangeError("Incomplete eighth triplet");
  finishBeam();
  return events;
}

export function projectRhythmEvents(
  source: readonly WrittenEvent[],
  meter: Meter,
  arrangement: Arrangement = {},
) {
  const { pickup, beatsPerBar, mainPulseOffsets } = meter;
  if (
    !Number.isFinite(beatsPerBar) ||
    beatsPerBar <= 0 ||
    !Number.isFinite(pickup) ||
    pickup < 0 ||
    pickup >= beatsPerBar ||
    mainPulseOffsets[0] !== 0 ||
    mainPulseOffsets.some(
      (offset, index) =>
        !Number.isFinite(offset) ||
        offset >= beatsPerBar ||
        offset <= (mainPulseOffsets[index - 1] ?? -1),
    )
  )
    throw new RangeError("Invalid meter or pulse offsets");
  const voices = new Map<string, WrittenEvent[]>();
  const ids = new Set<string>();
  for (const item of source) {
    if (!item.id || ids.has(item.id))
      throw new RangeError("Missing or duplicate event ID");
    ids.add(item.id);
    const voice = item.voice ?? "melody";
    const items = voices.get(voice) ?? [];
    items.push(item);
    voices.set(voice, items);
  }
  const events = [...voices.values()].flatMap((items) =>
    projectVoice(items, meter, arrangement),
  );
  return events.sort((a, b) => a.beat - b.beat);
}

function countLabel(beatInMeasure: number, pulse: number): string {
  const aligned =
    Math.abs(beatInMeasure / pulse - Math.round(beatInMeasure / pulse)) <
    EPSILON;
  if (aligned) {
    return String(Math.round(beatInMeasure / pulse) + 1);
  }
  const fraction = beatInMeasure - Math.floor(beatInMeasure);
  if (Math.abs(fraction - 0.25) < 0.01 || Math.abs(fraction - 0.75) < 0.01) {
    return Math.abs(fraction - 0.25) < 0.01 ? "e" : "a";
  }
  return "&";
}

/**
 * Projects one song onto the rhythm staff: values/dots from the duration,
 * strums from the metric position, beams from adjacency, counts per pulse and
 * lyrics from the reference tokens.
 */
export function songRhythmChart(
  song: HighwaySong,
  /** Optional grouping in units of the time signature denominator. */
  grouping?: readonly number[],
): RhythmChart & { readonly countIn: readonly RhythmChartCount[] } {
  const { beatsPerBar, pickup, timeSignature } = song;
  const [numerator, denominator] = timeSignature;
  const compound = numerator === 6 && denominator === 8;
  const groups = grouping ?? (compound ? [3, 3] : Array(numerator).fill(1));
  const mainPulseOffsets: number[] = [];
  let subdivisions = 0;
  for (const group of groups) {
    if (!Number.isInteger(group) || group <= 0) {
      throw new RangeError("Pulse groups must contain positive integers");
    }
    mainPulseOffsets.push((4 * subdivisions) / denominator);
    subdivisions += group;
  }
  if (subdivisions !== numerator) {
    throw new RangeError("Pulse groups must fill one bar");
  }

  // Complete the pickup bar from its downbeat, keeping cues out of written counts.
  const countIn = mainPulseOffsets
    .map((offset) => ({
      beat: pickup - beatsPerBar + offset,
      text: String((offset * denominator) / 4 + 1),
    }))
    .filter(({ beat }) => beat < 0);

  const pulse = compound ? 0.5 : 1;
  const pulsesPerBar = Math.max(1, Math.round(beatsPerBar / pulse));

  const events = projectRhythmEvents(
    song.notes.map((note) => ({ ...note, kind: "note" as const })),
    { pickup, beatsPerBar, mainPulseOffsets },
  );

  const counts: RhythmChartCount[] = [];
  const seen = new Set<number>();
  const addCount = (beat: number, text: string) => {
    const key = Math.round(beat * 1000);
    if (seen.has(key)) {
      return;
    }
    seen.add(key);
    counts.push({ beat, text });
  };

  if (pickup > 0) {
    const pickupPulses = Math.max(1, Math.round(pickup / pulse));
    const firstTail = pulsesPerBar - pickupPulses + 1;
    for (let index = 0; index < pickupPulses; index += 1) {
      addCount(index * pulse, String(firstTail + index));
    }
  }

  for (let bar = 0; bar < song.bars; bar += 1) {
    const start = pickup + bar * beatsPerBar;
    for (let index = 0; index < pulsesPerBar; index += 1) {
      addCount(start + index * pulse, String(index + 1));
    }
  }

  for (const event of events) {
    const inBar = beatInBar(event.beat, pickup, beatsPerBar);
    const aligned =
      Math.abs(inBar / pulse - Math.round(inBar / pulse)) < EPSILON;
    if (!aligned && Math.abs(inBar - Math.round(inBar)) > EPSILON) {
      addCount(event.beat, countLabel(inBar, pulse));
    }
  }

  const chords: RhythmChartChord[] = Array.from(
    { length: song.bars },
    (_, bar) => ({
      bar,
      name: song.chords[Math.min(bar, song.chords.length - 1)] ?? "C",
    }),
  );

  return {
    title: song.title,
    badge: "SCORE",
    bpm: song.bpm,
    timeSignature: song.timeSignature,
    mainPulseOffsets,
    beatsPerBar,
    pickup,
    bars: song.bars,
    loopBeats: song.loopBeats,
    events,
    chords,
    countIn,
    counts,
  };
}

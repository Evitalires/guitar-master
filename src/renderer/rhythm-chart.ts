import type { Expression } from "../engine/expression";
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
import { ornamentLabel } from "../engine/ornaments";
import {
  GESTURE_MIDPOINT,
  type LeftFinger,
  guitarPosition,
} from "../engine/technique";
import type { PickDirection } from "../engine/types";
import type { GuitarGesture } from "./highway-mock";
import type { HighwaySong } from "./highway-songs";

interface DurationSpec {
  readonly beats: number;
  readonly value: 1 | 2 | 4 | 8 | 16 | 32;
  readonly dotted: boolean;
}

const DURATION_SPECS: readonly DurationSpec[] = [
  { beats: 4, value: 1, dotted: false },
  { beats: 3, value: 2, dotted: true },
  { beats: 2, value: 2, dotted: false },
  { beats: 1.5, value: 4, dotted: true },
  { beats: 1, value: 4, dotted: false },
  { beats: 0.75, value: 8, dotted: true },
  { beats: 0.5, value: 8, dotted: false },
  { beats: 0.375, value: 16, dotted: true },
  { beats: 0.25, value: 16, dotted: false },
  { beats: 0.125, value: 32, dotted: false },
];

/** A single ordinary figure must describe the duration exactly. */
export function notationValueForBeats(beats: number): {
  readonly value: 1 | 2 | 4 | 8 | 16 | 32;
  readonly dotted: boolean;
} {
  const spec = DURATION_SPECS.find((entry) => entry.beats === beats);
  if (!spec)
    throw new RangeError(`Unsupported single figure: ${beats} quarters`);
  return { value: spec.value, dotted: spec.dotted };
}

export type RhythmChartKind = "note" | "mute" | "rest" | "ghost";
export type RhythmChartStrum = "down" | "up" | "mute" | "ghost";

interface WrittenTime extends Expression {
  readonly group?: number;
  readonly swing?: boolean;
  readonly chordId?: string;
  readonly technique?: string;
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
        readonly gesture?: GuitarGesture;
        readonly clippedArrival?: boolean;
        readonly tieFrom?: string;
      }
    | { readonly kind: "rest" | "mute" | "ghost" }
  );

export interface RhythmChartEvent {
  readonly chordId?: string;
  readonly gesture?: GuitarGesture;
  readonly gestureFrom?: string;
  readonly graceFret?: number;
  readonly technique?: string;
  readonly voice: string;
  readonly attack: boolean;
  readonly tieFrom?: string;
  readonly finger?: LeftFinger;
  readonly stringNumber?: number;
  readonly spelling?: string;
  readonly inferredSpelling?: boolean;
  readonly natural?: boolean;
  readonly tuplet?: string;
  readonly tupletSize?: number;
  readonly tupletIndex?: number;
  readonly id: string;
  /** Absolute position in quarter-note beats from the start of the song. */
  readonly beat: number;
  /** Duration in quarter-note beats. */
  readonly duration: number;
  readonly value: 1 | 2 | 4 | 8 | 16 | 32;
  readonly kind: RhythmChartKind;
  /** Shared id for events that should share one beam. */
  readonly beam?: string;
  readonly dotted?: boolean;
  readonly strum?: RhythmChartStrum;
  readonly expression?: string;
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
  readonly firstBar?: number;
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
  let soundingAttack: string | undefined;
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
    // Keep the performed beat/duration for playback and the playhead. Swing
    // eighths share the written figure, unlike explicitly counted tuplets.
    const fraction = duration % 1;
    const written =
      item.swing &&
      (Math.abs(fraction - 1 / 3) < EPSILON ||
        Math.abs(fraction - 2 / 3) < EPSILON)
        ? Math.floor(duration) + 0.5
        : item.swing && Math.abs(duration - Math.round(duration)) < EPSILON
          ? Math.round(duration)
          : duration;
    const isTuplet =
      !!item.group ||
      written === 1 / 3 ||
      written === 1 / 6 ||
      written === 1 / 12;
    if (
      triplet.length &&
      (!isTuplet ||
        !contiguous ||
        triplet[0]?.duration !== duration ||
        triplet[0]?.tupletSize !== (item.group ?? 3))
    )
      throw new RangeError(`Incomplete triplet at ${triplet[0]?.id}`);
    if (!isTuplet && !DURATION_SPECS.some((spec) => spec.beats === written))
      throw new RangeError(
        `Unsupported single figure: ${duration} quarters at ${id}`,
      );
    const figure = isTuplet
      ? {
          value: item.group
            ? (16 as const)
            : written === 1 / 12
              ? (32 as const)
              : written === 1 / 6
                ? (16 as const)
                : (8 as const),
          dotted: false,
        }
      : notationValueForBeats(written);
    const inBar = beatInBar(beat, pickup, beatsPerBar);
    let event: RhythmChartEvent = {
      id,
      beat,
      duration,
      kind,
      ...figure,
      technique: item.technique,
      chordId: item.chordId,
      voice: item.voice ?? "melody",
      syllable: item.syllable || undefined,
      attack:
        kind === "mute" || (kind === "note" && item.tieFrom === undefined),
      triplet: isTuplet && !item.group,
      ...(isTuplet
        ? { tupletSize: item.group ?? 3, tupletIndex: triplet.length }
        : {}),
      tuplet: isTuplet ? (triplet[0]?.id ?? id) : undefined,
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
      const link = item.gesture?.fromId;
      if (
        link !== undefined &&
        (!previous ||
          soundingAttack !== link ||
          !(previous.attack || previous.tieFrom !== undefined) ||
          previous.string !== item.string ||
          previous.fret === undefined ||
          Math.abs(gap) >= EPSILON ||
          !event.attack ||
          item.gesture?.targetFret !== undefined ||
          (item.gesture?.articulation === "hammer" &&
            item.fret <= previous.fret) ||
          (item.gesture?.articulation === "pull" && item.fret >= previous.fret))
      )
        throw new RangeError(`Invalid gesture at ${id}`);
      const accidental = event.attack
        ? measureAccidental(alterations, pitch)
        : undefined;
      event = {
        ...event,
        string: item.string,
        stringNumber: position.number,
        fret: item.fret,
        finger: item.finger,
        gesture: item.gesture,
        graceFret: item.graceFret,
        gestureFrom: link,
        tieFrom: item.tieFrom,
        midi: item.midi,
        step: pitch.step,
        spelling: pitch.name,
        inferredSpelling,
        accidental: accidental ?? 0,
        natural: accidental === 0,
        strum:
          event.attack && !link && !item.clippedArrival
            ? (item.pick ?? strumFor(inBar))
            : undefined,
        expression: event.attack
          ? [item.accent ? ">" : "", item.dynamic].filter(Boolean).join("") ||
            undefined
          : undefined,
        accent:
          event.attack &&
          (item.accent || (bar >= 0 && Math.abs(inBar) < EPSILON)),
      };
    }
    if (isTuplet) {
      triplet.push(event);
      if (triplet.length === (item.group ?? 3)) triplet = [];
    }
    const eligible = kind === "note" && figure.value >= 8;
    if (
      !eligible ||
      !contiguous ||
      previous.tuplet !== event.tuplet ||
      (!isTuplet && pulseAt(previous.beat, meter) !== pulseAt(beat, meter))
    )
      finishBeam();
    events.push(event);
    if (event.kind === "note" && event.attack) soundingAttack = event.id;
    if (!eligible) runStart = events.length;
  }
  if (triplet.length)
    throw new RangeError(`Incomplete triplet at ${triplet[0]?.id}`);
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
const ARRIVAL_MARKS: Partial<Record<GuitarGesture["articulation"], string>> = {
  slide: "/",
  hammer: "H",
  pull: "P",
  bend: "b",
  tap: "T",
  vibrato: "∿",
  harmonic: "◇",
  "palm-mute": "PM",
  trill: "tr",
};

export function songRhythmChart(
  song: HighwaySong,
  /** Optional grouping in units of the time signature denominator. */
  grouping?: readonly number[],
  /** `arrivals` also writes the note a slide, bend or tap arrives at. */
  { arrivals = false }: { readonly arrivals?: boolean } = {},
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

  // Engrave each entry in its written meter before moving figures onto the
  // session clock. A pickup in one entry can offset every following barline.
  const events =
    song.sections?.flatMap(({ score, startBeat, prefix }) =>
      songRhythmChart(score, undefined, { arrivals }).events.map((event) => ({
        ...event,
        id: prefix + event.id,
        beat: startBeat + event.beat,
        tieFrom: event.tieFrom && prefix + event.tieFrom,
        gestureFrom: event.gestureFrom && prefix + event.gestureFrom,
        gesture: event.gesture?.fromId
          ? { ...event.gesture, fromId: prefix + event.gesture.fromId }
          : event.gesture,
        chordId: event.chordId && prefix + event.chordId,
        beam: event.beam && prefix + event.beam,
        tuplet: event.tuplet && prefix + event.tuplet,
      })),
    ) ??
    projectRhythmEvents(
      [
        ...song.notes.flatMap((note): WrittenEvent[] => {
          const nextBar =
            pickup +
            (barForBeat(note.beat, pickup, beatsPerBar) + 1) * beatsPerBar;
          const first = {
            ...note,
            kind: "note" as const,
            technique:
              note.graceFret !== undefined
                ? `gr. ${midiToNotation(note.midi + note.graceFret - note.fret).name}`
                : (note.technique ??
                  (note.gesture
                    ? (ornamentLabel(note.gesture, note.fret) ??
                      ARRIVAL_MARKS[note.gesture.articulation])
                    : undefined)),
          };
          const target = note.gesture?.targetFret;
          const split =
            note.duration * (note.gesture?.arrival ?? GESTURE_MIDPOINT);
          // The staff writes the note the TAB arrives at, at the same moment.
          // A trill alternates, so it stays one note with its mark.
          if (
            arrivals &&
            note.gesture &&
            target !== undefined &&
            !note.gesture.fromId &&
            note.gesture.articulation !== "trill" &&
            note.beat + note.duration <= nextBar + EPSILON &&
            !note.gesture.preBend &&
            DURATION_SPECS.some((spec) => spec.beats === split) &&
            DURATION_SPECS.some((spec) => spec.beats === note.duration - split)
          ) {
            const { articulation } = note.gesture;
            return [
              {
                ...first,
                duration: split,
                gesture: undefined,
                technique: undefined,
              },
              {
                ...first,
                id: `${note.id}-target`,
                dynamic: undefined,
                accent: undefined,
                beat: note.beat + split,
                duration: note.duration - split,
                fret: target,
                midi: note.midi + target - note.fret,
                pitchClass: undefined,
                noteName: undefined,
                octave: undefined,
                pick: undefined,
                // Labels the slur drawn from the source note.
                technique:
                  ornamentLabel(note.gesture, note.fret) ??
                  ARRIVAL_MARKS[articulation],
                syllable: "",
                gesture: { articulation, fromId: note.id },
              },
            ];
          }
          if (note.beat + note.duration <= nextBar + EPSILON) return [first];
          return [
            { ...first, duration: nextBar - note.beat },
            {
              ...first,
              id: note.continuationId ?? `${note.id}-tie`,
              beat: nextBar,
              duration: note.beat + note.duration - nextBar,
              tieFrom: note.id,
              syllable: "",
              gesture: undefined,
              graceFret: undefined,
              technique: undefined,
            },
          ];
        }),
        ...(song.rakes ?? []).map(({ id, beat, duration, strum }) => ({
          id,
          beat,
          duration,
          kind: "mute" as const,
          technique:
            strum.percussion === "body"
              ? "Body tap"
              : strum.percussion === "slap"
                ? "Slap"
                : strum.direction === "down"
                  ? "× ↓"
                  : "× ↑",
        })),
        ...(song.rests ?? []).map((rest) => ({
          ...rest,
          kind: "rest" as const,
        })),
      ].sort((a, b) => a.beat - b.beat),
      { pickup, beatsPerBar, mainPulseOffsets },
    );

  const counts: RhythmChartCount[] = [];
  const seen = new Set<number>();
  const addCount = (beat: number, text: string) => {
    if (beat >= song.loopBeats) return;
    const key = Math.round(beat * 1000);
    if (seen.has(key)) {
      return;
    }
    seen.add(key);
    counts.push({ beat, text });
  };

  for (let bar = pickup > 0 ? -1 : 0; bar < song.bars; bar += 1) {
    const start = pickup + bar * beatsPerBar;
    for (let index = 0; index < pulsesPerBar; index += 1) {
      const beat = start + index * pulse;
      if (beat >= 0) addCount(beat, String(index + 1));
    }
  }

  for (const event of events) {
    const inBar = beatInBar(event.beat, pickup, beatsPerBar);
    const aligned =
      Math.abs(inBar / pulse - Math.round(inBar / pulse)) < EPSILON;
    if (!aligned && Math.abs(inBar - Math.round(inBar)) > EPSILON) {
      addCount(
        event.beat,
        event.tupletSize && event.tupletSize > 3
          ? String((event.tupletIndex ?? 0) + 1)
          : event.tuplet && event.value === 16
            ? (["&", "tri", "let"][Math.round(inBar * 6) % 3] ?? "&")
            : event.tuplet
              ? inBar % 1 < 0.5
                ? "tri"
                : "let"
              : countLabel(inBar, pulse),
      );
    }
  }

  const chords: RhythmChartChord[] = Array.from(
    { length: song.bars },
    (_, bar) => ({
      bar,
      name: song.chords[Math.min(bar, song.chords.length - 1)] ?? "C",
    }),
  ).filter(({ bar }) => pickup + (bar + 0.5) * beatsPerBar < song.loopBeats);

  return {
    title: song.title,
    badge: "SCORE",
    bpm: song.bpm,
    timeSignature: song.timeSignature,
    mainPulseOffsets,
    beatsPerBar,
    pickup,
    bars: song.bars,
    firstBar: song.firstBar,
    loopBeats: song.loopBeats,
    events,
    chords,
    countIn,
    counts: counts.sort((a, b) => a.beat - b.beat),
  };
}

/** Main beats in [A,B), including the tail of a bar that starts before A. */
export function measurePulses(chart: RhythmChart) {
  const pulses: { beat: number; count: string; downbeat: boolean }[] = [];
  for (let bar = -1; bar < chart.bars; bar++) {
    for (const offset of chart.mainPulseOffsets) {
      const beat = chart.pickup + bar * chart.beatsPerBar + offset;
      if (beat >= 0 && beat < chart.loopBeats) {
        pulses.push({
          beat,
          count: String(1 + (offset * chart.timeSignature[1]) / 4),
          downbeat: offset === 0,
        });
      }
    }
  }
  return pulses;
}

/** Show one tuplet annotation for coincident voices in the combined preview. */
export function unifiedStaffChart(score: RhythmChart): RhythmChart {
  const groups = new Map<string, RhythmChartEvent[]>();
  for (const event of score.events) {
    if (!event.tuplet) continue;
    const members = groups.get(event.tuplet) ?? [];
    members.push(event);
    groups.set(event.tuplet, members);
  }
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  const beats = new Set<number>();
  for (const [id, events] of groups) {
    const positions = events
      .map(({ beat, duration }) => {
        beats.add(beat);
        return `${Math.round(beat * 1e6)}:${Math.round(duration * 1e6)}`;
      })
      .sort();
    const key = positions.join("/");
    if (seen.has(key)) duplicates.add(id);
    else seen.add(key);
  }
  const pulses = new Set(measurePulses(score).map(({ beat }) => beat));
  return {
    ...score,
    events: score.events.map((event) =>
      event.tuplet && duplicates.has(event.tuplet)
        ? {
            ...event,
            tuplet: undefined,
            tupletSize: undefined,
            tupletIndex: undefined,
          }
        : event,
    ),
    counts: score.counts.filter(
      ({ beat }) => !beats.has(beat) || pulses.has(beat),
    ),
  };
}

/** Keep main pulses visible and fit subdivisions between the nearest labels. */
export function fitStaffCounts(score: RhythmChart, beatWidth: number) {
  const minGap = 20 / beatWidth;
  const pulses = measurePulses(score).map(({ beat }) => beat);
  const firstPulse = pulses[0] ?? 0;
  const lastPulse = pulses.at(-1) ?? firstPulse;
  let previousLabel = lastPulse - score.loopBeats;
  let nextPulseIndex = 0;
  return score.counts.filter(({ beat }) => {
    while (
      (pulses[nextPulseIndex] ?? Number.POSITIVE_INFINITY) <
      beat - EPSILON
    )
      nextPulseIndex++;
    const nextPulse = pulses[nextPulseIndex] ?? firstPulse + score.loopBeats;
    const main = Math.abs(beat - nextPulse) < EPSILON;
    if (!main && (beat - previousLabel < minGap || nextPulse - beat < minGap))
      return false;
    previousLabel = beat;
    return true;
  });
}

/** Only explicit, validated ties extend the original attack, even across voices. */
export function noteSpans(events: readonly RhythmChartEvent[]) {
  type Span = { id: string; beat: number; duration: number };
  const spans: Span[] = [];
  const byFigure = new Map<string, Span>();
  for (const event of events) {
    if (event.kind !== "note") continue;
    const { id, beat, duration, tieFrom } = event;
    if (event.attack) {
      const span = { id, beat, duration };
      spans.push(span);
      byFigure.set(id, span);
    } else if (tieFrom !== undefined) {
      const span = byFigure.get(tieFrom);
      if (!span) throw new RangeError(`Missing tie source at ${id}`);
      span.duration = beat + duration - span.beat;
      byFigure.set(id, span);
    }
  }
  return spans;
}

/** The preview and live Stage use the same chart positions, once per score. */
export function musicalGridFor(
  grid:
    | { bars: readonly { beat: number }[]; pulses: readonly { beat: number }[] }
    | undefined,
  chart: Pick<RhythmChart, "counts">,
) {
  if (!grid) return undefined;
  const boundaries = new Set(
    [...grid.bars, ...grid.pulses].map(({ beat }) => beat),
  );
  return {
    subdivisionBeats: chart.counts
      .filter(({ beat }) => !boundaries.has(beat))
      .map(({ beat }) => beat),
  };
}

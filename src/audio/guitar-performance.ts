import { STANDARD_TUNING } from "../engine/instrument";
import type { HighwaySong } from "../renderer/highway-songs";
import type { GuitarAttack } from "./lab-backing";

export interface StringResponse {
  string: number;
  hz: number;
  gain: number;
  beats: number;
}

// Match the lowest shared partial. Detuning reduces energy transfer.
function coupling(midi: number, open: number) {
  const root = 440 * 2 ** ((open - 69) / 12);
  const ratio = 2 ** ((midi - open) / 12);
  for (let partial = 1; partial <= 6; partial++) {
    const target = ratio * partial;
    const harmonic = Math.round(target);
    if (!harmonic || harmonic > 6) continue;
    const cents = 1200 * Math.log2(target / harmonic);
    if (Math.abs(cents) < 15)
      return {
        hz: root * harmonic,
        gain: (1 - (cents / 15) ** 2) / Math.sqrt(partial * harmonic),
      };
  }
}

export const PLAYBACK_MODES = [
  { value: "precise", label: "Precise" },
  { value: "natural", label: "Natural" },
  { value: "performance", label: "Performance" },
] as const;
export type PlaybackMode = (typeof PLAYBACK_MODES)[number]["value"];

export function playbackMode(value: string | null): PlaybackMode {
  return (
    PLAYBACK_MODES.find((mode) => mode.value === value)?.value ?? "natural"
  );
}

type StringNote = GuitarAttack & {
  string: number;
  chord?: string;
  sweep?: boolean;
  implicitStrum?: boolean;
  voice?: string;
  finger?: number | string;
};

type Finger = number | "T";

function writtenFinger(note: StringNote): Finger | undefined {
  return note.fret && (typeof note.finger === "number" || note.finger === "T")
    ? note.finger
    : undefined;
}

// Keep the performance plan separate from the tablature and assessment data.
export function planHand<T extends StringNote>(
  notes: readonly T[],
  stops: readonly { beat: number; voice?: string }[],
) {
  const fingers = new Map<T, Finger>();
  const following = new Map<T, T>();
  const positions = new Map<Finger, T>();
  const lines = new Map<string, T[]>();
  const barriers = [...stops].sort((a, b) => b.beat - a.beat);
  let base = 1;
  for (let i = 0; i < notes.length; ) {
    const first = notes[i];
    if (!first) break;
    const beat = first.beat;
    while ((barriers.at(-1)?.beat ?? Number.POSITIVE_INFINITY) <= beat) {
      const rest = barriers.pop();
      if (rest?.voice) lines.delete(rest.voice);
      else {
        lines.clear();
        positions.clear();
        base = 1;
      }
    }
    const group: T[] = [];
    const voices = new Map<string, T[]>();
    while (notes[i]?.beat === beat) {
      const note = notes[i++];
      if (!note) break;
      group.push(note);
      const name = note.voice ?? "";
      const line = voices.get(name) ?? [];
      line.push(note);
      voices.set(name, line);
    }
    // Match common tones first, then nearest pitches. Each destination
    // belongs to one line, including when a chord gains or loses voices.
    for (const [name, line] of voices) {
      const previous = lines.get(name) ?? [];
      const pairs = previous.flatMap((from) =>
        line.map((to) => ({
          from,
          to,
          cost:
            Math.abs(from.midi - to.midi) * 8 +
            Math.abs(from.string - to.string),
        })),
      );
      const used = new Set<T>();
      for (const { from, to } of pairs.sort((a, b) => a.cost - b.cost)) {
        if (
          following.has(from) ||
          used.has(to) ||
          from.beat + from.duration < beat - 1e-7 ||
          from.palmMute ||
          to.palmMute
        )
          continue;
        following.set(from, to);
        used.add(to);
      }
      lines.set(name, line);
    }
    const fretted = group
      .filter((n) => (n.fret ?? 0) > 0)
      .sort((a, b) => (a.fret ?? 0) - (b.fret ?? 0));
    if (!fretted.length) {
      for (const [finger, prior] of positions)
        if (group.some((n) => n.string === prior.string))
          positions.delete(finger);
      continue;
    }
    const low = fretted[0]?.fret ?? 1;
    const high = fretted.at(-1)?.fret ?? low;
    base = Math.max(1, Math.min(low, Math.max(base, high - 3)));
    const occupied = new Set<Finger>();
    for (const n of fretted) {
      const finger = writtenFinger(n);
      if (finger === undefined) continue;
      fingers.set(n, finger);
      occupied.add(finger);
      if (typeof finger === "number")
        base = Math.max(1, (n.fret ?? 1) - finger + 1);
    }
    // A full shape may need an index barre. Never bridge an open string.
    const anchors = fretted.filter((n) => n.fret === low);
    if (fretted.length > 4 && anchors.length > 1 && !occupied.has(1)) {
      const strings = anchors.map((n) => n.string);
      const index = positions.get(1);
      if (
        !group.some(
          (n) =>
            !n.fret &&
            n.string > Math.min(...strings) &&
            n.string < Math.max(...strings),
        ) &&
        (!index ||
          index.beat + index.duration <= beat ||
          group.some((n) => n.string === index.string))
      ) {
        for (const anchor of anchors)
          if (!fingers.has(anchor)) fingers.set(anchor, 1);
        occupied.add(1);
      }
    }
    // Reserve repeated positions before new notes compete for fingers.
    for (const [finger, prior] of positions) {
      const current = group.find((n) => n.string === prior.string);
      if (!current) continue;
      positions.delete(finger);
      if (
        current.fret === prior.fret &&
        finger !== "T" &&
        !occupied.has(finger) &&
        !fingers.has(current)
      ) {
        fingers.set(current, finger);
        occupied.add(finger);
      }
    }
    for (const n of fretted) {
      if (fingers.has(n)) continue;
      const candidates = [1, 2, 3, 4]
        .filter((f) => !occupied.has(f))
        .map((f) => {
          const prior = positions.get(f);

          const held =
            prior &&
            prior.beat + prior.duration > beat &&
            !group.some((x) => x.string === prior.string);
          const travel = prior
            ? Math.abs((prior.fret ?? 0) - (n.fret ?? 0)) +
              Math.abs(prior.string - n.string)
            : 0;
          return {
            f,
            cost: held
              ? Number.POSITIVE_INFINITY
              : Math.abs((n.fret ?? 1) - base + 1 - f) * 4 + travel * 0.25,
          };
        })
        .sort((a, b) => a.cost - b.cost);
      const best = candidates[0];
      if (best && Number.isFinite(best.cost)) {
        fingers.set(n, best.f);
        occupied.add(best.f);
      }
    }
    for (const n of fretted) {
      const finger = fingers.get(n);
      if (finger !== undefined) positions.set(finger, n);
    }
  }
  return { fingers, following };
}

// Calculate one envelope per voice in score time. A chord shares a breath,
// while the individual lines retain their own direction and articulation.
function phraseShapes<T extends StringNote>(
  notes: readonly T[],
  barriers: readonly { beat: number; voice?: string }[],
  score?: HighwaySong,
) {
  const shapes = new Map<T, { gain: number; color: number }>();
  const bars = score?.beatsPerBar ?? 4;
  const [count, unit] = score?.timeSignature ?? [4, 4];
  const pulse =
    (4 / unit) * (unit === 8 && count >= 6 && count % 3 === 0 ? 3 : 1);
  const pending = [...barriers].sort((a, b) => b.beat - a.beat);
  type Onset = { beat: number; end: number; notes: T[]; tension: number };
  const lines = new Map<string, Onset[]>();
  function finish(line: Onset[]) {
    const first = line[0];
    const last = line.at(-1);
    if (!first || !last) return;
    let peak = 0.6;
    let best = 0;
    const span = last.beat - first.beat;
    // Prefer a point of tension before resolution over a fixed midpoint.
    for (const onset of line) {
      const x = span ? (onset.beat - first.beat) / span : 0;
      if (x > 0.2 && x < 0.85 && onset.tension > best) {
        peak = x;
        best = onset.tension;
      }
    }
    for (const [i, onset] of line.entries()) {
      const x = span ? (onset.beat - first.beat) / span : 0;
      const arc =
        line.length < 3
          ? 0
          : x <= peak
            ? 0.09 * Math.sin((Math.PI * x) / (2 * peak))
            : 0.09 -
              (0.17 * (1 - Math.cos((Math.PI * (x - peak)) / (1 - peak)))) / 2;
      const release = Math.max(0, (line[i - 1]?.tension ?? 0) - onset.tension);
      const weight = arc + 0.045 * onset.tension - 0.035 * release;
      const offset = onset.beat - (score?.pickup ?? 0);
      const onGrid = (step: number) =>
        Math.abs(offset / step - Math.round(offset / step)) < 1e-7;
      const meter = onGrid(bars) ? 1.04 : onGrid(pulse) ? 0.98 : 0.91;
      // Correlated pressure changes are repeatable across a seek or loop.
      const breath =
        i === 0 ? 0 : 0.012 * Math.sin(i * 1.37 + first.beat * 0.71);
      for (const n of onset.notes) {
        if (n.dynamic || n.accent || n.palmMute) continue;
        shapes.set(n, {
          gain: meter * (1 + weight + breath),
          color: 1 + weight * 0.65 + breath,
        });
      }
    }
    line.length = 0;
  }
  for (let i = 0; i < notes.length; ) {
    const beat = notes[i]?.beat;
    if (beat === undefined) break;
    while ((pending.at(-1)?.beat ?? Number.POSITIVE_INFINITY) <= beat) {
      const rest = pending.pop();
      if (rest?.voice) finish(lines.get(rest.voice) ?? []);
      else for (const line of lines.values()) finish(line);
    }
    const group: T[] = [];
    while (notes[i]?.beat === beat) {
      const n = notes[i++];
      if (n) group.push(n);
    }
    for (const n of group) {
      const key = n.voice ?? "";
      const line = lines.get(key) ?? [];
      lines.set(key, line);
      let onset = line.at(-1);
      const start = line[0]?.beat ?? beat;
      if (
        onset &&
        onset.beat !== beat &&
        (beat - start >= 4 * bars ||
          beat - onset.end > (score?.generatedGrid ? pulse : 1e-7))
      ) {
        finish(line);
        onset = undefined;
      }
      if (!onset || onset.beat !== beat) {
        onset = { beat, end: beat, notes: [], tension: 0 };
        line.push(onset);
      }
      onset.notes.push(n);
      onset.end = Math.max(onset.end, beat + n.duration);
      if (n.palmMute) continue;
      for (const other of group) {
        if (other.palmMute) continue;
        const interval = Math.abs(n.midi - other.midi) % 12;
        if (interval === 1 || interval === 6 || interval === 11)
          onset.tension = 1;
        else if (interval === 2 || interval === 10)
          onset.tension = Math.max(onset.tension, 0.5);
      }
    }
  }
  for (const line of lines.values()) finish(line);
  return shapes;
}

export function guitarPerformance(
  score: HighwaySong,
  mode: PlaybackMode = "natural",
) {
  return performNotes(score.notes, score.loopBeats, mode, score);
}

/** Compile once in beat space. Playback clocks convert the result to seconds. */
export function performNotes<T extends StringNote>(
  input: readonly T[],
  endBeat: number,
  mode: PlaybackMode = "natural",
  score?: HighwaySong,
) {
  const precise = mode === "precise";
  const expressive = mode === "performance";
  const notes = [...input].sort(
    (a, b) => a.beat - b.beat || a.string - b.string,
  );
  const rests = score?.generatedGrid ? [] : (score?.rests ?? []);
  const stops = [
    ...(score?.rakes ?? []),
    ...rests.filter((rest) => !rest.voice),
  ].sort((a, b) => a.beat - b.beat);
  const barriers = [...(score?.rakes ?? []), ...rests];
  const hand = expressive ? planHand(notes, barriers) : undefined;
  const shapes = expressive ? phraseShapes(notes, barriers, score) : undefined;
  const voices = new Map<string, number>();
  const voiceStops = rests
    .filter((rest) => rest.voice)
    .sort((a, b) => a.beat - b.beat);
  const result: (T &
    GuitarAttack & {
      performanceGain: number;
      pickColor: number;
      playbackMode: PlaybackMode;
      alternatePick: boolean;
    })[] = [];
  const blocked = new Map<T, number>();
  const held = Array<number>(6).fill(Number.NEGATIVE_INFINITY);
  const alternate = new Set<T>();
  const previous = new Map<number, T>();
  for (const note of notes) {
    const prior = previous.get(note.string);
    if (
      prior &&
      prior.midi === note.midi &&
      (expressive || note.beat - prior.beat <= 0.5) &&
      !alternate.has(prior)
    )
      alternate.add(note);
    previous.set(note.string, note);
    if (expressive) {
      blocked.set(
        note,
        held.reduce(
          (mask, until, i) => (until > note.beat ? mask | (1 << i) : mask),
          0,
        ),
      );
      held[note.string] =
        note.fret || note.palmMute || note.gesture
          ? note.beat + note.duration
          : note.beat;
    }
  }
  const shapeEnds = Array<number>(6).fill(endBeat);
  const fingerEnds = new Map<Finger, T>();
  let chordEnd = endBeat;
  let nextChord: string | undefined;
  // Written holds may cross a playlist segment. The scheduler owns loop cuts.
  const nextString = Array<number>(6).fill(Number.POSITIVE_INFINITY);

  let stop = Number.POSITIVE_INFINITY;
  let phraseEnd = endBeat;
  let nextBeat = endBeat;
  let nextSingle: T | undefined;
  for (let end = notes.length; end > 0; ) {
    const last = notes[end - 1];
    if (!last) break;
    const beat = last.beat;
    let first = end - 1;
    while (first > 0 && notes[first - 1]?.beat === beat) first--;
    while ((stops.at(-1)?.beat ?? -1) > beat) {
      stop = stops.pop()?.beat ?? stop;
    }
    while ((voiceStops.at(-1)?.beat ?? -1) > beat) {
      const rest = voiceStops.pop();
      if (rest?.voice) voices.set(rest.voice, rest.beat);
    }
    if (last.chord !== nextChord) {
      chordEnd = nextBeat;
      // Only a verified common string and fret may carry through a new shape.
      const bar =
        Math.floor((beat - (score?.pickup ?? 0)) / (score?.beatsPerBar ?? 4)) +
        (score?.firstBar ?? 0);
      const shape = score?.gridShapes?.[bar];
      const following = score?.gridShapes?.[bar + 1];
      for (let string = 0; string < 6; string++) {
        if (shape?.[string] == null || shape[string] !== following?.[string])
          shapeEnds[string] = nextBeat;
      }
    }
    nextChord = last.chord;
    const group = notes.slice(first, end);
    const struck = group.reduce((mask, n) => mask | (1 << n.string), 0);
    const barIndex =
      Math.floor((beat - (score?.pickup ?? 0)) / (score?.beatsPerBar ?? 4)) +
      (score?.firstBar ?? 0);
    const count = end - first;
    const single = count === 1 && !last.strum ? last : undefined;
    const connected =
      single && nextSingle && single.beat + single.duration >= nextBeat - 1e-7;
    if (!connected) phraseEnd = beat + last.duration;
    if (!single || last.palmMute) phraseEnd = beat;
    for (let i = end - 1; i >= first; i--) {
      const note = notes[i];
      if (!note) continue;
      const limit = Math.min(
        stop,
        voices.get(note.voice ?? "") ?? Number.POSITIVE_INFINITY,
        nextString[note.string] ?? endBeat,
      );
      const bass = note.string < 3;
      const ring =
        connected && note.duration <= 0.5 && note.string !== nextSingle?.string;
      const free =
        !note.palmMute &&
        !note.gesture &&
        !note.releaseMs &&
        note.slideToFret === undefined &&
        note.graceFret === undefined;
      const stroke =
        (note.sweep || (note.strum && !note.implicitStrum)) && count > 1;
      // A blank generated step is a gap between attacks. A written rest is a stop.
      let tail = 0;
      if (!precise && free && score?.generatedGrid) {
        tail = Math.min(
          (shapeEnds[note.string] ?? chordEnd) - beat,
          stroke ? nextBeat - beat : bass ? 2 : 1,
        );
      } else if (!precise && free && ring) {
        tail = Math.min(phraseEnd - beat, chordEnd - beat, bass ? 1.5 : 0.5);
      }
      const finger =
        hand?.fingers.get(note) ??
        (typeof note.finger === "number" && note.fret
          ? note.finger
          : undefined);
      const move = finger === undefined ? undefined : fingerEnds.get(finger);
      const transfer =
        move && (move.fret !== note.fret || move.string !== note.string);
      if (move) tail = Math.min(tail, move.beat - beat);
      const nextVoice = hand?.following.get(note);
      if (
        free &&
        nextVoice &&
        nextVoice.string !== note.string &&
        nextVoice.midi !== note.midi &&
        note.voice
      )
        tail = Math.min(tail, nextVoice.beat - beat);
      const duration = Math.min(limit - beat, Math.max(note.duration, tail));
      const up = note.strum?.direction === "up";
      const rank = up ? end - 1 - i : i - first;
      const position = rank / Math.max(1, count - 1);
      const spacing =
        (note.palmMute ? 5 : up ? 7 : 11) * (1 + 0.08 * Math.sin(beat * 5));
      const strumMs = precise
        ? 0
        : stroke
          ? rank * spacing * (1.15 - 0.15 * position)
          : note.strumMs;
      // Alternate finger pressure and brightness on fast repeated treble attacks.
      const tremolo = single && !bass && free && note.duration <= 0.25;
      const phase = Math.round(beat * 24) * 1.83 + note.string;
      const variation = tremolo
        ? 0.86 + 0.1 * Math.sin(phase)
        : 0.97 + 0.03 * Math.cos(phase);
      const pickColor = tremolo
        ? 0.72 + 0.21 * Math.cos(phase)
        : (bass ? 0.88 : 1) * (1 - Math.min(24, note.fret ?? 0) * 0.006);
      const pressure = stroke
        ? (up ? 0.86 : 1) - position * 0.18
        : bass
          ? 1
          : variation;
      const shape = shapes?.get(note);
      const contour = nextVoice
        ? Math.max(
            -0.045,
            Math.min(0.045, (nextVoice.midi - note.midi) * 0.009),
          )
        : 0;
      const phrase = shape ? shape.gain * (1 + contour) : 1;
      const responses: StringResponse[] = [];
      if (expressive && free) {
        const shape = note.strum?.frets ?? score?.gridShapes?.[barIndex];
        const unavailable = struck | (blocked.get(note) ?? 0);
        for (const [string, open] of STANDARD_TUNING.entries()) {
          if (unavailable & (1 << string) || (shape && shape[string] !== 0))
            continue;
          const match = coupling(note.midi, open);
          if (!match) continue;
          const beats = Math.min(
            duration + 0.75,
            Math.min(
              endBeat,
              chordEnd,
              stop,
              voices.get(note.voice ?? "") ?? Number.POSITIVE_INFINITY,
              nextString[string] ?? Number.POSITIVE_INFINITY,
            ) - beat,
          );
          if (beats > 0) responses.push({ string, beats, ...match });
        }
        responses.sort((a, b) => b.gain - a.gain);
        responses.splice(2);
      }
      const dampingMs = note.palmMute
        ? 28
        : transfer && move.beat <= beat + duration && move.beat <= limit
          ? Math.min(55, 18 + Math.abs((move.fret ?? 0) - (note.fret ?? 0)) * 5)
          : limit === beat + duration
            ? limit === nextString[note.string]
              ? 9
              : 16
            : note.fret
              ? 32
              : bass
                ? 78
                : 55;
      result.push({
        ...note,
        duration: Math.max(duration, ...responses.map((r) => r.beats)),
        ...(expressive ? { directBeats: duration, responses, dampingMs } : {}),
        strumMs,
        playbackMode: mode,
        performanceGain: precise
          ? 1
          : phrase *
            pressure *
            (count > 1 && !stroke ? Math.min(1, 1.65 / Math.sqrt(count)) : 1),
        pickColor: precise ? 1 : pickColor * (shape?.color ?? 1),
        alternatePick: !precise && free && alternate.has(note),
      });
    }
    for (const note of group) {
      nextString[note.string] = beat;
      const finger = hand?.fingers.get(note) ?? writtenFinger(note);
      if (finger !== undefined) fingerEnds.set(finger, note);
    }
    nextBeat = beat;
    nextSingle = single;
    end = first;
  }
  return result.reverse();
}

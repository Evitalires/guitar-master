import type { DspAnalysisMessage } from "../workers/capture";
import { ON_TIME_MS, isChordChromaMatch } from "./grading";
import {
  ROOT_NAMES,
  STANDARD_TUNING_MIDI,
  frequencyToPitchReading,
} from "./theory";
import { attackOffsetMs } from "./timing";
import type { PitchReading, TimelineEvent } from "./types";

type SignalReading = Pick<
  DspAnalysisMessage,
  "rms" | "clarity" | "reading" | "bassAmbiguity"
>;

/** Preserve note identity even when intonation prevents a score. */
function clearReading(input: SignalReading) {
  const p = input.reading;
  if (
    !p ||
    !(
      input.clarity >= 0.9 &&
      input.clarity <= 1 &&
      input.rms > 0 &&
      input.rms < 0.95 &&
      Number.isFinite(p.cents)
    )
  )
    return;
  return p;
}
export function noteEvidence(input: SignalReading, expected: number) {
  const p = clearReading(input);
  if (!p) return;
  const octaveUnclear =
    input.bassAmbiguity === expected && p.nearestMidi === expected + 12;
  return {
    identity: p.nearestMidi === expected,
    targetCents: (p.nearestMidi - expected) * 100 + p.cents,
    inTune: Math.abs(p.cents) <= 35,
    octaveUnclear,
  };
}

/** Uncalibrated signal gate shared by routing and note assessment. */
export function reliablePitch(
  input: Pick<DspAnalysisMessage, "rms" | "clarity" | "reading">,
) {
  const p = clearReading(input);
  return p && Math.abs(p.cents) <= 35 ? p.nearestMidi : undefined;
}

/** Select a worker-supported alternative without altering the raw frame. */
export function bassEvidence(
  frame: Pick<
    DspAnalysisMessage,
    "rms" | "clarity" | "reading" | "frequency" | "bassCandidate"
  >,
  row: number,
  expected: number,
) {
  if (
    row < 4 ||
    row > 5 ||
    frame.bassCandidate !== expected ||
    reliablePitch(frame) !== expected + 12 ||
    !frame.frequency
  )
    return;
  const frequency = frame.frequency / 2;
  const reading = frequencyToPitchReading(frequency);
  if (reading?.nearestMidi === expected && Math.abs(reading.cents) <= 35)
    return { frequency, reading };
}

// Require three contiguous readings of a lower pitch, even if it is wrong.
export function bassRecheck(
  attack: DspAnalysisMessage,
  expected: number,
  row: number,
  rate: number,
  durationMs = 0,
) {
  const initial = attack.reading?.nearestMidi;
  const onset = attack.attackSample;
  if (
    row < 4 ||
    initial === undefined ||
    onset === null ||
    initial - expected < 11 ||
    initial - expected > 13
  )
    return;
  // Long notes can take several hundred milliseconds to settle. Keep
  // the short-note deadline for fast passages and never cross a new attack.
  const deadline =
    onset + rate * Math.min(0.52, Math.max(0.26, durationMs * 0.0004));
  let last = attack.endFrame;
  let previous = attack.rms;
  let candidate: number | undefined;
  let count = 0;
  return (frame: DspAnalysisMessage): "wait" | "original" | "settled" => {
    if (
      frame.attackSample !== null ||
      frame.endFrame - last !== 1024 ||
      frame.endFrame > deadline ||
      frame.threshold === null ||
      frame.rms < frame.threshold ||
      frame.rms >= 0.95 ||
      frame.rms >= previous * 1.9
    )
      return "original";
    last = frame.endFrame;
    previous = frame.rms;
    const reading = frame.reading;
    if (
      !reading ||
      !(
        frame.clarity >= 0.9 &&
        frame.clarity <= 1 &&
        Math.abs(reading.cents) <= 35
      ) ||
      initial - reading.nearestMidi < 11 ||
      initial - reading.nearestMidi > 13
    ) {
      count = 0;
      return "wait";
    }
    count = candidate === reading.nearestMidi ? count + 1 : 1;
    candidate = reading.nearestMidi;
    return count >= 3 ? "settled" : "wait";
  };
}

// A revision only belongs to a continuous, unbroken pluck. The caller
// additionally bounds it to the original event and transport traversal.
export function sustainedRevision(
  attack: DspAnalysisMessage,
  expected: number,
  monitorRate?: number,
) {
  let last = attack.endFrame;
  let level = attack.rms;
  let count = 0;
  // In pitch-only mode a weak transient can lead the main attack.
  // Discard its pitch history and require four new clear readings.
  let settling =
    monitorRate !== undefined &&
    attack.attackSample !== null &&
    attack.threshold !== null &&
    attack.rms < 2 * attack.threshold
      ? attack.attackSample + monitorRate * 0.15
      : -1;
  return (frame: DspAnalysisMessage) => {
    if (
      frame.attackSample !== null ||
      frame.endFrame - last !== 1024 ||
      frame.threshold === null ||
      !(
        frame.rms >= frame.threshold &&
        frame.rms < 0.95 &&
        (frame.rms < level * 1.9 || frame.endFrame < settling)
      )
    )
      return "stop";
    last = frame.endFrame;
    if (frame.rms >= level * 1.9) {
      count = 0;
      level = frame.rms;
      settling = -1;
      return "wait";
    }
    level = frame.rms;
    const pitch = frame.reading;
    count =
      pitch?.nearestMidi === expected &&
      Math.abs(pitch.cents) <= 35 &&
      frame.clarity >= 0.9 &&
      frame.clarity <= 1
        ? count + 1
        : 0;
    return count >= 4 ? "confirmed" : "wait";
  };
}

export function pitchLabel(midi: number) {
  return `${ROOT_NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;
}

export type LiveCue = {
  tone: "match" | "wrong" | "neutral" | "early" | "late" | "miss";
  text: string;
};

/** Only conclusive observations produce a player verdict. Null means untimed. */
export function performanceCue(
  tone: LiveCue["tone"],
  offsetMs: number | null,
  tolerance = ON_TIME_MS,
): LiveCue | undefined {
  if (tone === "wrong") return { tone, text: "Incorrect" };
  if (tone !== "match") return;
  if (offsetMs === null) return { tone, text: "Correct" };
  if (!Number.isFinite(offsetMs)) return;
  if (Math.abs(offsetMs) <= tolerance) return { tone, text: "On time" };
  return offsetMs < 0
    ? { tone: "early", text: "Early" }
    : { tone: "late", text: "Late" };
}

/** A display observation is never a score or evidence of an independent hit. */
export function pitchCue(
  event: TimelineEvent | undefined,
  sample: Parameters<typeof confidentMatch>[1],
): LiveCue {
  const reading = clearReading(sample);
  if (!reading) {
    return { tone: "neutral", text: "Pitch unclear" };
  }
  const name = pitchLabel(reading.nearestMidi);
  if (!event || event.kind !== "note")
    return { tone: "neutral", text: `Heard ${name}` };
  if (confidentMatch(event, sample))
    return { tone: "match", text: `${name} · Pitch match` };
  const open = STANDARD_TUNING_MIDI[event.row];
  const evidence =
    open === undefined ? undefined : noteEvidence(sample, open + event.fret);
  if (evidence?.octaveUnclear)
    return { tone: "neutral", text: "Pitch unclear" };
  if (open === undefined || !evidence?.inTune)
    return { tone: "neutral", text: `${name} · Check tuning` };
  return {
    tone: "wrong",
    text: `${name} · Expected ${pitchLabel(open + event.fret)}`,
  };
}

export function measuredDelay(value: string): number | null {
  if (!/^\d+(\.\d+)?$/.test(value.trim())) return null;
  const ms = Number(value);
  return ms <= 1000 ? ms : null;
}

/** AudioContext frame zero is the scheduling origin. A measured round trip
 * shifts the detected onset back to the time of the audible target. */
export function inputTime(
  snapshot: { attackSample: number; deliveredMs: number },
  rate: number,
  delay: number | null,
  wait: boolean,
  segmentStart: number,
  maskedUntil: number,
  backing: boolean,
) {
  if (backing || (!wait && (delay === null || delay < 0 || delay > 1000)))
    return null;
  const at = attackOffsetMs(snapshot, 0, {
    sampleRateHz: rate,
    sampleZeroMs: wait ? 0 : -(delay ?? 0),
  });
  if (
    at === null ||
    !Number.isFinite(snapshot.deliveredMs) ||
    at < segmentStart ||
    at <= maskedUntil ||
    at > snapshot.deliveredMs
  )
    return null;
  return at;
}

export function confidentMatch(
  event: TimelineEvent,
  input: {
    clarity: number;
    reading: PitchReading | null;
    bassAmbiguity?: number;
    chroma: readonly number[] | null;
    rms: number;
  },
) {
  if (!(input.rms > 0 && input.rms < 0.95)) return false;
  if (event.kind === "chord") {
    if (input.reading && input.clarity >= 0.9) return false;
    const bins = input.chroma;
    return (
      !!bins &&
      bins.length === 12 &&
      bins.every((v) => Number.isFinite(v) && v >= 0 && v <= 1) &&
      Math.abs(bins.reduce((a, b) => a + b, 0) - 1) < 0.001 &&
      isChordChromaMatch(bins, event.pitchClasses)
    );
  }
  const open = STANDARD_TUNING_MIDI[event.row];
  if (open === undefined) return false;
  const evidence = noteEvidence(input, open + event.fret);
  return !!evidence?.identity && evidence.inTune;
}

/** Preserve the scoring gate. A click can accompany an ungraded pitch
 * comparison, but review, reference and backing tracks cannot. */
export function classifyInput(
  snapshot: Parameters<typeof inputTime>[0],
  rate: number,
  policy: {
    delay: number | null;
    wait: boolean;
    start: number;
    cueUntil: number;
    blockedUntil: number;
    click: boolean;
    backing: boolean;
    allowMonitor: boolean;
  },
) {
  const p = policy;
  const scored = inputTime(
    snapshot,
    rate,
    p.delay,
    p.wait,
    p.start,
    Math.max(p.cueUntil, p.blockedUntil),
    !p.wait && (p.click || p.backing),
  );
  if (scored !== null) return { at: scored, mode: "score" as const };
  if (!p.allowMonitor || p.wait || p.backing) return null;
  const at = inputTime(
    snapshot,
    rate,
    p.delay ?? 0,
    false,
    p.start,
    p.click ? p.blockedUntil : Math.max(p.cueUntil, p.blockedUntil),
    false,
  );
  return at === null ? null : { at, mode: "monitor" as const };
}

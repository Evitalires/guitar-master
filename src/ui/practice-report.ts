import {
  ON_TIME_MS,
  TIMING_WINDOW_BEATS,
  evaluateTimingFeedback,
} from "../engine/grading";
import { pitchLabel } from "../engine/practice-input";
import type { DspAnalysisMessage } from "../workers/capture";
import { REPEAT_GAP_MS } from "./practice";

type Settings = {
  intonationAssisted?: boolean;
  song: string;
  view: string;
  lap: number;
  start: number;
  end: number;
  mode: string;
  mic: string;
  delayMs: number | null;
  click: boolean;
  drums: boolean;
  guitar: boolean;
  rate: number | null;
  quarterMs: number;
  feedback: boolean;
};
type Target = {
  id: string;
  beat: number;
  midi: number;
  label?: string;
  expectedString?: number;
  fret?: number;
};
type Outcome =
  | "pending"
  | "on time"
  | "early"
  | "late"
  | "missed"
  | "ghost"
  | "pitch only"
  | "untimed";
type Decision =
  | "candidate"
  | "backing"
  | "masked"
  | "outside segment"
  | "outside lap"
  | "no target"
  | "wrong pitch"
  | "unclear"
  | "already scored"
  | "outside window"
  | "monitor"
  | "scored"
  | "ignored";
type Source = "mic" | "tap";
type Attempt = {
  intonationOffset?: number;
  pitchEvidence?: {
    identity: boolean;
    targetCents: number;
    inTune: boolean;
    octaveUnclear: boolean;
  };
  revisedFrom?: string | null;
  source: Source;
  atMs: number;
  deliveryLagMs: number | null;
  decisionLagMs?: number;
  heard: string | null;
  cents: number | null;
  clarity: number | null;
  rms: number | null;
  threshold: number | null;
  target: number | null;
  offsetMs: number | null;
  decision: Decision;
  mode: string;
  stageBeat: number | null;
  stageAgeMs: number | null;
  attackBeat: number | null;
  requestedFloor: number | null;
  floorString: number | null;
  calibrated: boolean;
  quarterMs: number;
};
const round = (n: number) => Math.round(n * 1000) / 1000;
function row(note: Target, index: number) {
  return {
    index,
    id: note.id,
    beat: note.beat,
    expected: note.label ?? pitchLabel(note.midi),
    expectedString: note.expectedString,
    fret: note.fret,
    nearTargetFrames: 0,
    meanTargetCents: null as number | null,
    outsideToleranceFrames: 0,
    midi: note.midi,
    outcome: "pending" as Outcome,
    source: null as Source | null,
    offsetMs: null as number | null,
    scored: false,
    mark: null as "hit" | "missed" | "ghost" | null,
    markMs: null as number | null,
    deadlineInferred: false,
    frames: 0,
    aboveGate: 0,
    clearFrames: 0,
    expectedFrames: 0,
    peakRms: 0,
    gates: [] as {
      fromBeat: number;
      requestedFloor: number;
      floorString: number | null;
      calibrated: boolean;
      threshold: number | null;
      frames: number;
    }[],
  };
}

// A single explicit pass. Only aggregates survive each DSP block.
export class PracticeTrace {
  private rows: ReturnType<typeof row>[];
  private attempts: Attempt[] = [];
  private dropped = 0;
  private stageTime: number | null = null;
  private stageBeat: number | null = null;
  private maxStageGapMs = 0;
  private stageSamples = 0;
  private cursor = 0;
  private inputEvents: {
    atMs: number;
    status: string;
    threshold: number | null;
  }[] = [];
  private lastFrame: number | undefined;
  private gaps = 0;
  private maxGapFrames = 0;
  inputStatus(now: number, status: string, threshold: number | null) {
    this.inputEvents.push({
      atMs: round(now - this.origin),
      status,
      threshold,
    });
  }
  resume(now: number, status: string, threshold: number | null) {
    this.lastFrame = undefined;
    this.stageTime = null;
    this.inputStatus(now, status, threshold);
  }
  constructor(
    private settings: Settings,
    notes: readonly Target[],
    private origin: number,
  ) {
    this.rows = notes
      .map(row)
      .filter((n) => n.beat >= settings.start && n.beat < settings.end);
  }
  stage(ms: number, beat: number) {
    if (this.stageTime !== null)
      this.maxStageGapMs = Math.max(this.maxStageGapMs, ms - this.stageTime);
    this.stageTime = ms;
    this.stageBeat = round(beat);
    this.stageSamples++;
  }
  frame(
    data: DspAnalysisMessage,
    beat: number,
    floor: number,
    string: number | null,
    calibrated: boolean,
  ) {
    if (
      this.lastFrame !== undefined &&
      data.endFrame - this.lastFrame !== 1024
    ) {
      this.gaps++;
      this.maxGapFrames = Math.max(
        this.maxGapFrames,
        data.endFrame - this.lastFrame - 1024,
      );
    }
    this.lastFrame = data.endFrame;
    while (
      (this.rows[this.cursor + 1]?.beat ?? Number.POSITIVE_INFINITY) <= beat
    )
      this.cursor++;
    const n = this.rows[this.cursor];
    if (!n || beat < n.beat || beat >= this.settings.end) return;
    n.frames++;
    n.peakRms = Math.max(n.peakRms, data.rms);
    const gate = n.gates.at(-1);
    if (
      gate &&
      gate.requestedFloor === floor &&
      gate.floorString === string &&
      gate.calibrated === calibrated &&
      gate.threshold === data.threshold
    )
      gate.frames++;
    else if (n.gates.length < 64)
      n.gates.push({
        fromBeat: round(beat),
        requestedFloor: floor,
        floorString: string,
        calibrated,
        threshold: data.threshold,
        frames: 1,
      });
    if (data.threshold === null || data.rms < data.threshold) return;
    n.aboveGate++;
    if (data.reading && data.clarity >= 0.9 && data.rms < 0.95) {
      n.clearFrames++;
      // Measure against the written pitch across the nearest-note boundary.
      // Exclude unrelated pitches and never use this diagnostic for grading.
      const deviation =
        (data.reading.nearestMidi - n.midi) * 100 + data.reading.cents;
      if (n.expectedString !== undefined && Math.abs(deviation) <= 75) {
        n.nearTargetFrames++;
        const mean = n.meanTargetCents ?? 0;
        n.meanTargetCents = mean + (deviation - mean) / n.nearTargetFrames;
        if (Math.abs(deviation) > 35) n.outsideToleranceFrames++;
      }
      if (
        data.reading.nearestMidi === n.midi &&
        Math.abs(data.reading.cents) <= 35
      )
        n.expectedFrames++;
    }
  }
  attempt(
    at: number,
    mode: string,
    quarterMs: number,
    input?: DspAnalysisMessage & { deliveredMs: number },
    revisionIndex?: number,
    decisionAt = input?.deliveredMs ?? at,
  ) {
    const a: Attempt = {
      source: input ? "mic" : "tap",
      atMs: round(at - this.origin),
      deliveryLagMs: input ? round(input.deliveredMs - at) : null,
      heard: input?.reading ? pitchLabel(input.reading.nearestMidi) : null,
      cents: input?.reading?.cents ?? null,
      rms: input?.rms ?? null,
      threshold: input?.threshold ?? null,
      clarity: input?.clarity ?? null,
      target: null,
      offsetMs: null,
      decision: "candidate",
      mode,
      quarterMs,
      decisionLagMs: input ? round(decisionAt - at) : undefined,
      stageBeat: this.stageBeat,
      attackBeat: null,
      requestedFloor: null,
      floorString: null,
      calibrated: false,
      stageAgeMs:
        this.stageTime === null ? null : round(decisionAt - this.stageTime),
    };
    const prior = this.attempts.at(-1);
    if (
      revisionIndex !== undefined &&
      prior?.target === revisionIndex &&
      prior.atMs === a.atMs &&
      prior.source === "mic"
    ) {
      return Object.assign(prior, a, { revisedFrom: prior.heard });
    }
    if (this.attempts.length < 1024) this.attempts.push(a);
    else this.dropped++;
    return a;
  }
  mark(
    index: number,
    state: "hit" | "missed" | "ghost",
    now: number,
    hit?: {
      source: Source;
      offset: number | null;
      scored: boolean;
      timed: boolean;
    },
  ) {
    const n = this.rows.find((r) => r.index === index);
    if (!n || n.mark === "hit") return;
    n.mark = state;
    n.markMs = round(now - this.origin);
    if (state !== "hit") {
      n.outcome = state;
      const attempt = this.attempts.at(-1);
      if (
        state === "missed" &&
        attempt?.target === index &&
        attempt.decision === "wrong pitch"
      ) {
        n.source = attempt.source;
        n.offsetMs = attempt.offsetMs;
      }
      return;
    }
    if (!hit) return;
    n.source = hit.source;
    n.scored = hit.scored;
    n.offsetMs = hit.offset === null ? null : round(hit.offset);
    n.outcome =
      hit.offset === null
        ? "untimed"
        : !hit.timed
          ? "pitch only"
          : evaluateTimingFeedback(hit.offset) === "Perfect!"
            ? "on time"
            : hit.offset < 0
              ? "early"
              : "late";
  }
  finish(reason: "completed" | "paused" | "reset" | "stopped", now: number) {
    for (const n of this.rows) {
      if (reason === "completed" && n.outcome === "pending") {
        n.outcome = "ghost";
        n.deadlineInferred = true;
      }
    }
    const counts: Record<Outcome, number> = {
      "on time": 0,
      early: 0,
      late: 0,
      missed: 0,
      ghost: 0,
      "pitch only": 0,
      untimed: 0,
      pending: 0,
    };
    for (const n of this.rows) counts[n.outcome]++;
    return {
      version: 1,
      settings: this.settings,
      reason,
      durationMs: round(now - this.origin),
      policy: {
        onTimeMs: ON_TIME_MS,
        windowBeats: TIMING_WINDOW_BEATS,
        repeatGapMs: REPEAT_GAP_MS,
      },
      stage: {
        samples: this.stageSamples,
        maxGapMs: round(this.maxStageGapMs),
      },
      input: {
        events: this.inputEvents,
        gaps: this.gaps,
        maxGapFrames: this.maxGapFrames,
      },
      counts,
      notes: this.rows,
      attempts: this.attempts,
      dropped: this.dropped,
    };
  }
}
export type PracticeReport = ReturnType<PracticeTrace["finish"]>;

export function sessionReport(loops: readonly PracticeReport[]) {
  let elapsed = 0;
  let matches = 0;
  let evaluated = 0;
  const passes = loops.map((loop, index) => {
    const startMs = round(elapsed);
    elapsed += loop.durationMs;
    const matched = loop.notes.filter((n) => n.mark === "hit").length;
    const reviewed = loop.notes.length - loop.counts.pending;
    matches += matched;
    evaluated += reviewed;
    return { ...loop, number: index + 1, startMs, matched, reviewed };
  });
  return {
    version: 2,
    durationMs: round(elapsed),
    matched: matches,
    reviewed: evaluated,
    loops: passes,
  };
}

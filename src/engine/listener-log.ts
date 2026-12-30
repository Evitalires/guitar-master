import type { DspAnalysisMessage } from "../workers/capture";
import { TIMING_WINDOW_BEATS } from "./grading";

type Target = {
  practiceIndex?: number;
  id: string;
  beat: number;
  string: number | null;
  fret: number | null;
  midi: number | null;
  muted?: boolean;
  chord?: string;
  eventId?: string;
};
type Observation = {
  lap: number;
  ids: readonly string[];
  matched: boolean;
  feedback: string;
  reason?: string;
};
type Study = { observations: readonly Observation[] };
type Pass = {
  inputRoute?: import("./input-route").InputRoute;
  entryId: string | null;
  segmentId: string | null;
  traversal: number;
  lap: number;
  title: string;
  start: number;
  end: number;
  fromMs: number;
  rate: number | null;
  targets: readonly Target[];
};
type Signal = {
  frames: number;
  calibrated: number;
  peak: number;
  above: number;
  attacks: number;
};
type RecordRow = Pass & {
  source: number | Study;
  signals: Map<number, Signal>;
  evidence: unknown[];
  dropped: number;
};

function gap(signal?: Signal) {
  if (!signal) return "no capture";
  if (!signal.calibrated) return "calibrating";
  if (!signal.peak) return "silence";
  if (!signal.above) return "weak signal";
  return signal.attacks ? "attack observed" : "no attack";
}

/** Opt-in, non-reactive. Keep summaries for every target even at the detail cap. */
export class ListenerLog {
  private passes: RecordRow[] = [];
  private detailCount = 0;
  private pendingStage: { stageSampleMs?: number }[] = [];
  feedback(value: Record<string, unknown>) {
    const event: { stageSampleMs?: number } = {
      stageSampleMs: undefined,
      ...value,
    };
    if (this.detailCount < 20000) this.pendingStage.push(event);
    this.detail(event);
  }
  stage(ms: number) {
    if (!this.pendingStage.length) return;
    for (const event of this.pendingStage) event.stageSampleMs = ms;
    this.pendingStage = [];
  }
  begin(pass: Pass, source: number | Study) {
    this.pendingStage = [];
    this.passes.push({
      ...pass,
      source,
      signals: new Map(),
      evidence: [],
      dropped: 0,
    });
  }
  detail(value: unknown) {
    const p = this.passes.at(-1);
    if (!p) return;
    if (this.detailCount >= 20000) {
      p.dropped++;
      return;
    }
    this.detailCount++;
    p.evidence.push(value);
  }
  frame(f: DspAnalysisMessage, beat: number, deliveredMs: number) {
    const p = this.passes.at(-1);
    if (!p || (p.rate && (f.endFrame * 1000) / p.rate < p.fromMs)) return;
    // Sorted written targets. Share a signal summary across simultaneous voices.
    let lo = 0;
    let hi = p.targets.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (
        (p.targets[mid]?.beat ?? Number.POSITIVE_INFINITY) <
        beat - TIMING_WINDOW_BEATS
      )
        lo = mid + 1;
      else hi = mid;
    }
    let prior: number | undefined;
    for (let i = lo; i < p.targets.length; i++) {
      const b = p.targets[i]?.beat;
      if (b === undefined || b > beat + TIMING_WINDOW_BEATS) break;
      if (b === prior) continue;
      prior = b;
      const s = p.signals.get(b) ?? {
        frames: 0,
        calibrated: 0,
        peak: 0,
        above: 0,
        attacks: 0,
      };
      s.frames++;
      s.peak = Math.max(s.peak, f.rms);
      if (f.threshold !== null) {
        s.calibrated++;
        if (f.rms >= f.threshold) s.above++;
      }
      if (f.attackSample !== null) s.attacks++;
      p.signals.set(b, s);
    }
    if (
      f.attackSample !== null ||
      f.bassReview ||
      f.sustain ||
      f.strum ||
      f.sustainInterrupted
    )
      this.detail({ beat, deliveredMs, ...f });
  }
  export(
    loops: readonly { notes: readonly { index?: number; outcome: string }[] }[],
  ) {
    return this.passes.map(({ signals, source, targets, ...p }) => {
      const observations = new Map<string, Observation>();
      if (typeof source !== "number")
        for (const o of source.observations)
          if (o.lap === p.lap) for (const id of o.ids) observations.set(id, o);
      const practice = typeof source === "number" ? loops[source] : undefined;
      const outcomes = new Map(
        practice?.notes.map((note, i) => [note.index ?? i, note.outcome]),
      );
      return {
        ...p,
        passIndex: typeof source === "number" ? source : undefined,
        study:
          typeof source === "number"
            ? undefined
            : {
                ...source,
                observations: source.observations.filter(
                  (o) => o.lap === p.lap,
                ),
              },
        targets: targets.map((n, i) => {
          const signal = signals.get(n.beat);
          const o = observations.get(n.id);
          const result =
            n.beat < p.start || n.beat >= p.end
              ? "outside range"
              : o
                ? o.matched
                  ? "matched"
                  : (o.reason ?? o.feedback)
                : (outcomes.get(n.practiceIndex ?? i) ??
                  (signal?.attacks ? "unresolved attack" : gap(signal)));
          return {
            ...n,
            expectedString: n.string === null ? null : 6 - n.string,
            signal,
            result,
            signalStatus: gap(signal),
          };
        }),
      };
    });
  }
}

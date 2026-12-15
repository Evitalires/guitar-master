import { type HighwaySong, latestAttack } from "./highway-songs";
import { type PlaybackClock, wrapBeat } from "./playback-clock";
import type { RhythmChart, RhythmChartCount } from "./rhythm-chart";

/** Only cut at attacks. Rebase the projections together, retaining source IDs
 * and the distance to the next downbeat even in the middle of a bar. */
export function loopSection(
  song: HighwaySong,
  a: number,
  b: number,
): HighwaySong {
  const boundary = (q: number) => song.notes.some((note) => note.beat === q);
  if (!(a < b && boundary(a) && (boundary(b) || b === song.loopBeats))) {
    throw new RangeError("Select increasing attack boundaries");
  }
  if (a === 0 && b === song.loopBeats) return song;
  const pickup = wrapBeat(song.pickup - a, song.beatsPerBar) || 0;
  const firstBar = (a + pickup - song.pickup) / song.beatsPerBar;
  const loopBeats = b - a;
  return {
    ...song,
    pickup,
    loopBeats,
    bars: Math.max(0, Math.ceil((loopBeats - pickup) / song.beatsPerBar)),
    chords: song.chords.slice(firstBar),
    notes: song.notes
      .filter((note) => note.beat >= a && note.beat < b)
      .map((note) => ({
        ...note,
        beat: note.beat - a,
        bar: note.bar - firstBar,
      })),
  };
}

export interface LabPulse {
  beat: number;
  count: string;
  downbeat: boolean;
}

export function labPulses(
  chart: RhythmChart & { countIn: readonly RhythmChartCount[] },
): LabPulse[] {
  const pulses: LabPulse[] = chart.countIn.map(({ beat, text }) => ({
    beat,
    count: text,
    downbeat: text === "1",
  }));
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

export interface LabMix {
  click: boolean;
  drums: boolean;
  gap: boolean;
}

export type LabVoice = "count" | "accent" | "click" | "kick" | "snare";

/** Half-open lookahead in absolute quarters. Negative cues happen only once. */
export function planPulses(
  pulses: readonly LabPulse[],
  length: number,
  from: number,
  until: number,
  mix: LabMix,
) {
  const plan: { absoluteBeat: number; lap: number; voice: LabVoice }[] = [];
  if (
    !(
      Number.isFinite(length) &&
      length > 0 &&
      Number.isSafeInteger(Math.floor(until / length))
    )
  ) {
    throw new RangeError("Invalid scheduling window");
  }
  for (
    let lap = Math.max(0, Math.floor(from / length));
    lap * length < until || (lap === 0 && from < 0);
    lap++
  ) {
    if (mix.gap && lap % 2 === 1) continue;
    for (const pulse of pulses) {
      if (pulse.beat < 0 && lap > 0) continue;
      const absoluteBeat = pulse.beat + lap * length;
      if (absoluteBeat < from || absoluteBeat >= until) continue;
      if (pulse.beat < 0) {
        plan.push({ absoluteBeat, lap, voice: "count" });
      } else {
        if (mix.click)
          plan.push({
            absoluteBeat,
            lap,
            voice: pulse.downbeat ? "accent" : "click",
          });
        if (mix.drums)
          plan.push({
            absoluteBeat,
            lap,
            voice: pulse.downbeat ? "kick" : "snare",
          });
      }
    }
  }
  return plan;
}

export type LabScenario =
  | "on-time"
  | "early"
  | "late"
  | "silent"
  | "wrong"
  | "recover";

function nextDownbeat(song: HighwaySong, after: number): number {
  const { pickup, loopBeats, beatsPerBar } = song;
  if (pickup >= loopBeats) return Number.POSITIVE_INFINITY;
  if (after < 0) return pickup;
  const lapStart = Math.floor(after / loopBeats) * loopBeats;
  const nextBar = Math.floor((after - lapStart - pickup) / beatsPerBar) + 1;
  const beat = pickup + nextBar * beatsPerBar;
  return lapStart + (beat < loopBeats ? beat : loopBeats + pickup);
}

/** A synthetic observation is tied to its scheduled occurrence, independent
 * of when a frame samples it. No capture, grading or practice state. */
export function labSnapshot(
  song: HighwaySong,
  clock: PlaybackClock,
  now: number,
  scenario: LabScenario,
  recoveryStart = 0,
) {
  const { absoluteBeat, lap, traversal, beat: visibleBeat } = clock.loopAt(now);
  const beat = absoluteBeat < 0 ? absoluteBeat : visibleBeat;
  const event = beat < 0 ? undefined : latestAttack(song.notes, beat);
  if (!event) return { beat, lap, traversal, attack: null };
  const target = event.beat + lap * song.loopBeats;
  const silent =
    scenario === "silent" ||
    (scenario === "recover" && target < nextDownbeat(song, recoveryStart));
  const offsetMs = scenario === "early" ? -50 : scenario === "late" ? 50 : 0;
  return {
    beat,
    lap,
    traversal,
    attack: {
      eventId: event.id,
      target,
      midi: event.midi,
      observed: silent
        ? null
        : {
            absoluteBeat: target + offsetMs / clock.millisecondsPerQuarter(),
            midi: event.midi + (scenario === "wrong" ? 1 : 0),
            offsetMs,
          },
    },
    absoluteBeat,
  };
}

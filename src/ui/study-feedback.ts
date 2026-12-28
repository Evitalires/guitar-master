import { ON_TIME_MS, TIMING_WINDOW_BEATS } from "../engine/grading";
import { pitchLabel } from "../engine/practice-input";
import {
  CHORD_TYPES,
  ROOT_NAMES,
  type RecognitionCapability,
  chordTarget,
  competingHarmony,
} from "../engine/theory";
import type { AcousticProfile } from "../engine/tuner";
import type { HighwaySong, HighwaySongNote } from "../renderer/highway-songs";
import type { DspAnalysisMessage } from "../workers/capture";
import type { SpectralPeak } from "../workers/dsp-core";

export function needsStudyListener(song: HighwaySong) {
  return (
    !!song.rakes?.length ||
    song.notes.some(
      (n, i) => n.strum || n.gesture || n.beat === song.notes[i - 1]?.beat,
    )
  );
}

export function chordCapability(group: Group): RecognitionCapability {
  const first = group.notes[0];
  if (!first?.strum) return "guided";
  const target = chordTarget(first.chord, first.strum.frets);
  const byString = [...group.notes].sort((a, b) => a.string - b.string);
  if (
    target.midi.length !== byString.length ||
    byString.some(
      (n, i) =>
        n.midi !== target.midi[i] ||
        n.fret !== first.strum?.frets[n.string] ||
        n.string === byString[i - 1]?.string,
    )
  )
    return "guided";
  return target.capability;
}

export function studyLabel(song: HighwaySong) {
  if (song.notes.length && song.notes.every((n) => n.strum)) {
    const guided = onsetGroups(song).some(
      (g) => chordCapability(g) === "guided",
    );
    return guided ? "Guided chords" : "Experimental chord feedback";
  }
  if (song.notes.some((n) => n.gesture?.targetFret !== undefined))
    return "Chords + pitch paths + rhythm";
  if (song.notes.some((n) => n.gesture?.fromId))
    return "Notes + chords + legato";
  if (song.notes.some((n, i) => n.beat === song.notes[i - 1]?.beat))
    return "Chords + simultaneous tones";
  return "Notes + timing";
}

export type Group = { beat: number; notes: HighwaySongNote[]; ids: string[] };
export type StudyResult = {
  group: Group;
  chordEvidence?: ChordEvidence;
  match: boolean;
  text: string;
  attackBeat: number;
  rechecked?: boolean;
  alternative?: string;
  wrongPitch?: boolean;
  initialPeaks?: readonly number[];
};

export type StudyGoal = "foundation" | "developing" | "mastery";
export function studyGoal(value: unknown): StudyGoal {
  return value === "foundation" || value === "mastery" ? value : "developing";
}

export const goalTolerance = {
  foundation: 350,
  developing: 200,
  mastery: ON_TIME_MS,
};

// Associate nearby strums on long chords without changing on-time credit.
export function chordWindow(goal: StudyGoal, quarterMs: number) {
  const recoveryMs =
    goal === "foundation" ? 1000 : goal === "developing" ? 750 : 0;
  return Math.max(TIMING_WINDOW_BEATS, Math.min(0.75, recoveryMs / quarterMs));
}

// A stray peak or a single conflicting spectrum cannot establish a wrong chord.
function alternativeTriad(peaks: readonly number[]) {
  const pcs = [...new Set(peaks.map((m) => m % 12))];
  if (pcs.length !== 3) return;
  for (const root of pcs) {
    for (const def of [CHORD_TYPES.M, CHORD_TYPES.m]) {
      if (def.intervals.every((i) => pcs.includes((root + i) % 12)))
        return ROOT_NAMES[root] + def.suffix;
    }
  }
}

/** Goal feedback never changes a spectral verdict or awards a timing score in monitor mode. */
export function studyProgress(
  result: StudyResult,
  goal: StudyGoal,
  offsetMs: number | null,
  playlist = false,
) {
  const e = result.chordEvidence;
  const name = result.group.notes[0]?.chord ?? "Stroke";
  const timed = offsetMs !== null;
  const onTime = timed && Math.abs(offsetMs) <= goalTolerance[goal];
  const timingLabel = timed
    ? onTime
      ? "on time"
      : offsetMs < 0
        ? "early"
        : "late"
    : "timing off";
  const timing =
    timed && !onTime
      ? `${timingLabel} ${Math.round(Math.abs(offsetMs))} ms`
      : timingLabel;
  const direction =
    timed && !onTime ? (offsetMs < 0 ? "‹ Early" : "Late ›") : "";
  const cue = (label: string) =>
    direction ? `${label} · ${direction}` : label;
  if (goal === "foundation" || e?.capability === "guided") {
    return {
      met: timed && goal === "foundation" ? onTime : null,
      signal: "heard",
      text: `${name} · strum heard · ${timing}`,
      brief: direction || (timed ? "On time" : "Heard"),
      mark:
        goal === "foundation" && (onTime || (!playlist && !timed))
          ? "hit"
          : undefined,
    } as const;
  }
  if (!e)
    return {
      met: null,
      signal: undefined,
      mark: undefined,
      text: result.text,
      brief: briefStudyCue(result),
    };
  const count = new Set(result.group.notes.map((n) => n.midi % 12)).size;
  const heard = count - e.unconfirmedRegisters.length;
  const partial = e.outcome === "partial" && heard >= 2 && !e.unexpected.length;
  const met =
    e.outcome === "uncertain"
      ? null
      : goal === "mastery"
        ? timed
          ? result.match && onTime
          : null
        : (result.match || partial) && (!timed || onTime);
  const signal = e.outcome === "matched" ? "hit" : e.outcome;
  const unclear = e.unconfirmedRegisters
    .map((name) => {
      const notes = result.group.notes.filter(
        (n) => ROOT_NAMES[n.midi % 12] === name,
      );
      return notes.length === 1 && notes[0] ? pitchLabel(notes[0].midi) : name;
    })
    .join("/");
  const evidence =
    goal === "developing" && e.outcome === "partial"
      ? `${name} · ${heard}/${count} tones · ${unclear} unclear`
      : e.reason === "ambiguous-register"
        ? `${name} · ${unclear} unclear`
        : result.text;
  const detail = result.alternative
    ? `${name} · heard ${result.alternative}`
    : evidence;
  const text = timed || goal === "mastery" ? `${detail} · ${timing}` : detail;
  const brief = result.match
    ? direction || "Hit"
    : cue(
        result.alternative
          ? `Heard ${result.alternative}`
          : e.outcome === "partial"
            ? "Partial"
            : e.outcome === "conflicting"
              ? "Other tones"
              : "Unclear",
      );
  const mark = result.alternative
    ? "missed"
    : (met && (!playlist || result.match)) || (result.match && !timed)
      ? "hit"
      : undefined;
  return { met, signal, text, brief, mark } as const;
}

/** Only written registers and their octaves, including unsuccessful sustain checks. */
export function registerLevels(group: Group, peaks: readonly SpectralPeak[]) {
  const registers = new Set(group.notes.flatMap((n) => [n.midi, n.midi + 12]));
  return [...registers].map((midi) => ({
    midi,
    strength:
      Math.round(
        1000 *
          peaks.reduce(
            (max, p) => (p.midi === midi ? Math.max(max, p.strength) : max),
            0,
          ),
      ) / 1000,
  }));
}

export type StudyDetail = "detailed" | "brief" | "marks" | "off";

export function studyDisplay(value: unknown) {
  const detail: StudyDetail =
    value === "brief" || value === "marks" || value === "off"
      ? value
      : "detailed";
  return {
    detail,
    marks: detail !== "off",
    cue: detail === "brief" || detail === "detailed",
    timing: detail === "detailed",
  };
}

export function briefStudyCue(result: StudyResult) {
  if (result.chordEvidence?.capability === "guided") return "Strum heard";
  switch (result.chordEvidence?.outcome) {
    case "matched":
      return "Chord heard";
    case "partial":
      return "Partial chord";
    case "uncertain":
      return "Unclear";
    case "conflicting":
      return "Different tones";
    default:
      return !result.group.notes.length
        ? "Stroke heard"
        : result.match
          ? "Matched"
          : "Check pitch";
  }
}

// Each spectrum must independently contain the chord. Pooling unrelated
// partial peaks could turn sequential notes into a false match.
type ChordEvidence = {
  capability: RecognitionCapability;
  outcome: "matched" | "partial" | "conflicting" | "uncertain";
  voicing: "written-pitches" | "unconfirmed";
  personalized: boolean;
  source: "initial" | "recheck" | "sustain";
  confidence: "high" | "medium" | "low";
  reason: string;
  unconfirmedRegisters: string[];
  unexpected: string[];
};

export function shapeKey(group: Group) {
  return group.notes[0]?.strum?.frets.map((f) => f ?? "x").join(",") ?? "";
}
export type ChordProfiles = Record<string, number[][]>;
function onsetGroups(song: HighwaySong) {
  const groups: Group[] = [];
  for (const note of song.notes) {
    let group = groups.at(-1);
    if (!group || group.beat !== note.beat) {
      group = { beat: note.beat, notes: [], ids: [] };
      groups.push(group);
    }
    group.notes.push(note);
    group.ids.push(note.id);
  }
  return groups;
}

export function songChords(song: HighwaySong) {
  const shapes = new Map<string, Group>();
  for (const group of onsetGroups(song)) {
    if (!group.notes[0]?.strum || group.notes.length < 2) continue;
    const key = shapeKey(group);
    if (!shapes.has(key)) shapes.set(key, group);
  }
  return [...shapes.values()];
}
/** The count-in may contain an on-time attack for the first written chord. */
export function firstChordLead(
  song: HighwaySong,
  beat: number,
  quarterMs: number,
  goal: StudyGoal = "mastery",
) {
  return (
    beat < 0 &&
    beat >= -TIMING_WINDOW_BEATS &&
    -beat * quarterMs <= goalTolerance[goal] &&
    song.notes.some((n) => n.beat === 0 && n.strum)
  );
}

export function chordPickup(
  song: HighwaySong,
  start: number,
  end: number,
  beat: number,
) {
  const early = beat - end;
  if (
    early >= 0 ||
    early < -TIMING_WINDOW_BEATS ||
    !song.notes.some((n) => n.beat === start && n.strum)
  )
    return;
  if (
    [...song.notes, ...(song.rakes ?? [])].some(
      (n) =>
        n.beat >= start && n.beat < end && Math.abs(n.beat - beat) <= -early,
    )
  )
    return;
  return start + early;
}
export function calibrationSample(group: Group, peaks: readonly number[]) {
  if (chordCapability(group) === "guided") return;
  const written = group.notes.map((n) => n.midi);
  const tones = [...new Set(written.map((p) => p % 12))];
  if (
    !tones.every((t) =>
      peaks.some((p) => p % 12 === t && written.includes(p)),
    ) ||
    peaks.length > 16
  )
    return;
  if (peaks.some((p) => !tones.includes(p % 12))) return;
  return [...new Set(peaks)].sort((a, b) => a - b);
}
export function assess(
  group: Group,
  peaks: readonly number[],
  attackBeat: number,
  profiles?: ChordProfiles,
): StudyResult {
  const written = group.notes.map((n) => n.midi);
  const classes = (notes: readonly number[]) => [
    ...new Set(notes.map((p) => p % 12)),
  ];
  const expected = classes(written);
  const observed = classes(peaks);
  // An upper fifth can be a bass string's third harmonic. Require its
  // written lower counterpart on both passes when the score has both.
  const reliable = classes(
    peaks.filter(
      (p) =>
        written.includes(p) &&
        !(written.includes(p - 19) && written.includes(p - 12)),
    ),
  );
  const names = (values: number[]) => values.map((v) => ROOT_NAMES[v] ?? "?");
  const missing = names(expected.filter((v) => !reliable.includes(v)));
  const unexpected = names(observed.filter((v) => !expected.includes(v)));
  const capability = chordCapability(group);
  const label = group.notes[0]?.chord ?? "Chord";
  function result(
    outcome: ChordEvidence["outcome"],
    confidence: ChordEvidence["confidence"],
    reason: string,
    text: string,
  ): StudyResult {
    return {
      group,
      attackBeat,
      match: outcome === "matched",
      text: `${label} · ${text}`,
      chordEvidence: {
        capability,
        voicing: written.every((p) => peaks.includes(p))
          ? "written-pitches"
          : "unconfirmed",
        personalized: reason === "profile-support",
        source: "initial",
        outcome,
        confidence,
        reason,
        unconfirmedRegisters: missing,
        unexpected,
      },
    };
  }
  if (capability === "guided" && group.notes[0]?.strum)
    return result(
      "uncertain",
      "low",
      "guided",
      "strum heard · harmony ungraded",
    );
  if (competingHarmony(observed, expected))
    return result(
      "uncertain",
      "low",
      "competing-harmony",
      "extra tones · harmony unclear",
    );
  if (!missing.length && peaks.length >= 2)
    return result(
      "matched",
      unexpected.length ? "medium" : "high",
      "written-tones",
      "chord tones",
    );
  // Accept one octave displacement only with two independent written
  // classes and no competing tones or measured third-harmonic source.
  if (
    reliable.length >= 2 &&
    !unexpected.length &&
    missing.length === 1 &&
    peaks.some(
      (p) =>
        !reliable.includes(p % 12) &&
        written.includes(p - 12) &&
        !written.includes(p) &&
        !peaks.includes(p - 19),
    )
  )
    return result(
      "matched",
      "medium",
      "octave-support",
      "tones · octave unclear",
    );
  const samples = profiles?.[shapeKey(group)];
  if (
    samples?.length === 3 &&
    expected.every((t) => observed.includes(t)) &&
    !unexpected.length &&
    reliable.length &&
    samples.filter(
      (sample) =>
        expected.every((t) =>
          sample.some(
            (p) => p % 12 === t && peaks.some((q) => q === p || q === p + 12),
          ),
        ) && peaks.filter((p) => sample.includes(p)).length >= 2,
    ).length >= 2
  )
    return result("matched", "medium", "profile-support", "tones · profile");
  if (expected.every((v) => observed.includes(v)))
    return result(
      "uncertain",
      "low",
      "ambiguous-register",
      `tones · ${missing.join("/")} unclear`,
    );
  if (!observed.length)
    return result("uncertain", "low", "no-clear-peaks", "unclear signal");
  if (unexpected.length >= 2 && !expected.some((v) => observed.includes(v)))
    return result(
      "conflicting",
      "medium",
      "unexpected-tones",
      `heard ${unexpected.join("/")}`,
    );
  if (reliable.length)
    return result(
      "partial",
      "medium",
      "incomplete-tones",
      `${missing.join("/")} unclear`,
    );
  return result("uncertain", "low", "weak-evidence", "unclear chord");
}

// A weak fifth harmonic can look like a foreign major third. Require
// the same strong parent and measured 5:1 ratio in both windows. Never
// discount a written pitch, a nearby independent voice or a strong peak.
function fifthPartial(
  group: Group,
  earlier: readonly SpectralPeak[],
  late: readonly SpectralPeak[],
) {
  const written = group.notes.map((n) => n.midi);
  const top = Math.max(...written);
  for (const parent of written) {
    const high = parent + 28;
    if (high <= top + 12 || written.some((m) => m % 12 === high % 12)) continue;
    const supported = [earlier, late].every((peaks) => {
      const source = peaks.find((p) => p.midi === parent && p.strength >= 0.75);
      const candidates = peaks.filter((p) => p.midi === high);
      const peak = candidates[0];
      if (
        !source?.hz ||
        !peak?.hz ||
        candidates.length !== 1 ||
        peak.strength < 0.12 ||
        peak.strength > source.strength * 0.22 ||
        peaks.some(
          (p) =>
            p.midi < high && p.midi % 12 === high % 12 && p.strength >= 0.08,
        )
      )
        return false;
      return Math.abs(1200 * Math.log2(peak.hz / (5 * source.hz))) <= 10;
    });
    if (supported) return high;
  }
}

// The sustained spectrum has twice the resolution. Quiet components need
// octave support; a lone upper fifth may just be a bass harmonic.
export function sustainedChord(
  group: Group,
  peaks: readonly SpectralPeak[],
  attackBeat: number,
  response?: AcousticProfile,
) {
  const written = group.notes.map((n) => n.midi);
  const classes = new Set(written.map((m) => m % 12));
  const strong = peaks.filter((p) => p.strength >= 0.2);
  if (strong.some((p) => p.strength >= 0.5 && !classes.has(p.midi % 12)))
    return;
  const amplitude = (m: number) =>
    peaks.reduce(
      (max, p) => (p.midi === m ? Math.max(max, p.strength) : max),
      0,
    );
  // A seventh can be identifiable without establishing the bass register.
  // Require three independent written classes and the displaced root in
  // this spectrum alone. Never infer the root from a plausible lower source.
  const bass = Math.min(...written);
  const top = Math.max(...written);
  const upperRoot = bass + 12;
  // A displaced but strong root can support one quiet written voice,
  // provided it is not explained by a lower harmonic source.
  const quiet = written.filter(
    (m) =>
      amplitude(m) >= 0.12 &&
      amplitude(m) < 0.2 &&
      [12, 19, 24, 28].every((offset) => amplitude(m - offset) < 0.04),
  );
  const quietVoice =
    amplitude(upperRoot) >= 0.25 && quiet.length === 1 ? quiet[0] : undefined;
  const topPartial = (p: SpectralPeak) =>
    p.midi === top + 19 &&
    amplitude(top) >= 0.5 &&
    p.strength < amplitude(top) / 2 &&
    amplitude(p.midi - 12) < 0.2;
  if (
    classes.size === 4 &&
    group.notes[0]?.chordRoot === bass % 12 &&
    !written.includes(upperRoot) &&
    // A faint measured root reinforces the same upper root. Keep the
    // stronger octave requirement whenever a quiet voice needs it.
    amplitude(bass) < 0.2 &&
    // A lower source could explain a written voice as its harmonic.
    (amplitude(bass) < 0.04 ||
      !peaks.some((p) => p.midi < bass && p.strength >= 0.04)) &&
    amplitude(upperRoot) >= 0.18 &&
    [19, 24, 28].every((offset) => amplitude(upperRoot - offset) < 0.04) &&
    [...classes].every(
      (pc) =>
        pc === bass % 12 ||
        written.some(
          (m) =>
            m % 12 === pc &&
            (amplitude(m) >= 0.2 || m === quietVoice) &&
            !(written.includes(m - 19) && written.includes(m - 12)),
        ),
    ) &&
    peaks.every(
      (p) => p.strength < 0.12 || classes.has(p.midi % 12) || topPartial(p),
    )
  ) {
    const tones = peaks
      .filter(
        (p) =>
          p.strength >= 0.2 || p.midi === upperRoot || p.midi === quietVoice,
      )
      .filter((p) => !topPartial(p))
      .map((p) => p.midi);
    const identity = assess(group, tones, attackBeat);
    if (identity.match && identity.chordEvidence) {
      identity.chordEvidence.source = "sustain";
      identity.chordEvidence.voicing = "unconfirmed";
      identity.chordEvidence.reason = "sustained-octave-root";
      return identity;
    }
  }
  let assisted = false;
  let upperFifth = false;
  for (const pc of classes) {
    const notes = group.notes.filter((n) => n.midi % 12 === pc);
    if (
      notes.some(
        (n) =>
          amplitude(n.midi) >= 0.2 &&
          !(written.includes(n.midi - 19) && written.includes(n.midi - 12)),
      )
    )
      continue;
    // A strong upper fifth can complete a triad when its possible bass
    // source is absent and the other two voices are independently strong.
    if (
      classes.size === 3 &&
      notes.some(
        (n) =>
          written.includes(n.midi - 19) &&
          written.includes(n.midi - 12) &&
          amplitude(n.midi) >= 0.2 &&
          amplitude(n.midi - 19) === 0,
      ) &&
      [...classes].every((t) =>
        written.some((m) => m % 12 === t && amplitude(m) >= 0.2),
      )
    ) {
      upperFifth = true;
      continue;
    }
    const supported = notes.some((n) => {
      const fundamental = amplitude(n.midi);
      // A quiet fourth class can distinguish a seventh from a triad.
      // Require all other classes in this same sustained spectrum and
      // exclude plausible harmonics and ringing from a different chord.
      if (
        classes.size === 4 &&
        fundamental >= 0.12 &&
        [12, 19, 24, 28].every((offset) => amplitude(n.midi - offset) < 0.12) &&
        peaks.every((p) => p.strength < 0.12 || classes.has(p.midi % 12)) &&
        [...classes].every(
          (other) =>
            other === pc ||
            written.some((m) => m % 12 === other && amplitude(m) >= 0.2),
        )
      )
        return true;
      const upper = amplitude(n.midi + 12);
      if (upper < 0.2 || fundamental < 0.04) return false;
      if (fundamental >= 0.08 || (fundamental >= 0.05 && upper >= 0.35))
        return true;
      // Tuner rows run from high E to low E, the score runs low to high.
      const learned = response?.[5 - n.string];
      if (!learned || learned.second < 1) return false;
      assisted = true;
      return true;
    });
    if (!supported) return;
  }
  // A strong top string can contribute its third harmonic well above
  // the voicing. Keep all in-register contradictions and require independent
  // support for every chord class before discounting that isolated partial.
  const supportedTriad =
    classes.size === 3 &&
    [...classes].every((pc) =>
      written.some((m) => m % 12 === pc && amplitude(m) >= 0.2),
    );
  const confirmed = peaks
    .filter((p) => !supportedTriad || !topPartial(p))
    .filter((p) => p.strength >= 0.2 || written.includes(p.midi))
    .map((p) => p.midi);
  const result = assess(group, confirmed, attackBeat);
  if (!result.chordEvidence) return;
  if (!result.match) {
    if (!upperFifth || result.chordEvidence.reason !== "ambiguous-register")
      return;
    result.match = true;
    result.text = `${group.notes[0]?.chord} · tones · voicing unclear`;
  }
  result.chordEvidence.outcome = "matched";
  result.chordEvidence.source = "sustain";
  result.chordEvidence.reason = assisted
    ? "string-response"
    : "sustained-tones";
  result.chordEvidence.personalized = assisted;
  result.chordEvidence.confidence = "medium";
  return result;
}

// Group by written onset, including independent voices. A spectral match is
// evidence of sounding pitches, not proof of fingering or picking technique.
export class StudyListener {
  private groups: Group[] = [];
  // Expose the onset separately, even while waiting for the second spectrum.
  stroke?: { group: Group; outside: boolean };
  sustainCheck?: { group: Group; attackBeat: number };
  private windowCursor = 0;
  private weakWindows = 0;
  private lastAttackBeat: number | undefined;
  private window = TIMING_WINDOW_BEATS;
  private width(group: Group) {
    if (!group.notes[0]?.strum) return TIMING_WINDOW_BEATS;
    return Math.min(
      this.window,
      Math.max(TIMING_WINDOW_BEATS, group.notes[0].duration / 2),
    );
  }
  /** Report only covered, elapsed windows without a usable attack. */
  expired(start: number, end: number, through: number) {
    while (
      (this.chords[this.windowCursor]?.beat ?? Number.POSITIVE_INFINITY) < start
    )
      this.windowCursor++;
    const g = this.chords[this.windowCursor];
    if (!g || g.beat >= end || g.beat + this.width(g) > through) return;
    this.windowCursor++;
    const coverage = this.coverage.get(g);
    const between = coverage?.between;
    this.weakWindows =
      coverage && !coverage.usable && !between ? this.weakWindows + 1 : 0;
    if (
      g.beat < start ||
      !coverage ||
      coverage.attack !== null ||
      this.heard.has(g)
    )
      return;
    return {
      group: g,
      weak: !coverage.usable,
      warning: this.weakWindows >= 2,
      between: !!between && !coverage.usable,
      text:
        this.weakWindows >= 2
          ? coverage.clipped
            ? "Input too loud · check microphone"
            : "Check microphone · reconnect in quiet"
          : between && !coverage.usable
            ? "Attack between targets"
            : coverage.usable
              ? "No attack in window"
              : "No clear signal",
    };
  }

  private heard = new Set<Group>();
  private tail?: { onset: number; group: Group; attackBeat: number };
  private pending?: {
    onset: number;
    group: Group;
    attackBeat: number;
    initialPeaks: readonly number[];
  };
  get pendingStrum() {
    return this.pending?.onset;
  }
  private lastRms = 0;
  private lastMidi: number | undefined;
  private path?: {
    group: Group;
    from: number;
    to: number;
    middle: boolean;
    attackBeat: number;
  };
  constructor(song: HighwaySong) {
    this.groups = onsetGroups(song);
    for (const rake of song.rakes ?? [])
      this.groups.push({ beat: rake.beat, notes: [], ids: [rake.id] });
    this.chords = this.groups.filter(
      (g) => g.notes[0]?.strum && g.notes.length > 1,
    );
  }
  private chords: Group[];
  private coverage = new Map<
    Group,
    {
      frames: number;
      usable: number;
      attack: number | null;
      peak?: number;
      gate?: number;
      clipped?: number;
      between?: number;
    }
  >();
  private cursor = 0;
  // Only close elapsed chord windows. The transport can pause mid-window.
  *unresolved(
    start: number,
    end: number,
    through: number,
    reported: Set<number>,
  ) {
    for (const g of this.chords) {
      if (
        g.beat < start ||
        g.beat >= end ||
        Math.min(end, g.beat + this.width(g)) > through ||
        reported.has(g.beat)
      )
        continue;
      const c = this.coverage.get(g);
      const reason = !c
        ? "no-input-frames"
        : !c.usable
          ? "no-usable-signal"
          : c.attack === null
            ? "no-attack"
            : "incomplete-analysis";
      const feedback = {
        "no-input-frames": "No input frames",
        "no-usable-signal": "Signal too weak or clipped",
        "no-attack": "No attack detected",
        "incomplete-analysis": "Attack analysis interrupted",
      }[reason];
      yield {
        ids: g.ids,
        chord: g.notes[0]?.chord,
        expected: g.notes.map((n) => n.midi),
        targetBeat: g.beat,
        attackBeat: c?.attack ?? null,
        reason,
        feedback:
          c?.between !== undefined && !c.usable
            ? "Attack between targets"
            : feedback,
        precedingAttackBeat: c?.between,
        frames: c?.frames ?? 0,
        usableFrames: c?.usable ?? 0,
        peakRms: c?.peak,
        threshold: c?.gate,
        clippedFrames: c?.clipped ?? 0,
      };
    }
  }
  resetInput() {
    this.lastAttackBeat = undefined;
    this.weakWindows = 0;
    this.stroke = undefined;
    this.sustainCheck = undefined;
    this.tail = undefined;
    this.pending = undefined;
    this.path = undefined;
    this.lastMidi = undefined;
    this.lastRms = 0;
  }
  observe(
    frame: DspAnalysisMessage,
    beat: number,
    start: number,
    end: number,
    profiles?: ChordProfiles,
    response?: AcousticProfile,
    quarterMs = 1000,
    goal: StudyGoal = "mastery",
    monitorSingleChord = false,
  ): StudyResult | undefined {
    this.stroke = undefined;
    this.sustainCheck = undefined;
    const { rms, threshold, reading, clarity } = frame;
    // A recheck from another attack invalidates both pending readings.
    if (
      frame.strum &&
      this.pending &&
      frame.strum.onset !== this.pending.onset
    ) {
      this.pending = undefined;
      this.tail = undefined;
    }
    this.window = chordWindow(goal, quarterMs);
    while (
      this.cursor > 0 &&
      (this.chords[this.cursor - 1]?.beat ?? 0) >= beat - this.window
    )
      this.cursor--;
    while (
      (this.chords[this.cursor]?.beat ?? Number.POSITIVE_INFINITY) <
      beat - this.window
    )
      this.cursor++;
    for (let i = this.cursor; i < this.chords.length; i++) {
      const g = this.chords[i];
      if (!g || g.beat > beat + this.window) break;
      if (g.beat < start || g.beat >= end) continue;
      if (Math.abs(g.beat - beat) > this.width(g)) continue;
      const c = this.coverage.get(g) ?? { frames: 0, usable: 0, attack: null };
      if (!c.frames && this.lastAttackBeat !== undefined) {
        const previous = this.chords[i - 1];
        if (
          previous &&
          this.lastAttackBeat > previous.beat + this.width(previous) &&
          this.lastAttackBeat < g.beat - this.width(g)
        )
          c.between = this.lastAttackBeat;
      }
      c.frames++;
      c.peak = Math.max(c.peak ?? 0, rms);
      c.gate = threshold ?? undefined;
      if (rms >= 0.95) c.clipped = (c.clipped ?? 0) + 1;
      if (threshold !== null && rms >= threshold && rms < 0.95) {
        c.usable++;
        if (frame.attackSample !== null) c.attack = beat;
      }
      this.coverage.set(g, c);
    }
    const before = this.lastRms;
    this.lastRms = rms;
    if (threshold === null || rms < threshold || rms >= 0.95) {
      const pending = this.pending;
      this.tail = undefined;
      this.pending = undefined;
      this.lastMidi = undefined;
      this.path = undefined;
      // A short stroke can die before the second spectrum. Keep the valid
      // first frame, never the weak or clipped frame that ended it.
      if (
        pending &&
        threshold !== null &&
        rms < threshold &&
        pending.group.beat >= start &&
        pending.group.beat < end &&
        beat < end &&
        !this.heard.has(pending.group)
      ) {
        return {
          ...assess(
            pending.group,
            pending.initialPeaks,
            pending.attackBeat,
            profiles,
          ),
          initialPeaks: pending.initialPeaks,
        };
      }
      return;
    }
    const midi =
      reading && clarity >= 0.9 && clarity <= 1 && Math.abs(reading.cents) <= 35
        ? reading.nearestMidi
        : undefined;
    const previous = this.lastMidi;
    if (midi !== undefined) this.lastMidi = midi;
    const hit = (group: Group, text: string, attackBeat = beat) => {
      this.heard.add(group);
      return { group, match: true, text, attackBeat };
    };
    if (frame.attackSample !== null) {
      this.lastAttackBeat = beat;
      this.tail = undefined;
    }
    if (frame.sustain && this.tail?.onset === frame.sustain.onset) {
      const { group, attackBeat } = this.tail;
      this.tail = undefined;
      if (
        group.beat < start ||
        group.beat >= end ||
        beat >= end ||
        this.heard.has(group) ||
        beat >= group.beat + Math.min(...group.notes.map((n) => n.duration)) ||
        this.groups.some((g) => g.beat > group.beat && g.beat <= beat)
      )
        return;
      this.sustainCheck = { group, attackBeat };
      const late = sustainedChord(
        group,
        frame.sustain.peaks,
        attackBeat,
        response,
      );
      const competing = frame.sustain.peaks.some(
        (p) =>
          p.strength >= 0.5 &&
          !group.notes.some((n) => n.midi % 12 === p.midi % 12),
      );
      let recovered =
        late ??
        (!competing && frame.sustain.earlier
          ? sustainedChord(group, frame.sustain.earlier, attackBeat, response)
          : undefined);
      if (!late && recovered?.chordEvidence)
        recovered.chordEvidence.reason = "earlier-sustain";
      if (!recovered && !competing && frame.sustain.earlier) {
        const high = fifthPartial(
          group,
          frame.sustain.earlier,
          frame.sustain.peaks,
        );
        if (high !== undefined) {
          for (const window of [frame.sustain.earlier, frame.sustain.peaks]) {
            recovered = sustainedChord(
              group,
              window.filter((p) => p.midi !== high),
              attackBeat,
              response,
            );
            if (recovered?.chordEvidence) {
              recovered.chordEvidence.reason = "verified-fifth-partial";
              break;
            }
          }
        }
      }
      if (recovered) this.heard.add(group);
      return recovered;
    }
    const pending = this.pending;
    if (frame.attackSample !== null) this.pending = undefined;
    else if (frame.strum && pending?.onset === frame.strum.onset) {
      this.pending = undefined;
      const { group, attackBeat, initialPeaks } = pending;
      if (group.beat < start || group.beat >= end || this.heard.has(group))
        return;
      const first = assess(group, initialPeaks, attackBeat, profiles);
      let result = assess(group, frame.strum.pitches, attackBeat, profiles);
      const a = first.chordEvidence;
      const b = result.chordEvidence;
      if (a?.outcome === "conflicting" && b?.outcome === "conflicting") {
        const other = alternativeTriad(initialPeaks);
        if (other && other === alternativeTriad(frame.strum.pitches))
          result.alternative = other;
      }
      if (a && b) {
        b.source = "recheck";
        // Compare whole frames, never union notes from independent spectra.
        const complete = (ps: readonly number[]) =>
          group.notes.every((n) => ps.some((p) => p % 12 === n.midi % 12));
        if (
          b.capability !== "guided" &&
          a.reason !== "competing-harmony" &&
          b.reason !== "competing-harmony" &&
          !result.match &&
          complete(initialPeaks) &&
          complete(frame.strum.pitches) &&
          new Set(group.notes.map((n) => n.midi % 12)).size >= 3 &&
          a.unconfirmedRegisters.length === 1 &&
          b.unconfirmedRegisters.length === 1 &&
          a.unconfirmedRegisters[0] === b.unconfirmedRegisters[0] &&
          group.notes.some(
            (n) =>
              ROOT_NAMES[n.midi % 12] === a.unconfirmedRegisters[0] &&
              initialPeaks.includes(n.midi) &&
              frame.strum?.pitches.includes(n.midi) &&
              !initialPeaks.includes(n.midi - 19) &&
              !frame.strum?.pitches.includes(n.midi - 19),
          )
        ) {
          result.match = true;
          result.text = `${group.notes[0]?.chord} · tones · voicing unclear`;
          b.outcome = "matched";
          b.reason = "sustained-triad";
          b.confidence = "medium";
        }
        if (
          !result.match &&
          (first.match ||
            (complete(initialPeaks) && !complete(frame.strum.pitches)) ||
            (complete(initialPeaks) === complete(frame.strum.pitches) &&
              a.unconfirmedRegisters.length < b.unconfirmedRegisters.length))
        )
          result = first;
      }
      if (result.match) this.heard.add(group);
      return { ...result, rechecked: true, initialPeaks };
    }
    const path = this.path;
    if (path) {
      const note = path.group.notes[0];
      if (!note || beat >= path.group.beat + note.duration || beat >= end)
        this.path = undefined;
      else if (reading && clarity >= 0.9) {
        const ratio = (reading.midi - path.from) / (path.to - path.from);
        if (ratio > 0.15 && ratio < 0.85) path.middle = true;
        const motion = note.gesture?.articulation;
        if (
          midi === path.to &&
          (path.middle || !(motion === "slide" || motion === "bend"))
        ) {
          this.path = undefined;
          return hit(
            path.group,
            `Pitch path · ${pitchLabel(path.from)} → ${pitchLabel(path.to)}`,
            path.attackBeat,
          );
        }
      }
    }
    const attack = frame.attackSample !== null;
    const rise = rms > Math.max(threshold, before * 1.9);
    if (!attack && !rise && midi === previous) return;
    let group: Group | undefined;
    for (const g of this.groups) {
      if (
        g.beat < start ||
        g.beat >= end ||
        Math.abs(g.beat - beat) > this.width(g)
      )
        continue;
      if (!group || Math.abs(g.beat - beat) < Math.abs(group.beat - beat))
        group = g;
    }
    // Pitch-only playlist entries allow another complete strum while the
    // same chord is visible. No extra timing credit or cross-strum merging.
    if (!group && attack && monitorSingleChord && this.groups.length === 1) {
      const only = this.groups[0];
      const note = only?.notes[0];
      if (
        only &&
        note?.strum &&
        only.beat >= start &&
        beat >= only.beat &&
        beat < Math.min(end, only.beat + note.duration) - TIMING_WINDOW_BEATS
      )
        group = only;
    }
    if (!group && attack) {
      // A late strum may explain an empty window. Never credit it, or steal
      // a pickup from a following target. Preserve the original timing window.
      const prior = this.chords[this.cursor - 1];
      const duration = prior?.notes[0]?.duration ?? 0;
      if (
        prior &&
        prior.beat >= start &&
        beat < end &&
        !this.heard.has(prior) &&
        beat - prior.beat > TIMING_WINDOW_BEATS &&
        beat - prior.beat < Math.min(duration / 2, 1500 / quarterMs) &&
        !this.groups.some(
          (g) => g.beat > prior.beat && g.beat <= beat + TIMING_WINDOW_BEATS,
        ) &&
        this.coverage.get(prior)?.attack == null
      ) {
        this.stroke = { group: prior, outside: true };
        const c = this.coverage.get(prior) ?? {
          frames: 0,
          usable: 0,
          attack: null,
        };
        c.attack = beat;
        this.coverage.set(prior, c);
      }
    }
    if (!group || this.heard.has(group)) return;
    const note = group.notes[0];
    if (!note) {
      if (rise && midi === undefined) return hit(group, "Stroke · rhythm only");
      return;
    }
    if (group.notes.length > 1) {
      if (!attack) return;
      const peaks = frame.pitches ?? [];
      const label = group.notes.map((n) => n.noteName + n.octave).join(" + ");
      if (!note.strum) {
        const ambiguous = frame.octaveEvidence?.some(
          (pair) =>
            group.notes.some((n) => n.midi === pair.lower) &&
            group.notes.some((n) => n.midi === pair.upper) &&
            !pair.rise &&
            (pair.series || pair.ratio < 0.5),
        );
        if (
          !ambiguous &&
          peaks.length >= 2 &&
          group.notes.every((n) => peaks.includes(n.midi))
        )
          return hit(group, `${label} · both tones`);
        return {
          group,
          match: false,
          text: `Listen for ${label}`,
          attackBeat: beat,
        };
      }
      this.stroke = { group, outside: false };
      const result = assess(group, peaks, beat, profiles);
      if (result.match) this.heard.add(group);
      else if (frame.attackSample !== null) {
        this.tail = { onset: frame.attackSample, group, attackBeat: beat };
        if (!frame.strumPending) return result;
        this.pending = {
          group,
          onset: frame.attackSample,
          attackBeat: beat,
          initialPeaks: peaks,
        };
        return;
      }
      return result;
    }
    const gesture = note.gesture;
    if (gesture?.fromId) {
      const source = this.groups.find((g) =>
        g.ids.includes(gesture.fromId ?? ""),
      )?.notes[0];
      if (source && previous === source.midi && midi === note.midi)
        return hit(
          group,
          `Pitch change · ${pitchLabel(previous)} → ${pitchLabel(midi)}`,
        );
    }
    if (!attack) return;
    if (midi !== note.midi)
      return {
        group,
        match: false,
        text: `Expected ${pitchLabel(note.midi)}`,
        wrongPitch: midi !== undefined,
        attackBeat: beat,
      };
    if (gesture?.targetFret !== undefined) {
      const to = note.midi + gesture.targetFret - note.fret;
      this.path = { group, from: midi, to, middle: false, attackBeat: beat };
      return {
        group,
        match: false,
        text: `${pitchLabel(midi)} → ${pitchLabel(to)}`,
        attackBeat: beat,
      };
    }
    return hit(
      group,
      pitchLabel(midi) +
        (gesture || note.palmMute ? " · pitch only" : " · pitch match"),
    );
  }
}

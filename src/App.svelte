<script lang="ts">
import { onMount, untrack } from "svelte";
import {
  type GuitarInstrument,
  INSTRUMENTS,
  InstrumentLibrary,
  instrumentId,
} from "./audio/instrument-library";
import { LabBacking, practiceGuitar } from "./audio/lab-backing";
import {
  type MicAnalysisSnapshot,
  MicController,
  type MicSignalSnapshot,
} from "./audio/mic-controller";
import { PrivateTakes } from "./audio/private-takes";
import { ReferenceSynth } from "./audio/synth";
import { ELECTIVE_CATALOG, instantiateElective } from "./engine/electives";
import {
  ON_TIME_MS,
  TIMING_WINDOW_BEATS,
  computeNextSpeed,
  computeStars,
  evaluateTimingFeedback,
} from "./engine/grading";
import {
  type LiveCue,
  classifyInput,
  confidentMatch,
  measuredDelay,
  pitchCue,
  pitchLabel,
} from "./engine/practice-input";
import {
  appendPracticeExercises,
  createPracticeSessionState,
  getCurrentPracticeExercise,
  getUpcomingPracticeExercises,
  movePracticeExercise,
  removePracticeExercise,
  replacePracticeQueue,
  resolvePracticeSessionAfterHydration,
  selectPracticeExercise,
} from "./engine/practice-session";
import { createInitialSrsState, updateSrsAfterPass } from "./engine/srs";
import {
  CHORD_TYPES,
  ROOT_NAMES,
  SCALE_FORMULAS,
  buildPassFromQueue,
  makeRandomQueue,
} from "./engine/theory";
import type {
  ChordQualityId,
  ColorMode,
  EventHitStatus,
  LabelMode,
  QueueItem,
  ScaffoldingStage,
  ScaleName,
  SrsCardState,
  TimelineEvent,
} from "./engine/types";
import {
  HIGHWAY_HEIGHT,
  HIGHWAY_WIDTH,
  type HighwayRenderState,
  findEventAtCanvasPoint,
  renderHighwayFrame,
} from "./renderer/highway-canvas";
import {
  type HighwayBadge,
  type HighwayMarks,
  highwayBadge,
  recordHighwayMark,
} from "./renderer/highway-primitives";
import { HIGHWAY_SONGS, type HighwaySong } from "./renderer/highway-songs";
import { PracticePlayer, practiceSong } from "./renderer/practice-player";
import {
  type PassHistoryEntry,
  type TimelineRollState,
  renderTimelineRoll,
  seekBeatFromRollX,
} from "./renderer/timeline-roll";
import {
  CURRENT_QUEUE_VERSION,
  type PersistedAppState,
  defaultAppState,
  exportSessionJson,
  loadAllSrsCards,
  loadAppState,
  migratePersistedQueue,
  parseImportedSessionJson,
  saveAppState,
  saveSrsCard,
} from "./storage/db";
import Button from "./ui/components/Button.svelte";
import TextField from "./ui/components/TextField.svelte";

import {
  EM_STUDY,
  GESTURE_STUDY,
  VOICE_STUDY,
  songAttacks,
} from "./renderer/highway-songs";
import {
  type LabScenario,
  labSnapshot,
  loopBoundary,
  loopSection,
} from "./renderer/player-lab";
import PracticeStage from "./ui/PracticeStage.svelte";
import {
  type Layer,
  type Lesson,
  type Part,
  REPEAT_GAP_MS,
  type View,
  availableViews,
  control,
  layerAvailable,
  layers,
  lessonSpeed,
  lessonTempo,
  noteDeadline,
  practiceTarget,
  selectedView,
  views,
} from "./ui/practice";
import { practiceHints } from "./ui/practice-hints";
import { WRITING_STUDY } from "./ui/styleguide-writing";

let { lab = false, lesson = {} }: { lab?: boolean; lesson?: Lesson } = $props();
const library = $derived(
  lab
    ? [...HIGHWAY_SONGS, EM_STUDY, GESTURE_STUDY, WRITING_STUDY, VOICE_STUDY]
    : HIGHWAY_SONGS,
);
const visible = (id: Part) => !lab || control(lesson, id) !== "hidden";
const enabled = (id: Part) =>
  !lab ||
  (control(lesson, id) === "visible" &&
    !(
      lesson.songId &&
      [
        "picker",
        "previous",
        "next",
        "routine",
        "transfer",
        "upcoming",
      ].includes(id)
    ));
let song = $state.raw<HighwaySong>();
let preferredView = $state<View>("tab");
const view = $derived(
  lab && song ? selectedView(lesson, preferredView) : "lane",
);
const preview = $derived(!!song && !HIGHWAY_SONGS.includes(song));
const viewOptions = $derived(availableViews(lesson));
let storedPitch = $state<"guitar" | "concert">("guitar");
const pitch = $derived(lesson.locks?.pitch ?? storedPitch);
const pitchKey = "guitar-master.staff-pitch";
let options = $state<Record<Layer, boolean>>({
  chords: true,
  counts: true,
  lyrics: false,
  fingering: false,
  strums: false,
  fretboards: false,
  nav: false,
  pulse: true,
  diagrams: true,
  inlays: true,
  mirror: true,
  hitLine: true,
});
const shown = $derived.by(() => {
  const result = { ...options };
  for (const layer of layers)
    result[layer] = lesson.locks?.layers?.[layer] ?? options[layer];
  return result;
});
const layerNames: Record<Layer, string> = {
  chords: "Chord names",
  counts: "Counts",
  fingering: "String & fret",
  strums: "Picking",
  lyrics: "Lyrics",
  fretboards: "Chord shapes",
  nav: "Navigation",
  diagrams: "Chord diagrams",
  inlays: "Inlays",
  mirror: "Mirror on staff",
  hitLine: "Hit line",
  pulse: "Tempo ball",
};
let projected = $state.raw<PracticePlayer>();
let preferredUnit = $state<1 | 1.5>(1);
let preferredFollow = $state<"notes" | "beat">("notes");
let preferredColors = $state<"degree" | "layers">("degree");
let preferredRoot = $state<number | "chord">("chord");
let preferredLabels = $state<"degree" | "name" | "none">("name");
const tempoUnit = $derived(
  song ? (lesson.locks?.tempoUnit ?? preferredUnit) : 1,
);
const follow = $derived(lesson.locks?.follow ?? preferredFollow);
const colors = $derived(lesson.locks?.colors ?? preferredColors);
const degreeRoot = $derived(lesson.locks?.degreeRoot ?? preferredRoot);
const fretLabels = $derived(lesson.locks?.fretLabels ?? preferredLabels);
let localTempo = $state<number>();
const tempo = $derived(lessonTempo(lesson, localTempo ?? song?.bpm ?? 100));
let userSpeed = $state(100);
const speed = $derived(lessonSpeed(lesson, userSpeed));
let userClick = $state(true);
const clickEnabled = $derived(lesson.locks?.metronome ?? userClick);
const speedLocked = $derived(
  !enabled("speed") || lesson.locks?.speed !== undefined,
);
function tapAttack() {
  if (simulating || preview || !enabled("attack")) return;
  if (isPlaying && !waitMode) {
    syncPosition();
    if (!isPlaying || playheadBeat < 0) return;
    if (!song) return;
    const at = nowMs();
    const index = practiceTarget(
      song.notes,
      player.start,
      player.end,
      playheadBeat,
      matchedAt,
      at,
    );
    const event = events[index];
    if (!event) return;
    if (Math.abs(event.beat - playheadBeat) > TIMING_WINDOW_BEATS)
      displayHit(index, playheadBeat, true, at);
    else scoreEvent(index, "tap", playheadBeat, at);
    return;
  }
  const i = nextPending();
  if (i >= 0 && !preview) scoreEvent(i, "tap");
}
function setPitch(v: string) {
  storedPitch = v === "concert" ? "concert" : "guitar";
  try {
    localStorage.setItem(pitchKey, storedPitch);
  } catch {
    notice = "Staff pitch applies to this session only";
  }
}
type MicStatus = "off" | "calibrating" | "listening" | "error";
type FeedbackTone = "neutral" | "perfect" | "early" | "late" | "miss";
type SessionTab = "queue" | "electives";

const synth = new ReferenceSynth();
const mic = new MicController();
const scales = Object.keys(SCALE_FORMULAS) as ScaleName[];
const qualities = Object.keys(CHORD_TYPES) as ChordQualityId[];
const labelOptions: { value: LabelMode; label: string }[] = [
  { value: "fret", label: "Fret" },
  { value: "letter", label: "Note" },
  { value: "int", label: "Interval" },
  { value: "sol", label: "Solfege" },
  { value: "none", label: "Hide" },
];
const starOptions = ["–", "★", "★★", "★★★"];

let saved = $state<PersistedAppState>(defaultAppState());
let srsCards = $state<SrsCardState[]>([]);
let practiceSession = $state(
  createPracticeSessionState(defaultAppState().queue),
);
const queue = $derived(practiceSession.queue);
const selectedIndex = $derived(practiceSession.selectedIndex);
let queueTouchedBeforeHydration = false;
let appStateHydrated = false;
let sessionTab = $state<SessionTab>("queue");
let scaleType = $state(true);
let selectedRoot = $state(0);
let selectedScale = $state<ScaleName>("Major (Ionian)");
let selectedQuality = $state<ChordQualityId>("M");
let stage = $state<ScaffoldingStage>(3);
let labelMode = $state<LabelMode>("fret");
let colorMode = $state<ColorMode>("deg");
let isPlaying = $state(false);
let loopEnabled = $state(true);
let waitMode = $state(false);

let loopStartBeat = $state<number | null>(null);
let loopEndBeat = $state<number | null>(null);
let theme = $state<"dark" | "light">("dark");
let currentBeatUi = $state(0);
let scenario = $state<LabScenario | "off">("off");
const simulating = $derived(
  lab && !!song && enabled("diagnostics") && scenario !== "off",
);
const simulationSection = $derived(
  simulating && song && projected
    ? loopSection(song, projected.start, projected.end)
    : undefined,
);
const simulation = $derived.by(() => {
  if (!simulationSection || !projected || scenario === "off") return "";
  // Refresh only at the existing UI cadence, without feeding the scoring path.
  void currentBeatUi;
  const { attack } = labSnapshot(
    simulationSection,
    projected.clock,
    nowMs(),
    scenario,
  );
  if (!attack) return "Simulation - count-in";
  const hit = attack.observed;
  if (!hit) return "Simulation - silent";
  if (hit.midi !== attack.midi) return "Simulation - wrong pitch";
  return hit.offsetMs === 0
    ? "Simulation"
    : `Simulation · ${hit.offsetMs > 0 ? "+" : ""}${hit.offsetMs} ms`;
});
let accuracy = $state<number | null>(null);
let bestScore = $state(0);
let passCount = $state(0);
let lastFeedback = $state("Ready when you are");
let lastFeedbackTone = $state<FeedbackTone>("neutral");
let micStatus = $state<MicStatus>("off");
let micMessage = $state("Tap a note to practice, or connect your guitar");
let micLevel = $state(0);
let liveNote = $state<number | null>(null);
let liveCue = $state.raw<LiveCue>();
let cueTimeout: ReturnType<typeof setTimeout> | undefined;

function showCue(cue?: LiveCue) {
  if (!lab) return;
  clearTimeout(cueTimeout);
  liveCue = cue;
  if (cue)
    cueTimeout = setTimeout(() => {
      liveCue = undefined;
    }, 900);
}
let micPitchClarity = $state<number | null>(null);
let showElectives = $state(false);
let showRoutine = $state(false);
let showSettings = $state(false);
let settingsDialog = $state<HTMLDialogElement>();
let routineDialog = $state<HTMLDialogElement>();
let searchText = $state("");
let activeFilter = $state("All");
let notice = $state("");
let highwayCanvas = $state<HTMLCanvasElement>();
let rollCanvas = $state<HTMLCanvasElement>();
let importInput = $state<HTMLInputElement>();

function openRoutine(): void {
  showRoutine = true;
  routineDialog?.showModal();
}

function closeRoutine(): void {
  routineDialog?.close();
  showRoutine = false;
}

function openSettings(): void {
  showSettings = true;
  settingsDialog?.showModal();
}

function closeSettings(): void {
  settingsDialog?.close();
  showSettings = false;
}

let playheadBeat = 0;
let lastSong = HIGHWAY_SONGS[0];
let countIn = $state(true);
let guitarSound = $state(false);
let drums = $state(false);
let gap = $state(false);
let delayText = $state("");
let recording = $state<"idle" | "recording" | "finishing" | "error">("idle");
let takeUrls = $state<string[]>([]);
let review = $state.raw<HTMLAudioElement>();
const takes = new PrivateTakes((status, urls) => {
  recording = status;
  takeUrls = urls;
});
let audio: AudioContext | undefined;
let player: PracticePlayer;
let lap = 0;
let freshStart = true;
let lastAttack = -1;
let segmentStart = Number.POSITIVE_INFINITY;
let maskedUntil = Number.NEGATIVE_INFINITY;
const GUITAR_TAIL_MS = 500;
let guitarMaskedUntil = Number.NEGATIVE_INFINITY;
let reviewUntil = Number.NEGATIVE_INFINITY;
let referenceUntil = Number.NEGATIVE_INFINITY;
let micPass = false;
let partialPass = false;
let pendingPlay = 0;
let pendingMic = 0;
let disposed = false;
let stopCues: (() => void) | undefined;
const backing = new LabBacking();
const guitarLibrary = new InstrumentLibrary();
const guitarInstrumentKey = "guitar-master.playback-instrument";
const guitarVolumeKey = "guitar-master.guitar-volume";
let guitarInstrument = $state(instrumentId(null));
let guitarVolume = $state(100);
let guitarLoading = $state(false);
let guitarError = $state("");
let guitarBank: GuitarInstrument | undefined;
let guitarBankContext: AudioContext | undefined;
let instrumentLoad: Promise<void> | undefined;
let guitarOutput: GainNode | undefined;

function saveGuitarPreferences() {
  try {
    localStorage.setItem(guitarInstrumentKey, guitarInstrument);
    localStorage.setItem(guitarVolumeKey, String(guitarVolume));
  } catch {}
}

function prepareGuitar(context: AudioContext): Promise<void> {
  if (guitarBankContext === context && guitarBank?.id === guitarInstrument)
    return Promise.resolve();
  if (instrumentLoad) return instrumentLoad;
  guitarLoading = true;
  guitarError = "";
  const requested = guitarInstrument;
  instrumentLoad = (async () => {
    try {
      const loaded = await guitarLibrary.load(context, requested);
      if (disposed) return;
      guitarBank = loaded;
      guitarBankContext = context;
    } catch {
      if (disposed) return;
      if (guitarBankContext !== context || !guitarBank) {
        guitarBank = await guitarLibrary.load(context, "electric");
        guitarBankContext = context;
      }
      if (disposed) return;
      guitarInstrument = guitarBank.id;
      guitarError = "Instrument unavailable · previous guitar retained";
      saveGuitarPreferences();
    } finally {
      guitarLoading = false;
      instrumentLoad = undefined;
    }
  })();
  return instrumentLoad;
}

function setGuitarInstrument(value: string) {
  if (guitarLoading) return;
  guitarInstrument = instrumentId(value);
  guitarError = "";
  saveGuitarPreferences();
  if (audio && guitarSound && lab && song) void prepareGuitar(audio);
}

function guitarGain(context: AudioContext) {
  if (!guitarOutput || guitarOutput.context !== context) {
    guitarOutput?.disconnect();
    guitarOutput = context.createGain();
    guitarOutput.gain.value = guitarVolume / 100;
    guitarOutput.connect(context.destination);
  }
  return guitarOutput;
}

function setGuitarVolume(value: number) {
  if (!Number.isFinite(value)) return;
  guitarVolume = Math.max(0, Math.min(100, Math.round(value)));
  if (guitarOutput)
    guitarOutput.gain.setTargetAtTime(
      guitarVolume / 100,
      guitarOutput.context.currentTime,
      0.015,
    );
  saveGuitarPreferences();
}

async function toggleGuitar() {
  guitarSound = !guitarSound;
  if (lab && song && audio && guitarSound) {
    await prepareGuitar(audio);
    if (disposed || !guitarSound || !isPlaying) return;
  }
  scheduleCues();
}
const nowMs = () => (audio ? audio.currentTime * 1000 : performance.now());
let lastUiUpdateMs = 0;
let passCompleted = false;
let timingOffsetsMs: number[] = [];
let animationFrame = 0;
let feedback: HighwayRenderState["feedback"] = null;
let results = $state<EventHitStatus[]>([]);
let history = $state<PassHistoryEntry[]>([]);
let events: TimelineEvent[] = [];
let totalBeats = $state(0);
let rollState: TimelineRollState = {
  history: [],
  currentEvents: [],
  currentResults: [],
  currentGapSlots: 6,
  pendingEvents: null,
  pendingGapSlots: 6,
  currentBeat: 0,
  colorMode: "deg",
  theme: "dark",
  cameraX: null,
};

const currentItem = $derived(getCurrentPracticeExercise(practiceSession));
const upcomingItems = $derived(getUpcomingPracticeExercises(practiceSession));
const dueCount = $derived(
  srsCards.filter((card) => card.dueAt <= Date.now()).length,
);
const stars = $derived(computeStars(accuracy));
const itemTitle = (item: QueueItem): string => {
  const root = ROOT_NAMES[item.root] ?? "C";
  return item.type === "scale"
    ? `${root} ${item.scale}`
    : `${root}${CHORD_TYPES[item.quality].suffix} ${CHORD_TYPES[item.quality].name}`;
};
const filteredElectives = $derived(
  ELECTIVE_CATALOG.filter((entry) => {
    const matchesCategory =
      activeFilter === "All" || entry.category === activeFilter;
    const haystack =
      `${entry.title} ${entry.description} ${entry.category}`.toLowerCase();
    return matchesCategory && haystack.includes(searchText.toLowerCase());
  }),
);

let highwayMarks = $state.raw<HighwayMarks>();
let badge = $state.raw<HighwayBadge>();
let badgeTimer: ReturnType<typeof setTimeout> | undefined;
function showBadge(next?: HighwayBadge) {
  clearTimeout(badgeTimer);
  badge = next;
  if (next)
    badgeTimer = setTimeout(() => {
      badge = undefined;
    }, 600);
}
const inHighway = $derived(
  lab && view !== "lane" && view !== "staff" && view !== "staff-fret",
);
function displayTiming(offsetMs: number) {
  const timing = evaluateTimingFeedback(offsetMs);
  const next = highwayBadge(
    timing === "Perfect!" ? "perfect" : offsetMs < 0 ? "early" : "late",
    offsetMs,
  );
  showBadge(next);
  setFeedbackMessage(next?.label ?? "Playing", next?.tone ?? "neutral");
}
const matchedAt = new Map<number, number>();
function displayHit(index: number, beat: number, timed: boolean, at: number) {
  const event = events[index];
  if (!event || matchedAt.has(index)) return;
  markNote(index, "hit", at);
  if (timed)
    displayTiming((beat - event.beat) * player.clock.millisecondsPerQuarter());
  else {
    showBadge();
    setFeedbackMessage("Pitch matched");
  }
}
let ghostCursor = 0;
function markNote(
  index: number,
  state: "hit" | "missed" | "ghost",
  at = nowMs(),
) {
  if (!lab || !song || preview || simulating) return;
  const id = song.notes[index]?.id;
  if (id) {
    if (state === "hit") matchedAt.set(index, at);
    const before = highwayMarks;
    highwayMarks = recordHighwayMark(
      highwayMarks,
      lap,
      id,
      state,
      performance.now(),
    );
    if (
      highwayMarks !== before &&
      state !== "hit" &&
      (state === "missed" ||
        micStatus === "off" ||
        micStatus === "error" ||
        (monitorLabel === "Timed" &&
          nowMs() >
            Math.max(
              maskedUntil,
              guitarMaskedUntil,
              referenceUntil,
              reviewUntil,
            )))
    ) {
      showBadge(highwayBadge("miss"));
      const note = song.notes[index];
      if (note) {
        const text = `${state === "ghost" ? "Missed" : "Expected"} · ${note.noteName}`;
        setFeedbackMessage(text, "miss");
        if (state === "ghost" && micStatus === "listening")
          showCue({ tone: "miss", text });
      }
    }
  }
}

function clearResults() {
  matchedAt.clear();
  highwayMarks = undefined;
  showBadge();
  ghostCursor = 0;
  showCue();
  results = events.map(() => 0 as EventHitStatus);
  timingOffsetsMs = events.map(() => 0);
  passCompleted = false;
  feedback = null;
  micPass = mic.isActive();
  partialPass = false;
}

function configurePlayer(from = 0, lead = false) {
  player = new PracticePlayer({
    song,
    total: totalBeats,
    loop: loopEnabled,
    a: loopStartBeat,
    b: loopEndBeat,
    countIn: lead && countIn && !waitMode,
    speed,
    from,
  });
  if (lab) {
    if (tempoUnit !== 1 || tempo !== (song?.bpm ?? 100))
      player.clock.configure(
        player.end - player.start,
        tempo,
        nowMs(),
        tempoUnit,
      );
    projected = player;
  }
  lap = 0;
  freshStart = from === 0 && !lead;
  playheadBeat = player.at(nowMs()).beat;
  ghostCursor = 0;
  while (
    ghostCursor < events.length &&
    (events[ghostCursor]?.beat ?? Number.POSITIVE_INFINITY) < playheadBeat
  )
    ghostCursor++;
  currentBeatUi = Math.max(0, playheadBeat);
}

function rebuildPass(): void {
  pausePlayback();
  if (!song) {
    scenario = "off";
    localTempo = undefined;
  }
  const selected = queue[selectedIndex];
  const pass = song
    ? { events: practiceSong(song), totalBeats: song.loopBeats }
    : buildPassFromQueue(selected ? [selected] : [], stage);
  events = pass.events;
  totalBeats = pass.totalBeats;
  mic.setPolyphonic(events[0]?.kind === "chord");
  rollState.cameraX = null;
  history = [];
  loopStartBeat = loopEndBeat = null;
  clearResults();
  configurePlayer();
}

function selectSong(next?: HighwaySong) {
  if (song === next) return;
  localTempo = undefined;
  song = next;
  scenario = "off";
  if (preview) waitMode = false;
  if (next) lastSong = next;
  rebuildPass();
  setFeedbackMessage(
    next ? `${next.title} · chord degrees` : "Back to routine",
  );
}

function persist(): void {
  if (!appStateHydrated) return;
  saved = { ...saved, speed: userSpeed, theme, queue };
  void saveAppState($state.snapshot(saved));
}

function resizeCanvas(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  fitToBounds = false,
): CanvasRenderingContext2D | null {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const displayWidth = Math.max(1, Math.floor(rect.width));
  const displayHeight = Math.max(
    1,
    Math.floor(fitToBounds ? rect.height : height * (displayWidth / width)),
  );
  if (
    canvas.width !== displayWidth * ratio ||
    canvas.height !== displayHeight * ratio
  ) {
    canvas.width = displayWidth * ratio;
    canvas.height = displayHeight * ratio;
    if (!fitToBounds) canvas.style.height = `${displayHeight}px`;
  }
  const ctx = canvas.getContext("2d");
  if (ctx)
    ctx.setTransform(
      (displayWidth * ratio) / width,
      0,
      0,
      (displayHeight * ratio) / height,
      0,
      0,
    );
  return ctx;
}

function drawFrame(now: number): void {
  const visibleBeat =
    isPlaying && !waitMode ? player.at(nowMs()).beat : playheadBeat;
  if (highwayCanvas) {
    const ctx = resizeCanvas(
      highwayCanvas,
      HIGHWAY_WIDTH,
      HIGHWAY_HEIGHT,
      true,
    );
    if (ctx) {
      renderHighwayFrame(
        ctx,
        {
          events,
          results,
          totalBeats,
          currentBeat: visibleBeat,
          loop: loopEnabled,
          loopStart: player?.start,
          loopEnd: player?.end,
          beatsPerBar: song?.beatsPerBar,
          pickup: song?.pickup,
          labelMode,
          colorMode,
          feedback,
          theme,
        },
        now,
      );
    }
  }
  if (rollCanvas) {
    const rect = rollCanvas.getBoundingClientRect();
    const ctx = resizeCanvas(rollCanvas, Math.max(320, rect.width), 46);
    if (ctx) {
      rollState = {
        ...rollState,
        history,
        currentEvents: events,
        currentResults: results,
        currentBeat: Math.max(0, visibleBeat),
        colorMode,
        theme,
      };
      renderTimelineRoll(ctx, Math.max(320, rect.width), 46, rollState);
    }
  }
  animationFrame = requestAnimationFrame(drawFrame);
}

function syncPosition(now = nowMs()) {
  if (!isPlaying || waitMode) return;
  const position = player.at(now);
  playheadBeat = position.beat;
  if (position.lap !== lap) {
    const lapStart =
      now -
      (position.beat - player.start) * player.clock.millisecondsPerQuarter();
    completePass(lapStart);
    if (position.finished) {
      pausePlayback();
      advanceQueue();
      return;
    }
    lap = position.lap;
    clearResults();
  }
  if (simulationSection && scenario !== "off") {
    const sample = labSnapshot(simulationSection, player.clock, now, scenario);
    const hit = sample.attack;
    if (
      hit &&
      (!hit.observed || hit.observed.absoluteBeat <= sample.absoluteBeat)
    ) {
      const before = highwayMarks;
      highwayMarks = recordHighwayMark(
        highwayMarks,
        lap,
        hit.eventId,
        !hit.observed
          ? "ghost"
          : hit.observed.midi === hit.midi
            ? "hit"
            : "missed",
        performance.now(),
      );
      if (before !== highwayMarks) {
        const observed = hit.observed;
        const tone =
          !observed || observed.midi !== hit.midi
            ? "miss"
            : observed.offsetMs < 0
              ? "early"
              : observed.offsetMs > 0
                ? "late"
                : "perfect";
        showBadge(highwayBadge(tone, observed?.offsetMs));
      }
    }
  }
  // Grade the captured onset, not the time the audio worker delivered it.
  // Never expire a note until the next written onset or the end of this pass.
  if (lab && song && !preview && !simulating && !review) {
    const graceMs =
      micStatus === "listening" ? (measuredDelay(delayText) ?? 0) + 150 : 0;
    const arrivedThrough =
      playheadBeat - graceMs / player.clock.millisecondsPerQuarter();
    while (ghostCursor < events.length) {
      const event = events[ghostCursor];
      if (
        !event ||
        event.beat >= player.end ||
        noteDeadline(song.notes, ghostCursor, player.end) > arrivedThrough
      )
        break;
      if (player.includes(event.beat) && !matchedAt.has(ghostCursor))
        markNote(ghostCursor, "ghost");
      ghostCursor++;
    }
  }
  if (now - lastUiUpdateMs >= 120) {
    currentBeatUi = Math.max(0, playheadBeat);
    lastUiUpdateMs = now;
    if (!micPass && results.includes(1)) {
      for (const [index, event] of events.entries()) {
        if (
          player.includes(event.beat) &&
          results[index] === 0 &&
          (lab && song
            ? index < ghostCursor && !matchedAt.has(index)
            : playheadBeat > event.beat + TIMING_WINDOW_BEATS)
        ) {
          results[index] = 2;
        }
      }
    }
  }
}

function setFeedbackMessage(
  message: string,
  tone: FeedbackTone = "neutral",
): void {
  lastFeedback = message;
  lastFeedbackTone = tone;
}

function nextPending() {
  return events.findIndex(
    (event, index) =>
      player.includes(event.beat) &&
      results[index] === 0 &&
      (waitMode
        ? event.beat >= playheadBeat
        : !isPlaying || event.beat >= playheadBeat - TIMING_WINDOW_BEATS),
  );
}

function scoreEvent(
  index: number,
  source: "tap" | "mic",
  beat?: number,
  at?: number,
): void {
  if (simulating || preview || (source === "tap" && !enabled("attack"))) return;
  if (source === "tap" && beat === undefined) {
    const active = isPlaying;
    syncPosition();
    if (active && !isPlaying) return;
  }
  const event = events[index];
  if (
    !event ||
    !player.includes(event.beat) ||
    results[index] !== 0 ||
    playheadBeat < 0
  )
    return;
  if (waitMode && index !== nextPending()) return;
  const offset = (beat ?? playheadBeat) - event.beat;
  if (isPlaying && !waitMode && Math.abs(offset) > TIMING_WINDOW_BEATS) return;
  const offsetMs = offset * player.clock.millisecondsPerQuarter();
  results[index] = 1;
  markNote(index, "hit", at);
  if (!isPlaying || waitMode) {
    partialPass = true;
    setFeedbackMessage(
      source === "tap" ? "Tapped · untimed" : "Pitch matched · untimed",
    );
    const next = events[nextPending()];
    if (waitMode && next) {
      playheadBeat = currentBeatUi = next.beat;
    } else if (!next) {
      completePass();
      if (isPlaying && loopEnabled) {
        clearResults();
        playheadBeat = currentBeatUi = player.start;
      } else {
        pausePlayback();
        advanceQueue();
      }
    }
    if (waitMode) player.clock.seek(playheadBeat - player.start, nowMs());
    return;
  }
  timingOffsetsMs[index] = Math.abs(offsetMs);
  const timing = evaluateTimingFeedback(offsetMs);
  const tone =
    timing === "Perfect!" ? "perfect" : offsetMs < 0 ? "early" : "late";
  const label = tone === "perfect" ? "ON TIME" : tone.toUpperCase();
  const roundedOffsetMs = Math.round(offsetMs);
  const offsetLabel =
    roundedOffsetMs === 0
      ? "±0 ms"
      : `${roundedOffsetMs < 0 ? "−" : "+"}${Math.abs(roundedOffsetMs)} ms`;
  if (lab && song) showBadge(highwayBadge(tone, offsetMs));
  setFeedbackMessage(`${label} · ${offsetLabel}`, tone);
  feedback = {
    text: label,
    offsetLabel,
    tone,
    createdAtMs: performance.now(),
  };
}

function handleTap(event: MouseEvent): void {
  if (!highwayCanvas) return;
  const active = isPlaying;
  syncPosition();
  if (active && !isPlaying) return;
  const rect = highwayCanvas.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * HIGHWAY_WIDTH;
  const y = ((event.clientY - rect.top) / rect.height) * HIGHWAY_HEIGHT;
  const index = findEventAtCanvasPoint(x, y, {
    events,
    currentBeat: playheadBeat,
  });
  if (index >= 0) scoreEvent(index, "tap");
}

function handleMicAnalysis(snapshot: MicAnalysisSnapshot): void {
  if (
    !isPlaying ||
    !audio ||
    micStatus !== "listening" ||
    review ||
    snapshot.attackSample <= lastAttack
  )
    return;
  lastAttack = snapshot.attackSample;
  if (simulating) return;
  const input = classifyInput(snapshot, audio.sampleRate, {
    delay: measuredDelay(delayText),
    wait: waitMode,
    start: segmentStart,
    cueUntil: maskedUntil,
    blockedUntil: Math.max(guitarMaskedUntil, referenceUntil, reviewUntil),
    click: clickEnabled,
    backing: drums || guitarSound,
    allowMonitor: lab,
  });
  if (!input) return;
  const { at } = input;
  syncPosition();
  if (!isPlaying) return;
  const position = player.at(at);
  if (!waitMode && (position.lap !== lap || position.beat < 0)) return;
  const beat = waitMode ? playheadBeat : position.beat;
  const sequential = lab && song && !preview && !waitMode;
  let nearest = -1;
  let distance = Number.POSITIVE_INFINITY;
  if (sequential && song) {
    nearest = practiceTarget(
      song.notes,
      player.start,
      player.end,
      beat,
      matchedAt,
      at,
    );
  } else {
    for (const [index, event] of events.entries()) {
      const delta = Math.abs(event.beat - beat);
      if (player.includes(event.beat) && delta < distance) {
        nearest = index;
        distance = delta;
      } else if (player.includes(event.beat) && delta === distance)
        nearest = -1;
    }
  }
  const event = events[nearest];
  if (
    preview ||
    !event ||
    (!sequential && !waitMode && distance > TIMING_WINDOW_BEATS)
  ) {
    showCue(pitchCue(undefined, snapshot));
    return;
  }
  const matched = confidentMatch(event, snapshot);
  const observation: LiveCue =
    matched && event.kind === "chord"
      ? { tone: "match", text: "Chord match" }
      : pitchCue(event, snapshot);
  if (
    input.mode === "monitor" ||
    !matched ||
    results[nearest] !== 0 ||
    (sequential && Math.abs(event.beat - beat) > TIMING_WINDOW_BEATS)
  ) {
    if (matched && sequential)
      displayHit(nearest, beat, input.mode === "score", at);
    else if (!matched && observation.tone === "wrong" && event.beat <= beat)
      markNote(nearest, "missed");
    showCue(observation);
    return;
  }
  scoreEvent(nearest, "mic", beat, at);
  if (waitMode || results[nearest] !== 1) showCue(observation);
  else
    showCue({
      tone:
        lastFeedbackTone === "early" || lastFeedbackTone === "late"
          ? lastFeedbackTone
          : "match",
      text:
        snapshot.reading && event.kind === "note"
          ? `${pitchLabel(snapshot.reading.nearestMidi)} · ${lastFeedback}`
          : lastFeedback,
    });
}

const monitorLabel = $derived(
  simulating
    ? "Simulation"
    : preview
      ? "Preview"
      : waitMode
        ? "Wait"
        : guitarSound || drums
          ? "Monitor"
          : clickEnabled || measuredDelay(delayText) === null
            ? "Pitch only"
            : "Timed",
);
function handleMicSignal(snapshot: MicSignalSnapshot): void {
  liveNote = micStatus === "listening" ? snapshot.midi : null;
  micLevel = snapshot.level;
  micPitchClarity = snapshot.pitchClarity;
}

function handleMicStatus(status: MicStatus, message: string): void {
  if (isPlaying) micPass = true;
  micStatus = status;
  liveNote = null;
  showCue();
  setFeedbackMessage(message);
  micMessage = message;
  if (status === "off" || status === "error") {
    takes.stop();
    delayText = "";
    micLevel = 0;
    micPitchClarity = null;
  }
}

function completePass(lapStart?: number): void {
  if (events.length === 0 || passCompleted || simulating || preview) return;
  passCompleted = true;
  const hits = results.filter((result) => result === 1).length;
  if (
    waitMode ||
    partialPass ||
    !hits ||
    (micPass && hits !== events.length) ||
    player.start !== 0 ||
    player.end !== totalBeats
  ) {
    accuracy = null;
    setFeedbackMessage("Practice only · no score saved");
    return;
  }
  const score = hits / events.length;
  accuracy = score;
  passCount += 1;
  if (song) {
    setFeedbackMessage(`${Math.round(score * 100)}% · song practice only`);
    return;
  }
  bestScore = Math.max(bestScore, score);
  const currentItemId = queue[selectedIndex]?.id;
  if (currentItemId) {
    saved = {
      ...saved,
      bestScores: {
        ...saved.bestScores,
        [currentItemId]: Math.max(saved.bestScores[currentItemId] ?? 0, score),
      },
    };
  }
  const active = queue[selectedIndex];
  if (active) {
    const card =
      srsCards.find((entry) => entry.itemId === active.id) ??
      createInitialSrsState(active.id, Date.now());
    const offsets = timingOffsetsMs.filter((_, index) => results[index] === 1);
    const averageOffset = offsets.length
      ? offsets.reduce((sum, value) => sum + value, 0) / offsets.length
      : 0;
    const nextCard = updateSrsAfterPass(card, score, averageOffset, Date.now());
    srsCards = [
      ...srsCards.filter((entry) => entry.itemId !== nextCard.itemId),
      nextCard,
    ];
    void saveSrsCard(nextCard);
    if (score >= 0.8 && speed < 200)
      changeSpeed(computeNextSpeed(speed, score), lapStart);
  }
  history = [
    ...history.slice(-5),
    { events, results: [...results], gapSlots: 4 },
  ];
  setFeedbackMessage(
    `${Math.round(score * 100)}% · ${starOptions[computeStars(score)]} · pass ${passCount}`,
  );
  persist();
}

function advanceQueue() {
  if (
    !song &&
    !loopEnabled &&
    queue.length > 1 &&
    selectedIndex < queue.length - 1
  ) {
    practiceSession = selectPracticeExercise(
      practiceSession,
      selectedIndex + 1,
    );
    syncExerciseBuilder(getCurrentPracticeExercise(practiceSession));
    rebuildPass();
  }
}

function scheduleCues(anchorMs = nowMs()) {
  stopCues?.();
  guitarMaskedUntil = Math.min(guitarMaskedUntil, nowMs() + GUITAR_TAIL_MS);
  stopCues = undefined;
  if (!isPlaying || waitMode || !audio) return;
  const start = player.clock.loopAt(anchorMs).absoluteBeat;
  const section =
    lab && song && guitarSound
      ? loopSection(song, player.start, player.end)
      : undefined;
  stopCues = backing.run(
    player.clock,
    player.pulses,
    { click: clickEnabled, drums, gap },
    start,
    {
      context: audio,
      instrument: section ? () => guitarBank : undefined,
      guitarOutput: section ? guitarGain(audio) : undefined,
      loop: loopEnabled,
      onCue: (until) => {
        maskedUntil = Math.max(maskedUntil, until + 150);
      },
      onGuitarCue: (until) => {
        guitarMaskedUntil = Math.max(guitarMaskedUntil, until + GUITAR_TAIL_MS);
      },
    },
    section?.notes ??
      (guitarSound ? practiceGuitar(events, player.start, player.end) : []),
    section?.rakes,
  );
}

function stopReview() {
  if (!review) return;
  review.pause();
  review = undefined;
  reviewUntil = nowMs() + 1250;
}

function stopReference() {
  synth.stop();
  if (referenceUntil > nowMs()) referenceUntil = nowMs() + 1250;
}

function pausePlayback() {
  showBadge();
  showCue();
  pendingPlay++;
  if (isPlaying && !waitMode) {
    const now = nowMs();
    player.clock.setPlaying(false, now);
    playheadBeat = player.at(now).beat;
    currentBeatUi = Math.max(0, playheadBeat);
  }
  isPlaying = false;
  scheduleCues();
  stopReference();
  takes.stop();
}

function changeSpeed(value: number, anchorMs = nowMs()) {
  stopReference();
  if (speedLocked) return;
  userSpeed = value;
  segmentStart = anchorMs;
  player?.clock.setSpeed(speed / 100, segmentStart);
  if (!lab) scheduleCues();
  persist();
}

function toggleWait() {
  if (preview) return;
  resetPass();
  waitMode = !waitMode;
  setFeedbackMessage(waitMode ? "Wait mode · no timing score" : "Play along");
}

async function togglePlayback(): Promise<void> {
  if (isPlaying) {
    syncPosition();
    pausePlayback();
    setFeedbackMessage("Paused");
    return;
  }
  if (!events.length) selectSong(HIGHWAY_SONGS[0]);
  if (passCompleted || playheadBeat >= player.end) resetPass();
  stopReview();
  stopReference();
  const request = ++pendingPlay;
  try {
    const context = await synth.resume();
    if (lab && song && guitarSound) await prepareGuitar(context);
    if (request !== pendingPlay || disposed) return;
    audio = context;
  } catch {
    if (request !== pendingPlay || disposed) return;
    audio = undefined;
  }
  if (freshStart && !results.includes(1)) configurePlayer(0, true);
  freshStart = false;
  segmentStart = nowMs();
  lastUiUpdateMs = Number.NEGATIVE_INFINITY;
  micPass ||= mic.isActive();
  if (waitMode) {
    playheadBeat = currentBeatUi = events[nextPending()]?.beat ?? player.start;
    player.clock.seek(playheadBeat - player.start, segmentStart);
  } else player.clock.setPlaying(true, segmentStart);
  isPlaying = true;
  scheduleCues(segmentStart);
  setFeedbackMessage(
    !audio
      ? "Audio unavailable · visual practice"
      : waitMode
        ? "Play when ready · untimed"
        : micPass &&
            (clickEnabled ||
              drums ||
              guitarSound ||
              measuredDelay(delayText) === null)
          ? "Pitch monitor · mute backing and set delay to score"
          : preview
            ? "Preview - no score"
            : view === "lane"
              ? "Play at the green line"
              : "Play along",
  );
}

function resetPass(): void {
  pausePlayback();
  clearResults();
  configurePlayer();
  setFeedbackMessage("Pass reset");
}

function syncExerciseBuilder(
  item: QueueItem | undefined = queue[selectedIndex],
): void {
  if (!item) return;
  selectedRoot = item.root;
  scaleType = item.type === "scale";
  if (item.type === "scale") selectedScale = item.scale;
  else selectedQuality = item.quality;
}

function selectScaleMode(): void {
  if (song) selectSong();
  scaleType = true;
}

function selectChordMode(): void {
  if (song) selectSong();
  scaleType = false;
}

function addSelected(): void {
  const item: QueueItem = scaleType
    ? {
        id: `scale_${Date.now()}`,
        type: "scale",
        root: selectedRoot,
        scale: selectedScale,
      }
    : {
        id: `chord_${Date.now()}`,
        type: "chord",
        root: selectedRoot,
        quality: selectedQuality,
      };
  const wasEmpty = queue.length === 0;
  if (!appStateHydrated) queueTouchedBeforeHydration = true;
  practiceSession = appendPracticeExercises(practiceSession, [item]);
  if (wasEmpty) syncExerciseBuilder(item);
  persist();
  if (wasEmpty) {
    song = undefined;
    rebuildPass();
  }
}

function addRandomExercises(): void {
  const additions = makeRandomQueue(4);
  const wasEmpty = queue.length === 0;
  if (!appStateHydrated) queueTouchedBeforeHydration = true;
  practiceSession = appendPracticeExercises(practiceSession, additions);
  if (wasEmpty)
    syncExerciseBuilder(getCurrentPracticeExercise(practiceSession));
  sessionTab = "queue";
  showElectives = false;
  persist();
  if (wasEmpty) {
    song = undefined;
    rebuildPass();
  }
}

function addElective(id: string): void {
  const template = ELECTIVE_CATALOG.find((entry) => entry.id === id);
  if (!template) return;
  const wasEmpty = queue.length === 0;
  if (!appStateHydrated) queueTouchedBeforeHydration = true;
  practiceSession = appendPracticeExercises(
    practiceSession,
    instantiateElective(template),
  );
  if (wasEmpty)
    syncExerciseBuilder(getCurrentPracticeExercise(practiceSession));
  showElectives = false;
  sessionTab = "queue";
  persist();
  if (wasEmpty) {
    song = undefined;
    rebuildPass();
  }
  setFeedbackMessage(`${template.title} added to your queue`);
}

function chooseQueueItem(index: number): void {
  song = undefined;
  practiceSession = selectPracticeExercise(practiceSession, index);
  syncExerciseBuilder(getCurrentPracticeExercise(practiceSession));
  rebuildPass();
}

function removeQueueItem(index: number): void {
  if (!appStateHydrated) queueTouchedBeforeHydration = true;
  practiceSession = removePracticeExercise(practiceSession, index);
  syncExerciseBuilder(getCurrentPracticeExercise(practiceSession));
  persist();
  rebuildPass();
}

function moveQueueItem(index: number, direction: -1 | 1): void {
  const target = index + direction;
  if (target < 0 || target >= queue.length) return;
  if (!appStateHydrated) queueTouchedBeforeHydration = true;
  practiceSession = movePracticeExercise(practiceSession, index, direction);
  persist();
  rebuildPass();
}

function skipItem(): void {
  if (selectedIndex + 1 < queue.length) chooseQueueItem(selectedIndex + 1);
  else resetPass();
}

function previousItem(): void {
  if (selectedIndex > 0) chooseQueueItem(selectedIndex - 1);
  else resetPass();
}

function setLoopStart(): void {
  syncPosition();
  const resume = isPlaying;
  const beat = Math.max(0, playheadBeat);
  loopStartBeat =
    events
      .filter(
        (event) =>
          event.beat <= beat && (!song || loopBoundary(song, event.beat)),
      )
      .at(-1)?.beat ?? 0;
  if (loopEndBeat !== null && loopEndBeat <= loopStartBeat) loopEndBeat = null;
  loopEnabled = true;
  resetPass();
  if (resume) void togglePlayback();
}

function setLoopEnd(): void {
  syncPosition();
  const resume = isPlaying;
  loopStartBeat ??= 0;
  loopEndBeat =
    events.find(
      (event) =>
        event.beat >= playheadBeat &&
        (!song || loopBoundary(song, event.beat)) &&
        event.beat > (loopStartBeat ?? 0),
    )?.beat ?? totalBeats;
  loopEnabled = true;
  resetPass();
  if (resume) void togglePlayback();
}

function toggleLoop() {
  syncPosition();
  const from = Math.max(0, playheadBeat);
  const resume = isPlaying;
  pausePlayback();
  loopEnabled = !loopEnabled;
  clearResults();
  configurePlayer(from);
  partialPass = playheadBeat !== 0;
  if (resume) void togglePlayback();
}

async function toggleMic(): Promise<void> {
  const request = ++pendingMic;
  if (micStatus === "calibrating" || mic.isActive()) {
    mic.stop({ onStatus: handleMicStatus });
    return;
  }
  if (isPlaying) pausePlayback();
  stopReview();
  stopReference();
  handleMicStatus("calibrating", "Starting microphone…");
  try {
    const context = await synth.resume();
    if (request !== pendingMic || disposed) return;
    audio = context;
    lastAttack = -1;
    await mic.start(context, events[0]?.kind === "chord", {
      onStatus: handleMicStatus,
      onAnalysis: handleMicAnalysis,
      onSignal: handleMicSignal,
      onCalibrated: (threshold) => {
        saved = { ...saved, micThreshold: threshold };
        persist();
      },
    });
  } catch {
    if (request === pendingMic && !disposed)
      handleMicStatus("error", "Input unavailable. Tap to practise.");
  }
}

function toggleRecording() {
  if (recording === "recording") takes.stop();
  else {
    const input = mic.recordingInput();
    if (!input) return;
    if (!events.length) {
      song = HIGHWAY_SONGS[0];
      rebuildPass();
    } else if (passCompleted || playheadBeat >= player.end) resetPass();
    stopReview();
    stopReference();
    takes.start(input);
  }
}

function reviewTake(url: string) {
  pausePlayback();
  stopReview();
  const element = new Audio(url);
  review = element;
  const finish = () => {
    if (review === element) stopReview();
  };
  element.onended = element.onerror = finish;
  void element.play().catch(finish);
}

async function hearExercise() {
  if (!events.length) selectSong(HIGHWAY_SONGS[0]);
  pausePlayback();
  stopReview();
  const request = ++pendingPlay;
  try {
    const context = await synth.resume();
    if (disposed || request !== pendingPlay) return;
    audio = context;
    referenceUntil =
      synth.reference(
        events.filter((event) => player.includes(event.beat)),
        playheadBeat >= player.end ? player.start : Math.max(0, playheadBeat),
        player.clock.millisecondsPerQuarter(),
      ) + 1250;
    setFeedbackMessage("Reference notes playing · no score");
  } catch {
    if (!disposed && request === pendingPlay)
      setFeedbackMessage("Reference audio unavailable");
  }
}

function exportSession(): void {
  const content = exportSessionJson(
    { ...saved, queue, speed, theme },
    srsCards,
  );
  const url = URL.createObjectURL(
    new Blob([content], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "guitar-master-session.json";
  link.click();
  URL.revokeObjectURL(url);
  notice = "Session exported";
  window.setTimeout(() => {
    notice = "";
  }, 2400);
}

async function importSession(event: Event): Promise<void> {
  const input = event.currentTarget;
  if (!(input instanceof HTMLInputElement)) return;
  const file = input.files?.[0];
  if (!file) return;
  const imported = parseImportedSessionJson(await file.text());
  if (!imported) {
    notice = "That file doesn’t contain a valid practice queue";
  } else {
    if (!appStateHydrated) queueTouchedBeforeHydration = true;
    song = undefined;
    practiceSession = replacePracticeQueue(imported);
    persist();
    rebuildPass();
    notice = `Imported ${imported.length} practice item${imported.length === 1 ? "" : "s"}`;
  }
  input.value = "";
  window.setTimeout(() => {
    notice = "";
  }, 3000);
}

function scrubTimeline(event: PointerEvent): void {
  if (!rollCanvas) return;
  if (event.type === "pointerdown")
    rollCanvas.setPointerCapture(event.pointerId);
  else if (!rollCanvas.hasPointerCapture(event.pointerId)) return;
  const rect = rollCanvas.getBoundingClientRect();
  const seek = seekBeatFromRollX(
    event.clientX - rect.left,
    rect.width,
    rollState,
  );
  if (seek !== null && (isPlaying || seek !== playheadBeat)) seekTo(seek);
}

function auditionTechnique(beat: number) {
  closeSettings();
  guitarSound = true;
  seekTo(beat);
  void togglePlayback();
}
function seekTo(seek: number) {
  pausePlayback();
  if (!player.includes(seek)) loopStartBeat = loopEndBeat = null;
  clearResults();
  configurePlayer(seek);
  partialPass = seek > 0;
  setFeedbackMessage(`Moved to beat ${seek + 1}`);
}

function seekKey(event: KeyboardEvent) {
  const key = event.key;
  if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(key)) return;
  event.preventDefault();
  const target =
    key === "Home"
      ? events[0]
      : key === "End"
        ? events.at(-1)
        : key === "ArrowRight"
          ? events.find((item) => item.beat > playheadBeat)
          : events.filter((item) => item.beat < playheadBeat).at(-1);
  if (target) seekTo(target.beat);
}

$effect(() => {
  if (!lab) return;
  const active = untrack(() => projected);
  const rate = speed;
  const bpm = tempo;
  const unit = tempoUnit;
  void clickEnabled;
  untrack(() => {
    if (!active) return;
    const at = nowMs();
    active.clock.configure(active.end - active.start, bpm, at, unit);
    if (
      Math.abs(
        active.clock.millisecondsPerQuarter() -
          60000 / bpm / unit / (rate / 100),
      ) > 1e-6
    )
      active.clock.setSpeed(rate / 100, at);
    scheduleCues(at);
  });
});
$effect(() => {
  if (!lab) return;
  const input = enabled("microphone");
  const record = input && enabled("recording");
  const routine = enabled("session") && enabled("routine");
  const diagnostic = enabled("diagnostics");
  const wait = enabled("wait");
  untrack(() => {
    if (!routine && routineDialog?.open) closeRoutine();
    if (!diagnostic && scenario !== "off") {
      resetPass();
      scenario = "off";
    }
    if (!wait && waitMode) toggleWait();
    if (!record) {
      takes.stop();
      stopReview();
    }
    if (!input) {
      pendingMic++;
      mic.stop({ onStatus: handleMicStatus });
    }
  });
});
$effect(() => {
  if (!lab || !lesson.songId) return;
  const requested = library.find((item) => item.id === lesson.songId);
  if (requested && requested !== song) untrack(() => selectSong(requested));
});
onMount(() => {
  if (lab) {
    song =
      library.find((item) => item.id === lesson.songId) ?? HIGHWAY_SONGS[0];
    lastSong = song;
    try {
      if (localStorage.getItem(pitchKey) === "concert") storedPitch = "concert";
      guitarInstrument = instrumentId(
        localStorage.getItem(guitarInstrumentKey),
      );
      const storedVolume = localStorage.getItem(guitarVolumeKey);
      if (storedVolume !== null && Number.isFinite(Number(storedVolume)))
        guitarVolume = Math.max(
          0,
          Math.min(100, Math.round(Number(storedVolume))),
        );
    } catch {}
    rebuildPass();
  } else configurePlayer();
  const transportTimer = window.setInterval(() => syncPosition(), 25);
  const leave = () => {
    pendingMic++;
    pausePlayback();
    stopReview();
    mic.stop({ onStatus: handleMicStatus });
  };
  window.addEventListener("pagehide", leave);
  void Promise.all([loadAppState(), loadAllSrsCards()]).then(
    ([state, cards]) => {
      if (disposed) return;
      const storedQueue = migratePersistedQueue(
        state.queue,
        state.queueVersion,
      );
      const queueEditedDuringLoad = queueTouchedBeforeHydration;
      practiceSession = resolvePracticeSessionAfterHydration(
        storedQueue,
        practiceSession,
        queueEditedDuringLoad,
      );
      const restoredQueue = practiceSession.queue;
      appStateHydrated = true;
      saved = {
        ...state,
        queueVersion: CURRENT_QUEUE_VERSION,
        queue: restoredQueue,
      };
      if (state.queueVersion < CURRENT_QUEUE_VERSION || queueEditedDuringLoad) {
        void saveAppState($state.snapshot(saved));
      }
      userSpeed = state.speed;
      theme = state.theme;
      srsCards = cards;
      bestScore = Math.max(0, ...Object.values(state.bestScores));
      syncExerciseBuilder(getCurrentPracticeExercise(practiceSession));
      if (!queueEditedDuringLoad) rebuildPass();
    },
  );
  animationFrame = requestAnimationFrame(drawFrame);
  const resizeObserver = new ResizeObserver(() => {
    if (highwayCanvas)
      resizeCanvas(highwayCanvas, HIGHWAY_WIDTH, HIGHWAY_HEIGHT, true);
  });
  if (highwayCanvas) resizeObserver.observe(highwayCanvas);
  if (rollCanvas) resizeObserver.observe(rollCanvas);
  return () => {
    disposed = true;
    clearTimeout(cueTimeout);
    window.removeEventListener("pagehide", leave);
    window.clearInterval(transportTimer);
    leave();
    takes.dispose();
    guitarOutput?.disconnect();
    synth.close();
    cancelAnimationFrame(animationFrame);
    resizeObserver.disconnect();
  };
});

$effect(() => {
  if (!lab && (!highwayCanvas || !rollCanvas)) return;
  document.documentElement.dataset.theme = theme;
});
</script>

<svelte:head>
  <title>Guitar Master · {lab?"Practice Lab":"Practice studio"}</title>
  <meta name="description" content="A focused practice space for guitar scales, chords, and real-time feedback." />
</svelte:head>

{#snippet uiIcon(name: string)}
  <svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    {#if name === "play"}<path d="m8 5 11 7-11 7z" fill="currentColor" stroke="none" />
    {:else if name === "pause"}<path d="M8 5v14M16 5v14" stroke-width="3" />
    {:else if name === "previous"}<path d="M5 5v14m14-14-10 7 10 7z" />
    {:else if name === "next"}<path d="M19 5v14M5 5l10 7-10 7z" />
    {:else if name === "stop"}<rect x="6" y="6" width="12" height="12" rx="1.5" fill="currentColor" stroke="none" />
    {:else if name === "loop"}<path d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4m14-1v2a3 3 0 0 1-3 3H3" />
    {:else if name === "metronome"}<path d="m12 3-8 17h16L12 3Zm0 5 3 8m-3-8-1 7" />
    {:else if name === "mic"}<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0m-7 7v3m-4 0h8" />
    {:else if name === "add"}<path d="M12 5v14M5 12h14" />
    {:else if name === "random"}<path d="M4 7h2c5 0 7 10 12 10h2m-4-4 4 4-4 4M4 17h2c2 0 3-2 4-4m4-4c1-1 2-2 4-2h2m-4-4 4 4-4 4" />
    {:else if name === "export"}<path d="M12 15V3m-5 5 5-5 5 5M5 14v6h14v-6" />
    {:else if name === "import"}<path d="M12 3v12m-5-5 5 5 5-5M5 14v6h14v-6" />
    {:else if name === "gear"}<path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-5v2m0 14v2m9-9h-2M5 12H3m15.4-6.4-1.4 1.4M7 17l-1.4 1.4m12.8 0L17 17M7 7 5.6 5.6"/><circle cx="12" cy="12" r="9" />
    {:else if name === "book"}<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5zm0 0v16m4-13h8m-8 4h8" />
    {:else if name === "target"}<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1" fill="currentColor" />
    {:else if name === "medal"}<circle cx="12" cy="8" r="5"/><path d="m8 12-2 9 6-3 6 3-2-9" />
    {:else if name === "trend"}<path d="m3 17 6-6 4 3 8-9m-6 0h6v6" />
    {:else if name === "chevron"}<path d="m9 5 7 7-7 7" />
    {:else if name === "guitar"}<path d="M14 4 4 14a4 4 0 0 0 6 6L20 10m-6-6 6 6m-9 1 2 2m-5 1 2 2" />
    {/if}
  </svg>
{/snippet}

<div class="practice-app" class:lab use:practiceHints={lab} data-part="Practice" class:light={theme === "light"} class:playing={isPlaying} class:recording={recording==="recording"}>
{#if visible("header")}
<header inert={!enabled("header")} data-part="Header" class="app-header">
<a data-part="Header.Home" class="app-mark" href="#practice" title="Return to the practice lane" aria-label="Practice home">P</a>
{#if visible("stats")}
<div data-part="Feedback.Stats" class="header-stats">
<span data-part="Feedback.Accuracy" title="Accuracy on your last completed pass">{@render uiIcon("target")} {accuracy === null ? "—" : Math.round(accuracy * 100) + "%"}
</span>
<span data-part="Feedback.Stars" title="Mastery stars for the last pass">{@render uiIcon("medal")} {starOptions[stars]}
</span>
<span data-part="Feedback.Best" title="Best recorded accuracy">{@render uiIcon("trend")} {Math.round(bestScore * 100)}
</span>
</div>
{/if}
<div class="header-actions">
{#if visible("settings")}
<button disabled={!enabled("settings")} data-part="Settings" class="settings-toggle" type="button" onclick={openSettings} title="Open appearance settings" aria-label="Settings">{@render uiIcon("gear")}
</button>
{/if}
</div>
</header>
{/if}
<main id="practice" class="practice-layout" class:noSession={!visible("session")}>
<dialog data-part="Settings" bind:this={settingsDialog} class="settings-modal" aria-labelledby="settings-title" onclose={() => showSettings = false}>
<section class="settings-panel">
<div data-part="Settings.Title" class="settings-heading"><strong id="settings-title">{lab?"Practice settings":"Settings"}</strong>
<button type="button" class="settings-close" onclick={closeSettings} data-part="Settings.Close" title="Close settings" aria-label="Close settings">×</button>
</div>
{#if lab && song && !preview && visible("feedback")}
<small data-part="Settings.TimingTolerance">On time is within ±{ON_TIME_MS} ms. Play the current note before anticipating the next one. For repeated notes, leave at least {REPEAT_GAP_MS} ms between attacks to play ahead.</small>
{/if}
{#if lab&&song&&view!=="lane"}
{#if visible("tempoUnit")}
<label data-part="Transport.Unit">Tempo unit
<select value={tempoUnit} disabled={!enabled("tempoUnit")||!!lesson.locks?.tempoUnit} onchange={e=>preferredUnit=e.currentTarget.value==="1.5"?1.5:1}>
<option value={1}>Quarter</option><option value={1.5}>Dotted quarter</option>
</select></label>
{/if}
{#if visible("follow")&&shown.pulse}
<label data-part="Stage.Follow">Tempo ball follows
<select value={follow} disabled={!enabled("follow")||!!lesson.locks?.follow} onchange={e=>preferredFollow=e.currentTarget.value==="beat"?"beat":"notes"}>
<option value="notes">Attacks</option><option value="beat">Beat</option>
</select></label>
{/if}
{#if view!=="staff"}
{#if visible("degreeRoot")}
<label data-part="Stage.DegreeRoot">Degree reference
<select value={degreeRoot} disabled={!enabled("degreeRoot")||lesson.locks?.degreeRoot!==undefined} onchange={e=>preferredRoot=e.currentTarget.value==="chord"?"chord":Number(e.currentTarget.value)}>
<option value="chord">Chord root</option>
{#each ROOT_NAMES as name,i}<option value={i}>{name}</option>{/each}
</select></label>
{/if}
{#if visible("colors")}
<label data-part="Stage.Colors">Color mode
<select value={colors} disabled={!enabled("colors")||!!lesson.locks?.colors} onchange={e=>preferredColors=e.currentTarget.value==="degree"?"degree":"layers"}>
<option value="degree">Scale degrees</option><option value="layers">SPJ layers</option>
</select></label>
{/if}
{#if view==="staff-fret"&&visible("labels")}
<label data-part="Stage.Fretboard.Labels">Fret labels
<select value={fretLabels} disabled={!enabled("labels")||!!lesson.locks?.fretLabels} onchange={e=>preferredLabels=e.currentTarget.value as typeof fretLabels}>
<option value="name">Note</option><option value="degree">Degree</option><option value="none">None</option>
</select></label>
{/if}
{/if}
{#if visible("pitch")&&view.startsWith("staff")}
<label data-part="Stage.Staff.Pitch">Staff pitch <select value={pitch} disabled={!enabled("pitch")||!!lesson.locks?.pitch} onchange={e=>setPitch(e.currentTarget.value)}><option value="guitar">Guitar</option><option value="concert">Concert</option>
</select>
</label>
{/if}
{#if visible("layers")}
<fieldset data-part="Stage.Layers" disabled={!enabled("layers")}><legend>Musical layers</legend>
{#each layers as layer}
{#if !lesson.hiddenLayers?.includes(layer) && layerAvailable(view,layer)}
<label data-part={"Stage.Layers."+layer}>
<input type="checkbox" checked={shown[layer]} disabled={lesson.locks?.layers?.[layer]!==undefined} onchange={e=>options[layer]=e.currentTarget.checked}/>{layerNames[layer]}
</label>
{/if}
{/each}
</fieldset>
{/if}
{/if}
{#if lab && song?.id===GESTURE_STUDY.id && visible("techniques") && visible("guitar")}
<details data-part="Stage.Techniques"><summary>Technique guide</summary>
{#each songAttacks(GESTURE_STUDY) as attack (attack.id)}
{@const technique="midi" in attack ? attack.gesture?.articulation : "Muted strum"}
{#if technique}
<button type="button" data-part={"Stage.Techniques."+attack.id} disabled={!enabled("techniques")||!enabled("guitar")||!enabled("transport")||waitMode} onclick={()=>auditionTechnique(attack.beat)}>{attack.beat+1} · {technique}</button>
{/if}
{/each}
</details>
{/if}
{#if visible("theme")}
<button disabled={!enabled("theme")} type="button" data-part="Settings.Theme" title="Switch between dark and light appearance" onclick={() => {theme = theme === "dark" ? "light" : "dark"; persist();}}>{theme === "dark" ? "☼ Light theme" : "☾ Dark theme"}
</button>
{/if}
  {#if visible("countIn")}
<div data-part="Audio.countIn">
<Button disabled={!enabled("countIn")} variant="outlined" onclick={()=>{ countIn=!countIn; }}>Count-in · {countIn ? "on" : "off"}
</Button>
</div>
{/if}
  {#if visible("guitar")}
<div data-part="Audio.guitar">
<Button disabled={!enabled("guitar")||guitarLoading} variant="outlined" onclick={toggleGuitar}>Guitar sound · {guitarSound ? "on" : "off"}
</Button>
</div>
{#if lab && song}
<label data-part="Audio.Guitar.Instrument">Playback instrument
<select value={guitarInstrument} disabled={!enabled("guitar")||guitarLoading} onchange={e=>setGuitarInstrument(e.currentTarget.value)}>
{#each INSTRUMENTS as instrument (instrument.id)}
<option value={instrument.id}>{instrument.label}</option>
{/each}
</select>
</label>
<label data-part="Audio.Guitar.Volume">Guitar volume {guitarVolume}%
<input type="range" min="0" max="100" step="1" value={guitarVolume} disabled={!enabled("guitar")} oninput={e=>setGuitarVolume(e.currentTarget.valueAsNumber)} />
</label>
{#if guitarLoading || guitarError}
<span role="status">{guitarLoading ? "Loading guitar samples…" : guitarError}</span>
{/if}
{/if}
{/if}
  {#if visible("drums")}
<div data-part="Audio.drums">
<Button disabled={!enabled("drums")} variant="outlined" onclick={()=>{ drums=!drums; scheduleCues(); }}>Drums · {drums ? "on" : "off"}
</Button>
</div>
{/if}
  {#if visible("gap")}
<div data-part="Audio.gap">
<Button disabled={!enabled("gap")} variant="outlined" onclick={()=>{ gap=!gap; scheduleCues(); }}>Silent alternate loops · {gap ? "on" : "off"}
</Button>
</div>
{/if}
  {#if visible("microphone")}<strong data-part="Audio">Input and private takes</strong>
  <span data-part="Audio.Status" role="status">{micMessage}
</span>
  <div data-part="Settings.Audio.Connect"><Button variant="secondary" disabled={!enabled("microphone")} onclick={toggleMic}>{micStatus==="listening" || micStatus==="calibrating" ? "Disconnect input" : "Connect and calibrate input"}
</Button></div>
  {#if micStatus==="listening"}
    {#if visible("delay")}<div data-part="Audio.Delay"><TextField id="input-delay" label="Measured round-trip delay (ms)" disabled={isPlaying||!enabled("delay")} bind:value={delayText} placeholder="Unknown" hint="Pause to enter your measured value (0–1000). Mute click, drums and guitar to score. Wait mode can check pitch without delay." /></div>
    {/if}
<span>{measuredDelay(delayText)===null || clickEnabled || drums || guitarSound ? "Play along · pitch monitor only" : "Play along · timing enabled"}
</span>
    {#if visible("recording")}
<div data-part="Audio.Record"><Button variant="secondary" disabled={!enabled("recording")||recording==="finishing" || takeUrls.length>=2} onclick={toggleRecording}>{recording==="recording" ? "Stop recording" : recording==="finishing" ? "Finishing…" : "Record private take"}
</Button></div>
{/if}
  {/if}
  {#if visible("recording")}<small>Up to two takes, 2 minutes each. Held in this tab until you delete them or reload. Excluded from export.</small>
  {#if recording==="error"}
<span role="status">Recording unavailable. You can keep practising.</span>
{/if}
  {#if review}
<Button onclick={stopReview}>Stop listening</Button>
{/if}
  {#each takeUrls as url,index (url)}
    <div data-part={"Audio.Take."+(index+1)}><Button variant="outlined" disabled={!enabled("recording")} onclick={()=>reviewTake(url)}>Listen to take {index+1}
</Button>
    <Button variant="outlined" onclick={()=>{stopReview(); takes.delete(url);}}>Delete take {index+1}
</Button></div>
  {/each}
  {/if}
{/if}
{#if lab&&visible("diagnostics")}
{#if song}
<label data-part="Diagnostics.Scenario">Simulated feedback
<select aria-label="Simulated feedback" disabled={!enabled("diagnostics")||waitMode} value={scenario} onchange={e=>{resetPass();scenario=e.currentTarget.value as LabScenario|"off"}}>
<option value="off">Off</option>
{#each ["on-time","early","late","silent","wrong","recover"] as value}<option {value}>{value}</option>{/each}
</select></label>
{/if}
<a inert={!enabled("diagnostics")} data-part="Diagnostics" class="styleguide-link" href="/uistyleguide#sg-mock-loop">Mock Loop · simulation</a>
{/if}
{#if !lab}
<a data-part="PracticeLab" class="styleguide-link" href="/practice-lab">Practice Lab</a>
{/if}
{#if visible("links")}
<a inert={!enabled("links")} data-part="Settings.Styleguide" class="styleguide-link" href="/uistyleguide" title="Open the shared UI components page">UI styleguide</a>
{/if}
</section>
</dialog>
{#if visible("session")}
<section inert={!enabled("session")} data-part="Session" role="group" aria-label="Exercise picker and upcoming queue" class="session-bar">
{#if visible("picker")}
<div inert={!enabled("picker")} data-part="Session.Picker" class="picker-tools">
<div data-part="Session.Type" class="segmented" role="group" aria-label="Practice type">
  <button type="button" aria-pressed={!song && scaleType} class:segment-active={!song && scaleType} onclick={selectScaleMode} data-part="Session.Type.Scale">Scale</button>
  <button type="button" aria-pressed={!song && !scaleType} class:segment-active={!song && !scaleType} onclick={selectChordMode} data-part="Session.Type.Chord">Chord</button>
  <button type="button" aria-pressed={!!song} class:segment-active={!!song} onclick={() => selectSong(lastSong)} data-part="Session.Type.Song">Song</button>
</div>
{#if song}
  <select data-part="Session.Song" aria-label="Song" title="Choose a song to practice" value={song.id} onchange={(event) => {
    const selected = library.find((item) => item.id === event.currentTarget.value);
    if (selected) selectSong(selected);
  }}>
    {#each library as example (example.id)}
      <option value={example.id}>{example.title}{HIGHWAY_SONGS.includes(example)?"":" · Preview"} · ♩ {example.bpm}</option>
    {/each}
  </select>
{:else}
  <select bind:value={selectedRoot} data-part="Session.Root" aria-label="Root" title="Choose the exercise root note">
{#each ROOT_NAMES as root, index}<option value={index}>{root}</option>
{/each}
</select>
{#if scaleType}
<select bind:value={selectedScale} data-part="Session.Scale" aria-label="Scale" title="Choose the scale type">
{#each scales as scale}<option value={scale}>{scale}</option>
{/each}
</select>
{:else}
<select bind:value={selectedQuality} data-part="Session.Chord" aria-label="Chord" title="Choose the chord quality">
{#each qualities as quality}<option value={quality}>{CHORD_TYPES[quality].name}</option>
{/each}
</select>
{/if}
<button type="button" data-part="Session.Add" title="Add this exercise to the queue" onclick={addSelected}>{@render uiIcon("add")}
</button>
<button type="button" data-part="Session.Random" title="Add four random scales and chords" onclick={addRandomExercises}>{@render uiIcon("random")}
<span>Random</span>
</button>
{/if}
{#if visible("transfer")}
<button disabled={!enabled("transfer")} data-part="Session.Export" type="button" title="Download this routine as JSON" onclick={exportSession} aria-label="Export">{@render uiIcon("export")}
</button>
<button disabled={!enabled("transfer")} type="button" data-part="Session.Import" title="Load a routine from a JSON file" onclick={() => importInput?.click()} aria-label="Import">{@render uiIcon("import")}
</button>
<input bind:this={importInput} class="sr-only" type="file" accept="application/json,.json" onchange={importSession}/>
{/if}
</div>
{/if}
<div data-part="Session.Queue" class="queue-overview">
{#if visible("routine")}
<button disabled={!enabled("routine")} data-part="Routine.Open" class="routine-toggle" type="button" title="Open the exercise queue and browse electives" onclick={openRoutine} aria-haspopup="dialog" aria-expanded={showRoutine}>
<span>Routine</span>
</button>
{/if}
<div data-part="Session.Current" class="current-exercise" aria-label="Currently selected exercise">
<span class="queue-section-label">NOW</span>
<span class="current-queue-number">{song ? "Song" : currentItem?.type === "scale" ? "Scale" : currentItem?.type === "chord" ? "Chord" : "—"}
</span><strong>{song?.title ?? (currentItem ? itemTitle(currentItem) : "No exercise selected")}</strong>
</div>
{#if visible("upcoming")}
<div inert={!enabled("upcoming")} data-part="Routine.Upcoming" class="upcoming-queue" role="group" aria-label="Next five exercises">
<span class="queue-section-label">UP NEXT</span>
{#each upcomingItems as item, offset (item.id)}
<button type="button" title={`Load ${itemTitle(item)}`} onclick={() => chooseQueueItem(selectedIndex + offset + 1)}>{itemTitle(item)}
</button>
{:else}
<span class="queue-empty">{queue.length === 0 ? "Queue is empty. Add an exercise with + or Browse an elective." : "No exercises after the current one."}
</span>
{/each}
</div>
{/if}
</div>
</section>
{/if}
<dialog data-part="Routine" id="routine-dialog" bind:this={routineDialog} class="routine-modal" aria-labelledby="routine-title" onclose={() => showRoutine = false}>
<section class="routine-panel">
<div data-part="Routine.Title" class="routine-heading"><strong id="routine-title">Your routine</strong>
<button type="button" data-part="Routine.Queue" title="Edit and reorder your exercise queue" onclick={() => {sessionTab="queue";showElectives=false;}}>Queue</button>
<button type="button" data-part="Routine.Browse" title="Find and add an elective exercise" onclick={() => {sessionTab="electives";showElectives=true;}}>Browse</button>
<button type="button" data-part="Routine.Close" title="Close the routine panel" onclick={closeRoutine} aria-label="Close routine" class="routine-close">×</button>
</div>
{#if showElectives || sessionTab === "electives"}
<input data-part="Routine.Search" title="Filter the exercise library by name" bind:value={searchText} placeholder="Search electives"/>
<div class="filter-row">
{#each ["All","Genres","Techniques","Ear Training"] as filter}
<button type="button" data-part={"Routine.Filter."+filter} title="Filter electives by category" class:filter-active={activeFilter===filter} onclick={() => activeFilter=filter}>{filter}
</button>
{/each}
</div>
<div class="elective-grid">
{#each filteredElectives as elective}
<button type="button" data-part={"Routine.Elective."+elective.id} title="Add this elective to your queue" onclick={() => addElective(elective.id)}><strong>{elective.title}</strong><small>{elective.description}</small>
</button>
{/each}
</div>
{:else}
{#if queue.length === 0}<p class="routine-empty">Your queue is empty. Add a scale, chord, or elective.</p>
{:else}
{#each queue as item,index}
<div data-part={"Routine.Item."+item.id} class="routine-item">
<button type="button" title="Load this exercise into the practice lane" onclick={() => chooseQueueItem(index)}>{index+1}. {itemTitle(item)}
</button>
<button type="button" title="Move this exercise earlier" onclick={() => moveQueueItem(index,-1)} disabled={index===0}>↑</button>
<button type="button" title="Move this exercise later" onclick={() => moveQueueItem(index,1)} disabled={index===queue.length-1}>↓</button>
<button type="button" title="Remove this exercise from the queue" onclick={() => removeQueueItem(index)}>×</button>
</div>
{/each}
{/if}
{/if}
<div class="routine-actions">
{#if visible("restart")}<button disabled={!enabled("restart")} data-part="Routine.Restart" type="button" title="Restart the current practice pass" onclick={resetPass}>↺ Restart</button>
{/if}
{#if visible("next")}<button disabled={!enabled("next")} data-part="Routine.Skip" type="button" title="Move to the next exercise" onclick={skipItem}>↠ Skip</button>
{/if}
{#if visible("reference")}
<button disabled={!enabled("reference")} data-part="Routine.Reference" type="button" title="Play a synthesized reference for this exercise" onclick={hearExercise}>♫ Hear it</button>
{/if}
{#if visible("wait")}
<button disabled={!enabled("wait")||preview||simulating} data-part="Routine.Wait" type="button" title="Pause between notes until you play each one" class:option-active={waitMode} onclick={toggleWait}>Ⅱ Wait mode</button>
{/if}
</div>
</section>
</dialog>
<section role="group" aria-label="Practice lane" data-part="Stage.Panel" class="lane-panel">
{#if visible("title")}
<div data-part="Stage.Title" class="lane-heading"><h1>{song?.title ?? (currentItem ? itemTitle(currentItem) : "Play to try Ode to Joy")}</h1>
<span data-part="Stage.Status" class="ready-indicator"><i></i>{recording==="recording" ? "● REC" : isPlaying ? "PLAYING" : "READY"}
</span>
</div>
{/if}
{#if visible("options")}
<div class="lane-options" inert={!enabled("options")} data-part="Stage.Options">
{#if lab && song && visible("view")}
<label data-part="Stage.View">View <select aria-label="Musical view" disabled={!enabled("view")||!!lesson.locks?.view} value={view} onchange={e=>preferredView=e.currentTarget.value as View}>
{#each viewOptions as value}<option {value}>{views[value]}</option>
{/each}
</select>
</label>
{/if}
{#if lab&&visible("tempo")}
<label data-part="Transport.Tempo">BPM <input type="number" min="30" max="240" aria-label="Tempo" value={tempo} disabled={!enabled("tempo")||lesson.locks?.tempo!==undefined} onchange={e=>{localTempo=Math.min(240,Math.max(30,e.currentTarget.valueAsNumber||tempo));e.currentTarget.value=String(localTempo)}}/>
</label>
{/if}
{#if view==="lane"}
{#if visible("range")}
<label data-part="Stage.Range" >Range <select title="Choose how many notes the practice lane reveals" disabled={!!song||!enabled("range")} value={stage} onchange={(e)=>{stage=Number(e.currentTarget.value) as ScaffoldingStage; rebuildPass();}}><option value={1}>Root anchors</option><option value={2}>First positions</option><option value={3}>Full scale</option>
</select>
</label>
{/if}
{#if visible("labels")}
<label data-part="Stage.Labels" >Labels <select title="Choose note labels shown on the lane" disabled={!enabled("labels")} bind:value={labelMode}>
{#each labelOptions as option}<option value={option.value}>{option.label}</option>
{/each}
</select>
</label>
{/if}
{#if visible("colors")}
<label data-part="Stage.Colors" >Color <select title="Color notes by scale degree or fret position" disabled={!enabled("colors")} bind:value={colorMode}><option value="deg">Scale degrees</option><option value="pos">Fret position</option>
</select>
</label>
{/if}
<span class="lane-legend"><i class="legend-root"></i>Root <i class="legend-tone"></i>Scale degrees</span>
{:else}
{#if visible("layers")}
<button type="button" data-part="Stage.Layers" disabled={!enabled("layers")} onclick={openSettings}>Layers</button>
{/if}
{/if}
</div>
{/if}
<div class="highway-wrap" data-part="Stage" inert={!enabled("stage")}>
{#if visible("stage")}
{#if lab&&projected&&song&&view!=="lane"}
<PracticeStage badge={visible("feedback")?badge:undefined} marks={visible("feedback")?highwayMarks:undefined} {tempo} {tempoUnit} {degreeRoot} {colors} {fretLabels} {follow} {song} player={projected} {view} {pitch} visible={shown} playing={isPlaying} now={nowMs} tap={tapAttack} preview={simulating||preview||!enabled("attack")}/>
{:else}
<canvas inert={!enabled("attack")||preview||simulating} data-part="Stage.Lane" title="Tap a note as it reaches the line to score it" bind:this={highwayCanvas} class="highway-canvas" role="button" tabindex="0" aria-label="Practice timeline on the six guitar strings; tap notes to score" onclick={handleTap} onkeydown={(event) => {if(event.key==="Enter"||event.key===" "){event.preventDefault(); const i=nextPending();if(i>=0)scoreEvent(i,"tap");}}}>
</canvas>
{/if}
{#if lab && visible("feedback") && visible("microphone") && micStatus==="listening" && !simulating && !review}
  {@const cue = liveCue ?? (liveNote!==null ? {tone:"neutral",text:"Heard "+pitchLabel(liveNote)} : null)}
  {#if cue && !(inHighway && (cue.tone==="early" || cue.tone==="late" || cue.tone==="miss" || (cue.tone==="match" && monitorLabel==="Timed")))}
    <div class="live-cue" data-part="Stage.InputFeedback" data-tone={cue.tone}>{cue.text}</div>
  {/if}
{/if}
{/if}
</div>
{#if visible("feedback")}
<div data-part="Feedback.Timing" class="lane-position">
<span class="timing-readout" class:timing-perfect={lastFeedbackTone==="perfect"} class:timing-early={lastFeedbackTone==="early"} class:timing-late={lastFeedbackTone==="late"} class:timing-miss={lastFeedbackTone==="miss"} aria-live="polite">{simulation || (inHighway && lastFeedbackTone==="perfect" ? "Playing" : lastFeedback)}
</span>
<span>{Math.min(Math.floor(currentBeatUi)+1, Math.max(1,totalBeats))} / {Math.max(1,totalBeats)}
</span>
</div>
{/if}
{#if visible("timeline")}
<canvas inert={!enabled("timeline")} data-part="Timeline.Seek" title="Drag along the timeline to seek" bind:this={rollCanvas} class="roll-canvas" role="slider" tabindex="0" aria-label="Seek timeline" aria-valuemin="0" aria-valuemax={totalBeats} aria-valuenow={currentBeatUi} onpointerdown={scrubTimeline} onpointermove={scrubTimeline} onkeydown={seekKey}>
</canvas>
{/if}
</section>
<div class="bottom-controls" class:noMic={!visible("microphone")}>
{#if visible("transport")||isPlaying}
<section data-part="Transport" role="group" aria-label="Playback controls" class="player-panel">
<button data-part="Transport.PlayPause" disabled={!enabled("transport")&&!isPlaying} class="play-button" title={isPlaying ? "Pause practice playback" : "Start practice playback"} onclick={togglePlayback} aria-label={isPlaying?"Pause":"Play"}>
{#if isPlaying}{@render uiIcon("pause")}
{:else}{@render uiIcon("play")}
{/if}
</button>
{#if visible("previous")}
<button disabled={!enabled("previous")} data-part="Transport.Previous" type="button" class="transport-icon" title="Previous exercise" onclick={previousItem}>{@render uiIcon("previous")}
</button>
{/if}
{#if visible("next")}
<button disabled={!enabled("next")} data-part="Transport.Next" type="button" class="transport-icon" title="Next exercise" onclick={skipItem}>{@render uiIcon("next")}
</button>
{/if}
{#if visible("restart")}
<button disabled={!enabled("restart")} data-part="Transport.Restart" type="button" class="transport-icon" title="Stop and reset this pass" onclick={resetPass}>{@render uiIcon("stop")}
</button>
{/if}
{#if visible("presets")&&visible("speed")}
<div data-part="Transport.Presets" class="speed-presets" inert={speedLocked||!enabled("presets")}>
{#each [{label:"0.5×",value:50},{label:"0.75×",value:75},{label:"1.5×",value:150},{label:"2×",value:200}] as preset}
<button type="button" data-part={"Transport.Speed."+preset.value} title="Set playback speed to {preset.label}" class:speed-active={speed === preset.value} onclick={()=>changeSpeed(preset.value)}>{preset.label}
</button>
{/each}
</div>
{/if}
{#if visible("speed")}
<label data-part="Transport.Speed" class="speed-slider">
<input title="Adjust playback speed" disabled={speedLocked} type="range" min="25" max="200" step="5" value={speed} oninput={(e)=>changeSpeed(e.currentTarget.valueAsNumber)} aria-label="Speed"/><output>{speed}%</output>
</label>
{/if}
{#if visible("bars")}<div data-part="Audio.Bars" class="audio-bars" aria-hidden="true">
{#each Array(18) as _}<i></i>
{/each}
</div>
{/if}
{#if visible("loop")}
<button disabled={!enabled("loop")} data-part="Transport.Loop" title={loopEnabled ? "Turn looping off" : "Repeat the current exercise"} class:option-active={loopEnabled} onclick={toggleLoop}>{@render uiIcon("loop")}
<span>Loop</span>
</button>
{/if}
{#if visible("click")}
<button disabled={!enabled("click")||lesson.locks?.metronome!==undefined} data-part="Transport.Metronome" title={clickEnabled ? "Turn the metronome off" : "Turn the metronome on"} class:option-active={clickEnabled} onclick={()=>{userClick=!userClick; if(!lab) scheduleCues();}} aria-label="Toggle metronome">{@render uiIcon("metronome")}
</button>
{/if}
{#if visible("markers")}
<div data-part="Timeline.LoopAB" class="loop-markers" inert={!enabled("markers")}>
<button type="button" data-part="Timeline.Start" title="Set the loop start at the current beat" onclick={setLoopStart}>A {loopStartBeat === null ? "—" : Math.floor(loopStartBeat)}
</button>
<button type="button" data-part="Timeline.End" title="Set the loop end at the current beat" onclick={setLoopEnd}>B {loopEndBeat === null ? "—" : Math.floor(loopEndBeat)}
</button>
</div>
{/if}
</section>
{/if}
{#if visible("microphone")}
<section data-part="Audio.Input" role="group" aria-label="Microphone controls" class="mic-panel" inert={!enabled("microphone")}>
  {#if recording==="recording"}
<Button onclick={()=>takes.stop()}>Stop REC</Button>
{/if}
  <button type="button" data-part="Audio.Connect" class="mic-icon-button" class:mic-on={micStatus==="listening"} class:mic-hearing={(micStatus==="listening" || micStatus==="calibrating") && micLevel > 0} onclick={toggleMic} aria-label={micStatus==="off" || micStatus==="error" ? "Start microphone" : "Stop microphone"} title={micPitchClarity===null ? `Input ${micLevel}/10 · no pitch detected · ${micMessage}` : `Input ${micLevel}/10 · pitch clarity ${micPitchClarity}/10 · ${micMessage}`}>
<span class="mic-symbol">{@render uiIcon("mic")}
</span>
</button>
  {#if lab && micStatus==="listening"}
  <div class="input-readout" data-part="Audio.Detection">
    <strong>{liveNote!==null ? pitchLabel(liveNote) : micLevel ? "Unclear" : "Ready"}</strong>
    <span>{monitorLabel}</span>
  </div>
  {/if}
  <div data-part="Audio.Level" class="mic-thermometer" role="meter" aria-valuemin="0" aria-valuemax="10" aria-valuenow={micLevel} aria-valuetext={`Input level ${micLevel} of 10`} aria-label="Microphone input level">
    <span class="mic-thermometer-stem">
<span class="mic-thermometer-fill" style={`height:${micLevel * 10}%`}>
</span>
<span class="mic-thermometer-ticks" aria-hidden="true">
</span>
</span>
    <span class="mic-thermometer-bulb" aria-hidden="true">
</span>
  </div>
</section>
{/if}
</div>

</main>
{#if notice}
<div class="toast" role="status">{notice}
</div>
{/if}
</div>
<style>
:global(*){box-sizing:border-box}:global(:root){font-family:var(--font-body);background:var(--bg-canvas);color:var(--text-primary)}:global(body){margin:0;min-width:320px;min-height:100vh;background:var(--bg-canvas)}:global(button),:global(input),:global(select){font:inherit}:global(button){color:inherit}:global(button:focus-visible),:global(select:focus-visible),:global(input:focus-visible),:global(canvas:focus-visible){outline:2px solid #86b4f4;outline-offset:2px}
.practice-app{--surface:#20212a;--border:#363742;--muted:#9b9ca7;min-height:100vh;padding:8px 12px;background:linear-gradient(140deg,#1c1d26,#15161d);color:#eee}.practice-app.light{background:#f2f3f7;color:#222}.app-header{display:grid;grid-template-columns:auto minmax(100px,1fr) auto auto;align-items:center;gap:12px;min-height:50px;padding-bottom:7px}.app-mark{display:grid;place-items:center;width:42px;height:42px;border:1px solid #41424d;border-radius:12px;background:#292a34;text-decoration:none;font-size:24px}.header-stats{display:flex;gap:6px}.header-stats span{display:flex;align-items:center;gap:6px;padding:0 9px;height:36px;border:1px solid #33343f;border-radius:11px;background:#24252e;font-size:11px;white-space:nowrap}.header-actions{display:flex}.routine-toggle,.settings-toggle{height:37px;border:1px solid #474853;border-radius:10px;background:#292a34}.settings-toggle{width:36px;border:0;background:none;font-size:19px}.practice-layout{display:grid;gap:8px;max-width:1800px;margin:auto}.settings-panel,.routine-panel{padding:9px;border:1px solid var(--border);border-radius:10px;background:var(--surface)}.settings-panel button,.settings-panel .styleguide-link,.routine-panel button{margin:2px;padding:6px 9px;border:1px solid var(--border);border-radius:7px;background:#292a34;cursor:pointer}.settings-panel .styleguide-link{display:inline-block;color:inherit;text-decoration:none}.session-bar{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(220px,1fr);align-items:center;gap:8px;padding:6px 8px;border:1px solid #2d2e37;border-radius:10px;background:#20212a}.picker-tools{display:flex;align-items:center;gap:6px;min-width:0}.picker-tools select,.lane-options select{max-width:130px;height:31px;padding:0 7px;border:0;border-radius:8px;background:#2b2c36;color:inherit;font-size:10px}.segmented{display:flex;gap:2px;padding:3px;background:#181920;border-radius:12px}.segmented button{border:0;border-radius:10px;background:none;padding:6px 10px;color:var(--muted);transition:background-color 140ms ease,color 140ms ease}.segmented .segment-active{border-radius:10px;background:#383944;color:white}.picker-tools>button{padding:7px 9px;border:1px solid #383944;border-radius:8px;background:#292a34;white-space:nowrap}.routine-panel>div:first-child{display:flex;align-items:center;justify-content:space-between}.routine-item{display:flex;align-items:center;gap:5px;padding:5px;border-bottom:1px solid var(--border)}.routine-item button:first-child{margin-right:auto}.elective-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:6px}.elective-grid button{display:grid;text-align:left}.elective-grid small{color:var(--muted)}.filter-row{display:flex;overflow:auto}.lane-panel{padding:8px 10px 6px;border:1px solid #2d2e37;border-radius:12px;background:#20212a;min-width:0}.lane-heading{display:flex;align-items:center;gap:10px;min-height:26px}.lane-heading h1{margin:0;font-size:14px;font-weight:550}.ready-indicator{font-size:9px;color:#77bc92}.lane-options{display:flex;align-items:center;gap:12px;min-height:33px;overflow:auto}.lane-options label{display:flex;align-items:center;gap:5px;color:var(--muted);font-size:10px;white-space:nowrap}.lane-legend{margin-left:auto;color:var(--muted);font-size:9px;white-space:nowrap}.highway-wrap{position:relative;overflow:hidden;border:1px solid #383944;border-radius:10px;background:#1c1d25}.highway-canvas{display:block;width:100%;height:clamp(165px,35vh,380px);cursor:pointer;touch-action:manipulation}.lane-position{display:flex;justify-content:space-between;padding-top:4px;color:var(--muted);font-size:9px}.roll-canvas{width:100%;height:12px;display:block;margin-top:3px;border:0;border-radius:8px;background:#292a34;touch-action:none}.bottom-controls{display:contents}.session-bar,.lane-panel{grid-column:1/-1}.player-panel{grid-column:span 9}.mic-panel{grid-column:span 3}.player-panel,.mic-panel{position:relative;min-height:65px;display:flex;align-items:center;gap:10px;padding:7px 10px;border:1px solid #3a3b46;border-radius:14px;background:#20212a}.play-button{width:47px;height:47px;border:1px solid #45414f;border-radius:13px;background:#342e3d;font-size:18px}.speed-slider{position:relative;flex:1}.speed-slider input{width:100%;accent-color:#62ae89}.speed-slider output{position:absolute;right:0;top:-25px;padding:4px 8px;border:1px solid #3a3b46;border-radius:15px;background:#2a2b35;font-size:10px}.audio-bars{height:43px;flex:1;display:flex;align-items:end;gap:3px;border-left:1px solid #ddd;padding-left:5px}.audio-bars i{height:calc(20% + (var(--i,1)*1%));width:5%;background:#518dac}.audio-bars i:nth-child(3n){height:55%;background:#c99559}.audio-bars i:nth-child(4n){height:82%;background:#885fc0}.audio-bars i:nth-child(5n){height:95%;background:#c85562}.player-panel>button:not(.play-button){height:42px;padding:0 10px;border:1px solid #393a45;border-radius:9px;background:#282933}.option-active{color:#98dbb2!important}.mic-panel{flex-direction:column;justify-content:center;gap:4px}.mic-panel>button{min-height:43px;display:flex;align-items:center;gap:8px;padding:5px 8px;border:1px solid #48434f;border-radius:11px;background:#302a39}.mic-panel>button span{width:34px;height:34px;display:grid;place-items:center;border-radius:9px;background:#40384b}.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}.toast{position:fixed;z-index:20;bottom:12px;left:50%;transform:translateX(-50%);padding:8px 12px;border:1px solid #555;border-radius:8px;background:#292a34}
@media(orientation:landscape) and (max-height:600px){.practice-app{padding:4px 8px}.app-header{min-height:37px;padding-bottom:3px}.app-mark{width:34px;height:34px}.header-stats span{height:29px}.routine-toggle,.settings-toggle{height:33px}.practice-layout{gap:6px}.lane-panel{padding:5px 7px}.lane-options{min-height:27px}.highway-canvas{height:clamp(120px,38vh,220px)}.player-panel{grid-column:span 8}.mic-panel{grid-column:span 4}.player-panel,.mic-panel{min-height:49px;padding:4px 7px}.play-button{width:37px;height:37px}.audio-bars{height:34px}.player-panel>button:not(.play-button){height:35px}.mic-panel>button{min-height:32px}}
@media(max-width:820px){.practice-app{padding:5px 7px}.app-header{grid-template-columns:auto minmax(60px,1fr) auto;gap:6px}.header-stats{grid-column:1/-1;grid-row:2;overflow:auto}.header-actions{grid-column:3;grid-row:1}.header-stats span{height:27px;font-size:9px}.session-bar{grid-template-columns:1fr}.picker-tools{overflow:auto}.player-panel{grid-column:span 8}.mic-panel{grid-column:span 4}.audio-bars{display:none}}
@media(max-width:820px) and (orientation:landscape){.app-header{grid-template-columns:minmax(70px,1fr) auto auto;grid-template-rows:1fr;min-height:35px}.app-mark{display:none}.header-stats{grid-column:2;grid-row:1;overflow:visible}.header-actions{grid-column:3;grid-row:1}.session-bar{grid-template-columns:minmax(0,1.1fr) minmax(140px,.9fr)}.picker-tools{overflow:visible}.highway-canvas{height:clamp(115px,36vh,205px)}.player-panel{grid-column:span 8}.mic-panel{grid-column:span 4}}
@media(max-width:520px) and (orientation:portrait){.app-header{grid-template-columns:auto minmax(0,1fr) auto}.app-mark{width:31px;height:31px}.routine-toggle{font-size:10px;padding:0 6px}.picker-tools>button[aria-label="Import"],.picker-tools>button[aria-label="Export"]{display:none}.picker-tools select{max-width:86px}.lane-legend{display:none}.highway-canvas{height:clamp(170px,30vh,270px)}.player-panel,.mic-panel{grid-column:1/-1}.player-panel{flex-wrap:wrap}.loop-markers{display:flex;width:100%;justify-content:flex-end}.audio-bars{display:flex}}
.settings-modal{width:min(420px,calc(100vw - 28px));max-height:min(82vh,560px);padding:0;border:1px solid #484954;border-radius:14px;background:#20212a;color:#eee;box-shadow:0 24px 80px #0009}.settings-modal::backdrop{background:#090a10b8;backdrop-filter:blur(3px)}.settings-panel{display:grid;gap:8px;padding:16px}.settings-heading{display:flex;align-items:center;justify-content:space-between;margin-bottom:4px}.settings-heading strong{font-size:16px}.settings-panel button{margin:0;padding:10px 12px;text-align:left}.settings-heading .settings-close{width:34px;height:34px;padding:0;border:0;text-align:center;font-size:22px}.transport-icon{width:36px;height:42px;flex:none;border:1px solid #393a45;border-radius:9px;background:#282933}.speed-presets{display:grid;grid-template-columns:repeat(2,auto);gap:3px}.speed-presets button,.loop-markers button{padding:4px 6px;border:1px solid #393a45;border-radius:7px;background:#292a34;color:#c7c7d0;font-size:9px;white-space:nowrap}.speed-presets button.speed-active{border-color:#589276;color:#a4dfbd}.loop-markers{display:flex;gap:3px}.loop-markers button{font-size:8px}.player-panel{gap:6px}.speed-slider{min-width:65px}@media(max-width:820px) and (orientation:landscape){.speed-presets{display:none}.loop-markers{display:none}.transport-icon{width:30px;height:34px}}@media(max-width:520px) and (orientation:portrait){.transport-icon{width:32px;height:36px}.speed-presets{grid-template-columns:repeat(4,auto)}.loop-markers{display:none}}.practice-app{max-width:3600px;margin:0 auto;padding:clamp(8px,.8vw,24px) clamp(10px,1.2vw,40px)}.practice-layout{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));width:100%;max-width:3200px}.session-bar{grid-column:span 8;min-width:0}.routine-panel{grid-column:span 4;align-self:start;min-width:0}.lane-panel{grid-column:1/-1}.player-panel{grid-column:span 9;min-width:0}.mic-panel{grid-column:span 3;min-width:0}@media(min-width:1920px){.header-stats span{height:clamp(36px,2.2vw,52px);padding-inline:clamp(10px,.7vw,22px);font-size:clamp(12px,.42vw,16px)}.session-bar,.routine-panel,.lane-panel,.player-panel,.mic-panel{border-radius:clamp(10px,.45vw,18px)}.lane-heading h1{font-size:clamp(15px,.6vw,22px)}.lane-options label{font-size:clamp(10px,.4vw,15px)}.lane-options select{font-size:clamp(10px,.4vw,15px);height:clamp(28px,1.5vw,42px)}.highway-canvas{height:clamp(320px,34vh,760px)}.player-panel,.mic-panel{min-height:clamp(72px,4vw,120px)}.play-button{width:clamp(48px,3vw,86px);height:clamp(48px,3vw,86px)}.routine-toggle,.settings-toggle{font-size:clamp(13px,.48vw,18px)}}@media(max-width:1100px){.session-bar,.routine-panel{grid-column:1/-1}.routine-panel{position:fixed;z-index:30;top:76px;right:10px;bottom:10px;width:min(430px,calc(100vw - 20px));overflow:auto;box-shadow:0 16px 60px #000a}.player-panel{grid-column:span 8}.mic-panel{grid-column:span 4}}@media(max-width:820px) and (orientation:landscape){.practice-layout{gap:6px}.session-bar{grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr)}.player-panel{grid-column:span 8}.mic-panel{grid-column:span 4}.highway-canvas{height:clamp(200px,38vh,340px)}}@media(max-width:520px) and (orientation:portrait){.session-bar,.routine-panel,.lane-panel,.player-panel,.mic-panel{grid-column:1/-1}.routine-panel{top:62px}.highway-canvas{height:clamp(190px,34vh,360px)}.picker-tools{flex-wrap:wrap}}.ui-icon{display:inline-block;width:18px;height:18px;flex:none;vertical-align:middle}.header-stats .ui-icon{width:15px;height:15px}.settings-toggle .ui-icon{width:19px;height:19px}.picker-tools>button .ui-icon{width:17px;height:17px}.picker-tools>button[title^="Add four random"]{display:inline-flex;align-items:center;gap:6px}.transport-icon{display:grid;place-items:center;padding:0}.transport-icon .ui-icon{width:20px;height:20px}.play-button{display:grid;place-items:center}.play-button .ui-icon{width:25px;height:25px}.player-panel>button .ui-icon{width:17px;height:17px}.player-panel>button:not(.play-button){display:inline-flex;align-items:center;justify-content:center;gap:6px}.mic-panel>button .mic-symbol{display:grid;place-items:center;flex:none}.mic-symbol .ui-icon{width:20px;height:20px}.ready-indicator{display:inline-flex;align-items:center;gap:6px}.ready-indicator i,.legend-root,.legend-tone{display:inline-block;width:7px;height:7px;border-radius:50%;background:#70bf8b}.lane-legend{display:flex;align-items:center;gap:5px}.legend-tone{margin-left:5px;background:#6096cf}
.session-bar{grid-template-columns:minmax(0,1fr);align-items:stretch;gap:7px}.picker-tools{grid-column:1/-1;width:100%;min-width:0;flex-wrap:nowrap;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:thin}.picker-tools>*{flex:0 0 auto}.picker-tools select{flex:0 1 155px;width:clamp(76px,12vw,155px);min-width:72px;max-width:155px}.queue-overview{grid-column:1/-1;display:grid;grid-template-columns:minmax(0,280px) minmax(0,1fr);align-items:center;gap:8px;min-width:0}.current-exercise,.upcoming-queue{display:flex;align-items:center;gap:6px;min-width:0;min-height:36px;padding:4px 7px;border:1px solid #343640;border-radius:9px;background:#1b1c24}.queue-section-label{flex:none;color:#9294a2;font-size:9px;font-weight:700;letter-spacing:.07em}.current-queue-number{flex:none;color:#b7a2d0;font-size:10px;font-variant-numeric:tabular-nums}.current-exercise strong{min-width:0;overflow:hidden;color:#f1eff5;font-size:clamp(10px,.38vw,14px);text-overflow:ellipsis;white-space:nowrap}.upcoming-queue{overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:thin}.upcoming-queue button{flex:0 0 auto;max-width:min(190px,22vw);min-height:28px;overflow:hidden;padding:5px 8px;border:1px solid #383944;border-radius:8px;background:#292a34;color:#c5c5ce;font-size:clamp(9px,.34vw,12px);text-overflow:ellipsis;white-space:nowrap}.upcoming-queue button:hover,.upcoming-queue button:focus-visible{border-color:#77638d;background:#373541;color:#fff}.queue-empty{overflow:hidden;color:#9b9ca8;font-size:10px;text-overflow:ellipsis;white-space:nowrap}@media(max-width:820px) and (orientation:landscape){.session-bar{grid-template-columns:minmax(0,1fr)}.picker-tools{gap:4px}.queue-overview{grid-template-columns:minmax(0,190px) minmax(0,1fr);gap:5px}.current-exercise,.upcoming-queue{gap:4px;padding:3px 5px}.queue-section-label{font-size:8px}.upcoming-queue button{max-width:clamp(88px,16vw,125px);padding:5px 6px;font-size:9px}}@media(max-width:520px) and (orientation:portrait){.picker-tools{flex-wrap:wrap;overflow-x:visible}.picker-tools select{width:auto;max-width:105px;min-width:66px}.queue-overview{grid-template-columns:minmax(0,1fr)}.current-exercise,.upcoming-queue{width:100%}.upcoming-queue{min-height:38px}}
.session-bar{grid-column:1/-1;width:100vw;max-width:none;margin-left:calc((100% - 100vw)/2)}
.routine-modal{overflow:hidden;width:min(760px,calc(100vw - 28px));max-height:min(82vh,700px);padding:0;border:1px solid #484954;border-radius:14px;background:#20212a;color:#eee;box-shadow:0 24px 80px #0009}.routine-modal::backdrop{background:#090a10b8;backdrop-filter:blur(3px)}.routine-panel{display:grid;gap:8px;max-height:min(82vh,700px);overflow:auto;padding:16px;border:0;border-radius:14px;background:#20212a}.routine-heading{position:sticky;top:-16px;z-index:1;display:flex;align-items:center;gap:8px;padding:4px 0 8px;background:#20212a}.routine-heading strong{margin-right:auto;font-size:18px}.routine-heading button{font-size:18px}
.routine-actions{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;min-width:0}.routine-actions button{min-width:0;margin:0;padding:8px 4px;overflow:hidden;text-align:center;text-overflow:ellipsis;white-space:nowrap;font-size:clamp(10px,1.2vw,14px)}@media(max-width:420px){.routine-actions{gap:4px}.routine-actions button{padding-inline:2px;font-size:10px}}
.routine-heading .routine-close{display:grid;place-items:center;width:38px;height:38px;margin-left:2px;flex:none;transition:background-color 160ms ease,border-color 160ms ease,color 160ms ease,transform 160ms ease,box-shadow 160ms ease}.routine-heading .routine-close:hover,.routine-heading .routine-close:focus-visible{border-color:#ff5368;background:#c9364d;color:#fff;transform:scale(1.08);box-shadow:0 0 14px #d83c5366}@media(prefers-reduced-motion:reduce){.routine-heading .routine-close{transition:none}}
.queue-overview{grid-template-columns:max-content minmax(0,280px) minmax(0,1fr)}.queue-overview .routine-toggle{display:flex;align-items:center;justify-self:start;gap:5px;padding-inline:10px;white-space:nowrap}@media(max-width:820px) and (orientation:landscape){.queue-overview{grid-template-columns:max-content minmax(0,190px) minmax(0,1fr)}}@media(max-width:520px) and (orientation:portrait){.queue-overview{grid-template-columns:max-content minmax(0,1fr) minmax(0,1.5fr);gap:3px}.queue-overview .routine-toggle{height:32px;gap:3px;padding-inline:5px;font-size:10px}.current-exercise,.upcoming-queue{padding-inline:4px}.queue-section-label{font-size:7px}.current-exercise strong{font-size:9px}}
@media(max-width:820px){.app-header{grid-template-columns:auto minmax(0,1fr) auto}}@media(max-width:820px) and (orientation:landscape){.app-header{grid-template-columns:minmax(0,1fr) auto}.header-stats{grid-column:1;grid-row:1}.header-actions{grid-column:2;grid-row:1}}
.routine-empty{margin:8px 2px;color:#9b9ca8;font-size:14px;text-align:center}
:global(html:has(.practice-app)),:global(body:has(.practice-app)){width:100%;height:100%;overflow:hidden}
.practice-app{width:100%;height:100vh;height:100dvh;min-height:0;max-width:none;margin:0;overflow:hidden;display:flex;flex-direction:column;padding:clamp(6px,.65vw,20px) clamp(8px,.9vw,28px)}
.app-header{flex:none}
.practice-layout{flex:1;min-height:0;overflow:hidden;grid-template-rows:auto minmax(0,1fr) auto;}
.session-bar{grid-column:1/-1;width:100%;max-width:100%;margin:0;padding:10px 12px;gap:10px;}
.picker-tools{gap:8px}
.picker-tools select{min-height:36px}
.picker-tools>button{min-height:36px}
.lane-panel{display:grid;grid-template-rows:auto auto minmax(0,1fr) auto clamp(20px,3vh,32px);gap:4px;min-height:0;overflow:hidden;padding:8px 10px 6px}
.lane-heading,.lane-options,.lane-position{min-width:0}
.highway-wrap{min-height:0;height:100%}
.highway-canvas{width:100%;height:100%!important;min-height:0}
.roll-canvas{height:clamp(20px,3vh,32px)!important;min-height:0;margin:0}
.player-panel,.mic-panel{min-height:56px}
@media(max-width:520px) and (orientation:portrait){
  .practice-layout{grid-template-rows:auto minmax(0,1fr) auto auto;gap:5px}
  .session-bar{padding:8px;gap:6px}
  .picker-tools{gap:4px}
  .picker-tools select,.picker-tools>button{min-height:32px}
  .lane-panel{grid-template-rows:auto auto minmax(0,1fr) auto 20px;padding:6px;gap:3px}
  .lane-options{overflow:hidden}
  .highway-canvas{height:100%!important}
  .roll-canvas{height:20px!important}
  .player-panel,.mic-panel{min-height:48px}
}
.timing-readout{min-width:0;padding:3px 8px;border:1px solid transparent;border-radius:999px;font-size:11px;font-weight:750;font-variant-numeric:tabular-nums;transition:background-color 160ms ease,border-color 160ms ease,color 160ms ease}
.timing-perfect{border-color:#4caf7566;background:#12301f;color:#a1e9b5}
.timing-early{border-color:#d99b3266;background:#302511;color:#ffd27c}
.timing-late{border-color:#d8793c66;background:#2c2118;color:#ffb27c}
.timing-miss{border-color:#cf536166;background:#35191d;color:#ff9ca5}
.mic-panel{flex-direction:row;align-items:center;justify-content:center;gap:12px;min-height:96px}
.mic-panel>button.mic-icon-button{display:grid;place-items:center;width:88px;min-width:88px;height:88px;min-height:88px;padding:0}
.mic-panel>button.mic-icon-button .mic-symbol .ui-icon{width:28px;height:28px}
.mic-thermometer{position:relative;display:block;width:34px;height:88px;flex:none}
.mic-thermometer-stem{position:absolute;top:0;left:50%;width:16px;height:68px;overflow:hidden;transform:translateX(-50%);border-radius:9px 9px 4px 4px;background:#30323b}
.mic-thermometer-fill{position:absolute;right:0;bottom:0;left:0;height:0;background:linear-gradient(to top,#e34f5e 0%,#f08230 32%,#f2cd39 60%,#74c850 82%,#39a766 100%);background-repeat:no-repeat;background-position:bottom;background-size:100% 68px;transition:height 100ms ease-out}
.mic-thermometer-ticks{position:absolute;inset:0;background:repeating-linear-gradient(to top,transparent 0 calc(10% - 1px),#181920aa calc(10% - 1px) 10%);pointer-events:none}
.mic-thermometer-bulb{position:absolute;bottom:0;left:50%;width:28px;height:28px;transform:translateX(-50%);border:2px solid #181920;border-radius:50%;background:radial-gradient(circle at 35% 30%,#ff8373,#d92e42 70%);box-shadow:0 2px 5px #0006}
.mic-panel>button.mic-hearing .mic-symbol{animation:mic-sound-pulse 520ms ease-in-out infinite alternate;background:#28563c;color:#b9f4cb}
@media(min-width:1101px){.player-panel{grid-column:span 10}.mic-panel{grid-column:span 2}}
@media(max-width:520px) and (orientation:portrait){.mic-panel{min-height:76px}}
@keyframes mic-sound-pulse{from{transform:scale(.93);box-shadow:0 0 0 0 #4caf7544}to{transform:scale(1.06);box-shadow:0 0 0 5px #4caf7500}}
@media(prefers-reduced-motion:reduce){.timing-readout,.mic-thermometer-fill{transition:none}.mic-panel>button.mic-hearing .mic-symbol{animation:none}}
  .recording .mic-panel { gap:var(--space-1); }
  .recording .mic-panel>button.mic-icon-button { min-width:38px; width:38px; }
@media (orientation:landscape) and (max-height:540px) {
  .practice-app { padding:var(--space-1); }
  .practice-layout { gap:var(--space-1); }
  .app-header { min-height:32px; padding:0; }
  .session-bar { padding:var(--space-1); gap:var(--space-1); }
  .playing .picker-tools { display:none; }
  .picker-tools select,.picker-tools>button { min-height:28px; height:28px; }
  .lane-panel { padding:var(--space-1); gap:0; grid-template-rows:auto minmax(0,1fr) auto 20px; grid-template-columns:minmax(0,1fr) auto; }
  .lane-heading { overflow:hidden; }
  .lane-heading h1 { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .lane-options { max-width:68vw; }
  .highway-wrap,.lane-position,.roll-canvas { grid-column:1/-1; }
  .lane-heading,.lane-options { min-height:22px; }
  .lane-position { padding-top:0; }
  .player-panel,.mic-panel { min-height:46px; padding:var(--space-1); gap:var(--space-1); }
  .mic-panel>button.mic-icon-button { min-height:38px; min-width:38px; height:38px; width:38px; }
  .mic-thermometer { height:38px; }
  .mic-thermometer-stem { height:28px; }
  .mic-thermometer-bulb { width:16px; height:16px; }
  .audio-bars,.lane-legend { display:none; }
  .player-panel { overflow-x:auto; }
  .speed-slider output { position:static; padding:0; border:0; }
  .speed-slider input { width:100%; min-width:0; }
}
.lab {--surface:var(--bg-surface);--muted:var(--text-muted);--border:var(--border-subtle);font-family:var(--font-body)}
.lab:not(.light){background:var(--bg-canvas);color:var(--text-primary)}
.lab:not(.light) :is(.lane-panel,.session-bar,.player-panel,.mic-panel,.settings-modal,.routine-modal){background:var(--bg-surface);border-color:var(--border-subtle)}
.lab :is(button,a,input,select,canvas):focus-visible {outline:2px solid var(--color-primary);outline-offset:-2px}
.lab .lane-options{display:flex;align-items:center;gap:var(--space-2);overflow-x:auto;white-space:nowrap;min-width:0}
.lab .lane-options :is(input,select,button){font:500 var(--text-caption) var(--font-body);color:var(--text-primary);background:var(--bg-elevated);border:1px solid var(--border-subtle);padding:var(--space-1);border-radius:var(--radius-md);min-height:30px}
.lab .lane-options input{width:64px}
.lab .lane-options select{max-width:130px}
.lab .lane-panel{display:flex;flex-direction:column;min-height:0}
.lab .lane-panel>:not(.highway-wrap){flex:none}
.lab .input-readout{display:grid;text-align:center;font:500 var(--text-caption) var(--font-body);color:var(--text-muted)}
.lab .input-readout strong{color:var(--text-primary);font-family:var(--font-mono)}
.lab .mic-panel:has(.input-readout){gap:var(--space-1)}
.lab .mic-panel:has(.input-readout)>button.mic-icon-button{min-width:38px;width:38px}
.lab .live-cue{position:absolute;z-index:2;top:var(--space-2);right:var(--space-2);pointer-events:none;padding:var(--space-1) var(--space-2);background:var(--bg-canvas);color:var(--text-primary);border:1px solid currentColor;border-radius:var(--radius-md);font:600 var(--text-caption) var(--font-body)}
.lab .live-cue[data-tone="match"]{color:var(--feedback-hit)}
.lab .live-cue:is([data-tone="wrong"],[data-tone="miss"]){color:var(--feedback-miss)}
.lab .live-cue:is([data-tone="early"],[data-tone="late"]){color:var(--feedback-active)}
.lab .highway-wrap{position:relative;flex:1;min-height:0;height:auto}
.lab .practice-layout.noSession{grid-template-rows:minmax(0,1fr) auto}
.lab .bottom-controls.noMic{grid-template-columns:minmax(0,1fr)}
.lab .player-panel{overflow-x:auto;min-width:0}
.lab .settings-panel fieldset{display:grid;grid-template-columns:1fr 1fr;gap:var(--space-2);border:1px solid var(--border-subtle);border-radius:var(--radius-md);padding:var(--space-3)}
.lab .settings-panel fieldset label{display:flex;align-items:center;gap:var(--space-2);font-size:var(--text-label)}
.lab :global(#practice-copy){bottom:var(--space-3);left:50%;transform:translateX(-50%);width:max-content;text-align:center;overflow-wrap:anywhere}
.lab :global(#practice-copy),.lab :global(#practice-hint){position:fixed;z-index:1000;pointer-events:none;max-width:min(330px,95vw);padding:var(--space-2) var(--space-3);background:var(--bg-elevated);color:var(--text-primary);border:1px solid var(--color-primary);border-radius:var(--radius-md);font:500 var(--text-caption)/1.4 var(--font-body);box-shadow:var(--shadow-elevated)}
.lab .loop-markers{display:flex;flex:none;width:auto}
.lab .loop-markers button{font-size:var(--text-caption)}
.lab .bottom-controls.noMic .player-panel{grid-column:1/-1}
.lab .settings-panel details button{margin:var(--space-1);font-size:var(--text-label)}
.lab .settings-panel>label{display:flex;align-items:center;justify-content:space-between;gap:var(--space-2)}
.lab .settings-panel select{background:var(--bg-elevated);color:var(--text-primary);border:1px solid var(--border-subtle);padding:var(--space-1)}
.lab .player-panel .play-button{position:sticky;left:0;z-index:1}
.lab .play-button,.lab .segment-active{background:var(--color-primary);color:var(--bg-canvas);border-color:var(--color-primary)}
.lab :is(.app-header,.session-bar,.lane-panel,.player-panel,.mic-panel) :disabled{opacity:.62}
@media (max-height:540px) and (orientation:landscape){
 .lab .session-bar{display:flex;align-items:center;gap:var(--space-1);padding:2px}
 .lab .picker-tools{flex:1;min-width:0}
 .lab .queue-overview{display:flex;width:auto}
 .lab .queue-overview :is(.current-exercise,.upcoming-queue){display:none}
 .lab .lane-panel{display:grid;grid-template-rows:auto minmax(0,1fr) auto 20px;grid-template-columns:minmax(0,1fr) auto}
 .lab .lane-options{max-width:70vw}
 .lab .highway-wrap{grid-row:2}
 .lab .lane-position{grid-row:3}
 .lab .roll-canvas{grid-row:4}
}
</style>

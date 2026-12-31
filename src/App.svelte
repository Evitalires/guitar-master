<script lang="ts">
import { onMount, untrack } from "svelte";
import fretCheckPlaylist from "../tests/visual/fret-check.json";
import listenerGuitar from "../tests/visual/listener-guitar.json";
import p3TransitionMatrix from "../tests/visual/p3-transition-matrix.json";
import {
  PLAYBACK_MODES,
  guitarPerformance,
  playbackMode,
} from "./audio/guitar-performance";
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
import {
  runSessionAudio,
  selectActiveAudioSchedulerMode,
} from "./audio/session-scheduler";
import { ReferenceSynth } from "./audio/synth";
import {
  arrangementExercise,
  chordBed,
  meterLabel,
  rhythmCatalog,
  rhythmExercise,
  styles,
} from "./engine/accompaniment";
import { ELECTIVE_CATALOG, instantiateElective } from "./engine/electives";
import {
  ON_TIME_MS,
  TIMING_WINDOW_BEATS,
  computeNextSpeed,
  computeStars,
  evaluateTimingFeedback,
} from "./engine/grading";
import { type InputRoute, inputRoute, ownsAttack } from "./engine/input-route";
import {
  type IntonationProfile,
  compensatedPitch,
  learnIntonation,
} from "./engine/intonation";
import { ListenerLog } from "./engine/listener-log";
import {
  type PlaylistEntry,
  type PlaylistState,
  appendPlaylistEntries,
  clearPlaylist,
  createPlaylistEntry,
  createPlaylistState,
  getActivePlaylistEntry,
  getActivePlaylistIndex,
  getUpcomingPlaylistEntries,
  isPlaylistEmpty,
  movePlaylistEntry,
  playlistEntryTitle,
  playlistEntryToQueueItem,
  playlistToLegacyQueue,
  queueItemToPlaylistEntry,
  removePlaylistEntry,
  reorderPlaylistEntries,
  replacePlaylistEntries,
  resolvePlaylistAfterHydration,
  selectPlaylistEntry,
} from "./engine/playlist";
import {
  type ActivePlaybackRef,
  EMPTY_ACTIVE_PLAYBACK,
  completionMessageForReason,
  createDetachedPlaybackRef,
  createPlaylistPlaybackRef,
  detachPlaybackAfterClear,
  detachPlaybackAfterRemoval,
  getAdjacentPlaylistEntryIndex,
  getScorablePlaylistEntryId,
  resolvePlaylistEntryPlayable,
  resolveProgressionAfterPass,
  shouldPreservePlaybackOnManualSelection,
  shouldRebuildAfterPlaylistMutation,
  shouldReplaceStageOnBrowse,
} from "./engine/playlist-playback";
import {
  bluesInA,
  expandPreset,
  presetCatalogItem,
} from "./engine/playlist-presets";
import { type RhythmScope, planChordRhythm } from "./engine/playlist-rhythm";
import {
  type LiveCue,
  bassEvidence,
  bassRecheck,
  classifyInput,
  confidentMatch,
  measuredDelay,
  noteEvidence,
  performanceCue,
  pitchCue,
  pitchLabel,
  reliablePitch,
  sustainedRevision,
} from "./engine/practice-input";
import {
  type GridName,
  chordGrids,
  isChordPattern,
  isScalePattern,
} from "./engine/rhythm-presets";
import { rhythmMatches, songFeels, varySong } from "./engine/song-rhythm";
import { createInitialSrsState, updateSrsAfterPass } from "./engine/srs";
import {
  CHORD_TYPES,
  ROOT_NAMES,
  SCALE_FORMULAS,
  buildPassFromQueue,
  makeRandomQueue,
} from "./engine/theory";
import { NOTE_FLOOR, TUNER_FLOOR } from "./engine/tuner";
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
import { arrangeSong, arrangement } from "./renderer/accompaniment";
import { measureBeat, tabBars } from "./renderer/classic-tab";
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
  recordVerdict,
} from "./renderer/highway-primitives";
import { HIGHWAY_SONGS, type HighwaySong } from "./renderer/highway-songs";
import { PracticePlayer, practiceSong } from "./renderer/practice-player";
import { songRhythmChart } from "./renderer/rhythm-chart";
import {
  type SessionSegment,
  composeSessionScore,
  practiceNotesForSegment,
} from "./renderer/session-timeline";
import {
  type SessionLoopMode,
  SessionTransport,
} from "./renderer/session-transport";
import { compileSongLibrary } from "./renderer/song-content";
import {
  type PassHistoryEntry,
  type TimelineRollState,
  renderTimelineRoll,
  seekBeatFromRollX,
} from "./renderer/timeline-roll";
import {
  CURRENT_PLAYLIST_VERSION,
  CURRENT_QUEUE_VERSION,
  type PersistedAppState,
  defaultAppState,
  exportSessionJson,
  loadAllSrsCards,
  loadAppState,
  migratePersistedPlaylist,
  parseImportedPlaylistJson,
  saveAppState,
  saveSrsCard,
} from "./storage/db";
import GuitarTuner from "./ui/GuitarTuner.svelte";
import Button from "./ui/components/Button.svelte";
import Checkbox from "./ui/components/Checkbox.svelte";
import EmptyState from "./ui/components/EmptyState.svelte";
import LoopControl from "./ui/components/LoopControl.svelte";
import MicrophoneInput from "./ui/components/MicrophoneInput.svelte";
import PlaybackActions from "./ui/components/PlaybackActions.svelte";
import PlaylistBar from "./ui/components/PlaylistBar.svelte";
import PlaylistModal from "./ui/components/PlaylistModal.svelte";
import PulseSetting from "./ui/components/PulseSetting.svelte";
import RhythmPicker from "./ui/components/RhythmPicker.svelte";
import SearchInput from "./ui/components/SearchInput.svelte";
import Select from "./ui/components/Select.svelte";
import SettingsGroup from "./ui/components/SettingsGroup.svelte";
import SettingsNav from "./ui/components/SettingsNav.svelte";
import SettingsRow from "./ui/components/SettingsRow.svelte";
import Slider from "./ui/components/Slider.svelte";
import Switch from "./ui/components/Switch.svelte";
import TextField from "./ui/components/TextField.svelte";
import type { CatalogItem } from "./ui/playlist-meta";
import {
  speedPresets as playbackPresets,
  playbackSpeedRange,
  usesUnifiedTab,
} from "./ui/practice";
import {
  type PracticeReport,
  PracticeTrace,
  sessionReport,
} from "./ui/practice-report";
import {
  SETTINGS_CATEGORIES,
  type SettingsCategory,
} from "./ui/settings-categories";

import { builtInSongs } from "./content/built-in-songs";
import {
  COMMON_GROUND,
  COMMON_PATTERNS,
  FRET_CHECK,
  GESTURE_STUDY,
  commonGround,
  exerciseSong,
  songAttacks,
} from "./renderer/highway-songs";
import {
  type LabScenario,
  labPulses,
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
  loopPickup,
  noteDeadline,
  practiceTarget,
  selectedView,
  sessionNotePickup,
  views,
} from "./ui/practice";
import { practiceHints } from "./ui/practice-hints";
import {
  type Group,
  type StudyGoal,
  StudyListener,
  type StudyResult,
  assess,
  calibrationSample,
  chordCapability,
  chordPickup,
  firstChordLead,
  goalTolerance,
  needsStudyListener,
  registerLevels,
  shapeKey,
  songChords,
  studyDisplay,
  studyGoal,
  studyLabel,
  studyProgress,
  sustainedChord,
} from "./ui/study-feedback";
import type { DspAnalysisMessage } from "./workers/capture";

let { lab = false, lesson = {} }: { lab?: boolean; lesson?: Lesson } = $props();
import MelodyEditor from "./ui/MelodyEditor.svelte";
import { type Entry, readLibrary, songsKey } from "./ui/melodies";
let personal = $state.raw<Entry[]>([]);
let libraryLocked = $state(false);
function commitMelody(items: Entry[], pick?: HighwaySong) {
  personal = items;
  selectSong(pick ?? HIGHWAY_SONGS[0]);
}
const contentSongs = compileSongLibrary(
  import.meta.glob<string>("./content/songs/*.json", {
    eager: true,
    query: "?raw",
    import: "default",
  }),
  builtInSongs,
);
const library = $derived(
  lab
    ? [...builtInSongs, ...contentSongs, ...personal.map((e) => e.song)]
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
let playlistState = $state<PlaylistState>(
  defaultAppState().playlist ?? createPlaylistState(),
);
let activePlayback = $state.raw<ActivePlaybackRef>(EMPTY_ACTIVE_PLAYBACK);
const currentEntry = $derived(getActivePlaylistEntry(playlistState));
const currentItem = $derived(
  currentEntry
    ? (playlistEntryToQueueItem(currentEntry) ?? undefined)
    : undefined,
);
let stage = $state<ScaffoldingStage>(3);
let catalogSong = $state.raw<HighwaySong>();
let previewItem = $state.raw<QueueItem>();
let draftPattern = $state<(typeof COMMON_PATTERNS)[number]>("One downstroke");
let pattern = $state<(typeof COMMON_PATTERNS)[number]>("One downstroke");
const song = $derived(
  catalogSong ?? (previewItem ? exerciseSong(previewItem, stage) : undefined),
);
let sessionSegment = $state.raw<SessionSegment>();
let sessionDensitySong = $state.raw<HighwaySong>();
let sessionTimeline = $state.raw<ReturnType<SessionTransport["getTimeline"]>>();
const sessionActive = $derived(lab && activePlayback.source === "playlist");
const sessionScore = $derived(
  sessionTimeline ? composeSessionScore(sessionTimeline) : undefined,
);
// Keep PracticeStage persistently mounted over the unified SessionTimeline
// across all heterogeneous playlist transitions (zero remounts).
const stageScore = $derived(
  (sessionActive ? sessionScore : undefined) ??
    song ??
    (lab && currentItem ? exerciseSong(currentItem, stage) : undefined),
);
const practiceNotes = $derived(
  stageScore
    ? practiceNotesForSegment(
        stageScore,
        sessionActive ? sessionSegment : undefined,
      )
    : [],
);

const studyScore = $derived.by(() => {
  const segment = sessionActive ? sessionSegment : undefined;
  if (playlistChord && segment?.score)
    return { ...segment.score, notes: practiceNotes };
  if (!mixedStudy || !song || !segment) return song;
  return {
    ...song,
    notes: practiceNotes,
    rakes: stageScore?.rakes?.filter(
      (rake) => rake.beat >= segment.startBeat && rake.beat < segment.endBeat,
    ),
  };
});
const practiceTitle = $derived(
  sessionActive ? sessionSegment?.title : stageScore?.title,
);
let preferredView = $state<View>("tab");
let staffTabDepth = $state(true);
const view = $derived(lab ? selectedView(lesson, preferredView) : "lane");
const mixedStudy = $derived(!!song && needsStudyListener(song));
let listener: StudyListener | undefined;
let earlyStudy:
  | { lap: number; onset: number; frames: (() => void)[]; entryId?: string }
  | undefined;
let learning = $state.raw<Group>();
let examples = $state.raw<number[][]>([]);
let learnHint = $state("");
let learnOnset: number | null = null;
let useProfiles = $state(true);
let shapes = $derived(
  mixedStudy && song
    ? songChords(song).filter((g) => chordCapability(g) !== "guided")
    : [],
);
function learnChord(group?: Group) {
  learning = group;
  examples = [];
  learnOnset = null;
  learnHint = "";
}
function collectChord(frame: DspAnalysisMessage) {
  if (
    !learning ||
    !showSettings ||
    measuring ||
    nowMs() <
      Math.max(maskedUntil, guitarMaskedUntil, referenceUntil, reviewUntil) ||
    !tuner ||
    micStatus !== "listening" ||
    !tuner.canLearn() ||
    review ||
    simulating ||
    frame.threshold === null ||
    frame.rms < frame.threshold ||
    frame.rms >= 0.95
  )
    return;
  let peaks = frame.pitches;
  if (frame.attackSample !== null) learnOnset = frame.attackSample;
  else if (frame.strum && frame.strum.onset === learnOnset)
    peaks = frame.strum.pitches;
  else return;
  const sample = calibrationSample(learning, peaks ?? []);
  if (!sample) {
    if (!frame.strumPending)
      learnHint = "Not enough clear tones. Mute and try again.";
    return;
  }
  learnOnset = null;
  examples = [...examples, sample];
  learnHint = "Mute, then strum again.";
  if (examples.length === 3) {
    tuner.storeChord(shapeKey(learning), examples);
    learnChord();
  }
}

const viewOptions = $derived(availableViews(lesson));
const showLaneRange = $derived(
  visible("range") &&
    (!lab ||
      (!sessionActive &&
        !catalogSong &&
        (previewItem ?? currentItem)?.type === "scale")),
);
const showHeadOptions = $derived(
  visible("options") &&
    ((!!stageScore && visible("view")) ||
      visible("tempo") ||
      (view !== "lane" && visible("layers"))),
);
const showLaneOptions = $derived(
  visible("options") && (view === "lane" || showLaneRange),
);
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
  stageScore && !sessionActive ? (lesson.locks?.tempoUnit ?? preferredUnit) : 1,
);
const follow = $derived(lesson.locks?.follow ?? preferredFollow);
const colors = $derived(lesson.locks?.colors ?? preferredColors);
const degreeRoot = $derived(lesson.locks?.degreeRoot ?? preferredRoot);
const fretLabels = $derived(lesson.locks?.fretLabels ?? preferredLabels);
let localTempo = $state<number>();
const tempo = $derived(
  lessonTempo(lesson, localTempo ?? (sessionActive ? 100 : (song?.bpm ?? 100))),
);
let userSpeed = $state(100);
const speed = $derived(lessonSpeed(lesson, userSpeed));
let userClick = $state(true);
const clickEnabled = $derived(lesson.locks?.metronome ?? userClick);
const speedLocked = $derived(
  !enabled("speed") || lesson.locks?.speed !== undefined,
);
function tapAttack() {
  if (simulating || mixedStudy || !enabled("attack")) return;
  if (isPlaying && !waitMode) {
    syncPosition();
    if (!isPlaying || playheadBeat < 0) return;
    if (!stageScore) return;
    const at = nowMs();
    const index = practiceTarget(
      events[0]?.kind === "chord" ? practiceNotes.slice(0, 1) : practiceNotes,
      player.start,
      player.end,
      playheadBeat,
      matchedAt,
      at,
    );
    const event = events[index];
    if (!event) {
      const tap = trace?.attempt(
        at,
        "Tap",
        player.clock.millisecondsPerQuarter(),
      );
      if (tap) tap.decision = "no target";
      return;
    }
    if (Math.abs(event.beat - playheadBeat) > TIMING_WINDOW_BEATS)
      displayHit(index, playheadBeat, true, at, "tap");
    else scoreEvent(index, "tap", playheadBeat, at);
    return;
  }
  const i = nextPending();
  if (i >= 0 && !mixedStudy) scoreEvent(i, "tap");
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
type SessionTab = "queue" | "library";

const synth = new ReferenceSynth();
const mic = new MicController();
let tuner = $state<GuitarTuner>();
let tuningOpen = false;
let startedForTuner = false;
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
const queue = $derived(playlistState.entries);
const selectedIndex = $derived(getActivePlaylistIndex(playlistState));
let queueTouchedBeforeHydration = false;
let appStateHydrated = $state(false);
let sessionTab = $state<SessionTab>("queue");
let scaleType = $state(true);
type BuilderTab = "scale" | "chord" | "song";
let builderChoice = $state<BuilderTab>();
const builderTab = $derived<BuilderTab>(
  builderChoice ?? (catalogSong ? "song" : scaleType ? "scale" : "chord"),
);
let selectedRoot = $state(0);
let selectedScale = $state<ScaleName>("Major (Ionian)");
let selectedQuality = $state<ChordQualityId>("M");
let labelMode = $state<LabelMode>("fret");
let colorMode = $state<ColorMode>("deg");
let isPlaying = $state(false);
// Until the player picks, loop only when nothing is queued after NOW.
let loopChoice = $state<boolean>();
let loopScope = $state<Exclude<SessionLoopMode, "ab">>("session");
const loopEnabled = $derived(loopChoice ?? (sessionActive || !hasNextEntry()));
let waitMode = $state(false);
const playlistChord = $derived(
  sessionActive && sessionSegment?.kind === "chord" && !waitMode,
);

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
let micClipping = $state(false);
let liveNote = $state<number | null>(null);
let resolvedBass: number | undefined;
const studyView = $derived(
  studyDisplay(
    lab && mixedStudy && !simulating ? saved.studyDetail : "detailed",
  ),
);
const goal = $derived(studyGoal(saved.studyGoal));
function setStudyGoal(value: string) {
  if (isPlaying) return;
  saved = { ...saved, studyGoal: studyGoal(value) };
  persist();
}
function setStudyDetail(value: string) {
  saved = { ...saved, studyDetail: studyDisplay(value).detail };
  persist();
}
type StageCue = LiveCue & { brief?: string; chord?: boolean };
let liveCue = $state.raw<StageCue>();
let cueTimeout: ReturnType<typeof setTimeout> | undefined;

function showCue(cue?: StageCue) {
  if (!lab) return;
  if (cue && (trace || studyCapture))
    listenerLog?.feedback({
      cue,
      dispatchedMs: nowMs(),
      feedbackEnabled: visible("feedback"),
    });
  clearTimeout(cueTimeout);
  liveCue = cue;
  if (cue && !cue.chord)
    cueTimeout = setTimeout(() => {
      liveCue = undefined;
    }, 900);
}
let micPitchClarity = $state<number | null>(null);
let showRoutine = $state(false);
let showSettings = $state(false);
let rhythmDialog = $state<HTMLDialogElement>();
let rhythmOpen = $state(false);
let rhythmAnchor: HTMLButtonElement;
let previewTempo = $state(80);
function positionRhythm() {
  if (!rhythmDialog?.open || !rhythmAnchor) return;
  const rect = rhythmAnchor.getBoundingClientRect();
  const center = rect.left + rect.width / 2;
  const width = rhythmDialog.offsetWidth;
  const left = Math.max(
    8,
    Math.min(center - width / 2, window.innerWidth - width - 8),
  );
  const top = Math.max(8, rect.bottom + 14);
  rhythmDialog.style.left = `${left}px`;
  rhythmDialog.style.top = `${top}px`;
  rhythmDialog.style.maxHeight = `${Math.max(0, window.innerHeight - top - 10)}px`;
  rhythmDialog.style.setProperty(
    "--tip",
    `${Math.min(width - 20, Math.max(20, center - left))}px`,
  );
}
$effect(() => {
  if (!rhythmOpen) return;
  const observer = new ResizeObserver(positionRhythm);
  observer.observe(rhythmAnchor);
  window.addEventListener("resize", positionRhythm);
  document.addEventListener("scroll", positionRhythm, true);
  return () => {
    observer.disconnect();
    window.removeEventListener("resize", positionRhythm);
    document.removeEventListener("scroll", positionRhythm, true);
  };
});
function setSongRhythm(source: HighwaySong, v: string) {
  libraryRhythms[source.id] = v;
  if (source.id !== lastSong.id) return;
  draftPattern = COMMON_PATTERNS.find((p) => p === v) ?? "One downstroke";
  if (
    shouldReplaceStageOnBrowse(lab, isPlaying, playlistState.entries.length > 0)
  )
    selectMaterial(previewArrangement(source, v));
}
let playlistFile = $state<HTMLInputElement>();
let settingsDialog = $state<HTMLDialogElement>();
let playlistModal = $state<PlaylistModal>();
let searchText = $state("");
let notice = $state("");
let highwayCanvas = $state<HTMLCanvasElement>();
let rollCanvas = $state<HTMLCanvasElement>();
let importInput = $state<HTMLInputElement>();

let selectedSettingsCategory = $state<SettingsCategory | null>(null);
let settingsCategory = $derived<SettingsCategory>(
  selectedSettingsCategory ?? (lab ? "practice" : "appearance"),
);
let settingsReturnFocus: HTMLElement | null = null;
let settingsContentEl = $state<HTMLElement>();
let compactSettingsNav = $state(false);

$effect(() => {
  const media = window.matchMedia("(max-width: 720px)");
  const update = () => {
    compactSettingsNav = media.matches;
  };
  update();
  media.addEventListener("change", update);
  return () => media.removeEventListener("change", update);
});

function openRoutine(): void {
  showRoutine = true;
  playlistModal?.open();
}

function closeRoutine(): void {
  playlistModal?.close();
  showRoutine = false;
}

function openSettings(): void {
  if (!settingsDialog?.open) {
    settingsReturnFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
  }
  showSettings = true;
  if (!settingsDialog?.open) settingsDialog?.showModal();
}

function restoreSettingsFocus(): void {
  const target = settingsReturnFocus;
  settingsReturnFocus = null;
  if (target?.isConnected) target.focus();
}

function closeSettings(): void {
  if (settingsDialog?.open) settingsDialog.close();
  showSettings = false;
  restoreSettingsFocus();
}

function handleSettingsClose(): void {
  cancelMeasurement();
  learnChord();
  showSettings = false;
  restoreSettingsFocus();
}

function selectSettingsCategory(id: string): void {
  if (id === settingsCategory) return;
  if (!SETTINGS_CATEGORIES.some((item) => item.id === id)) return;
  selectedSettingsCategory = id as SettingsCategory;
  if (settingsContentEl) settingsContentEl.scrollTop = 0;
}

let playheadBeat = 0;
let lastSong = $state.raw(HIGHWAY_SONGS[0]);
let countIn = $state(true);
let guitarSound = $state(false);
let drums = $state(false);
let gap = $state(false);
let delayText = $state("");
let measuring = $state(false);
let delayResult = $state("");
let measurementId = 0;
function cancelMeasurement() {
  measurementId++;
  measuring = false;
  mic.cancelMeasurement();
}
async function measureLatency() {
  if (
    !audio ||
    isPlaying ||
    micStatus !== "listening" ||
    measuring ||
    recording === "recording"
  )
    return;
  stopReview();
  stopReference();
  const token = ++measurementId;
  measuring = true;
  delayResult = "";
  const value = await mic.measureDelay(audio);
  if (token !== measurementId) return;
  measuring = false;
  if (value === null) {
    delayResult =
      "No consistent signal. Check speakers and mic. Previous value unchanged.";
    return;
  }
  delayText = String(value);
  delayResult = `Measured ${value} ms. Recheck if you change audio devices.`;
}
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
let loopsPassed = $state(0);
let loopProgress = $state(0);
const loopPaused = $derived(
  loopEnabled && !isPlaying && loopProgress > 0 && loopProgress < 1,
);
function syncLoopProgress(now = nowMs()): void {
  if (!loopEnabled) {
    loopProgress = 0;
    return;
  }
  const clock =
    sessionActive && sessionTransport ? sessionTransport.clock : player?.clock;
  if (!clock) {
    loopProgress = 0;
    return;
  }
  const value = clock.progressAt(now);
  loopProgress = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
}
let freshStart = true;
let lastAttack = -1;
let pendingPickup:
  | { lap: number; apply: () => void; entryId?: string }
  | undefined;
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
let stopSessionAudio: (() => void) | undefined;
let sessionTransport: SessionTransport | undefined;

function ensureSessionTransport(): SessionTransport {
  if (!sessionTransport) {
    sessionTransport = new SessionTransport({
      playlist: playlistState,
      bpm: tempo,
      speed: speed / 100,
      loopMode: "session",
      loopEnabled,
      compileOptions: {
        stage,
        resolveSong: (id, strum) => {
          if (
            id === COMMON_GROUND.id &&
            COMMON_PATTERNS.includes(strum as (typeof COMMON_PATTERNS)[number])
          )
            return commonGround(strum as (typeof COMMON_PATTERNS)[number]);
          return library.find((item) => item.id === id);
        },
      },
      nowMs: nowMs(),
    });
  }
  return sessionTransport;
}

function syncSessionTransportPlaylist(): void {
  if (!lab || !sessionTransport) return;
  const now = nowMs();
  const timeline = sessionTransport.applyPlaylist(playlistState, now);
  syncLoopProgress(now);
  if (sessionTransport.getState().detachedSegment) {
    scheduleCues(now);
    return;
  }
  sessionTimeline = timeline;
  if (!sessionActive) return;
  totalBeats = timeline.totalBeats;
  const active = timeline.segments.find(
    (segment) =>
      segment.entryId === activePlayback.entryId && segment.status === "ready",
  );
  if (
    active &&
    sessionSegment &&
    active.startBeat !== sessionSegment.startBeat
  ) {
    const offset = active.startBeat - sessionSegment.startBeat;
    events = events.map((event) => ({ ...event, beat: event.beat + offset }));
    playheadBeat += offset;
    sessionSegment = active;
  }
  scheduleCues(now);
}
const backing = new LabBacking();
const guitarLibrary = new InstrumentLibrary();
const guitarInstrumentKey = "guitar-master.playback-instrument";
const guitarModeKey = "guitar-master.playback-mode";
let guitarMode = $state(playbackMode(null));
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
    localStorage.setItem(guitarModeKey, guitarMode);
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
  if (audio && guitarSound) void prepareGuitar(audio);
}

function guitarGain(context: AudioContext) {
  if (!guitarOutput || guitarOutput.context !== context) {
    guitarOutput?.disconnect();
    guitarOutput = context.createGain();
    guitarOutput.gain.value = guitarVolume / 100;
    // A memoryless soft knee protects dense chords without delaying the clock.
    const limiter = context.createWaveShaper();
    limiter.curve = Float32Array.from({ length: 2049 }, (_, index) => {
      const x = index / 1024 - 1;
      const excess = Math.abs(x) - 0.72;
      return excess <= 0
        ? x
        : Math.sign(x) * (0.72 + 0.24 * Math.tanh(excess / 0.24));
    });
    guitarOutput.connect(limiter).connect(context.destination);
  }
  return guitarOutput;
}

function setGuitarMode(value: string) {
  const next = playbackMode(value);
  if (next === guitarMode) return;
  guitarMode = next;
  saveGuitarPreferences();
  if (isPlaying) {
    stopSessionAudio?.();
    stopSessionAudio = undefined;
    scheduleCues();
  }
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
  if (audio && guitarSound) {
    await prepareGuitar(audio);
    if (disposed || !guitarSound || !isPlaying) return;
  }
  scheduleCues();
}
const nowMs = () => (audio ? audio.currentTime * 1000 : performance.now());
let trace: PracticeTrace | undefined;
let listenerLog: ListenerLog | undefined;
function recordTargets(origin: number, fromBeat = player.start) {
  if (!listenerLog || !practiceTitle) return;
  const seg = sessionActive ? sessionSegment : undefined;
  listenerLog.begin(
    {
      entryId: seg?.entryId ?? null,
      inputRoute: appliedRoute,
      segmentId: seg?.segmentId ?? null,
      traversal: player.clock.getTraversal(),
      lap,
      title: practiceTitle,
      start: Math.max(fromBeat, player.start, seg?.startBeat ?? player.start),
      end: Math.min(player.end, seg?.endBeat ?? player.end),
      fromMs: origin,
      rate: audio?.sampleRate ?? null,
      targets: [
        ...practiceNotes.map(({ id, beat, string, fret, midi, chord }, i) => ({
          id,
          beat,
          string,
          fret,
          midi,
          chord,
          practiceIndex: events[0]?.kind === "chord" ? 0 : i,
          eventId: seg?.events[events[0]?.kind === "chord" ? 0 : i]?.id ?? id,
        })),
        ...(mixedStudy ? (studyScore?.rakes ?? []) : []).map(
          ({ id, beat }) => ({
            id,
            eventId: id,
            beat,
            muted: true,
            string: null,
            fret: null,
            midi: null,
          }),
        ),
      ].sort((a, b) => a.beat - b.beat),
    },
    studyCapture && studyLog ? studyLog : completedLoops.length,
  );
}
function beginDiagnostic(origin: number, fromBeat = player.start) {
  if (mixedStudy && song) {
    studyStart = Math.max(playheadBeat, player.start);
    studyLog = {
      song: song.id,
      title: song.title,
      pattern: song.id === COMMON_GROUND.id ? pattern : undefined,
      startBpm: tempo,
      startSpeed: speed,
      changes: [
        { lap, beat: playheadBeat, bpm: tempo, speed, unit: tempoUnit },
      ],
      lastLap: lap,
      observations: [],
    };
    studyLoop = lap;
    loopNumber = lap + 1;
    studyCapture = true;
  } else {
    studyLog = undefined;
    beginLoop(origin, fromBeat);
    tracing = true;
  }
  recordTargets(origin, fromBeat);
}
function diagnosticExport() {
  return {
    listener: {
      version: 1,
      segments: listenerLog?.export(session?.loops ?? []),
    },
  };
}
let completedLoops: PracticeReport[] = [];
let pausedTrace: PracticeTrace | undefined;
let session = $state.raw<ReturnType<typeof sessionReport>>();
let selectedLoop = $state(0);
const report = $derived(session?.loops[selectedLoop]);
let intonation = $state.raw<IntonationProfile>();
let calibrationSession = $state(false);
const availableIntonation = $derived(
  session && calibrationSession
    ? learnIntonation(session.loops, FRET_CHECK.title)
    : undefined,
);
let loopNumber = $state(0);
function beginLoop(origin: number, fromBeat = player.start) {
  if (!practiceTitle) return;
  loopNumber = completedLoops.length + 1;
  trace = new PracticeTrace(
    {
      song: practiceTitle,
      intonationAssisted: !!intonation && monitorLabel === "Pitch only",
      view,
      lap,
      start:
        sessionActive && sessionSegment
          ? Math.max(fromBeat, player.start, sessionSegment.startBeat)
          : player.start,
      end:
        sessionActive && sessionSegment
          ? Math.min(player.end, sessionSegment.endBeat)
          : player.end,
      mode: monitorLabel,
      mic: micStatus,
      delayMs: measuredDelay(delayText),
      click: clickEnabled,
      drums,
      guitar: guitarSound,
      rate: audio?.sampleRate ?? null,
      quarterMs: player.clock.millisecondsPerQuarter(),
      feedback: visible("feedback"),
    },
    practiceNotes
      .slice(0, events.length)
      .map(({ id, beat, midi, fret }, index) => {
        const event = events[index];
        return {
          id,
          beat,
          midi,
          label: event?.kind === "chord" ? event.name : undefined,
          fret: event?.kind === "note" ? fret : undefined,
          expectedString: event?.kind === "note" ? event.row + 1 : undefined,
        };
      }),
    origin,
  );
}
let tracing = $state(false);
let requestedFloor = NOTE_FLOOR;
let floorString: number | null = null;
let calibratedFloor = false;
function stageNow() {
  const now = nowMs();
  if (trace || studyCapture) listenerLog?.stage(now);
  if (trace) trace.stage(now, player.at(now).beat);
  return now;
}
function finishTrace(reason: PracticeReport["reason"], now = nowMs()) {
  if (!trace) return;
  if (reason === "paused") {
    pausedTrace = trace;
    trace.inputStatus(now, "paused", mic.getThreshold());
  }
  const last = trace.finish(reason, now);
  session = sessionReport([...completedLoops, last]);
  selectedLoop = session.loops.length - 1;
  trace = undefined;
  tracing = false;
}
function clearReport() {
  listenerLog = undefined;
  studyLog = undefined;
  studyCapture = false;
  resumeStudy = false;
  pausedTrace = undefined;
  completedLoops = [];
  session = undefined;
}
function nextTrace(origin: number) {
  if (!trace) return;
  completedLoops.push(trace.finish("completed", origin));
  beginLoop(origin);
  recordTargets(origin);
}
function startTrace() {
  if (
    isPlaying ||
    !practiceTitle ||
    simulating ||
    !enabled("diagnostics") ||
    !enabled("transport")
  )
    return;
  calibrationSession = micStatus === "listening";
  closeSettings();
  if (sessionActive && sessionSegment && sessionTransport) {
    sessionTransport.seekToEntry(sessionSegment.entryId, nowMs());
    freshStart = true;
    playheadBeat = currentBeatUi = sessionSegment.startBeat;
    clearResults();
  } else resetPass();
  void togglePlayback(true);
}
function downloadTrace() {
  if (!session) return;
  const url = URL.createObjectURL(
    new Blob([JSON.stringify({ ...session, ...diagnosticExport() })], {
      type: "application/json",
    }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "guitar-master-practice-report.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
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

const upcomingItems = $derived(getUpcomingPlaylistEntries(playlistState, 5));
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
// Material chosen outside the playlist still shows as NOW.
const barNow = $derived(
  activePlayback.source === "playlist"
    ? null
    : catalogSong
      ? { category: "song" as const, title: catalogSong.title }
      : previewItem
        ? { category: previewItem.type, title: itemTitle(previewItem) }
        : null,
);

const entryTitle = (entry: PlaylistEntry): string => playlistEntryTitle(entry);
const ELECTIVE_KINDS = {
  Genres: "genre",
  Techniques: "technique",
  "Ear Training": "ear",
} as const;
const chordWarmup = {
  id: "chord-quality-test",
  category: "warmup",
  title: "Chord Quality Test",
  meta: "Every chord type on the root selected in the picker",
} as const;
const chordRootWarmups = Object.values(CHORD_TYPES).map(({ id, name }) => ({
  id: `chord-roots-${id}`,
  category: "warmup" as const,
  quality: id,
  title: `${name} Chords`,
  meta: "All 12 roots, chromatically from C to B",
}));
const p3Warmup = {
  id: "p3-transition-warmup",
  category: "warmup",
  title: "P3 Playlist Test",
  meta: "10 entries covering all nine scale, chord, and song transitions",
} as const;
const p3WarmupPlaylist = parseImportedPlaylistJson(
  JSON.stringify(p3TransitionMatrix),
);
const guitarWarmup = {
  id: "listener-guitar",
  category: "warmup",
  title: "Guitar Validation",
  meta: "9 entries covering all six strings, upper frets, chords and simultaneous notes",
} as const;
const guitarPlaylist = parseImportedPlaylistJson(
  JSON.stringify(listenerGuitar),
);
const fretWarmup = {
  id: "fret-check",
  category: "warmup",
  title: "Fret & Chord Check",
  meta: "42 notes from low E to high E, then C, Em, G, G5, Am7 and Dm7 · 60 BPM at 1×",
} as const;
const warmupPlaylists = new Map<string, typeof guitarPlaylist>([
  [fretWarmup.id, parseImportedPlaylistJson(JSON.stringify(fretCheckPlaylist))],
  [guitarWarmup.id, guitarPlaylist],
  [p3Warmup.id, p3WarmupPlaylist],
] as const);
// `library` also holds the player's own songs.
const libraryCatalog: readonly CatalogItem[] = $derived([
  presetCatalogItem(bluesInA),
  fretWarmup,
  guitarWarmup,
  p3Warmup,
  chordWarmup,
  ...chordRootWarmups,
  ...rhythmCatalog,
  ...library.map((entry) => ({
    id: `song:${entry.id}`,
    category: "song" as const,
    title: entry.title,
    meta: `${entry.bpm} BPM`,
  })),
  ...ROOT_NAMES.flatMap((name, root) =>
    Object.keys(SCALE_FORMULAS).map((scale) => ({
      id: `scale:${root}:${scale}`,
      category: "scale" as const,
      title: `${name} ${scale}`,
      meta: SCALE_FORMULAS[scale as ScaleName],
    })),
  ),
  ...ROOT_NAMES.flatMap((name, root) =>
    Object.entries(CHORD_TYPES).map(([quality, chord]) => ({
      id: `chord:${root}:${quality}`,
      category: "chord" as const,
      title: `${name} ${chord.name}`,
      meta: `${name}${chord.suffix}`,
    })),
  ),
  ...ELECTIVE_CATALOG.map((entry) => ({
    id: entry.id,
    category: ELECTIVE_KINDS[entry.category],
    title: entry.title,
    meta: entry.description,
  })),
]);

const rhythmOptions = Object.keys(chordGrids) as GridName[];
let scaleDraft = $state<GridName | "">("");
let chordDraft = $state<GridName | "">("");
function changeBuilderRhythm(value: string) {
  if (builderTab === "song") return setSongRhythm(lastSong, value);
  if (builderTab === "scale") scaleDraft = isScalePattern(value) ? value : "";
  else chordDraft = isChordPattern(value) ? value : "";
  previewExercise();
}
let rhythmSelection = $state<string[]>([]);
let scope = $state("current");
let rhythmChoice = $state("");
let rhythmSearch = $state("");
const allRhythms = [...rhythmOptions, ...songFeels];
const filteredRhythms = $derived(
  allRhythms.filter((name) => rhythmMatches(name, rhythmSearch)),
);
const grooveChoices = styles.map((s) => ({
  value: `groove:${s.id}` as const,
  label: `${s.genre} · ${s.name} ${s.variation} · ${meterLabel(s)}`,
}));
const matchingGrooves = $derived(
  grooveChoices.filter((o) =>
    o.label.toLowerCase().includes(rhythmSearch.trim().toLowerCase()),
  ),
);
const rhythmPlan = $derived.by(() => {
  const target: RhythmScope =
    scope === "selected"
      ? new Set(rhythmSelection)
      : scope === "all" || scope === "remaining"
        ? scope
        : "current";
  const pattern =
    allRhythms.find((name) => name === rhythmChoice) ??
    grooveChoices.find((o) => o.value === rhythmChoice)?.value ??
    null;
  return planChordRhythm(playlistState, target, pattern, library);
});
const previewChange = $derived.by(() => {
  const entry = rhythmPlan.state.entries.find(
    (e, i) => e !== playlistState.entries[i],
  );
  if (!entry) return;
  const a = entry.artifact;
  if (a.category !== "song") {
    const item = playlistEntryToQueueItem(entry);
    return item ? exerciseSong(item, stage) : undefined;
  }
  const generated = arrangement(a.songId, a.pattern);
  if (generated) return generated;
  const source = library.find((s) => s.id === a.songId);
  if (!source) return;
  return previewArrangement(source, a.pattern ?? "");
});
function previewArrangement(source: HighwaySong, selected: string) {
  const common =
    source.id === COMMON_GROUND.id
      ? COMMON_PATTERNS.find((p) => p === selected)
      : undefined;
  return common
    ? commonGround(common)
    : varySong(arrangeSong(source, selected), selected);
}
const rhythmActiveChange = $derived(
  playlistState.entries.some(
    (e, i) => e.id === playingEntryId() && e !== rhythmPlan.state.entries[i],
  ),
);
function applyRhythm() {
  if (!rhythmPlan.changed || (rhythmActiveChange && isPlaying)) return;
  const reload = rhythmActiveChange;
  const next = rhythmPlan.state;
  if (!appStateHydrated) queueTouchedBeforeHydration = true;
  playlistState = next;
  syncSessionTransportPlaylist();
  if (reload) {
    const entry = next.entries.find((e) => e.id === playingEntryId());
    if (entry) loadPlaylistEntry(entry);
  }
  persist();
}
function metaFor(entry: PlaylistEntry): string {
  const { artifact } = entry;
  if (artifact.category === "song" && artifact.songId.startsWith("rhythm-")) {
    const choice = grooveChoices.find(
      (g) =>
        g.value ===
        `groove:${artifact.pattern ?? artifact.songId.split("--")[1]}`,
    );
    if (choice) return choice.label;
  }
  if (
    (artifact.category === "chord" ||
      artifact.category === "scale" ||
      artifact.category === "song") &&
    artifact.pattern
  )
    return (
      grooveChoices.find((o) => o.value === artifact.pattern)?.label ??
      artifact.pattern
    );
  const id =
    artifact.category === "song"
      ? `song:${artifact.songId}`
      : artifact.category === "scale"
        ? `scale:${artifact.root}:${artifact.scale}`
        : artifact.category === "chord"
          ? `chord:${artifact.root}:${artifact.quality}`
          : artifact.drillId;
  return (
    artifact.subtitle ??
    libraryCatalog.find((item) => item.id === id)?.meta ??
    ""
  );
}

function addArrangement(key: string, pattern: string, title: string) {
  const item = arrangementExercise(key, pattern, title);
  if (!item) return;
  const entry = createPlaylistEntry(item);
  if (!appStateHydrated) queueTouchedBeforeHydration = true;
  playlistState = appendPlaylistEntries(playlistState, [entry]);
  syncSessionTransportPlaylist();
  persist();
  rejoinPlaylist();
  setFeedbackMessage(`${title} added to your queue`);
}
let libraryRhythms = $state<Record<string, string>>({});
const selectedRhythm = $derived(
  builderTab === "scale"
    ? scaleDraft
    : builderTab === "chord"
      ? chordDraft
      : (libraryRhythms[lastSong.id] ??
        (lastSong.id === COMMON_GROUND.id ? draftPattern : "")),
);
const rhythmLabel = $derived(
  grooveChoices.find((o) => o.value === selectedRhythm)?.label ||
    selectedRhythm ||
    "Original rhythm",
);
function addFromLibrary(id: string): void {
  const [kind, first, second] = id.split(":");
  const item = libraryCatalog.find((entry) => entry.id === id);
  if (!item) return;
  if (item.category === "warmup") {
    const routine = chordRootWarmups.find((entry) => entry.id === id);
    let additions: PlaylistEntry[];
    if (id === bluesInA.id) {
      additions = expandPreset(bluesInA);
    } else if (routine) {
      additions = ROOT_NAMES.map((_, root) =>
        createPlaylistEntry({
          category: "chord",
          root,
          quality: routine.quality,
        }),
      );
    } else if (id === chordWarmup.id) {
      additions = qualities.map((quality) =>
        createPlaylistEntry({ category: "chord", root: selectedRoot, quality }),
      );
    } else {
      const playlist = warmupPlaylists.get(id);
      if (!playlist) return;
      additions = playlist.entries.map(({ artifact }) =>
        createPlaylistEntry(artifact),
      );
    }
    if (!appStateHydrated) queueTouchedBeforeHydration = true;
    playlistState = appendPlaylistEntries(playlistState, additions);
    syncSessionTransportPlaylist();
    persist();
    rejoinPlaylist();
    sessionTab = "queue";
    setFeedbackMessage(`${item.title} added to your queue`);
    return;
  }
  const rhythm = rhythmExercise(id);
  if (!rhythm && kind !== "song" && kind !== "scale" && kind !== "chord") {
    addElective(id);
    sessionTab = "library";
    return;
  }
  const contentSong =
    kind === "song"
      ? contentSongs.find((song) => song.id === first)
      : undefined;
  const entry = createPlaylistEntry(
    rhythm ??
      (kind === "song"
        ? {
            category: "song",
            songId: first ?? "",
            title: item.title,
            ...(contentSong ? { config: { bpm: contentSong.bpm } } : {}),
            ...(first && Object.hasOwn(libraryRhythms, first)
              ? libraryRhythms[first]
                ? { pattern: libraryRhythms[first] }
                : {}
              : first === COMMON_GROUND.id
                ? { pattern: draftPattern }
                : {}),
          }
        : kind === "scale"
          ? {
              category: "scale",
              root: Number(first),
              scale: second as ScaleName,
            }
          : {
              category: "chord",
              root: Number(first),
              quality: second as ChordQualityId,
            }),
  );
  if (!appStateHydrated) queueTouchedBeforeHydration = true;
  playlistState = appendPlaylistEntries(playlistState, [entry]);
  syncSessionTransportPlaylist();
  persist();
  rejoinPlaylist();
  setFeedbackMessage(`${item.title} added to your queue`);
}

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
function displayHit(
  index: number,
  beat: number,
  timed: boolean,
  at: number,
  source: "mic" | "tap" = "mic",
) {
  const event = events[index];
  if (!event || matchedAt.has(index)) return;
  if (trace && source === "tap") {
    const tap = trace.attempt(at, "Tap", player.clock.millisecondsPerQuarter());
    tap.target = index;
    tap.attackBeat = beat;
    tap.offsetMs = Math.round((beat - event.beat) * tap.quarterMs);
    tap.decision = "outside window";
  }
  markNote(index, "hit", at, {
    source,
    timed,
    scored: false,
    offset: (beat - event.beat) * player.clock.millisecondsPerQuarter(),
  });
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
  hit?: Parameters<PracticeTrace["mark"]>[3],
) {
  if (!lab || !stageScore || mixedStudy || simulating) return;
  if (state === "ghost" && micStatus === "listening") {
    // An elapsed window is diagnostic evidence, not a wrong performance.
    return;
  }
  const id =
    events[index]?.kind === "chord"
      ? practiceNotes.at(-1)?.id
      : practiceNotes[index]?.id;
  if (id) {
    if (state === "hit") matchedAt.set(index, at);
    const before = highwayMarks;
    highwayMarks = recordHighwayMark(
      highwayMarks,
      lap,
      id,
      state,
      performance.now(),
      hit?.source === "tap"
        ? labelForCue(
            performanceCue("match", hit.timed && isPlaying ? hit.offset : null),
          )
        : undefined,
    );
    // An assisted mark can precede confirmation by the sustained chord.
    if (highwayMarks !== before || hit) trace?.mark(index, state, nowMs(), hit);
    if (
      highwayMarks !== before &&
      state !== "hit" &&
      micStatus !== "listening"
    ) {
      showBadge(highwayBadge("miss"));
      setFeedbackMessage("Missed", "miss");
    }
  }
}

let appliedRoute: InputRoute = "note";
function syncInputRoute() {
  appliedRoute = inputRoute(
    tuningOpen,
    mixedStudy,
    playlistChord,
    events[0]?.kind === "chord",
  );
  mic.setPolyphonic(appliedRoute === "chord");
  mic.setStudy(appliedRoute === "study");
  return appliedRoute;
}

let resultsEntryId: string | null = null;
function clearResults(newLap = false) {
  resultsEntryId = activePlayback.entryId;
  resolvedBass = undefined;
  pendingBass = undefined;
  listener =
    (mixedStudy || playlistChord) && studyScore
      ? new StudyListener(studyScore)
      : undefined;
  studyFeedbackUntil = undefined;
  if (newLap && listener) setFeedbackMessage("Listening for the next stroke");
  if (!newLap) {
    resumeStudy = false;
    earlyStudy = undefined;
    pendingPickup = undefined;
    finishTrace("reset");
    pausedTrace = undefined;
    completedLoops = [];
  }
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
  const transport = sessionActive ? ensureSessionTransport() : undefined;
  player = new PracticePlayer({
    song: stageScore,
    total: transport?.getTimeline().totalBeats ?? totalBeats,
    loop: transport ? true : loopEnabled,
    a: transport ? null : loopStartBeat,
    b: transport ? null : loopEndBeat,
    countIn: lead && countIn && !waitMode,
    speed,
    from,
    sessionClock: transport?.clock,
  });
  if (lab) {
    if (!transport && (tempoUnit !== 1 || tempo !== (song?.bpm ?? 100)))
      player.clock.configure(
        player.end - player.start,
        tempo,
        nowMs(),
        tempoUnit,
      );
    projected = player;
  }
  lap = 0;
  loopsPassed = 0;
  freshStart = from === 0 && !lead;
  playheadBeat = player.at(nowMs()).beat;
  ghostCursor = 0;
  while (
    ghostCursor < events.length &&
    (events[ghostCursor]?.beat ?? Number.POSITIVE_INFINITY) < playheadBeat
  )
    ghostCursor++;
  currentBeatUi = Math.max(0, playheadBeat);
  syncLoopProgress();
}

function rebuildPass(changeSource?: () => void): void {
  // Finalize any open diagnostic window against the previous score.
  pausePlayback();
  changeSource?.();
  if (!song) {
    scenario = "off";
    localTempo = undefined;
  }
  const activeQueueItems = (() => {
    if (activePlayback.source !== "playlist" || !activePlayback.entryId) {
      return [];
    }
    const playable = resolvePlaylistEntryPlayable({
      id: activePlayback.entryId,
      artifact: activePlayback.artifact ?? {
        category: "scale",
        root: 0,
        scale: "Major (Ionian)",
      },
    });
    return playable.kind === "queue" ? playable.items : [];
  })();
  const pass = song
    ? { events: practiceSong(song), totalBeats: song.loopBeats }
    : buildPassFromQueue(activeQueueItems, stage);
  events = pass.events;
  totalBeats = pass.totalBeats;
  syncInputRoute();
  rollState.cameraX = null;
  history = [];
  loopStartBeat = loopEndBeat = null;
  clearResults();
  configurePlayer();
}

function loadPlaylistEntry(entry: PlaylistEntry): boolean {
  if (lab) {
    const transport = ensureSessionTransport();
    const now = nowMs();
    if (!transport.seekToEntry(entry.id, now)) {
      setFeedbackMessage(`${playlistEntryTitle(entry)} is unavailable`);
      return false;
    }
    const segment = transport.sample(now).activeSegment;
    if (!segment) return false;
    if (!sessionActive) {
      pausePlayback();
      localTempo =
        segment.score?.id === FRET_CHECK.id
          ? FRET_CHECK.bpm
          : (entry.artifact.config?.bpm ??
            (segment.kind === "song"
              ? (segment.sourceTempo ?? undefined)
              : undefined));
      waitMode = false;
    } else pendingPlay++;
    sessionTimeline = transport.getTimeline();
    activateManualSegment(segment, entry, now, segment.startBeat);
    transport.setTempo(tempo, now);
    transport.setSpeed(speed / 100, now);
    transport.setLoopEnabled(loopEnabled, now);
    if (player?.clock !== transport.clock) configurePlayer();
    freshStart = !isPlaying && segment.startBeat === 0;
    syncPosition(now);
    syncLoopProgress(now);
    scheduleCues(now);
    return true;
  }
  const playable = resolvePlaylistEntryPlayable(entry);
  if (playable.kind === "missing") {
    setFeedbackMessage(playable.reason);
    return false;
  }
  if (playable.kind === "song") {
    const found =
      arrangement(playable.songId, playable.pattern) ??
      library.find((item) => item.id === playable.songId);
    if (!found) {
      setFeedbackMessage(`${playlistEntryTitle(entry)} is unavailable`);
      return false;
    }
    const nextSong =
      found.id === COMMON_GROUND.id &&
      playable.pattern &&
      COMMON_PATTERNS.includes(
        playable.pattern as (typeof COMMON_PATTERNS)[number],
      )
        ? commonGround(playable.pattern as (typeof COMMON_PATTERNS)[number])
        : varySong(arrangeSong(found, playable.pattern), playable.pattern);
    rebuildPass(() => {
      learnChord();
      if (nextSong.id !== catalogSong?.id) localTempo = undefined;
      if (nextSong.id === COMMON_GROUND.id) {
        pattern =
          COMMON_PATTERNS.find((name) => name === playable.pattern) ??
          "One downstroke";
      }
      catalogSong = nextSong;
      previewItem = undefined;
      activePlayback = createPlaylistPlaybackRef(entry);
      scenario = "off";
      if (mixedStudy) waitMode = false;
    });
    setFeedbackMessage(studyLabel(nextSong));
    return true;
  }
  const legacy = playlistEntryToQueueItem(entry) ?? undefined;
  if (!isPlaying && builderChoice === undefined) {
    syncExerciseBuilder(legacy);
  }
  rebuildPass(() => {
    learnChord();
    localTempo = undefined;
    catalogSong = undefined;
    previewItem = undefined;
    activePlayback = createPlaylistPlaybackRef(entry);
    scenario = "off";
    if (mixedStudy) waitMode = false;
  });
  setFeedbackMessage(playlistEntryTitle(entry));
  return true;
}

function activateManualSegment(
  segment: SessionSegment,
  entry: PlaylistEntry,
  now: number,
  beat: number,
) {
  const captured = sealDiagnostic(now, "reset");
  // A worker result captured before a manual discontinuity belongs to the old traversal.
  segmentStart = now;
  activateSessionSegment(segment, entry);
  sessionDensitySong = segment.score;
  playheadBeat = currentBeatUi = beat;
  lap = sessionTransport?.clock.loopAt(now).lap ?? 0;
  if (captured && isPlaying && practiceTitle && enabled("diagnostics")) {
    completedLoops = captured;
    beginDiagnostic(now, beat);
  }
}

function sealDiagnostic(now: number, reason: "reset" | "completed") {
  if (trace) {
    finishTrace(reason, now);
    return session?.loops;
  }
  if (studyCapture && studyLog) {
    closeStudyWindows(
      reason === "reset"
        ? playheadBeat
        : (sessionSegment?.endBeat ?? player.end),
    );
    studyLoop = studyLog.lastLap;
    studyCapture = false;
    return completedLoops;
  }
}

function activateSessionSegment(segment: SessionSegment, entry: PlaylistEntry) {
  sessionSegment = segment;
  activePlayback = createPlaylistPlaybackRef(entry);
  catalogSong = segment.kind === "song" ? segment.score : undefined;
  previewItem = undefined;
  scenario = "off";
  events = segment.events.map(({ event }) => event);
  totalBeats = sessionTransport?.getTimeline().totalBeats ?? segment.endBeat;
  syncInputRoute();
  clearResults();
  playheadBeat = currentBeatUi = segment.startBeat;
  setFeedbackMessage(segment.title);
}

function selectMaterial(next?: HighwaySong, exercise?: QueueItem) {
  if (!next && !exercise) {
    const active = getActivePlaylistEntry(playlistState);
    if (active) {
      loadPlaylistEntry(active);
      return;
    }
    rebuildPass(() => {
      learnChord();
      localTempo = undefined;
      catalogSong = undefined;
      previewItem = undefined;
      activePlayback = EMPTY_ACTIVE_PLAYBACK;
      scenario = "off";
    });
    setFeedbackMessage("Playlist is empty");
    return;
  }
  rebuildPass(() => {
    learnChord();
    if (next?.id !== catalogSong?.id || !next) localTempo = undefined;
    catalogSong = next;
    previewItem = exercise;
    activePlayback = createDetachedPlaybackRef(
      next ? "catalog" : "preview",
      next
        ? { category: "song", songId: next.id, title: next.title }
        : exercise
          ? queueItemToPlaylistEntry(exercise).artifact
          : null,
    );
    scenario = "off";
    if (mixedStudy) waitMode = false;
  });
  setFeedbackMessage(song ? studyLabel(song) : "Back to playlist");
}

function selectSong(next?: HighwaySong) {
  if (song === next) return;
  if (next === COMMON_GROUND) pattern = "One downstroke";
  if (next) {
    lastSong = next;
  }
  selectMaterial(next);
}

function persist(): void {
  if (!appStateHydrated) return;
  saved = {
    ...saved,
    speed: userSpeed,
    theme,
    queueVersion: CURRENT_QUEUE_VERSION,
    playlistVersion: CURRENT_PLAYLIST_VERSION,
    queue: playlistToLegacyQueue(playlistState),
    playlist: playlistState,
  };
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
        barScale: lab ? 2 : 1,
      };
      renderTimelineRoll(ctx, Math.max(320, rect.width), 46, rollState);
    }
  }
  animationFrame = requestAnimationFrame(drawFrame);
}

function syncPosition(now = nowMs()) {
  if (!isPlaying || waitMode) return;
  if (sessionActive && sessionTransport) {
    const position = sessionTransport.sample(now);
    if (position.absoluteBeat < 0) {
      playheadBeat = position.absoluteBeat;
      syncLoopProgress(now);
      setFeedbackMessage(`Count-in · ${Math.ceil(-playheadBeat)}`);
      return;
    }
    if (playheadBeat < 0) setFeedbackMessage("Play along");
    playheadBeat = position.beat;
    const segment = position.activeSegment;
    const wrapped = lap !== position.lap && position.lap > 0;
    if (
      position.finished ||
      wrapped ||
      (segment && segment.entryId !== activePlayback.entryId)
    ) {
      const sameEntryWrap =
        wrapped && segment?.entryId === activePlayback.entryId;
      const pickup =
        wrapped &&
        (pendingPickup?.entryId
          ? pendingPickup.entryId === segment?.entryId
          : sameEntryWrap)
          ? pendingPickup
          : undefined;
      const queuedStudy = earlyStudy?.entryId
        ? earlyStudy.entryId === segment?.entryId
          ? earlyStudy
          : undefined
        : sameEntryWrap
          ? earlyStudy
          : undefined;
      // Finish the report against the outgoing targets before replacing them.
      const captured = sealDiagnostic(now, "completed");
      completePass();
      if (!segment) {
        pausePlayback();
        if (activePlayback.detached) selectMaterial();
        return;
      }
      const entry = playlistState.entries.find(
        (item) => item.id === segment.entryId,
      );
      if (entry) {
        const returningFromSnapshot = activePlayback.detached;
        playlistState = selectPlaylistEntry(playlistState, entry.id);
        sessionTimeline = sessionTransport.getTimeline();
        activateSessionSegment(segment, entry);
        playheadBeat = position.beat;
        lap = position.lap;
        if (captured && practiceTitle && enabled("diagnostics")) {
          completedLoops = captured;
          beginDiagnostic(now);
        }
        if (pickup?.lap === lap) pickup.apply();
        if (queuedStudy?.lap === lap)
          for (const apply of queuedStudy.frames) apply();
        if (returningFromSnapshot) scheduleCues(now);
        persist();
      }
    }

    lap = position.lap;
    if (wrapped) loopsPassed++;
  } else {
    const position = player.at(now);
    playheadBeat = position.beat;
    if (position.lap !== lap) {
      const lapStart =
        now -
        (position.beat - player.start) * player.clock.millisecondsPerQuarter();
      closeStudyWindows(player.end);
      completePass(lapStart);
      // `!loopEnabled` also covers an exercise queued while this pass played.
      if (position.finished || (!loopEnabled && hasNextEntry())) {
        pausePlayback();
        advanceQueue(true);
        return;
      }
      lap = position.lap;
      loopsPassed += 1;
      clearResults(true);
      if (studyCapture && studyLog) {
        studyStart = player.start;
        studyLog.lastLap = lap;
        loopNumber = lap + 1;
        recordTargets(lapStart);
      }
      nextTrace(lapStart);
      const pickup = pendingPickup;
      pendingPickup = undefined;
      if (pickup?.lap === lap) pickup.apply();
      const queued = earlyStudy;
      earlyStudy = undefined;
      if (queued?.lap === lap) for (const apply of queued.frames) apply();
    }
  }
  syncLoopProgress(now);
  if (
    listener &&
    !simulating &&
    micStatus === "listening" &&
    !review &&
    !tuningOpen
  ) {
    if (
      studyFeedbackUntil !== undefined &&
      playheadBeat >= studyFeedbackUntil
    ) {
      studyFeedbackUntil = undefined;
      setFeedbackMessage("Listening");
      showCue();
    }
    const grace =
      ((measuredDelay(delayText) ?? 0) + 150) /
      player.clock.millisecondsPerQuarter();
    const expired = listener.expired(
      player.start,
      player.end,
      playheadBeat - grace,
    );
    if (
      expired &&
      playheadBeat <
        expired.group.beat + (expired.group.notes[0]?.duration ?? 0)
    ) {
      if (trace || studyCapture)
        listenerLog?.detail({
          expired: expired.group.ids,
          reason: expired.text,
          decisionMs: now,
        });
    }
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
  if (
    lab &&
    stageScore &&
    events[0]?.kind !== "chord" &&
    !mixedStudy &&
    !simulating &&
    !review
  ) {
    const graceMs =
      micStatus === "listening" ? (measuredDelay(delayText) ?? 0) + 150 : 0;
    const arrivedThrough =
      playheadBeat - graceMs / player.clock.millisecondsPerQuarter();
    while (ghostCursor < events.length) {
      const event = events[ghostCursor];
      if (
        !event ||
        event.beat >= player.end ||
        noteDeadline(practiceNotes, ghostCursor, player.end) > arrivedThrough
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
  if (trace || studyCapture)
    listenerLog?.feedback({
      message,
      tone,
      dispatchedMs: nowMs(),
      feedbackEnabled: visible("feedback"),
    });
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
  if (simulating || mixedStudy || (source === "tap" && !enabled("attack")))
    return;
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
    (playheadBeat < 0 &&
      !(
        source === "mic" &&
        beat !== undefined &&
        beat < 0 &&
        index === 0 &&
        lab &&
        stageScore
      ))
  )
    return;
  if (waitMode && index !== nextPending()) return;
  const offset = (beat ?? playheadBeat) - event.beat;
  if (isPlaying && !waitMode && Math.abs(offset) > TIMING_WINDOW_BEATS) return;
  const offsetMs = offset * player.clock.millisecondsPerQuarter();
  if (trace && source === "tap") {
    const tap = trace.attempt(
      at ?? nowMs(),
      "Tap",
      player.clock.millisecondsPerQuarter(),
    );
    tap.target = index;
    tap.attackBeat = beat ?? playheadBeat;
    tap.offsetMs = waitMode ? null : Math.round(offsetMs);
    tap.decision = waitMode ? "monitor" : "scored";
  }
  results[index] = 1;
  markNote(index, "hit", at, {
    source,
    timed: !waitMode,
    scored: !waitMode,
    offset: waitMode ? null : offsetMs,
  });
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
        clearResults(true);
        nextTrace(nowMs());
        playheadBeat = currentBeatUi =
          (sessionActive ? sessionSegment?.startBeat : undefined) ??
          player.start;
      } else {
        const resume = isPlaying;
        pausePlayback();
        advanceQueue(resume);
      }
    }
    if (waitMode) seekWaitPosition(playheadBeat, nowMs());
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
  if (lab && stageScore) showBadge(highwayBadge(tone, offsetMs));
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

let studyCapture = $state(false);
$effect(() => {
  mic.setDiagnostics(
    (tracing || studyCapture) && isPlaying && enabled("diagnostics"),
  );
});
let resumeStudy = false;
type StudyObservation = {
  goal?: StudyGoal;
  goalMet?: boolean | null;
  mark?: "hit" | "missed";
  toleranceMs?: number;
  threshold?: number;
  peakRms?: number;
  clippedFrames?: number;
  offsetMs?: number | null;
  speed?: number;
  bpm?: number;
  registers?: ReturnType<typeof registerLevels>;
  sustainPeaks?: number[];
  spectrumComparison?: { standard: boolean; personalized: boolean };
  profileEnabled?: boolean;
  chord?: string;
  chordEvidence?: StudyResult["chordEvidence"];
  reason?: string;
  frames?: number;
  usableFrames?: number;
  rechecked?: boolean;
  initialPeaks?: readonly number[];
  lap: number;
  ids: string[];
  expected: number[];
  peaks: readonly number[];
  targetBeat: number;
  attackBeat: number | null;
  mode: string;
  matched: boolean;
  feedback: string;
};
let studyLog = $state.raw<{
  song: string;
  title: string;
  pattern?: string;
  startBpm: number;
  startSpeed: number;
  changes: {
    lap: number;
    beat: number;
    bpm: number;
    speed: number;
    unit: number;
  }[];
  lastLap: number;
  observations: StudyObservation[];
}>();
let studyLoop = $state(0);
const reviewedStudy = $derived(
  studyCapture
    ? []
    : (studyLog?.observations
        .filter((o) => o.lap === studyLoop)
        .sort((a, b) => a.targetBeat - b.targetBeat) ?? []),
);
function downloadStudy() {
  if (!studyLog) return;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(
      [
        JSON.stringify({
          version: 2,
          ...studyLog,
          practice: session,
          ...diagnosticExport(),
        }),
      ],
      {
        type: "application/json",
      },
    ),
  );
  a.download = "guitar-master-study.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
let studyStart = 0;
function closeStudyWindows(through: number) {
  if (
    !studyCapture ||
    !listener ||
    !studyLog ||
    studyLog.song !== song?.id ||
    !enabled("diagnostics")
  )
    return;
  const rows = studyLog.observations;
  const reported = new Set(
    rows.filter((o) => o.lap === lap).map((o) => o.targetBeat),
  );
  for (const gap of listener.unresolved(
    studyStart,
    player.end,
    through,
    reported,
  )) {
    if (rows.length >= 5000) break;
    rows.push({
      ...gap,
      goal,
      goalMet: null,
      lap,
      mode: "diagnostic",
      matched: false,
      peaks: [],
    });
  }
  if (rows.length >= 5000) {
    studyLoop = lap;
    studyCapture = false;
    resumeStudy = false;
  }
}
function observeStudy(frame: DspAnalysisMessage, context: AudioContext) {
  if (
    !listener ||
    !isPlaying ||
    review ||
    simulating ||
    tuningOpen ||
    micStatus !== "listening"
  )
    return;
  const input = classifyInput(
    {
      attackSample: frame.attackSample ?? frame.endFrame,
      deliveredMs: context.currentTime * 1000,
    },
    context.sampleRate,
    {
      delay: measuredDelay(delayText),
      wait: false,
      start: segmentStart,
      cueUntil: maskedUntil,
      blockedUntil: Math.max(guitarMaskedUntil, referenceUntil, reviewUntil),
      click: clickEnabled,
      backing: drums || guitarSound,
      allowMonitor: true,
    },
  );
  if (!input) {
    if ((trace || studyCapture) && frame.attackSample !== null)
      listenerLog?.detail({
        decisionMs: nowMs(),
        onset: frame.attackSample,
        decision: "excluded by input policy",
        segmentStart,
        maskedUntil,
        guitarMaskedUntil,
        referenceUntil,
        reviewUntil,
      });
    return;
  }
  const pos = player.at(input.at);
  if (!studyScore) return;
  // The attack may reach the worker before the transport renders the next
  // chord. Carry its own recheck across that exact boundary only.
  if (playlistChord && sessionSegment && pos.lap === lap) {
    const next = sessionTimeline?.segments[sessionSegment.index + 1];
    if (
      next?.kind === "chord" &&
      next.score &&
      next.startBeat === sessionSegment.endBeat &&
      next.startBeat < player.end
    ) {
      if (
        frame.attackSample !== null &&
        firstChordLead(
          next.score,
          pos.beat - next.startBeat,
          player.clock.millisecondsPerQuarter(),
          goal,
        )
      ) {
        earlyStudy = {
          lap,
          entryId: next.entryId,
          onset: frame.attackSample,
          frames: [() => publishStudy(frame, pos.beat, input.mode)],
        };
        return;
      }
      if (
        earlyStudy?.entryId === next.entryId &&
        (frame.strum?.onset === earlyStudy.onset ||
          frame.sustain?.onset === earlyStudy.onset)
      ) {
        earlyStudy.frames.push(() => publishStudy(frame, pos.beat, input.mode));
        return;
      }
    }
  }
  if (
    sessionActive &&
    sessionSegment &&
    !ownsAttack(sessionSegment.startBeat, sessionSegment.endBeat, pos.beat)
  )
    return;
  if (
    pos.beat < player.start &&
    !(
      player.start === 0 &&
      (frame.attackSample !== null ||
        (frame.strum && frame.strum.onset === listener.pendingStrum)) &&
      firstChordLead(
        studyScore,
        pos.beat,
        player.clock.millisecondsPerQuarter(),
        goal,
      )
    )
  )
    return;
  const pickup =
    player.loop && frame.attackSample !== null
      ? chordPickup(studyScore, player.start, player.end, pos.beat)
      : undefined;
  const targetLap =
    frame.strum?.onset !== undefined && frame.strum.onset === earlyStudy?.onset
      ? earlyStudy.lap
      : pos.lap + Number(pickup !== undefined);
  const apply = () => publishStudy(frame, pickup ?? pos.beat, input.mode);
  if (targetLap === lap + 1) {
    if (frame.attackSample !== null)
      earlyStudy = {
        lap: targetLap,
        onset: frame.attackSample,
        frames: [apply],
      };
    else if (frame.strum && earlyStudy?.onset === frame.strum.onset)
      earlyStudy.frames.push(apply);
  } else if (targetLap === lap) apply();
}
let studyFeedbackUntil: number | undefined;
function labelForCue(cue?: LiveCue) {
  switch (cue?.tone) {
    case "match":
      return "Perfect!";
    case "wrong":
      return "Wrong";
    case "early":
      return "Early";
    case "late":
      return "Late";
    default:
      return undefined;
  }
}

function presentPerformance(
  cue: LiveCue | undefined,
  group?: Group,
  index?: number,
  heardMidi?: number,
) {
  if (!cue) return;
  const label =
    cue.tone === "neutral" && heardMidi !== undefined && !group
      ? "Heard"
      : labelForCue(cue);
  const noteId = index === undefined ? undefined : practiceNotes[index]?.id;
  const ids = group?.ids ?? (noteId ? [noteId] : []);
  if (lab && stageScore && !simulating && label && ids.length)
    highwayMarks = recordVerdict(
      highwayMarks,
      lap,
      ids,
      label,
      heardMidi === undefined ? undefined : pitchLabel(heardMidi),
    );
  if (cue.tone === "neutral") return;
  if (group) studyFeedbackUntil = group.beat + (group.notes[0]?.duration ?? 1);
  if (group || cue.tone === "wrong") showBadge();
  setFeedbackMessage(
    cue.text,
    cue.tone === "wrong"
      ? "miss"
      : cue.tone === "early" || cue.tone === "late"
        ? cue.tone
        : "neutral",
  );
  const chord = group?.notes[0]?.strum ? group.notes[0].chord : undefined;
  showCue({
    ...cue,
    chord: !!chord,
    brief: cue.text,
    text: chord ? `${chord} · ${cue.text}` : cue.text,
  });
}

function publishStudy(frame: DspAnalysisMessage, beat: number, mode: string) {
  if (!listener) return;
  const quarter = player.clock.millisecondsPerQuarter();
  let result = listener.observe(
    frame,
    beat,
    player.start,
    player.end,
    useProfiles ? tuner?.chordProfiles() : undefined,
    useProfiles ? tuner?.acousticProfile() : undefined,
    quarter,
    goal,
    playlistChord && mode === "monitor",
  );
  const stroke = listener.stroke;
  if (
    (trace || studyCapture) &&
    (result || frame.attackSample !== null || frame.sustain || frame.strum)
  )
    listenerLog?.detail({
      decisionMs: nowMs(),
      beat,
      mode,
      onset: frame.attackSample ?? frame.strum?.onset ?? frame.sustain?.onset,
      ids: result?.group.ids,
      matched: result?.match,
      evidence: result?.chordEvidence,
      decision: result?.text ?? (stroke ? "stroke" : "no decision"),
    });
  const outside = stroke?.outside === true;
  if (stroke) {
    const { group } = stroke;
    const message = outside ? "Strum after window" : "Strum heard";
    const text = `${group.notes[0]?.chord} · ${message}`;
    showBadge();
    if (outside) result = { group, attackBeat: beat, match: false, text };
  }
  if (!result) {
    // Keep evidence of failed sustain checks as well as successful rescues.
    const check = listener.sustainCheck;
    const row = studyLog?.observations.at(-1);
    if (
      studyCapture &&
      check &&
      frame.sustain &&
      row &&
      row.lap === lap &&
      row.targetBeat === check.group.beat &&
      row.attackBeat === check.attackBeat
    )
      row.registers = registerLevels(check.group, frame.sustain.peaks);
    return;
  }
  const offsetMs =
    mode === "score" ? (result.attackBeat - result.group.beat) * quarter : null;
  const progress = result.chordEvidence
    ? studyProgress(result, goal, offsetMs, playlistChord)
    : undefined;
  const rhythmOnly = !!progress && goal === "foundation";
  const verdict = performanceCue(
    rhythmOnly
      ? offsetMs === null
        ? "neutral"
        : "match"
      : result.match
        ? "match"
        : result.alternative || result.wrongPitch
          ? "wrong"
          : "neutral",
    offsetMs,
    progress ? goalTolerance[goal] : ON_TIME_MS,
  );
  if (
    studyCapture &&
    studyLog &&
    studyLog.song === song?.id &&
    enabled("diagnostics")
  ) {
    const peaks = result.rechecked
      ? (frame.strum?.pitches ?? [])
      : (result.initialPeaks ?? frame.pitches ?? []);
    const selected =
      result.chordEvidence?.source === "initial"
        ? (result.initialPeaks ?? peaks)
        : peaks;
    const profiles = tuner?.chordProfiles();
    const hasProfile = !!profiles?.[shapeKey(result.group)];
    const late =
      result.chordEvidence?.source === "sustain" ? frame.sustain : undefined;
    const previous = late ? studyLog.observations.at(-1) : undefined;
    const replace =
      previous &&
      previous.lap === lap &&
      previous.targetBeat === result.group.beat &&
      previous.attackBeat === result.attackBeat;
    const response = tuner?.acousticProfile();
    const row: StudyObservation = {
      goal: progress || outside ? goal : undefined,
      goalMet: outside ? null : progress?.met,
      mark: progress?.mark,
      threshold: frame.threshold ?? undefined,
      toleranceMs: progress ? goalTolerance[goal] : undefined,
      speed,
      bpm: tempo,
      offsetMs: offsetMs === null ? null : Math.round(offsetMs),
      registers: late ? registerLevels(result.group, late.peaks) : undefined,
      reason: outside ? "after-window" : undefined,
      sustainPeaks: late?.peaks.map((p) => p.midi),
      spectrumComparison: late
        ? {
            standard: !!sustainedChord(
              result.group,
              late.peaks,
              result.attackBeat,
            ),
            personalized: !!sustainedChord(
              result.group,
              late.peaks,
              result.attackBeat,
              response,
            ),
          }
        : hasProfile && result.chordEvidence
          ? {
              standard: assess(result.group, selected, result.attackBeat).match,
              personalized: assess(
                result.group,
                selected,
                result.attackBeat,
                profiles,
              ).match,
            }
          : undefined,
      lap,
      profileEnabled: useProfiles && (late ? !!response : hasProfile),
      chord:
        result.chordEvidence || outside
          ? result.group.notes[0]?.chord
          : undefined,
      chordEvidence: result.chordEvidence,
      ids: result.group.ids,
      expected: result.group.notes.map((n) => n.midi),
      peaks: replace ? previous.peaks : peaks,
      rechecked: replace ? previous.rechecked : result.rechecked,
      initialPeaks: replace ? previous.initialPeaks : result.initialPeaks,
      targetBeat: result.group.beat,
      attackBeat: result.attackBeat,
      mode: replace ? previous.mode : mode,
      matched: result.match,
      feedback: progress?.text ?? result.text,
    };
    if (replace) studyLog.observations[studyLog.observations.length - 1] = row;
    else studyLog.observations.push(row);
    if (studyLog.observations.length >= 5000) {
      studyLoop = lap;
      studyCapture = false;
      resumeStudy = false;
    }
  }
  if (playlistChord) {
    const offset = (result.attackBeat - result.group.beat) * quarter;
    const timed =
      mode === "score" && Math.abs(offset) <= TIMING_WINDOW_BEATS * quarter;
    const delivered = nowMs();
    const onsetMs =
      audio && frame.attackSample !== null
        ? (frame.attackSample * 1000) / audio.sampleRate
        : delivered - (beat - result.attackBeat) * quarter;
    const attempt = trace?.attempt(onsetMs, monitorLabel, quarter, {
      ...frame,
      deliveredMs: delivered,
    });
    if (attempt) {
      attempt.target = 0;
      attempt.attackBeat = result.attackBeat;
      attempt.offsetMs = Math.round(offset);
      attempt.heard = result.text;
      attempt.decision = outside
        ? "outside window"
        : !result.match
          ? result.alternative
            ? "wrong pitch"
            : "unclear"
          : timed
            ? "scored"
            : "monitor";
    }
    if (!outside && result.match) {
      if (timed) scoreEvent(0, "mic", result.attackBeat);
      else displayHit(0, result.attackBeat, false, nowMs());
    } else if (result.alternative) markNote(0, "missed");
    if (!outside && progress?.mark === "hit" && !result.match) {
      for (const id of result.group.ids)
        highwayMarks = recordHighwayMark(
          highwayMarks,
          lap,
          id,
          "hit",
          performance.now(),
        );
    }
    if (!outside) presentPerformance(verdict, result.group);
    return;
  }
  if (outside) return;
  const mark = progress ? progress.mark : result.match ? "hit" : undefined;
  if (mark) {
    const stamp = performance.now();
    for (const id of result.group.ids)
      highwayMarks = recordHighwayMark(highwayMarks, lap, id, mark, stamp);
  }
  presentPerformance(
    verdict,
    result.group,
    undefined,
    result.group.notes.length === 1 && !result.group.notes[0]?.strum
      ? reliablePitch(frame)
      : undefined,
  );
}

let pendingBass: ((frame: DspAnalysisMessage) => void) | undefined;
function handleMicAnalysis(snapshot: MicAnalysisSnapshot): void {
  if (tuningOpen || mixedStudy || (playlistChord && !loopEnabled)) return;
  if (
    !isPlaying ||
    !audio ||
    micStatus !== "listening" ||
    review ||
    snapshot.attackSample <= lastAttack
  )
    return;
  lastAttack = snapshot.attackSample;
  resolvedBass = undefined;
  if (simulating) return;
  const rawMs = (snapshot.attackSample * 1000) / audio.sampleRate;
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
  syncPosition();
  if (!isPlaying) return;
  const position = input ? player.at(input.at) : undefined;
  const reliableMidi = reliablePitch(snapshot);
  const firstSegment =
    sessionActive &&
    loopEnabled &&
    position &&
    player.end - position.beat <= TIMING_WINDOW_BEATS
      ? sessionTimeline?.segments.find((s) => s.startBeat === player.start)
      : undefined;
  const sessionPickup =
    position &&
    firstSegment &&
    firstSegment.endBeat < player.end &&
    (position.lap + 1 === lap || sessionSegment?.endBeat === player.end) &&
    sessionScore
      ? sessionNotePickup(
          sessionScore.notes,
          player.start,
          player.end,
          position.beat,
          reliableMidi,
          player.clock.millisecondsPerQuarter(),
        )
      : undefined;
  if (playlistChord && !sessionPickup) return;
  // Late worker deliveries cannot score the next entry. Loop pickups have
  // their own entry and lap checks before they are applied.
  if (
    sessionActive &&
    sessionSegment &&
    position &&
    !waitMode &&
    !sessionPickup &&
    !ownsAttack(sessionSegment.startBeat, sessionSegment.endBeat, position.beat)
  )
    return;
  const pickup =
    sessionPickup ??
    (position &&
    lab &&
    stageScore &&
    events[0]?.kind === "note" &&
    player.loop &&
    (!sessionActive ||
      (sessionSegment?.startBeat === player.start &&
        sessionSegment.endBeat === player.end &&
        loopEnabled)) &&
    !waitMode &&
    !mixedStudy
      ? loopPickup(
          practiceNotes,
          player.start,
          player.end,
          position.beat,
          reliableMidi,
        )
      : undefined);
  // Delivery can fall on either side of the wrap. Only publish the hit
  // after the new lap's marks and diagnostic trace have been initialized.
  const floor = requestedFloor;
  const string = floorString;
  const calibrated = calibratedFloor;
  const apply = () =>
    applyMicAnalysis(
      snapshot,
      rawMs,
      input,
      position,
      reliableMidi,
      pickup,
      floor,
      string,
      calibrated,
    );
  if (pickup && position?.lap === lap) {
    pendingPickup ??= {
      lap: lap + 1,
      apply,
      entryId: sessionPickup ? firstSegment?.entryId : undefined,
    };
    return;
  }
  if (
    lab &&
    !pickup &&
    !waitMode &&
    input &&
    position?.lap === lap &&
    snapshot.threshold !== null &&
    snapshot.rms >= snapshot.threshold &&
    snapshot.rms < 0.95 &&
    stageScore
  ) {
    const index = practiceTarget(
      practiceNotes,
      player.start,
      player.end,
      position.beat,
      matchedAt,
      input.at,
      reliableMidi,
      player.clock.millisecondsPerQuarter(),
    );
    const event = events[index];
    const note = practiceNotes[index];
    const bass =
      event?.kind === "note" && note
        ? bassEvidence(snapshot, event.row, note.midi)
        : undefined;
    if (bass && note) {
      applyMicAnalysis(
        { ...snapshot, ...bass },
        rawMs,
        input,
        position,
        note.midi,
        undefined,
        floor,
        string,
        calibrated,
        index,
      );
      return;
    }
    const check =
      event?.kind === "note" && note && reliableMidi !== undefined
        ? bassRecheck(
            snapshot,
            note.midi,
            event.row,
            audio.sampleRate,
            note.duration * player.clock.millisecondsPerQuarter(),
          )
        : undefined;
    if (
      event?.kind === "note" &&
      note &&
      !matchedAt.has(index) &&
      !confidentMatch(event, snapshot)
    ) {
      const start = segmentStart;
      const sampleRate = audio.sampleRate;
      const revision = sustainedRevision(
        snapshot,
        note.midi,
        input.mode === "monitor" && monitorLabel === "Pitch only"
          ? sampleRate
          : undefined,
      );
      const deadline = Math.min(
        note.beat + note.duration,
        noteDeadline(practiceNotes, index, player.end),
      );
      let published = !check;
      if (published) apply();
      pendingBass = (frame) => {
        if (
          !isPlaying ||
          start !== segmentStart ||
          position.lap !== lap ||
          events[index] !== event ||
          tuningOpen ||
          micStatus !== "listening"
        ) {
          pendingBass = undefined;
          return;
        }
        const tail = revision(frame);
        const now = player.at((frame.endFrame * 1000) / sampleRate);
        if (
          tail === "stop" ||
          now.lap !== lap ||
          now.beat >= deadline ||
          matchedAt.has(index)
        ) {
          pendingBass = undefined;
          if (!published) apply();
          return;
        }
        const resolved =
          frame.bassReview?.onset === snapshot.attackSample
            ? bassEvidence(frame, event.row, note.midi)
            : undefined;
        if (!resolved && !published && check) {
          const decision = check(frame);
          if (decision === "wait") return;
          if (
            decision === "original" ||
            frame.reading?.nearestMidi !== note.midi
          ) {
            apply();
            published = true;
          }
        }
        if (!resolved && published && tail !== "confirmed") return;
        pendingBass = undefined;
        applyMicAnalysis(
          {
            ...frame,
            ...resolved,
            attackSample: snapshot.attackSample,
            deliveredMs: nowMs(),
          },
          rawMs,
          input,
          position,
          resolved?.reading.nearestMidi ?? frame.reading?.nearestMidi,
          undefined,
          floor,
          string,
          calibrated,
          index,
          published,
        );
      };
      return;
    }
  }
  apply();
}

function applyMicAnalysis(
  snapshot: MicAnalysisSnapshot,
  rawMs: number,
  input: ReturnType<typeof classifyInput>,
  position: ReturnType<PracticePlayer["at"]> | undefined,
  reliableMidi: number | undefined,
  pickup: ReturnType<typeof loopPickup>,
  floor: number,
  string: number | null,
  calibrated: boolean,
  settledIndex?: number,
  revised = false,
) {
  const attempt = trace?.attempt(
    rawMs,
    monitorLabel,
    player.clock.millisecondsPerQuarter(),
    snapshot,
    revised ? settledIndex : undefined,
    nowMs(),
  );
  if (attempt) {
    attempt.requestedFloor = floor;
    attempt.floorString = string;
    attempt.calibrated = calibrated;
  }
  if (!input || !position) {
    if (attempt)
      attempt.decision =
        drums || guitarSound
          ? "backing"
          : rawMs - (waitMode ? 0 : (measuredDelay(delayText) ?? 0)) <
                segmentStart || rawMs > snapshot.deliveredMs
            ? "outside segment"
            : "masked";
    return;
  }
  const { at } = input;
  if (attempt) attempt.decision = "outside lap";
  if (!waitMode && position.lap + (pickup ? 1 : 0) !== lap) return;
  const beat = waitMode ? playheadBeat : (pickup?.beat ?? position.beat);
  if (attempt) attempt.attackBeat = beat;
  const sequential =
    lab && stageScore && events[0]?.kind === "note" && !mixedStudy && !waitMode;
  if (beat < 0 && !sequential) return;
  let nearest = -1;
  let distance = Number.POSITIVE_INFINITY;
  if (sequential && stageScore) {
    if (pickup && matchedAt.has(pickup.index)) {
      if (attempt) attempt.decision = "already scored";
      return;
    }
    nearest =
      settledIndex ??
      pickup?.index ??
      practiceTarget(
        practiceNotes,
        player.start,
        player.end,
        beat,
        matchedAt,
        at,
        reliableMidi,
        player.clock.millisecondsPerQuarter(),
      );
    if (beat < 0 && nearest < 0) return;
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
  if (attempt) attempt.decision = "no target";
  if (
    mixedStudy ||
    !event ||
    (!sequential && !waitMode && distance > TIMING_WINDOW_BEATS)
  ) {
    return;
  }
  const targetNote = practiceNotes[nearest];
  const evidence =
    event.kind === "note" && targetNote
      ? noteEvidence(snapshot, targetNote.midi)
      : undefined;
  if (attempt && evidence) attempt.pitchEvidence = evidence;
  const adjusted =
    event.kind === "note" &&
    input.mode === "monitor" &&
    monitorLabel === "Pitch only" &&
    targetNote
      ? compensatedPitch(
          intonation,
          event.row,
          event.fret,
          targetNote.midi,
          snapshot.reading,
        )
      : undefined;
  const matched = confidentMatch(
    event,
    adjusted ? { ...snapshot, reading: adjusted } : snapshot,
  );
  if (adjusted && attempt && snapshot.reading)
    attempt.intonationOffset = snapshot.reading.cents - adjusted.cents;
  const written = matched ? practiceNotes[nearest] : undefined;
  const label = written ? `${written.noteName}${written.octave}` : undefined;
  const heardMidi =
    event.kind === "note" ? snapshot.reading?.nearestMidi : undefined;
  if (
    heardMidi !== undefined &&
    snapshot.clarity >= 0.9 &&
    snapshot.rms < 0.95
  ) {
    liveNote = heardMidi;
    resolvedBass = snapshot.bassCandidate === heardMidi ? heardMidi : undefined;
  }
  const observation: LiveCue =
    matched && event.kind === "chord"
      ? { tone: "match", text: "Chord match" }
      : label
        ? { tone: "match", text: `${label} · Pitch match` }
        : pitchCue(event, snapshot);
  if (attempt) {
    attempt.target = nearest;
    attempt.offsetMs = waitMode
      ? null
      : Math.round((beat - event.beat) * attempt.quarterMs * 1000) / 1000;
    attempt.decision = !matched
      ? observation.tone === "wrong"
        ? "wrong pitch"
        : "unclear"
      : results[nearest] !== 0
        ? "already scored"
        : input.mode === "monitor"
          ? "monitor"
          : sequential && Math.abs(event.beat - beat) > TIMING_WINDOW_BEATS
            ? "outside window"
            : "ignored";
  }
  if (
    input.mode === "monitor" ||
    !matched ||
    results[nearest] !== 0 ||
    (sequential && Math.abs(event.beat - beat) > TIMING_WINDOW_BEATS)
  ) {
    if (matched && (sequential || (lab && !song && stageScore && !waitMode)))
      displayHit(nearest, beat, input.mode === "score", at);
    else if (!matched && observation.tone === "wrong" && event.beat <= beat)
      markNote(nearest, "missed");
    presentPerformance(
      observation.tone === "neutral" && evidence
        ? observation
        : performanceCue(
            observation.tone,
            input.mode === "score" && !waitMode
              ? (beat - event.beat) * player.clock.millisecondsPerQuarter()
              : null,
          ),
      undefined,
      nearest,
      heardMidi,
    );
    return;
  }
  scoreEvent(nearest, "mic", beat, at);
  if (attempt && results[nearest] === 1)
    attempt.decision = waitMode ? "monitor" : "scored";
  presentPerformance(
    performanceCue(
      observation.tone,
      waitMode
        ? null
        : (beat - event.beat) * player.clock.millisecondsPerQuarter(),
    ),
    undefined,
    nearest,
    heardMidi,
  );
}

const monitorLabel = $derived(
  simulating
    ? "Simulation"
    : waitMode
      ? "Wait"
      : guitarSound || drums
        ? "Monitor"
        : clickEnabled || measuredDelay(delayText) === null
          ? "Pitch only"
          : "Timed",
);
function handleMicSignal(snapshot: MicSignalSnapshot): void {
  if (tuningOpen && micStatus === "listening" && nowMs() > referenceUntil)
    tuner?.signal(snapshot);
  // The worker meter still carries the original upper partial after
  // octave recovery. Keep the resolved pitch only for this sounding note.
  if (
    !isPlaying ||
    tuningOpen ||
    snapshot.midi === null ||
    (resolvedBass !== undefined &&
      snapshot.midi !== resolvedBass &&
      snapshot.midi !== resolvedBass + 12)
  )
    resolvedBass = undefined;
  liveNote = micStatus === "listening" ? (resolvedBass ?? snapshot.midi) : null;
  micLevel = snapshot.level;
  micClipping = snapshot.clipping;
  micPitchClarity = snapshot.pitchClarity;
}

function handleMicStatus(status: MicStatus, message: string): void {
  pendingBass = undefined;
  if (status !== "listening") {
    resolvedBass = undefined;
    intonation = undefined;
    calibrationSession = false;
    pendingPickup = undefined;
    earlyStudy = undefined;
    listener?.resetInput();
  }
  trace?.inputStatus(nowMs(), status, mic.getThreshold());
  if (status === "calibrating" && micStatus === "listening") {
    lastAttack = -1;
    if (isPlaying) pausePlayback();
  }
  if (status !== "listening") {
    cancelMeasurement();
    delayResult = "";
  }
  if (status === "off" || status === "error") void tuner?.inputChanged(null);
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
    micClipping = false;
    micPitchClarity = null;
  }
}

function completePass(lapStart?: number): void {
  if (events.length === 0 || passCompleted || simulating || mixedStudy) return;
  if (!loopEnabled) finishTrace("completed");
  passCompleted = true;
  const hits = results.filter((result) => result === 1).length;
  const fullRange =
    sessionActive && sessionTransport && sessionSegment
      ? sessionTransport.clock.getLoopStart() <= sessionSegment.startBeat &&
        sessionTransport.clock.getLoopEnd() >= sessionSegment.endBeat
      : player.start === 0 && player.end === totalBeats;
  if (
    waitMode ||
    partialPass ||
    !hits ||
    (micPass && hits !== events.length) ||
    !fullRange
  ) {
    accuracy = null;
    setFeedbackMessage("Practice only · no score saved");
    return;
  }
  const score = hits / events.length;
  accuracy = score;
  passCount += 1;
  if (song) {
    setFeedbackMessage(`${Math.round(score * 100)}% · practice only`);
    return;
  }
  const scorableId = getScorablePlaylistEntryId(
    activePlayback,
    playlistState,
    resultsEntryId,
  );
  if (scorableId) {
    bestScore = Math.max(bestScore, score);
    saved = {
      ...saved,
      bestScores: {
        ...saved.bestScores,
        [scorableId]: Math.max(saved.bestScores[scorableId] ?? 0, score),
      },
    };
    const card =
      srsCards.find((entry) => entry.itemId === scorableId) ??
      createInitialSrsState(scorableId, Date.now());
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

function playingEntryId(): string | null {
  return activePlayback.source === "playlist" ? activePlayback.entryId : null;
}

/** Anything added to the playlist brings the stage back to it. */
function rejoinPlaylist(): void {
  if (isPlaying || activePlayback.source === "playlist") return;
  const entry = getActivePlaylistEntry(playlistState);
  if (entry) loadPlaylistEntry(entry);
}

function hasNextEntry(): boolean {
  // A preview is followed by the whole queue.
  if (activePlayback.source !== "playlist")
    return lab && playlistState.entries.length > 0;
  const index = playlistState.entries.findIndex(
    (entry) => entry.id === activePlayback.entryId,
  );
  return index >= 0 && index + 1 < playlistState.entries.length;
}

function advanceQueue(resume = false) {
  const first = playlistState.entries[0];
  if (lab && !loopEnabled && activePlayback.source !== "playlist" && first) {
    playlistState = selectPlaylistEntry(playlistState, first.id);
    if (loadPlaylistEntry(first) && resume) void togglePlayback();
    return;
  }
  const decision = resolveProgressionAfterPass(
    playlistState,
    activePlayback,
    loopEnabled,
  );
  if (decision.action === "advance") {
    playlistState = selectPlaylistEntry(playlistState, decision.nextEntry.id);
    // Loading pauses; keep the music going into the next exercise.
    if (loadPlaylistEntry(decision.nextEntry) && resume) void togglePlayback();
    return;
  }
  if (decision.action === "finish" && decision.reason !== "non-playlist") {
    setFeedbackMessage(completionMessageForReason(decision.reason));
  }
}

function scheduleCues(anchorMs = nowMs()) {
  stopCues?.();
  guitarMaskedUntil = Math.min(guitarMaskedUntil, nowMs() + GUITAR_TAIL_MS);
  stopCues = undefined;
  const schedulerMode = selectActiveAudioSchedulerMode({
    lab,
    sessionActive,
    waitMode,
  });
  if (schedulerMode !== "session" || !isPlaying || !audio) {
    stopSessionAudio?.();
    stopSessionAudio = undefined;
  }
  if (schedulerMode === "none" || !isPlaying || !audio) return;
  if (schedulerMode === "session") {
    const transport = sessionTransport;
    if (transport) {
      stopSessionAudio ??= runSessionAudio(transport, audio, {
        mode: guitarMode,
        guitar: () => guitarSound,
        gap: () => gap,
        instrument: () => guitarBank,
        output: guitarGain(audio),
        onGuitarCue: (until) => {
          guitarMaskedUntil = Math.max(
            guitarMaskedUntil,
            until + GUITAR_TAIL_MS,
          );
        },
      });
    }
    if (!transport || !sessionScore) return;
    const clock = transport.clock;
    const start = clock.getLoopStart();
    const pulses = labPulses(songRhythmChart(sessionScore))
      .filter(
        (pulse) =>
          (pulse.beat >= start || (start === 0 && pulse.beat < 0)) &&
          pulse.beat < clock.getLoopEnd(),
      )
      .map((pulse) => ({ ...pulse, beat: pulse.beat - start }));
    stopCues = backing.run(
      clock,
      pulses,
      { click: clickEnabled, drums, gap },
      clock.loopAt(anchorMs).absoluteBeat - start,
      {
        context: audio,
        loop: loopEnabled,
        endBeat: () => transport.getSchedulingEnd() - start,
        onCue: (until) => {
          maskedUntil = Math.max(maskedUntil, until + 150);
        },
      },
    );
    return;
  }
  const start = player.clock.loopAt(anchorMs).absoluteBeat;
  const section =
    lab && stageScore && guitarSound
      ? loopSection(stageScore, player.start, player.end)
      : undefined;
  stopCues = backing.run(
    player.clock,
    player.pulses,
    { click: clickEnabled, drums, gap },
    start,
    {
      context: audio,
      instrument: guitarSound ? () => guitarBank : undefined,
      guitarOutput: guitarSound ? guitarGain(audio) : undefined,
      loop: loopEnabled,
      onCue: (until) => {
        maskedUntil = Math.max(maskedUntil, until + 150);
      },
      onGuitarCue: (until) => {
        guitarMaskedUntil = Math.max(guitarMaskedUntil, until + GUITAR_TAIL_MS);
      },
    },
    section
      ? guitarPerformance(section, guitarMode)
      : guitarSound
        ? practiceGuitar(events, player.start, player.end, guitarMode)
        : [],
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
  toneRequest++;
  synth.stop();
  if (referenceUntil > nowMs()) referenceUntil = nowMs() + 1250;
}

function pausePlayback() {
  pendingBass = undefined;
  closeStudyWindows(playheadBeat);
  if (studyCapture && studyLog) {
    studyLoop = studyLog.lastLap;
    resumeStudy = studyLog.observations.length < 5000;
    studyCapture = false;
  }
  earlyStudy = undefined;
  listener?.resetInput();
  pendingPickup = undefined;
  finishTrace("paused");
  showBadge();
  showCue();
  pendingPlay++;
  if (isPlaying && !waitMode) {
    const now = nowMs();
    if (sessionActive && sessionTransport) sessionTransport.pause(now);
    else player.clock.setPlaying(false, now);
    playheadBeat = player.at(now).beat;
    currentBeatUi = Math.max(0, playheadBeat);
    syncLoopProgress(now);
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
  if (sessionActive && sessionTransport)
    sessionTransport.setSpeed(speed / 100, segmentStart);
  else player?.clock.setSpeed(speed / 100, segmentStart);
  if (!lab) scheduleCues();
  persist();
}

function toggleWait() {
  if (mixedStudy) return;
  resetPass();
  waitMode = !waitMode;
  if (sessionSegment?.kind === "chord" && sessionActive) {
    syncInputRoute();
    clearResults();
  }
  setFeedbackMessage(waitMode ? "Wait mode · no timing score" : "Play along");
}

async function togglePlayback(
  diagnostic: boolean | Event = false,
): Promise<void> {
  if (isPlaying) {
    syncPosition();
    pausePlayback();
    setFeedbackMessage("Paused");
    return;
  }
  if (!events.length) {
    if (sessionActive) return;
    selectSong(HIGHWAY_SONGS[0]);
  }
  learnChord();
  if (passCompleted || playheadBeat >= player.end) resetPass();
  // The queue may have changed since the player was built.
  if (!sessionActive && player.loop !== loopEnabled)
    configurePlayer(Math.max(0, playheadBeat));
  stopReview();
  stopReference();
  const request = ++pendingPlay;
  try {
    const context = await synth.resume();
    if (guitarSound) await prepareGuitar(context);
    if (request !== pendingPlay || disposed) return;
    audio = context;
  } catch {
    if (request !== pendingPlay || disposed) return;
    audio = undefined;
  }
  if (!sessionActive && freshStart && !results.includes(1))
    configurePlayer(0, true);
  const lead = freshStart && countIn && !waitMode && playheadBeat === 0;
  freshStart = false;
  segmentStart = nowMs();
  lastUiUpdateMs = Number.NEGATIVE_INFINITY;
  micPass ||= mic.isActive();
  if (waitMode) {
    playheadBeat = currentBeatUi = events[nextPending()]?.beat ?? player.start;
    seekWaitPosition(playheadBeat, segmentStart);
  } else if (sessionActive && sessionTransport) {
    sessionTransport.play(segmentStart, lead);
  } else player.clock.setPlaying(true, segmentStart);
  isPlaying = true;
  syncLoopProgress(segmentStart);
  if (
    diagnostic === true &&
    lab &&
    practiceTitle &&
    !simulating &&
    enabled("diagnostics")
  ) {
    clearReport();
    listenerLog = new ListenerLog();
    beginDiagnostic(segmentStart);
  } else if (
    resumeStudy &&
    studyLog &&
    studyLog.song === song?.id &&
    mixedStudy &&
    !simulating &&
    enabled("diagnostics")
  ) {
    resumeStudy = false;
    studyCapture = true;
  } else if (
    pausedTrace &&
    enabled("diagnostics") &&
    !simulating &&
    !mixedStudy
  ) {
    trace = pausedTrace;
    pausedTrace = undefined;
    session = undefined;
    trace.resume(segmentStart, micStatus, mic.getThreshold());
    tracing = true;
  }
  updateMicFloor();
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
          : mixedStudy && song
            ? studyLabel(song)
            : view === "lane"
              ? "Play at the green line"
              : "Play along",
  );
}

function resetPass(): void {
  finishTrace("stopped");
  pausePlayback();
  clearResults();
  if (sessionActive && sessionTransport) {
    const at = nowMs();
    sessionTransport.stop(at);
    freshStart = true;
    const segment = sessionTransport.sample(at).activeSegment;
    const entry = playlistState.entries.find(
      (item) => item.id === segment?.entryId,
    );
    if (entry && segment) {
      playlistState = selectPlaylistEntry(playlistState, entry.id);
      sessionTimeline = sessionTransport.getTimeline();
      activateSessionSegment(segment, entry);
      sessionDensitySong = segment.score;
      playheadBeat = currentBeatUi = sessionTransport.clock.beatAt(at);
      persist();
    }
    lap = 0;
    loopsPassed = 0;
    syncLoopProgress(at);
  } else configurePlayer();
  setFeedbackMessage("Pass reset");
}

function seekWaitPosition(beat: number, at: number): void {
  if (sessionActive && sessionTransport) sessionTransport.seek(beat, at);
  else player.clock.seek(beat - player.start, at);
  syncLoopProgress(at);
}

function handleTransportShortcut(event: KeyboardEvent): void {
  if (
    event.defaultPrevented ||
    (event.target instanceof HTMLElement &&
      event.target.closest("dialog[open]")) ||
    event.repeat ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    (event.target instanceof HTMLElement &&
      (event.target.isContentEditable ||
        event.target.closest('input, textarea, select, [role="textbox"]')))
  )
    return;
  if (event.key.toLowerCase() !== "r" || !enabled("restart")) return;
  event.preventDefault();
  resetPass();
}

function syncExerciseBuilder(item: QueueItem | undefined = currentItem): void {
  if (!item) return;
  selectedRoot = item.root;
  scaleType = item.type === "scale";
  if (item.type === "scale") {
    selectedScale = item.scale;
    scaleDraft = item.pattern ?? "";
  } else {
    selectedQuality = item.quality;
    chordDraft = item.pattern ?? "";
  }
}

function hasUpcoming(): boolean {
  return playlistState.entries.some((entry) => entry.id !== playingEntryId());
}

/** Switching tabs only changes browsing context; adding requires explicit action. */
function openTab(tab: BuilderTab): void {
  if (tab === builderTab) return;
  if (lab) {
    builderChoice = tab;
    return;
  }
  if (tab !== "song") scaleType = tab === "scale";
  if (tab === "song") selectSong(lastSong);
  else previewExercise();
}

function previewExercise() {
  if (!lab) {
    if (song) selectSong();
    return;
  }
  if (
    !shouldReplaceStageOnBrowse(
      lab,
      isPlaying,
      playlistState.entries.length > 0,
    )
  ) {
    return;
  }
  selectMaterial(undefined, selectedExercise("preview"));
}

function selectedExercise(id: string): QueueItem {
  const useScale = lab ? builderTab === "scale" : scaleType;
  return useScale
    ? {
        id,
        type: "scale",
        root: selectedRoot,
        scale: selectedScale,
        ...(scaleDraft ? { pattern: scaleDraft } : {}),
      }
    : {
        id,
        type: "chord",
        root: selectedRoot,
        quality: selectedQuality,
        ...(chordDraft ? { pattern: chordDraft } : {}),
      };
}

function addSelected(): void {
  if (builderTab === "song") {
    if (lastSong) {
      addFromLibrary(`song:${lastSong.id}`);
    }
    return;
  }
  const useScale = lab ? builderTab === "scale" : scaleType;
  const item = selectedExercise(
    `${useScale ? "scale" : "chord"}_${Date.now()}`,
  );
  const entry = createPlaylistEntry(queueItemToPlaylistEntry(item).artifact);
  if (!appStateHydrated) queueTouchedBeforeHydration = true;
  playlistState = appendPlaylistEntries(playlistState, [entry]);
  syncSessionTransportPlaylist();
  persist();
  rejoinPlaylist();
}

function addRandomExercises(): void {
  const additions = makeRandomQueue(4).map((item) =>
    createPlaylistEntry(queueItemToPlaylistEntry(item).artifact),
  );
  if (!appStateHydrated) queueTouchedBeforeHydration = true;
  playlistState = appendPlaylistEntries(playlistState, additions);
  syncSessionTransportPlaylist();
  sessionTab = "queue";
  persist();
  rejoinPlaylist();
}

function addElective(id: string): void {
  const template = ELECTIVE_CATALOG.find((entry) => entry.id === id);
  if (!template) return;
  const additions = instantiateElective(template).map((item) =>
    createPlaylistEntry(queueItemToPlaylistEntry(item).artifact),
  );
  if (!appStateHydrated) queueTouchedBeforeHydration = true;
  playlistState = appendPlaylistEntries(playlistState, additions);
  syncSessionTransportPlaylist();
  sessionTab = "queue";
  persist();
  rejoinPlaylist();
  setFeedbackMessage(`${template.title} added to your queue`);
}

function chooseQueueItem(index: number): void {
  const entry = playlistState.entries[index];
  if (!entry) return;
  const wasPlaying = isPlaying;
  const previous = playlistState;
  playlistState = selectPlaylistEntry(playlistState, entry.id);
  const loaded = loadPlaylistEntry(entry);
  if (!loaded) {
    playlistState = previous;
    return;
  }
  if (!appStateHydrated) queueTouchedBeforeHydration = true;
  persist();
  if (!lab && shouldPreservePlaybackOnManualSelection(wasPlaying, loaded)) {
    void togglePlayback();
  }
}

function removeQueueItem(index: number): void {
  const target = playlistState.entries[index];
  if (!target) return;
  const shouldRebuild = shouldRebuildAfterPlaylistMutation({
    isPlaying,
    active: activePlayback,
    mutation: "remove",
    targetEntryId: target.id,
  });
  if (activePlayback.entryId === target.id && isPlaying) {
    activePlayback = detachPlaybackAfterRemoval(
      activePlayback,
      playlistState,
      target.id,
    );
  }
  if (!appStateHydrated) queueTouchedBeforeHydration = true;
  playlistState = removePlaylistEntry(playlistState, target.id);
  if (!previewItem && !isPlaying) {
    syncExerciseBuilder(currentItem);
  }
  syncSessionTransportPlaylist();
  persist();
  if (shouldRebuild) selectMaterial();
}

function moveQueueItem(index: number, direction: -1 | 1): void {
  const target = playlistState.entries[index];
  if (!target) return;
  const nextIndex = index + direction;
  if (nextIndex < 0 || nextIndex >= playlistState.entries.length) return;
  if (!appStateHydrated) queueTouchedBeforeHydration = true;
  playlistState = movePlaylistEntry(playlistState, target.id, direction);
  syncSessionTransportPlaylist();
  persist();
  if (
    shouldRebuildAfterPlaylistMutation({
      isPlaying,
      active: activePlayback,
      mutation: "move",
      targetEntryId: target.id,
    })
  ) {
    rebuildPass();
  }
}

function selectPlaylistEntryById(entryId: string): void {
  chooseQueueItem(
    playlistState.entries.findIndex((entry) => entry.id === entryId),
  );
}

// Reordering never rebuilds the pass, so playback and scoring carry on.
function reorderPlaylist(fromIndex: number, toIndex: number): void {
  if (!appStateHydrated) queueTouchedBeforeHydration = true;
  playlistState = reorderPlaylistEntries(playlistState, fromIndex, toIndex);
  syncSessionTransportPlaylist();
  persist();
}

function confirmClearPlaylist(): void {
  if (window.confirm("Clear the whole playlist?")) clearPlaylistEntries();
}

function clearPlaylistEntries(): void {
  if (isPlaylistEmpty(playlistState)) return;
  const shouldRebuild = shouldRebuildAfterPlaylistMutation({
    isPlaying,
    active: activePlayback,
    mutation: "clear",
  });
  if (isPlaying) {
    activePlayback = detachPlaybackAfterClear(activePlayback);
  }
  if (!appStateHydrated) queueTouchedBeforeHydration = true;
  playlistState = clearPlaylist(playlistState);
  syncSessionTransportPlaylist();
  persist();
  if (shouldRebuild) selectMaterial();
}

function skipItem(): void {
  const nextIndex = getAdjacentPlaylistEntryIndex(
    playlistState,
    activePlayback,
    1,
  );
  if (nextIndex !== null) chooseQueueItem(nextIndex);
  else resetPass();
}

function previousItem(): void {
  const prevIndex = getAdjacentPlaylistEntryIndex(
    playlistState,
    activePlayback,
    -1,
  );
  if (prevIndex !== null) chooseQueueItem(prevIndex);
  else resetPass();
}

function setLoopStart(): void {
  syncPosition();
  if (sessionActive && sessionTransport) {
    loopStartBeat = Math.max(0, playheadBeat);
    if (loopEndBeat !== null && loopEndBeat <= loopStartBeat)
      loopEndBeat = null;
    if (loopEndBeat !== null) applySessionLoopBounds();
    syncLoopProgress();
    return;
  }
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
  loopChoice = true;
  resetPass();
  if (resume) void togglePlayback();
}

function setLoopEnd(): void {
  syncPosition();
  if (sessionActive && sessionTransport) {
    loopStartBeat ??= 0;
    if (playheadBeat <= loopStartBeat) return;
    loopEndBeat = playheadBeat;
    applySessionLoopBounds();
    syncLoopProgress();
    return;
  }
  const resume = isPlaying;
  loopStartBeat ??= 0;
  loopEndBeat =
    events.find(
      (event) =>
        event.beat >= playheadBeat &&
        (!song || loopBoundary(song, event.beat)) &&
        event.beat > (loopStartBeat ?? 0),
    )?.beat ?? totalBeats;
  loopChoice = true;
  resetPass();
  if (resume) void togglePlayback();
}

function applySessionLoopBounds() {
  if (!sessionTransport || loopStartBeat === null || loopEndBeat === null)
    return;
  const now = nowMs();
  if (!sessionTransport.setAbBounds(loopStartBeat, loopEndBeat, now)) return;
  loopChoice = true;
  sessionTransport.setLoopEnabled(true, now);
  syncLoopProgress(now);
  scheduleCues(now);
}

function toggleLoop() {
  syncPosition();
  if (sessionActive && sessionTransport) {
    loopChoice = !loopEnabled;
    const now = nowMs();
    if (!loopChoice) sessionTransport.setLoopMode("session", now);
    else {
      loopScope = "remaining";
      loopStartBeat = loopEndBeat = null;
      sessionTransport.setLoopMode(loopScope, now);
    }
    sessionTransport.setLoopEnabled(loopChoice, now);
    syncLoopProgress(now);
    scheduleCues(now);
    return;
  }
  const from = Math.max(0, playheadBeat);
  const resume = isPlaying;
  pausePlayback();
  loopChoice = !loopEnabled;
  if (lab && sessionTransport) {
    sessionTransport.setLoopEnabled(loopChoice, nowMs());
  }
  clearResults();
  configurePlayer(from);
  partialPass = playheadBeat !== 0;
  if (resume) void togglePlayback();
}

function chooseSessionLoopScope(scope: string) {
  if (
    !sessionTransport ||
    (scope !== "session" && scope !== "entry" && scope !== "remaining")
  )
    return;
  loopScope = scope;
  loopStartBeat = loopEndBeat = null;
  loopChoice = true;
  const now = nowMs();
  sessionTransport.setLoopMode(scope, now);
  sessionTransport.setLoopEnabled(true, now);
  syncLoopProgress(now);
  scheduleCues(now);
}

function updateMicFloor() {
  if (!tuner || micStatus !== "listening") return;
  const index =
    isPlaying && !tuningOpen && tuner.hasLevels() ? nextPending() : -1;
  // A strum has no single string whose level represents the whole attack.
  const event = practiceNotes[index]?.strum ? undefined : events[index];
  requestedFloor = tuningOpen
    ? TUNER_FLOOR
    : event?.kind === "note"
      ? tuner.floor(event.row)
      : NOTE_FLOOR;
  floorString = event?.kind === "note" ? event.row + 1 : null;
  calibratedFloor = event?.kind === "note" && tuner.calibrated(event.row);
  mic.setFloor(requestedFloor);
}

let preferredInput = $state("");
let toneRequest = 0;
async function tunerReference(hz: number | null) {
  stopReference();
  const request = toneRequest;
  if (!hz || !tuningOpen) return;
  try {
    const ctx = await synth.resume();
    if (request !== toneRequest || !tuningOpen || disposed) return;
    audio = ctx;
    referenceUntil = synth.tone(hz) + 250;
  } catch {
    if (request === toneRequest) return false;
  }
}

function changeTunerInput(id: string) {
  preferredInput = id;
  if (micStatus !== "listening") return;
  mic.stop({ onStatus: handleMicStatus });
  void toggleMic();
}

function openTuner() {
  intonation = undefined;
  calibrationSession = false;
  learnChord();
  if (!tuner || !enabled("microphone")) return;
  pausePlayback();
  stopReview();
  stopReference();
  tuningOpen = true;
  startedForTuner = micStatus === "off" || micStatus === "error";
  syncInputRoute();
  mic.setTuning(true);
  updateMicFloor();
  tuner.open();
  if (startedForTuner) void toggleMic();
}

function finishTuner() {
  stopReference();
  mic.setTuning(false);
  tuningOpen = false;
  syncInputRoute();
  if (startedForTuner && (mic.isActive() || micStatus === "calibrating")) {
    void toggleMic();
  } else {
    updateMicFloor();
  }
  startedForTuner = false;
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
    const initialPolyphonicMode = syncInputRoute() === "chord";
    await mic.start(
      context,
      initialPolyphonicMode,
      {
        onStatus: handleMicStatus,
        onAnalysis: handleMicAnalysis,
        onInputFrame: (frame) => {
          pendingBass?.(frame);
          if (
            listenerLog &&
            (trace || studyCapture) &&
            isPlaying &&
            !tuningOpen &&
            enabled("diagnostics")
          ) {
            const at = (frame.endFrame * 1000) / context.sampleRate;
            listenerLog.frame(
              frame,
              waitMode ? playheadBeat : player.at(at).beat,
              nowMs(),
            );
          }
          if ((mixedStudy || playlistChord) && !tuningOpen) {
            if (!isPlaying && learning) collectChord(frame);
            else observeStudy(frame, context);
            if (!playlistChord) return;
          }
          if (!trace && (!tuningOpen || micStatus !== "listening")) return;
          const ms = (frame.endFrame * 1000) / context.sampleRate;
          if (trace) {
            const pos = player.at(ms);
            if (
              ms >= segmentStart &&
              pos.lap === lap &&
              (waitMode || player.clock.positionAt(ms) >= 0)
            )
              trace.frame(
                frame,
                waitMode ? playheadBeat : pos.beat,
                requestedFloor,
                floorString,
                calibratedFloor,
              );
            return;
          }
          if (
            ms >
            Math.max(
              maskedUntil,
              guitarMaskedUntil,
              referenceUntil,
              reviewUntil,
            )
          )
            tuner?.observe(frame, ms);
        },
        onSignal: handleMicSignal,
        onCalibrated: (threshold) => {
          learnChord();
          void tuner?.inputChanged(mic.inputId());
          saved = { ...saved, micThreshold: threshold };
          persist();
        },
      },
      preferredInput,
    );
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
      selectSong(HIGHWAY_SONGS[0]);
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
  learnChord();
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
    {
      ...saved,
      queueVersion: CURRENT_QUEUE_VERSION,
      playlistVersion: CURRENT_PLAYLIST_VERSION,
      queue: playlistToLegacyQueue(playlistState),
      playlist: playlistState,
      speed,
      theme,
    },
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
  input.value = "";
  const prior = playlistState;
  const content = await file.text().catch(() => "");
  if (disposed || isPlaying || playlistState !== prior) return;
  const imported = parseImportedPlaylistJson(content);
  if (!imported) {
    notice = "That file doesn’t contain a valid practice queue";
  } else {
    if (!appStateHydrated) queueTouchedBeforeHydration = true;
    playlistState = replacePlaylistEntries(imported.entries, {
      activeEntryId: imported.activeEntryId,
      intentionallyEmpty: imported.intentionallyEmpty,
    });
    syncSessionTransportPlaylist();
    syncExerciseBuilder();
    persist();
    selectMaterial();
    notice =
      imported.entries.length === 0
        ? "Imported empty playlist"
        : `Imported ${imported.entries.length} practice item${imported.entries.length === 1 ? "" : "s"}`;
  }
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
const measureScore = $derived(
  sessionActive ? sessionSegment?.score : stageScore,
);
const measures = $derived(measureScore ? tabBars(measureScore) : []);
const measureOffset = $derived(
  sessionActive ? (sessionSegment?.startBeat ?? 0) : 0,
);
const measureNumber = $derived(
  measureScore
    ? Math.max(
        measures[0]?.number ?? 1,
        Math.min(
          measures.at(-1)?.number ?? 1,
          1 +
            (measureScore.firstBar ?? 0) +
            Math.floor(
              (currentBeatUi - measureOffset - measureScore.pickup + 1e-7) /
                measureScore.beatsPerBar,
            ),
        ),
      )
    : undefined,
);
let measureDraft = $state<string>();
$effect(() => {
  void measureScore;
  measureDraft = undefined;
});
function jumpMeasure(input: HTMLInputElement) {
  if (!measureScore || activePlayback.detached || !input.reportValidity())
    return;
  const target = measureBeat(measureScore, input.valueAsNumber, measureOffset);
  if (target === undefined) return;
  if (
    loopStartBeat !== null &&
    loopEndBeat !== null &&
    (target < loopStartBeat || target >= loopEndBeat)
  )
    loopStartBeat = loopEndBeat = null;
  const resume = isPlaying && !sessionActive;
  seekTo(target);
  measureDraft = undefined;
  input.blur();
  if (resume) void togglePlayback();
}
function seekTo(seek: number) {
  if (sessionActive && sessionTransport) {
    const now = nowMs();
    sessionTransport.seek(seek, now);
    const segment = sessionTransport.sample(now).activeSegment;
    const entry = playlistState.entries.find(
      (item) => item.id === segment?.entryId,
    );
    if (segment && entry) {
      playlistState = selectPlaylistEntry(playlistState, entry.id);
      activateManualSegment(
        segment,
        entry,
        now,
        sessionTransport.clock.beatAt(now),
      );
      partialPass = playheadBeat > segment.startBeat;
      scheduleCues(now);
      persist();
    }
    syncLoopProgress(now);
    return;
  }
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
    if (studyCapture && studyLog && studyLog.changes.length < 5000) {
      const prior = studyLog.changes.at(-1);
      if (prior?.bpm !== bpm || prior.speed !== rate || prior.unit !== unit) {
        const pos = active.at(at);
        studyLog.changes.push({
          lap: pos.lap,
          beat: pos.beat,
          bpm,
          speed: rate,
          unit,
        });
      }
    }
    if (sessionActive && sessionTransport) {
      sessionTransport.setTempo(bpm, at);
      sessionTransport.setSpeed(rate / 100, at);
      scheduleCues(at);
      return;
    }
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
    if (!routine && showRoutine) closeRoutine();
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
  if (lab)
    try {
      personal = readLibrary(localStorage.getItem(songsKey) ?? "[]");
    } catch {
      libraryLocked = true;
    }
  if (lab) {
    catalogSong =
      library.find((item) => item.id === lesson.songId) ?? HIGHWAY_SONGS[0];
    lastSong = catalogSong;
    try {
      if (localStorage.getItem(pitchKey) === "concert") storedPitch = "concert";
      guitarMode = playbackMode(localStorage.getItem(guitarModeKey));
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
  const transportTimer = window.setInterval(() => {
    syncPosition();
    updateMicFloor();
  }, 25);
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
      const restoredPlaylist = migratePersistedPlaylist(state);
      const queueEditedDuringLoad = queueTouchedBeforeHydration;
      playlistState = resolvePlaylistAfterHydration(
        restoredPlaylist,
        playlistState,
        queueEditedDuringLoad,
      );
      syncSessionTransportPlaylist();
      const restoredQueue = playlistToLegacyQueue(playlistState);
      appStateHydrated = true;
      saved = {
        ...state,
        queueVersion: CURRENT_QUEUE_VERSION,
        playlistVersion: CURRENT_PLAYLIST_VERSION,
        queue: restoredQueue,
        playlist: playlistState,
      };
      if (
        state.queueVersion < CURRENT_QUEUE_VERSION ||
        (state.playlistVersion ?? 0) < CURRENT_PLAYLIST_VERSION ||
        queueEditedDuringLoad
      ) {
        void saveAppState($state.snapshot(saved));
      }
      userSpeed = state.speed;
      theme = state.theme;
      srsCards = cards;
      bestScore = Math.max(0, ...Object.values(state.bestScores));
      if (!previewItem && !isPlaying) syncExerciseBuilder(currentItem);
      if (!queueEditedDuringLoad && !isPlaying) selectMaterial();
    },
  );
  animationFrame = requestAnimationFrame(drawFrame);
  const resizeObserver = new ResizeObserver(() => {
    if (highwayCanvas)
      resizeCanvas(highwayCanvas, HIGHWAY_WIDTH, HIGHWAY_HEIGHT, true);
  });
  if (highwayCanvas) resizeObserver.observe(highwayCanvas);
  if (rollCanvas) resizeObserver.observe(rollCanvas);
  window.addEventListener("keydown", handleTransportShortcut);
  return () => {
    disposed = true;
    clearTimeout(cueTimeout);
    window.removeEventListener("pagehide", leave);
    window.removeEventListener("keydown", handleTransportShortcut);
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

{#snippet homeLink()}
<a data-part="Header.Home" class="app-mark" href="#practice" title="Return to practice" aria-label="Practice home">P</a>
{/snippet}
{#snippet feedbackStats()}
<div data-part="Feedback.Stats" class="header-stats">
<span data-part="Feedback.Accuracy" title="Accuracy on your last completed pass">{@render uiIcon("target")} {accuracy === null ? "-" : Math.round(accuracy * 100) + "%"}
</span>
<span data-part="Feedback.Stars" title="Mastery stars for the last pass">{@render uiIcon("medal")} {starOptions[stars]}
</span>
<span data-part="Feedback.Best" title="Best recorded accuracy">{@render uiIcon("trend")} {Math.round(bestScore * 100)}
</span>
</div>
{/snippet}
{#snippet settingsButton()}
{#if visible("settings")}
<button disabled={!enabled("settings")} data-part="Settings" class="settings-toggle" type="button" onclick={openSettings} title="Open practice settings" aria-label="Settings">{@render uiIcon("gear")}
</button>
{/if}
{/snippet}
{#snippet laneTitle()}
<div data-part="Stage.Title" class="lane-heading"><h1>{song?.title ?? (activePlayback.detached && sessionSegment ? sessionSegment.title : currentItem ? itemTitle(currentItem) : "Play to try Ode to Joy")}</h1>
<span data-part="Stage.Status" class="ready-indicator"><i></i>{recording==="recording" ? "● REC" : isPlaying ? "PLAYING" : "READY"}
</span>
</div>
{/snippet}
{#snippet timingFeedback()}
<div data-part="Feedback.Timing" class="lane-position">
<span class="timing-readout" style:visibility={studyView.timing || !isPlaying ? "visible" : "hidden"} class:timing-perfect={lastFeedbackTone==="perfect"} class:timing-early={lastFeedbackTone==="early"} class:timing-late={lastFeedbackTone==="late"} class:timing-miss={lastFeedbackTone==="miss"} aria-live="polite">{simulation || (inHighway && lastFeedbackTone==="perfect" ? "Playing" : lastFeedback)}
</span>
<span>{Math.min(Math.floor(currentBeatUi)+1, Math.max(1,totalBeats))} / {Math.max(1,totalBeats)}
</span>
</div>
{/snippet}
{#snippet speedSlider(showValue: boolean)}
<label data-part="Transport.Speed" class="speed-slider">
<input title="Adjust playback speed" disabled={speedLocked} type="range" {...playbackSpeedRange} value={speed} oninput={(e)=>changeSpeed(e.currentTarget.valueAsNumber)} aria-label="Speed"/>{#if showValue}<output>{speed}%</output>{/if}
</label>
{/snippet}
{#snippet speedPresets()}
<div data-part="Transport.Presets" class="speed-presets" inert={speedLocked||!enabled("presets")}>
{#each playbackPresets as preset}
<button type="button" data-part={"Transport.Speed."+preset.value} title="Set playback speed to {preset.label}" aria-pressed={speed === preset.value} class:speed-active={speed === preset.value} onclick={()=>changeSpeed(preset.value)}>{preset.label}
</button>
{/each}
</div>
{/snippet}
{#snippet micControls()}
  {#if recording==="recording"}
<Button onclick={()=>takes.stop()}>Stop REC</Button>
{/if}
  {#if lab}
    <MicrophoneInput status={micStatus} level={micLevel} clipping={micClipping}
      message={micMessage} disabled={!enabled("microphone")} onclick={toggleMic} />
    {#if micStatus==="listening"}
      <div class="input-readout" data-part="Audio.Detection">
        <strong>{liveNote!==null ? pitchLabel(liveNote) : micLevel ? "Unclear" : "Ready"}</strong>
        <span>{monitorLabel}</span>
      </div>
    {/if}
  {:else}
  <button type="button" data-part="Audio.Connect" class="mic-icon-button" class:mic-on={micStatus==="listening"} class:mic-hearing={(micStatus==="listening" || micStatus==="calibrating") && micLevel > 0} onclick={toggleMic} aria-label={micStatus==="off" || micStatus==="error" ? "Start microphone" : "Stop microphone"} title={micPitchClarity===null ? `Input ${micLevel}/10 · no pitch detected · ${micMessage}` : `Input ${micLevel}/10 · pitch clarity ${micPitchClarity}/10 · ${micMessage}`}>
<span class="mic-symbol">{@render uiIcon("mic")}
</span>
</button>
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
  {/if}
{/snippet}
{#snippet uiIcon(name: string)}
  <svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    {#if name === "play"}<path d="m8 5 11 7-11 7z" fill="currentColor" stroke="none" />
    {:else if name === "pause"}<path d="M8 5v14M16 5v14" stroke-width="3" />
    {:else if name === "previous"}<path d="M5 5v14m14-14-10 7 10 7z" />
    {:else if name === "next"}<path d="M19 5v14M5 5l10 7-10 7z" />
    {:else if name === "stop"}<rect x="6" y="6" width="12" height="12" rx="1.5" fill="currentColor" stroke="none" />
    {:else if name === "loop"}<path d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4m14-1v2a3 3 0 0 1-3 3H3" />
    {:else if name === "metronome"}
      <path d="M9.6 4.2A2 2 0 0 1 11.5 3h1a2 2 0 0 1 1.9 1.2l4.2 13.8A2 2 0 0 1 16.7 20.5H7.3a2 2 0 0 1-1.9-2.5L9.6 4.2z" />
      <path d="M8.6 17.5h6.8" />
      <g class="metronome-arm">
        <path d="M12 17.5 16.6 5.6" />
        <rect x="13.4" y="8.2" width="3.8" height="2" rx="1" transform="rotate(21 15.3 9.2)" fill="currentColor" stroke="none" />
      </g>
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
    {:else if name === "guitar"}
      <path d="M11 5 6 9H3a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h3l5 4a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1z" />
      {#if guitarSound}
        <path d="M15.5 8.5a5 5 0 0 1 0 7" />
        <path d="M18.5 5.5a9 9 0 0 1 0 13" />
      {:else}
        <path d="m16 9.5 5 5m0-5-5 5" />
      {/if}
    {/if}
  </svg>
{/snippet}

<div class="practice-app" class:lab use:practiceHints={lab} data-part="Practice" class:light={theme === "light"} class:playing={isPlaying} class:recording={recording==="recording"}>
{#if lab && visible("microphone")}
  <GuitarTuner bind:this={tuner} status={micStatus} message={micMessage} connect={toggleMic} finish={finishTuner} input={preferredInput} changeInput={changeTunerInput} reference={tunerReference}/>
{/if}
{#if visible("header") && !lab}
<header inert={!enabled("header")} data-part="Header" class="app-header">
{@render homeLink()}
{#if visible("stats")}{@render feedbackStats()}{/if}
<div class="header-actions">{@render settingsButton()}</div>
</header>
{/if}
<main id="practice" class="practice-layout" class:noSession={!visible("session")}>
<dialog data-part="Settings" bind:this={settingsDialog} class="settings-modal" aria-labelledby="settings-title" onclose={handleSettingsClose}>
  <div class="settings-shell">
    <header data-part="Settings.Title" class="settings-heading">
      <div class="settings-heading-text">
        <strong id="settings-title">{lab ? "Practice settings" : "Settings"}</strong>
        <span class="settings-subtitle">{lab ? "Choose how practice looks, sounds, and responds." : "Adjust appearance, playback, input, and developer tools."}</span>
      </div>
      <button type="button" class="settings-close" onclick={closeSettings} data-part="Settings.Close" title="Close settings" aria-label="Close settings">×</button>
    </header>
    <div class="settings-body">
      <div class="settings-sidebar">
        <SettingsNav items={SETTINGS_CATEGORIES} active={settingsCategory} idPrefix="settings" ariaLabel="Settings categories" orientation={compactSettingsNav ? "horizontal" : "vertical"} visible={showSettings} onSelect={selectSettingsCategory} />
      </div>
      <div class="settings-content" bind:this={settingsContentEl}>

        <div class="settings-pane" id="settings-panel-practice" role="tabpanel" aria-labelledby="settings-tab-practice" hidden={settingsCategory !== "practice"} tabindex="0">
          {#if lab}
            <SettingsGroup title="Playlist">
              <SettingsRow label="Import playlist" description="Replace the current queue with a saved JSON playlist.">
                <input hidden type="file" accept="application/json,.json" bind:this={playlistFile} onchange={importSession}/>
                <Button variant="secondary" disabled={isPlaying || !appStateHydrated} onclick={()=>playlistFile?.click()}>Import JSON</Button>
              </SettingsRow>
            </SettingsGroup>
          {/if}
          {#if lab && visible("feedback")}
            {@const chordPractice = playlistChord || (mixedStudy && song?.notes.some(n=>n.strum))}
            <SettingsGroup title="Practice focus" description="Set the goal and tolerance used for live feedback.">
              <SettingsRow label="Chord goal" forId="settings-chord-goal" dataPart="Settings.StudyGoal">
                <Select id="settings-chord-goal" label="Chord goal" hideLabel value={goal} disabled={!chordPractice||isPlaying||!appStateHydrated||!enabled("feedback")||simulating} onchange={(value)=>setStudyGoal(value)} options={[
                  { value: "foundation", label: "Foundation · strum" },
                  { value: "developing", label: "Developing · chord tones" },
                  { value: "mastery", label: "Mastery · tones and timing" },
                ]} />
              </SettingsRow>
              {#if chordPractice}
                <p class="ui-settings-help">{goal==="foundation"?"You can participate in music. Strum with the beat.":goal==="developing"?"Two clear chord tones together count as progress if no other tones conflict.":"Match the chord tones and the beat."}
                  {#if monitorLabel==="Timed"} On time within ±{goalTolerance[goal]} ms.{:else} Timing off · mute backing and click, then measure delay for timing.{/if}
                </p>
              {:else}
                <p class="ui-settings-help">Choose a strummed chord or song to use chord goals.</p>
              {/if}
            </SettingsGroup>
            {#if song && mixedStudy}
              <SettingsGroup title="Live feedback" description="Tune how much guidance appears while a mixed study listens.">
                <SettingsRow label="Live feedback" forId="settings-live-feedback" dataPart="Settings.StudyDetail">
                  <Select id="settings-live-feedback" label="Live feedback" hideLabel value={studyView.detail} disabled={!appStateHydrated||!enabled("feedback")||simulating} onchange={(value)=>setStudyDetail(value)} options={[
                    { value: "detailed", label: "Detailed · result and timing" },
                    { value: "brief", label: "Brief · short cues and marks" },
                    { value: "marks", label: "Marks only" },
                    { value: "off", label: "Off" },
                  ]} />
                </SettingsRow>
                <p class="ui-settings-help">Changes live feedback in mixed studies. Listening and diagnostic reports stay the same.</p>
                {#if shapes.length && enabled("microphone")}
                  <details class="settings-details" ontoggle={(event)=>{if(!event.currentTarget.open)learnChord()}}>
                    <summary>Chord calibration · {tuner?.chordStatus() ?? "Optional"}</summary>
                    <div class="settings-details-body">
                      <Checkbox label="Use learned chords and string response" bind:checked={useProfiles} disabled={isPlaying} />
                      {#if isPlaying || micStatus!=="listening"}
                        <p class="ui-settings-help">Pause and connect your microphone to learn chords.</p>
                      {:else if learning}
                        <p class="settings-learning-readout">{learning.notes[0]?.chord} · {shapeKey(learning).replaceAll(",", " ")} · {examples.length}/3</p>
                        <p class="ui-settings-help">Strum naturally three times, alternating down and up. Mute between strokes. {learnHint}</p>
                        <div class="settings-action-row">
                          <Button variant="secondary" onclick={()=>learnChord()}>Cancel</Button>
                        </div>
                      {:else}
                        <p class="ui-settings-help">Optional · Three clear strums per shape. Only pitch numbers are saved with this guitar on this input.</p>
                        {#each shapes as g (shapeKey(g))}
                          <div class="settings-action-row">
                            <Button variant="secondary" disabled={!tuner?.canLearn()||!!review||simulating} onclick={()=>learnChord(g)}>{tuner?.chordProfiles()?.[shapeKey(g)]?"Relearn":"Learn"} {g.notes[0]?.chord} · {shapeKey(g).replaceAll(",", " ")}</Button>
                            {#if tuner?.chordProfiles()?.[shapeKey(g)]}<Button variant="secondary" onclick={()=>tuner?.storeChord(shapeKey(g),[])}>Forget {g.notes[0]?.chord}</Button>{/if}
                          </div>
                        {/each}
                      {/if}
                    </div>
                  </details>
                {/if}
                <p class="ui-settings-help" data-part="Settings.StudyFeedback">{studyLabel(song)} · Live microphone feedback only. Matches indicate audible pitches or rhythm. Fingering and technique are ungraded. Wait mode is available for single-note songs. Downstroke: thick to thin strings. Upstroke: thin to thick.</p>
              </SettingsGroup>
            {/if}
            {#if song && !mixedStudy}
              <SettingsGroup title="Timing tolerance">
                <p class="ui-settings-help" data-part="Settings.TimingTolerance">On time is within ±{ON_TIME_MS} ms. The microphone can match a nearby note after a miss. Leave at least {REPEAT_GAP_MS} ms between repeated attacks.</p>
              </SettingsGroup>
            {/if}
          {:else}
            <EmptyState title="No practice controls here" description="Practice focus and live feedback settings appear when feedback is visible in Practice Lab." />
          {/if}
        </div>

        <div class="settings-pane" id="settings-panel-playback" role="tabpanel" aria-labelledby="settings-tab-playback" hidden={settingsCategory !== "playback"} tabindex="0">
          {#if lab && visible("diagnostics")}
            <SettingsRow label="Practice diagnostics" description="Record the expected notes, detected inputs, and feedback for a practice pass.">
              <Button variant="secondary" onclick={()=>selectSettingsCategory("diagnostics")}>Open diagnostics</Button>
            </SettingsRow>
          {/if}
          {#if visible("countIn") || visible("drums") || visible("gap") || (visible("guitar") && (!lab || stageScore)) || (lab && stageScore && view !== "lane" && visible("tempoUnit"))}
            {#if (lab && stageScore && view !== "lane" && visible("tempoUnit")) || visible("countIn") || visible("drums") || visible("gap")}
              <SettingsGroup title="Tempo and pulse" description="Control the pulse and the layers that accompany playback.">
                {#if sessionActive && visible("loop")}
                  <Select label="Playlist loop scope" value={loopScope} disabled={!enabled("loop")} onchange={chooseSessionLoopScope} options={[
                    { value: "session", label: "Full playlist" },
                    { value: "entry", label: "Current entry" },
                    { value: "remaining", label: "Current entry to end" },
                  ]} />
                {/if}
                {#if lab && stageScore && view !== "lane" && visible("tempoUnit")}
                  <SettingsRow label="Tempo unit" forId="settings-tempo-unit" dataPart="Transport.Unit">
                    <Select id="settings-tempo-unit" label="Tempo unit" hideLabel value={tempoUnit === 1.5 ? "1.5" : "1"} disabled={!enabled("tempoUnit")||!!lesson.locks?.tempoUnit} onchange={(value)=>preferredUnit=value==="1.5"?1.5:1} options={[
                      { value: "1", label: "Quarter" },
                      { value: "1.5", label: "Dotted quarter" },
                    ]} />
                  </SettingsRow>
                {/if}
                {#if visible("countIn")}
                  <PulseSetting dataPart="Audio.countIn" checked={countIn} disabled={!enabled("countIn")} onchange={(checked)=>{countIn=checked;}} />
                {/if}
                {#if visible("drums")}
                  <PulseSetting dataPart="Audio.drums" checked={drums} disabled={!enabled("drums")} onchange={(checked)=>{drums=checked;scheduleCues();}} />
                {/if}
                {#if visible("gap")}
                  <PulseSetting dataPart="Audio.gap" checked={gap} disabled={!enabled("gap")} onchange={(checked)=>{gap=checked;scheduleCues();}} />
                {/if}
              </SettingsGroup>
            {/if}
            {#if visible("guitar") && (!lab || stageScore)}
              <SettingsGroup title="Guitar sound" description="Choose the playback instrument and its level.">
                {#if !lab}
                  <SettingsRow label="Guitar sound" description="Use the synthesized guitar tone for playback." dataPart="Audio.guitar">
                    <Switch label="Guitar sound" hideLabel checked={guitarSound} disabled={!enabled("guitar")||guitarLoading} onchange={()=>{void toggleGuitar();}} />
                  </SettingsRow>
                {/if}
                <SettingsRow label="Playback mode" forId="settings-guitar-mode" dataPart="Audio.Guitar.Mode" description="Precise follows written durations. Natural lets strings ring. Performance adds phrasing and resonance.">
                  <Select id="settings-guitar-mode" label="Playback mode" hideLabel value={guitarMode} disabled={!enabled("guitar")||guitarLoading} onchange={setGuitarMode} options={PLAYBACK_MODES} />
                </SettingsRow>
                {#if lab && stageScore}
                  <SettingsRow label="Playback instrument" forId="settings-guitar-instrument" dataPart="Audio.Guitar.Instrument">
                    <Select id="settings-guitar-instrument" label="Playback instrument" hideLabel value={guitarInstrument} disabled={!enabled("guitar")||guitarLoading} onchange={(value)=>setGuitarInstrument(value)} options={INSTRUMENTS.map((instrument)=>({ value: instrument.id, label: instrument.label }))} />
                  </SettingsRow>
                  <SettingsRow label="Guitar volume" forId="settings-guitar-volume" dataPart="Audio.Guitar.Volume">
                    <Slider id="settings-guitar-volume" label="Guitar volume" hideLabel value={guitarVolume} min={0} max={100} step={1} unit="%" disabled={!enabled("guitar")} oninput={(value)=>setGuitarVolume(value)} />
                  </SettingsRow>
                  {#if guitarLoading || guitarError}
                    <span class="settings-status" role="status" data-tone={guitarError ? "error" : "warn"}>{guitarLoading ? "Loading guitar samples…" : guitarError}</span>
                  {/if}
                {/if}
              </SettingsGroup>
            {/if}
          {:else}
            <EmptyState title="No playback controls here" description="Playback options appear when the transport or accompaniment is available." />
          {/if}
        </div>

        <div class="settings-pane" id="settings-panel-notation" role="tabpanel" aria-labelledby="settings-tab-notation" hidden={settingsCategory !== "notation"} tabindex="0">
          {#if lab && stageScore && view !== "lane" && ((view === "staff-fret" && visible("labels")) || (view.startsWith("staff") && visible("pitch")) || (view !== "staff" && view !== "classic" && visible("degreeRoot")) || visible("layers"))}
            {#if (view === "staff-fret" && visible("labels")) || (view.startsWith("staff") && visible("pitch"))}
              <SettingsGroup title="Staff and note labels" description="Control how notes are named on the staff and fretboard.">
                {#if view === "staff-fret" && visible("labels")}
                  <SettingsRow label="Fret labels" forId="settings-fret-labels" dataPart="Stage.Fretboard.Labels">
                    <Select id="settings-fret-labels" label="Fret labels" hideLabel value={fretLabels} disabled={!enabled("labels")||!!lesson.locks?.fretLabels} onchange={(value)=>preferredLabels=value as typeof fretLabels} options={[
                      { value: "name", label: "Note" },
                      { value: "degree", label: "Degree" },
                      { value: "none", label: "None" },
                    ]} />
                  </SettingsRow>
                {/if}
                {#if view.startsWith("staff") && visible("pitch")}
                  <SettingsRow label="Staff pitch" description="Show written guitar pitch or concert pitch." forId="settings-staff-pitch" dataPart="Stage.Staff.Pitch">
                    <Select id="settings-staff-pitch" label="Staff pitch" hideLabel value={pitch} disabled={!enabled("pitch")||!!lesson.locks?.pitch} onchange={(value)=>setPitch(value)} options={[
                      { value: "guitar", label: "Guitar" },
                      { value: "concert", label: "Concert" },
                    ]} />
                  </SettingsRow>
                {/if}
              </SettingsGroup>
            {/if}
            {#if (view !== "staff" && view !== "classic" && visible("degreeRoot")) || visible("layers")}
              <SettingsGroup title={view !== "staff" && view !== "classic" && visible("degreeRoot") ? "Musical reference and layers" : "Musical layers"} description={view !== "staff" && view !== "classic" && visible("degreeRoot") ? "Choose the reference key and the musical layers shown on screen." : "Choose the musical layers shown on screen."}>
                {#if view !== "staff" && view !== "classic" && visible("degreeRoot")}
                  <SettingsRow label="Degree reference" forId="settings-degree-reference" dataPart="Stage.DegreeRoot">
                    <Select id="settings-degree-reference" label="Degree reference" hideLabel value={String(degreeRoot)} disabled={!enabled("degreeRoot")||lesson.locks?.degreeRoot!==undefined} onchange={(value)=>preferredRoot=value==="chord"?"chord":Number(value)} options={[
                      { value: "chord", label: "Chord root" },
                      ...ROOT_NAMES.map((name, i) => ({ value: String(i), label: name })),
                    ]} />
                  </SettingsRow>
                {/if}
                {#if visible("layers")}
                  <fieldset class="settings-checkbox-grid" data-part="Stage.Layers" disabled={!enabled("layers")}>
                    <legend>Musical layers</legend>
                    {#each layers as layer}
                      {#if !lesson.hiddenLayers?.includes(layer) && layerAvailable(view, layer)}
                        <Checkbox label={layerNames[layer]} dataPart={"Stage.Layers." + layer} checked={shown[layer]} disabled={lesson.locks?.layers?.[layer]!==undefined} onchange={(checked)=>{options[layer]=checked;}} />
                      {/if}
                    {/each}
                  </fieldset>
                {/if}
              </SettingsGroup>
            {/if}
          {:else}
            <EmptyState title="No notation controls here" description="Staff, degree, and layer options appear when notation is visible in Practice Lab." />
          {/if}
        </div>

        <div class="settings-pane" id="settings-panel-visualization" role="tabpanel" aria-labelledby="settings-tab-visualization" hidden={settingsCategory !== "visualization"} tabindex="0">
          {#if (lab && song?.id === GESTURE_STUDY.id && visible("techniques") && visible("guitar")) || (lab && stageScore && view !== "lane" && ((visible("follow") && shown.pulse) || (view !== "staff" && visible("colors"))))}
            {#if lab && stageScore && view !== "lane" && ((visible("follow") && shown.pulse) || (view !== "staff" && visible("colors")))}
              <SettingsGroup title="Visual motion and color" description="Tune how the stage follows the beat and colors notes.">
                {#if visible("follow") && shown.pulse}
                  <SettingsRow label="Tempo ball follows" forId="settings-follow" dataPart="Stage.Follow">
                    <Select id="settings-follow" label="Tempo ball follows" hideLabel value={follow} disabled={!enabled("follow")||!!lesson.locks?.follow} onchange={(value)=>preferredFollow=value==="beat"?"beat":"notes"} options={[
                      { value: "notes", label: "Attacks" },
                      { value: "beat", label: "Beat" },
                    ]} />
                  </SettingsRow>
                {/if}
                {#if view !== "staff" && visible("colors")}
                  <SettingsRow label="Color mode" forId="settings-color-mode" dataPart="Stage.Colors">
                    <Select id="settings-color-mode" label="Color mode" hideLabel value={colors} disabled={!enabled("colors")||!!lesson.locks?.colors} onchange={(value)=>preferredColors=value==="degree"?"degree":"layers"} options={[
                      { value: "degree", label: "Scale degrees" },
                      { value: "layers", label: "SPJ layers" },
                    ]} />
                  </SettingsRow>
                {/if}
              </SettingsGroup>
            {/if}
            {#if lab && song?.id === GESTURE_STUDY.id && visible("techniques") && visible("guitar")}
              <SettingsGroup title="Technique guide" description="Preview the articulation gestures used in this study.">
                <details class="settings-details" data-part="Stage.Techniques">
                  <summary>Technique guide</summary>
                  <div class="settings-technique-list">
                    {#each songAttacks(GESTURE_STUDY) as attack (attack.id)}
                      {@const technique="midi" in attack ? attack.gesture?.articulation : "Muted strum"}
                      {#if technique}
                        <Button variant="secondary" dataPart={"Stage.Techniques." + attack.id} disabled={!enabled("techniques")||!enabled("guitar")||!enabled("transport")||waitMode} onclick={()=>auditionTechnique(attack.beat)}>{attack.beat+1} · {technique}</Button>
                      {/if}
                    {/each}
                  </div>
                </details>
              </SettingsGroup>
            {/if}
          {:else}
            <EmptyState title="No visualization controls here" description="Stage motion, color, and technique options appear in Practice Lab." />
          {/if}
        </div>

        <div class="settings-pane" id="settings-panel-input" role="tabpanel" aria-labelledby="settings-tab-input" hidden={settingsCategory !== "input"} tabindex="0">
          {#if visible("microphone")}
            <SettingsGroup title="Microphone" description="Input and private takes stay on this device." dataPart="Audio">
              <div class="settings-status-row">
                <span data-part="Audio.Status" role="status" class="settings-status" data-tone={micStatus==="listening" ? "ok" : micStatus==="error" ? "error" : micStatus==="calibrating" ? "warn" : "muted"}>{micMessage}</span>
              </div>
              <div data-part="Settings.Audio.Connect" class="settings-action-row">
                <Button variant={micStatus==="listening" || micStatus==="calibrating" ? "secondary" : "primary"} disabled={!enabled("microphone")} onclick={toggleMic}>{micStatus==="listening" || micStatus==="calibrating" ? "Disconnect input" : "Connect and calibrate input"}</Button>
              </div>
              {#if micStatus === "listening"}
                <p class="settings-mode-note">{measuredDelay(delayText)===null || clickEnabled || drums || guitarSound ? "Play along · pitch monitor only" : "Play along · timing enabled"}</p>
                {#if visible("delay")}
                  <SettingsRow label="Measured round-trip delay" description="Pause to enter your measured value (0–1000). Mute click, drums and guitar to score. Wait mode can check pitch without delay." forId="input-delay" dataPart="Audio.Delay">
                    <TextField id="input-delay" label="Measured round-trip delay (ms)" hideLabel disabled={measuring||isPlaying||!enabled("delay")} bind:value={delayText} placeholder="Unknown" />
                  </SettingsRow>
                {/if}
                {#if lab && enabled("delay")}
                  <div class="settings-measure-row" data-part="Audio.MeasureDelay">
                    <div class="settings-action-row">
                      <Button variant="secondary" disabled={isPlaying||recording==="recording"||recording==="finishing"} onclick={()=>measuring?cancelMeasurement():measureLatency()}>{measuring?"Cancel measurement":"Measure delay"}</Button>
                    </div>
                    <span class="settings-status" role="status" data-tone={measuring ? "warn" : delayResult.startsWith("Measured") ? "ok" : delayResult ? "error" : "muted"}>{measuring?"Listening for tones…":delayResult}</span>
                    <p class="ui-settings-help">Use speakers the mic can hear. Stay quiet for three short tones. No audio is saved.</p>
                  </div>
                {/if}
              {/if}
            </SettingsGroup>
            {#if visible("recording")}
              <SettingsGroup title="Private takes" description="Up to two takes, 2 minutes each. Held in this tab until you delete them or reload. Excluded from export.">
                <div data-part="Audio.Record" class="settings-action-row">
                  <Button variant="secondary" disabled={micStatus!=="listening" || measuring || !enabled("recording") || recording==="finishing" || (recording!=="recording" && takeUrls.length>=2)} onclick={toggleRecording}>{recording==="recording" ? "Stop recording" : recording==="finishing" ? "Finishing…" : "Record private take"}</Button>
                </div>
                {#if micStatus!=="listening"}<small>Connect and calibrate your input to record a take.</small>{/if}
                {#if recording==="error"}
                  <span class="settings-status" role="status" data-tone="error">Recording unavailable. You can keep practising.</span>
                {/if}
                {#if review}
                  <div class="settings-action-row">
                    <Button onclick={stopReview}>Stop listening</Button>
                  </div>
                {/if}
                {#each takeUrls as url, index (url)}
                  <div class="settings-take-row" data-part={"Audio.Take."+(index+1)}>
                    <Button variant="outlined" disabled={!enabled("recording")} onclick={()=>reviewTake(url)}>Listen to take {index+1}</Button>
                    <Button variant="danger" onclick={() => {stopReview(); takes.delete(url);}}>Delete take {index+1}</Button>
                  </div>
                {/each}
              </SettingsGroup>
            {/if}
          {:else}
            <EmptyState title="No input controls here" description="Microphone and recording options appear when input is available for this activity." />
          {/if}
        </div>

        <div class="settings-pane" id="settings-panel-appearance" role="tabpanel" aria-labelledby="settings-tab-appearance" hidden={settingsCategory !== "appearance"} tabindex="0">
          {#if visible("theme")}
            <SettingsGroup title="Appearance" description="Choose the color theme used across the practice space.">
              <SettingsRow label="Light theme" description="Switch between dark and light appearance." dataPart="Settings.Theme">
                <Switch label="Light theme" hideLabel checked={theme === "light"} disabled={!enabled("theme")} onchange={(checked)=>{theme=checked?"light":"dark";persist();}} />
              </SettingsRow>
            </SettingsGroup>
          {:else}
            <EmptyState title="No appearance controls here" description="Theme controls appear when appearance settings are visible." />
          {/if}
        </div>

        <div class="settings-pane" id="settings-panel-diagnostics" role="tabpanel" aria-labelledby="settings-tab-diagnostics" hidden={settingsCategory !== "diagnostics"} tabindex="0">
          {#if lab && visible("diagnostics")}
            {#if enabled("diagnostics") && (practiceTitle || report || studyLog)}
              <section class="practice-report" data-part="Diagnostics.Pass">
                <strong>Practice report</strong>
                {#if tracing || studyCapture}
                  <small>Recording diagnostics · {tracing ? "Pass" : "Loop"} {loopNumber} · No audio saved</small>
                  <Button variant="secondary" onclick={()=>{syncPosition();pausePlayback()}}>Pause and review</Button>
                {:else}
                  {#if session && report}
                    <small>{report.settings.song} · {session.matched}/{session.reviewed} matched across {session.loops.length} {session.loops.length===1?"pass":"passes"}</small>
                    <Select label="Review pass" hideLabel value={String(selectedLoop)} onchange={(value)=>{selectedLoop=Number(value);}} options={session.loops.map((item, i)=>({ value: String(i), label: `Pass ${item.number} · ${item.settings.song} · ${item.matched}/${item.reviewed} matched · ${item.reason}` }))} />
                    <small>{report.settings.mode} · {report.attempts.length} attempts · {report.input.gaps} input gaps</small>
                    {#if report.input.events.some(event=>event.status==="calibrating")}
                      <small>Microphone calibration restarted during this loop.</small>
                    {/if}
                    <div class="report-counts">
                      {#each Object.entries(report.counts) as [name, count]}
                        <span>{name} <b>{count}</b></span>
                      {/each}
                    </div>
                    <small>Missed means a wrong pitch was marked. Ghost means no accepted match by the deadline. Pending notes weren’t graded.</small>
                    <details>
                      <summary>Review notes · {report.attempts.length} attempts</summary>
                      <div class="report-table">
                        <table>
                          <thead><tr><th>#</th><th>Note</th><th>Heard</th><th>Result</th><th>Δ ms</th><th>Source</th></tr></thead>
                          <tbody>
                            {#each report.notes as n}
                              {@const heard=report.attempts.find(a=>a.target===n.index && a.source==="mic" && (n.outcome==="missed"?a.decision==="wrong pitch":a.decision==="monitor"||a.decision==="scored"||a.decision==="outside window"))}
                              <tr><td>{n.index+1}</td><td>{n.expected}</td><td>{n.source==="mic"?heard?.heard??"—":"—"}</td><td>{n.outcome}</td>
                                <td>{n.offsetMs===null?"—":(n.offsetMs>0?"+":"")+Math.round(n.offsetMs)}</td><td>{n.source??"—"}</td></tr>
                            {/each}
                          </tbody>
                        </table>
                      </div>
                    </details>
                    {#if report.dropped}<small>{report.dropped} extra attempts omitted.</small>{/if}
                  {:else if studyLog}
                    <small>{studyLog.title}{studyLog.pattern ? " · "+studyLog.pattern : ""} · {studyLog.observations.length} observations · {studyLog.lastLap+1} loops</small>
                    <Select label="Review loop" hideLabel value={String(studyLoop)} onchange={(value)=>{studyLoop=Number(value);}} options={Array.from({length:studyLog.lastLap+1},(_,i)=>({ value: String(i), label: `Loop ${i+1}` }))} />
                    {#if studyLog.observations.length>=5000}<small>Capture stopped at 5,000 observations.</small>{/if}
                    {#if reviewedStudy.length}
                      <details>
                        <summary>Review notes · {reviewedStudy.length} observations</summary>
                        <div class="report-table"><table>
                          <thead><tr><th>Target beat</th><th>Heard beat</th><th>Goal</th><th>Feedback</th></tr></thead>
                          <tbody>{#each reviewedStudy as o}
                            <tr><td>{o.targetBeat.toFixed(2)}</td><td>{o.attackBeat?.toFixed(2) ?? "—"}</td><td>{o.goalMet==null?o.mark==="hit"?"Heard":"—":o.goalMet?o.goal==="developing"&&!o.matched?"Progress":"Met":"Practice"}</td><td>{o.feedback}</td></tr>
                          {/each}</tbody>
                        </table></div>
                      </details>
                    {:else}<small>No observations in this loop. Check the microphone and start a diagnostic pass before playing.</small>{/if}
                  {/if}
                  {#if studyLog || report}
                    <div class="settings-action-row">
                      <Button variant="secondary" onclick={studyLog?downloadStudy:downloadTrace}>Download JSON</Button>
                      <Button variant="danger" onclick={clearReport}>Clear</Button>
                    </div>
                  {/if}
                  {#if practiceTitle && !simulating && enabled("transport")}
                    {#if intonation}
                      <small>Intonation assistance · {intonation.size} positions · Pitch only. Opening the tuner or disconnecting clears it.</small>
                      <Button variant="secondary" disabled={isPlaying} onclick={()=>intonation=undefined}>Clear intonation</Button>
                    {:else if availableIntonation?.size}
                      <Button variant="secondary" disabled={isPlaying} onclick={()=>intonation=availableIntonation}>Use this guitar’s intonation · {availableIntonation.size} positions</Button>
                    {:else if practiceTitle===FRET_CHECK.title || session?.loops.some(l=>l.settings.song===FRET_CHECK.title)}
                      <small>Optional intonation calibration · Record at least three complete Fret &amp; Chord Check passes on one guitar, in Pitch only at 60 BPM and 1× with click and backing off. Only stable positions qualify.</small>
                    {/if}
                    <small>Pause to review, then press Play to continue. Download JSON includes all recorded passes. No audio saved.</small>
                    {#if mixedStudy}<small>Up to 5,000 observations. Practice goals do not affect your score.</small>{/if}
                    <small>Mic · {micStatus==="listening"?monitorLabel:micStatus}
                      {#if micStatus==="listening" && !waitMode && (clickEnabled||drums||guitarSound||measuredDelay(delayText)===null)}
                        · For timed scoring, mute click and backing and set a measured delay. Other offsets are estimates.
                      {/if}
                    </small>
                    <div class="settings-action-row">
                      <Button disabled={measuring||isPlaying||micStatus==="calibrating"} onclick={startTrace}>{report||studyLog?"Replace with new session":"Start diagnostic pass"}</Button>
                    </div>
                  {/if}
                {/if}
              </section>
            {/if}
            {#if song}
              <SettingsGroup title="Simulation" description="Preview feedback and diagnostics without scoring a real pass.">
                <SettingsRow label="Simulated feedback" description="Replay a scenario on the next run." forId="settings-simulated-feedback" dataPart="Diagnostics.Scenario">
                  <Select id="settings-simulated-feedback" label="Simulated feedback" hideLabel value={scenario} disabled={!enabled("diagnostics")||waitMode} onchange={(value)=>{resetPass();scenario=value as LabScenario|"off";}} options={[
                    { value: "off", label: "Off" },
                    ...["on-time","early","late","silent","wrong","recover"].map((value)=>({ value, label: value })),
                  ]} />
                </SettingsRow>
              </SettingsGroup>
            {/if}
            <SettingsGroup title="Review tools">
              <SettingsRow label="Mock Loop sandbox" description="Inspect simulated feedback and diagnostics.">
                <a inert={!enabled("diagnostics")} data-part="Diagnostics" class="styleguide-link" href="/uistyleguide#sg-mock-loop">Mock Loop · simulation</a>
              </SettingsRow>
            </SettingsGroup>
          {:else}
            <EmptyState title="No diagnostics here" description="Practice reports, simulated feedback, and diagnostic tools appear in Practice Lab." />
          {/if}
        </div>

        <div class="settings-pane" id="settings-panel-developer" role="tabpanel" aria-labelledby="settings-tab-developer" hidden={settingsCategory !== "developer"} tabindex="0">
          {#if !lab || visible("links")}
            <SettingsGroup title="Developer tools" description="Jump to shared component and practice lab references.">
              {#if !lab}
                <SettingsRow label="Practice Lab" description="Open guided lessons, diagnostics, and lab tools.">
                  <a data-part="PracticeLab" class="styleguide-link" href="/practice-lab">Practice Lab</a>
                </SettingsRow>
              {/if}
              {#if visible("links")}
                <SettingsRow label="UI styleguide" description="Open the shared UI components and design tokens page.">
                  <a inert={!enabled("links")} data-part="Settings.Styleguide" class="styleguide-link" href="/uistyleguide" title="Open the shared UI components page">UI styleguide</a>
                </SettingsRow>
              {/if}
            </SettingsGroup>
          {:else}
            <EmptyState title="No developer links here" description="Component and developer references appear when links are visible." />
          {/if}
        </div>

      </div>
    </div>
  </div>
</dialog>
{#if visible("session")}
{#snippet rhythmButton()}
    <button type="button" data-part="Session.Rhythm" aria-haspopup="dialog" aria-label={"Open "+builderTab+" rhythm selector · "+rhythmLabel} aria-expanded={rhythmOpen} aria-controls="song-rhythm" onclick={e=>{
      if(builderTab==="song")libraryRhythms[lastSong.id]=selectedRhythm;
      rhythmAnchor=e.currentTarget;
      previewTempo=tempo;
      rhythmOpen=true;
      rhythmDialog?.showModal();
      positionRhythm();
    }}>{rhythmLabel} ☷</button>
{/snippet}
<section inert={!enabled("session")} data-part="Session" role="group" aria-label="Exercise picker and upcoming queue" class="session-bar">
{#if visible("picker")}
<div inert={!enabled("picker")} data-part="Session.Picker" class="picker-tools">
{#if lab}{@render homeLink()}{/if}
<div data-part="Session.Type" class="segmented" role="group" aria-label="Practice type">
  <button type="button" aria-pressed={builderTab==="scale"} class:segment-active={builderTab==="scale"} onclick={() => openTab("scale")} data-part="Session.Type.Scale">
    <span>Scale</span>
    <svg class="tab-wave" viewBox="0 0 64 14" preserveAspectRatio="none" aria-hidden="true"><path d="M2 7 Q9.5 1 17 7 T32 7 T47 7 T62 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
  </button>
  <button type="button" aria-pressed={builderTab==="chord"} class:segment-active={builderTab==="chord"} onclick={() => openTab("chord")} data-part="Session.Type.Chord">
    <span>Chord</span>
    <svg class="tab-wave" viewBox="0 0 64 14" preserveAspectRatio="none" aria-hidden="true"><path d="M2 7 Q9.5 1 17 7 T32 7 T47 7 T62 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
  </button>
  <button type="button" aria-pressed={builderTab==="song"} class:segment-active={builderTab==="song"} onclick={() => openTab("song")} data-part="Session.Type.Song">
    <span>Song</span>
    <svg class="tab-wave" viewBox="0 0 64 14" preserveAspectRatio="none" aria-hidden="true"><path d="M2 7 Q9.5 1 17 7 T32 7 T47 7 T62 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
  </button>
</div>
{#if builderTab==="song" && lastSong}
  {#if lab && !lesson.songId}
    <MelodyEditor neckLimit={tuner?.neckLimit()??24} entries={personal} current={lastSong} commit={commitMelody} locked={libraryLocked}/>
  {/if}
  {#if lab && lastSong.notes.some(n=>n.fret>(tuner?.neckLimit()??24))}
    <small role="status">This arrangement exceeds your guitar’s fret range.</small>
  {/if}
  <select data-part="Session.Song" aria-label="Song" title="Choose a song to practice" value={lastSong.id} onchange={(event) => {
    const selected = library.find((item) => item.id === event.currentTarget.value);
    if (!selected) return;
    lastSong = selected;
    delete libraryRhythms[selected.id];
    if(selected.id===COMMON_GROUND.id) draftPattern="One downstroke";
    if (!lab && !hasUpcoming()) selectSong(selected);
    else if (shouldReplaceStageOnBrowse(lab, isPlaying, playlistState.entries.length > 0)) {
      selectSong(selected);
    }
  }}>
    {#each library as example (example.id)}
      <option value={example.id}>{example.title} · ♩ {example.bpm} · {studyLabel(example)}</option>
    {/each}
  </select>
  {#if lab}
    {@render rhythmButton()}
  {/if}
  <button type="button" data-part="Session.Add" aria-label="Add this song to the playlist" title="Add this song to the playlist" onclick={addSelected}>{@render uiIcon("add")}
  </button>
  {#if !lab && lastSong.id===COMMON_GROUND.id}
    <select data-part="Session.Pattern" aria-label="Strum pattern" value={draftPattern} onchange={e=>{
      const choice=e.currentTarget.value;
      const next=COMMON_PATTERNS.find(p=>p===choice);
      if(next){
        draftPattern=next;libraryRhythms[lastSong.id]=next;
        if((!lab && !hasUpcoming()) || shouldReplaceStageOnBrowse(lab,isPlaying,playlistState.entries.length>0)){
          pattern=next;
          selectSong(commonGround(next));
        }
      }
    }}>
      {#each COMMON_PATTERNS as value}<option {value}>{value}</option>{/each}
    </select>
  {/if}
{:else}
  <select value={selectedRoot} onchange={e=>{selectedRoot=Number(e.currentTarget.value);previewExercise()}} data-part="Session.Root" aria-label="Root" title="Choose the exercise root note">
{#each ROOT_NAMES as root, index}<option value={index}>{root}</option>
{/each}
</select>
{#if builderTab==="scale"}
<select value={selectedScale} onchange={e=>{selectedScale=e.currentTarget.value as ScaleName;previewExercise()}} data-part="Session.Scale" aria-label="Scale" title="Choose the scale type">
{#each scales as scale}<option value={scale}>{scale}</option>
{/each}
</select>
{#if lab}
{@render rhythmButton()}
{/if}
{:else}
<select value={selectedQuality} onchange={e=>{selectedQuality=e.currentTarget.value as ChordQualityId;previewExercise()}} data-part="Session.Chord" aria-label="Chord" title="Choose the chord quality">
{#each qualities as quality}<option value={quality}>{CHORD_TYPES[quality].name}</option>
{/each}
</select>
{#if lab}
{@render rhythmButton()}
{/if}
{/if}
<button type="button" data-part="Session.Add" title="Add this exercise to the queue" onclick={addSelected}>{@render uiIcon("add")}
</button>
<button type="button" data-part="Session.Random" title="Add four random scales and chords" onclick={addRandomExercises}>{@render uiIcon("random")}
<span>Random</span>
</button>
{/if}
{#if lab}
{#if visible("stats")}{@render feedbackStats()}{/if}
<div class="header-actions picker-actions">
{#if visible("microphone")}
  <button class="tuner-toggle" type="button" data-part="Audio.Tuner.Open" aria-label="Tuner" title="Tuner" disabled={!enabled("microphone") || recording==="recording" || recording==="finishing"} onclick={openTuner}>
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
      <path d="M3 16.5a9 9 0 0 1 18 0" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
      <path d="M6.2 16.5h1.5M12 10v1.8M16.3 16.5h1.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
      <line x1="12" y1="16.5" x2="15.8" y2="11.2" stroke="var(--color-primary)" stroke-width="2.6" stroke-linecap="round" />
      <circle cx="12" cy="16.5" r="2.2" fill="var(--color-primary)" />
    </svg>
  </button>
{/if}
{@render settingsButton()}</div>
{/if}
</div>
{/if}
<PlaylistBar
  entries={playlistState.entries}
  activeEntryId={activePlayback.source === "playlist" ? activePlayback.entryId : null}
  nowOverride={barNow}
  open={showRoutine}
  showOpenButton={visible("routine")}
  openDisabled={!enabled("routine")}
  showUpcoming={visible("upcoming")}
  upcomingDisabled={!enabled("upcoming")}
  onOpen={openRoutine}
  onSelectEntry={selectPlaylistEntryById}
  onReorder={reorderPlaylist}
  onClear={confirmClearPlaylist}
/>
</section>
{/if}
{#snippet playlistRhythm()}
<SearchInput label="Search rhythms" placeholder="Genre or pattern…" bind:value={rhythmSearch}/>
<Select label="Pattern" bind:value={rhythmChoice} options={[{label:"Original rhythm",value:""},...allRhythms.filter(name=>name===rhythmChoice||filteredRhythms.includes(name)).map(name=>({label:name,value:name})),...grooveChoices.filter(o=>o.value===rhythmChoice||matchingGrooves.includes(o))]}/>
{#if rhythmSearch.trim() && !filteredRhythms.length && !matchingGrooves.length}<span role="status">No matching rhythm</span>{/if}
<Select label="Apply to" bind:value={scope} options={[{label:"Current entry",value:"current"},{label:"Selected entries",value:"selected"},{label:"Current to last",value:"remaining"},{label:"All compatible entries",value:"all"}]}/>
<span aria-live="polite">{rhythmPlan.changed} to change · {rhythmPlan.skipped} skipped{#if rhythmPlan.skipped} · {rhythmPlan.reasons.join(" · ")}{/if}{#if rhythmActiveChange&&isPlaying} · Pause to change the playing entry{/if}</span>
{#if previewChange && showRoutine}<RhythmPicker songPreview={previewChange} {tempo} instrument={guitarInstrument} playback={guitarMode} playing={isPlaying}/>{/if}
<button type="button" data-part="Routine.ApplyRhythm" disabled={!rhythmPlan.changed||(rhythmActiveChange&&isPlaying)} onclick={applyRhythm}>Apply rhythm</button>
{/snippet}
{#snippet playlistActions()}
{#if visible("picker")}
<button disabled={!enabled("picker")} data-part="Routine.AddSelected" type="button" onclick={addSelected}>Add this exercise</button>
{/if}
{#if visible("reference")}
<button disabled={!enabled("reference")} data-part="Routine.Reference" type="button" title="Play a synthesized reference for this exercise" onclick={hearExercise}>♫ Hear it</button>
{/if}
{#if visible("wait")}
<button disabled={!enabled("wait")||mixedStudy||simulating} data-part="Routine.Wait" type="button" title="Pause between notes until you play each one" class:option-active={waitMode} onclick={toggleWait}>Ⅱ Wait mode</button>
{/if}
{#if visible("upcoming")}
<button type="button" data-part="Routine.Clear" disabled={!enabled("upcoming")||!playlistState.entries.length} onclick={confirmClearPlaylist}>Clear playlist</button>
{/if}
{/snippet}
{#snippet builders(mode:"progression"|"chord",query:string)}
{#key mode}<RhythmPicker {mode} {query} {tempo} playing={isPlaying} instrument={guitarInstrument} playback={guitarMode} onadd={addArrangement}/>{/key}
{/snippet}
{#snippet songMenu(id:string)}
{@const source=library.find(s=>`song:${s.id}`===id)}
{#if source}
{@const choices=source.id===COMMON_GROUND.id?COMMON_PATTERNS:songFeels.filter(f=>varySong(source,f)!==source)}
{@const selected=libraryRhythms[source.id]??""}
{@const preview=previewArrangement(source,selected)}
{@const genres=chordBed(source)?grooveChoices.filter(o=>o.label.endsWith(source.timeSignature.join("/"))):[]}
<Select label="Song rhythm" value={selected} onchange={v=>setSongRhythm(source,v)} options={[{label:"Original rhythm",value:""},...choices.map(value=>({label:value,value})),...genres]}/>
{#if !genres.length}<small>Melody protected · Only compatible variations are shown.</small>{/if}
<RhythmPicker songPreview={preview} {tempo} instrument={guitarInstrument} playback={guitarMode} playing={isPlaying}/>
{/if}
{/snippet}
{#if lab}
<dialog id="song-rhythm" data-part="Session.RhythmPanel" aria-label={builderTab+" rhythm"} bind:this={rhythmDialog} onclose={()=>{rhythmOpen=false;rhythmAnchor?.focus()}} onpointerdown={e=>{
 if(e.target!==rhythmDialog)return;
 const r=rhythmDialog.getBoundingClientRect();
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)rhythmDialog.close();
}}>
{#if rhythmOpen}
{@const selected=selectedRhythm}
{@const preview=builderTab==="song"?previewArrangement(lastSong,selected):exerciseSong(selectedExercise("rhythm-preview"),stage)}
{@const choices=builderTab==="scale"?rhythmOptions.filter(isScalePattern):builderTab==="chord"?rhythmOptions.filter(isChordPattern):lastSong.id===COMMON_GROUND.id?COMMON_PATTERNS:songFeels.filter(f=>varySong(lastSong,f)!==lastSong)}
{@const available=builderTab==="song"&&chordBed(lastSong)?styles.filter(s=>meterLabel(s)===lastSong.timeSignature.join("/")):[]}
{@const current=available.find(s=>`groove:${s.id}`===selected)}
{@const genre=current?.genre??"Practice"}
{@const family=available.filter(s=>s.genre===genre)}
<div class="rhythm-inside">
<header><button type="button" aria-label={"Close "+builderTab+" rhythm"} onclick={()=>rhythmDialog?.close()}>×</button></header>
<div class="rhythm-fields">
<Select label="Genre" value={genre} disabled={!available.length} options={Array.from(new Set(["Practice",...available.map(s=>s.genre)]),value=>({label:value,value}))} onchange={v=>{const first=available.find(s=>s.genre===v);changeBuilderRhythm(first?`groove:${first.id}`:"")}}/>
<Select label="Rhythm" dataPart="Session.RhythmChoice" value={current?.name??selected} options={current?Array.from(new Set(family.map(s=>s.name)),value=>({label:value,value})):[{label:"Original rhythm",value:""},...choices.map(value=>({label:value,value}))]} onchange={v=>{const first=family.find(s=>s.name===v);changeBuilderRhythm(first?`groove:${first.id}`:v)}}/>
<Select label="Pattern" value={selected} disabled={!current} options={current?family.filter(s=>s.name===current.name).map(s=>({label:`Variation ${s.variation}`,value:`groove:${s.id}`})):[{label:"Variation 1",value:selected}]} onchange={v=>changeBuilderRhythm(v)}/>
</div>
<div class="rhythm-listen"><RhythmPicker songPreview={preview} tempo={previewTempo||tempo} instrument={guitarInstrument} playback={guitarMode} playing={isPlaying}/><label>♩ BPM<input type="number" min="30" max="240" bind:value={previewTempo} onchange={()=>previewTempo=Math.max(30,Math.min(240,previewTempo||tempo))}/></label></div>
</div>
{/if}
</dialog>
{/if}
<PlaylistModal
  builders={lab?builders:undefined} songRhythm={lab?songMenu:undefined}
  bind:this={playlistModal}
  bind:tab={sessionTab}
  bind:query={searchText}
  entries={playlistState.entries}
  activeEntryId={activePlayback.source === "playlist" ? activePlayback.entryId : null}
  catalog={libraryCatalog}
  {metaFor}
  onAdd={addFromLibrary}
  actions={playlistActions}
  pickingRhythm={lab&&scope==="selected"}
  bind:rhythmSelection
  rhythm={lab?playlistRhythm:undefined}
  onSelect={selectPlaylistEntryById}
  onReorder={reorderPlaylist}
  onRemove={removeQueueItem}
  onClose={() => (showRoutine = false)}
/>
<section role="group" aria-label="Practice stage" data-part="Stage.Panel" class="lane-panel">
{#if lab}
<div class="lane-head">
{#if visible("title")}{@render laneTitle()}{/if}
{#if showHeadOptions}
<div class="lane-head-options" inert={!enabled("options")}>
{#if stageScore && visible("view")}
<label data-part="Stage.View">View <select aria-label="Musical view" disabled={!enabled("view")||!!lesson.locks?.view} value={view} onchange={e=>preferredView=e.currentTarget.value as View}>
{#each viewOptions as value}<option {value}>{views[value]}</option>
{/each}
</select>
</label>
{/if}
{#if visible("tempo")}
<label data-part="Transport.Tempo">BPM <input type="number" min="30" max="240" aria-label="Tempo" value={tempo} disabled={!enabled("tempo")||lesson.locks?.tempo!==undefined} onchange={e=>{localTempo=Math.min(240,Math.max(30,e.currentTarget.valueAsNumber||tempo));e.currentTarget.value=String(localTempo)}}/>
</label>
{/if}
{#if measureScore && measures.length>1 && visible("timeline")}
{#key measureScore}
<form class="measure-jump" data-part="Timeline.Measure" onsubmit={e=>{e.preventDefault();const field=e.currentTarget.elements.namedItem("bar");if(field instanceof HTMLInputElement)jumpMeasure(field)}} onfocusout={e=>{if(!(e.relatedTarget instanceof Node&&e.currentTarget.contains(e.relatedTarget)))measureDraft=undefined}}>
<label>Bar
<input name="bar" type="number" inputmode="numeric" aria-label="Go to measure" title={`Measure ${measures[0]?.number}–${measures.at(-1)?.number} · Enter to jump`} required min={measures[0]?.number} max={measures.at(-1)?.number} step="1" disabled={!enabled("timeline")||activePlayback.detached} value={measureDraft??measureNumber}
onfocus={e=>{measureDraft=e.currentTarget.value;e.currentTarget.select()}}
oninput={e=>measureDraft=e.currentTarget.value}
onkeydown={e=>{if(e.key==="Escape"){measureDraft=undefined;e.currentTarget.blur()}}}/>
</label>
<button type="submit" data-part="Timeline.Go" disabled={!enabled("timeline")||activePlayback.detached}>Go</button>
</form>
{/key}
{/if}
{#if view!=="lane" && visible("layers")}
{#if usesUnifiedTab(view)}
<button type="button" class:option-active={staffTabDepth} aria-pressed={staffTabDepth} disabled={!enabled("layers")} onclick={()=>{staffTabDepth=!staffTabDepth}}>3D effect</button>
{/if}
<button type="button" data-part="Stage.Layers" disabled={!enabled("layers")} onclick={openSettings}>Layers</button>
{/if}
</div>
{/if}
{#if visible("feedback")}{@render timingFeedback()}{/if}
</div>
{:else if visible("title")}{@render laneTitle()}
{/if}
{#if showLaneOptions}
<div class="lane-options" inert={!enabled("options")} data-part="Stage.Options">
{#if showLaneRange}
<label data-part="Stage.Range" >Range <select title="Choose how many notes the exercise reveals" disabled={!!catalogSong||!enabled("range")} value={stage} onchange={(e)=>{stage=Number(e.currentTarget.value) as ScaffoldingStage; rebuildPass();}}><option value={1}>Root anchors</option><option value={2}>First positions</option><option value={3}>Full scale</option>
</select>
</label>
{/if}
{#if view==="lane"}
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
{/if}
</div>
{/if}
<div class="highway-wrap" data-part="Stage" inert={!enabled("stage")}>
{#if visible("stage")}
{#if lab&&projected&&stageScore&&view!=="lane"}
<PracticeStage revision={isPlaying?0:currentBeatUi} badge={visible("feedback")&&studyView.timing?badge:undefined} marks={visible("feedback")&&studyView.marks?highwayMarks:undefined} {tempo} {tempoUnit} {degreeRoot} {colors} {fretLabels} {follow} song={stageScore} densitySong={sessionActive?sessionDensitySong:undefined} player={projected} {view} {pitch} extrusion={usesUnifiedTab(view)&&!staffTabDepth?0:undefined} visible={shown} playing={isPlaying} now={stageNow} tap={tapAttack} preview={simulating||mixedStudy||!enabled("attack")}/>
{:else if lab}
<div class="empty-stage" data-part="Stage.Empty">Choose an exercise to begin</div>
{:else}
<canvas inert={!enabled("attack")||mixedStudy||simulating} data-part="Stage.Lane" title="Tap a note as it reaches the line to score it" bind:this={highwayCanvas} class="highway-canvas" role="button" tabindex="0" aria-label="Practice timeline on the six guitar strings; tap notes to score" onclick={handleTap} onkeydown={(event) => {if(event.key==="Enter"||event.key===" "){event.preventDefault(); const i=nextPending();if(i>=0)scoreEvent(i,"tap");}}}>
</canvas>
{/if}
{#if lab && studyView.cue && visible("feedback") && visible("microphone") && micStatus==="listening" && !simulating && !review}
  {@const cue = liveCue}
  {#if cue && !(cue.chord && inHighway && labelForCue(cue) && highwayMarks?.labels?.size) && (mixedStudy || cue.chord || !inHighway || (cue.tone!=="early" && cue.tone!=="late"))}
    {@const aboveChord = liveCue?.chord && inHighway}
    <div class="live-cue" class:above-chord={aboveChord} class:below-staff={aboveChord && view==="staff-tab"} data-part="Stage.InputFeedback" data-tone={cue.tone}>{aboveChord || studyView.detail==="brief" ? liveCue?.brief??cue.text : cue.text}</div>
  {/if}
{/if}
{/if}
</div>
{#if !lab && visible("feedback")}{@render timingFeedback()}{/if}
{#if !lab && visible("timeline")}
<canvas inert={!enabled("timeline")} data-part="Timeline.Seek" title="Drag along the timeline to seek" bind:this={rollCanvas} class="roll-canvas" role="slider" tabindex="0" aria-label="Seek timeline" aria-valuemin="0" aria-valuemax={totalBeats} aria-valuenow={currentBeatUi} onpointerdown={scrubTimeline} onpointermove={scrubTimeline} onkeydown={seekKey}>
</canvas>
{/if}
</section>
<div class="bottom-controls" class:noMic={!visible("microphone")}>
{#if visible("transport")||isPlaying}
<section data-part="Transport" role="group" aria-label="Playback controls" class="player-panel">
<PlaybackActions playing={isPlaying} toggle={togglePlayback} previous={previousItem} next={skipItem} restart={resetPass} {visible} {enabled}>
  {#snippet children(action)}
    {@const primary=action.part==="Transport.PlayPause"}
    <button type="button" data-part={action.part} disabled={action.disabled} class={primary?"play-button":"transport-icon"} title={action.title} onclick={action.onclick} aria-label={primary?(isPlaying?"Pause":"Play"):action.title}>
      {@render uiIcon(action.icon)}
    </button>
  {/snippet}
</PlaybackActions>
{#if lab}
{#if visible("speed")}
<div class="speed-control">
<Slider dataPart="Transport.Speed" label="Speed" hideLabel {...playbackSpeedRange} value={speed} unit="%" disabled={speedLocked} oninput={(value)=>changeSpeed(value)}/>
{#if visible("presets")}{@render speedPresets()}{/if}
</div>
{/if}
{#if visible("timeline")}
<canvas inert={!enabled("timeline")} data-part="Timeline.Seek" title="Drag along the timeline to seek" bind:this={rollCanvas} class="roll-canvas" role="slider" tabindex="0" aria-label="Seek timeline" aria-valuemin="0" aria-valuemax={totalBeats} aria-valuenow={currentBeatUi} onpointerdown={scrubTimeline} onpointermove={scrubTimeline} onkeydown={seekKey}>
</canvas>
{/if}
{:else}
{#if visible("presets")&&visible("speed")}{@render speedPresets()}{/if}
{#if visible("speed")}{@render speedSlider(true)}{/if}
{#if visible("bars")}<div data-part="Audio.Bars" class="audio-bars" aria-hidden="true">
{#each Array(18) as _}<i></i>
{/each}
</div>
{/if}
{/if}
{#if visible("loop")}
<LoopControl
  enabled={loopEnabled}
  playing={isPlaying}
  paused={loopPaused}
  progress={loopProgress}
  count={loopsPassed}
  disabled={!enabled("loop")}
  title={loopEnabled ? "Turn looping off" : sessionActive ? "Repeat from the current entry to the end of the playlist" : "Repeat the current exercise"}
  onclick={toggleLoop}
/>
{/if}
{#if lab && visible("guitar")}
<button disabled={!enabled("guitar")||guitarLoading} data-part="Audio.guitar" title={guitarLoading ? "Loading guitar samples" : guitarSound ? "Turn guitar sound off" : "Turn guitar sound on"} class:option-active={guitarSound} onclick={toggleGuitar} aria-label={`Guitar sound ${guitarSound ? "on" : "off"}`}>{@render uiIcon("guitar")}</button>
{/if}
{#if visible("click")}
<button disabled={!enabled("click")||lesson.locks?.metronome!==undefined} data-part="Transport.Metronome" title={clickEnabled ? "Turn the metronome off" : "Turn the metronome on"} class:option-active={clickEnabled} onclick={()=>{userClick=!userClick; if(!lab) scheduleCues();}} aria-label="Toggle metronome">{@render uiIcon("metronome")}
</button>
{/if}
{#if visible("markers")}
<div data-part="Timeline.LoopAB" class="loop-markers" inert={!enabled("markers")}>
<button type="button" data-part="Timeline.Start" class:option-active={loopStartBeat !== null} aria-pressed={loopStartBeat !== null} aria-label={loopStartBeat === null ? "Set loop start" : `Loop start at beat ${Math.floor(loopStartBeat)}`} title="Set the loop start at the current beat" onclick={setLoopStart}>
  <svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <rect x="3" y="4" width="3" height="16" rx="1.5" />
    <circle cx="9.5" cy="9" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="9.5" cy="15" r="1.2" fill="currentColor" stroke="none" />
    <path d="M12.5 12h8m-3-3 3 3-3 3" />
  </svg>
</button>
<button type="button" data-part="Timeline.End" class:option-active={loopEndBeat !== null} aria-pressed={loopEndBeat !== null} aria-label={loopEndBeat === null ? "Set loop end" : `Loop end at beat ${Math.floor(loopEndBeat)}`} title="Set the loop end at the current beat" onclick={setLoopEnd}>
  <svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <rect x="18" y="4" width="3" height="16" rx="1.5" />
    <circle cx="14.5" cy="9" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="14.5" cy="15" r="1.2" fill="currentColor" stroke="none" />
    <path d="M11.5 12h-8m3-3-3 3 3 3" />
  </svg>
</button>
</div>
{/if}
{#if lab && visible("microphone")}
<div data-part="Audio.Input" role="group" aria-label="Microphone controls" class="mic-controls" inert={!enabled("microphone")}>
{@render micControls()}
</div>
{/if}
</section>
{/if}
{#if !lab && visible("microphone")}
<section data-part="Audio.Input" role="group" aria-label="Microphone controls" class="mic-panel" inert={!enabled("microphone")}>
{@render micControls()}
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
#song-rhythm{position:fixed;inset:auto;margin:0;padding:0;width:min(640px,calc(100vw - 20px));box-sizing:border-box;overflow:visible;border:1px solid var(--border-subtle);border-radius:16px;background:var(--bg-interactive);color:var(--text-primary);font:var(--text-label) var(--font-body)}
#song-rhythm::backdrop{background:transparent}
#song-rhythm::before{content:"";position:absolute;top:-9px;left:var(--tip);width:16px;height:16px;transform:translateX(-50%) rotate(45deg);border-top:1px solid var(--border-subtle);border-left:1px solid var(--border-subtle);background:var(--bg-interactive)}
.rhythm-inside{padding:18px 18px 10px;overflow:auto;max-height:inherit;box-sizing:border-box;display:grid;grid-template-columns:minmax(0,1fr);gap:16px}
.rhythm-inside header,.rhythm-listen{display:flex;gap:14px;align-items:center;justify-content:space-between}
.rhythm-inside header{justify-content:flex-end;margin-bottom:-12px}
.rhythm-inside button{background:transparent;border:0;color:inherit;font-size:22px;cursor:pointer}
.rhythm-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(145px,100%),1fr));gap:12px}
.rhythm-listen{border-top:1px solid var(--border-subtle);flex-wrap:wrap}
.rhythm-listen :global(.picker){flex:1 1 260px;min-width:0}
.rhythm-listen label{display:grid;gap:6px;color:var(--text-muted)}
.rhythm-listen input{width:80px;background:var(--bg-surface);color:var(--text-primary);border:1px solid var(--border-subtle);border-radius:var(--radius-md);padding:10px}

:global(*){box-sizing:border-box}:global(:root){font-family:var(--font-body);background:var(--bg-canvas);color:var(--text-primary)}:global(body){margin:0;min-width:320px;min-height:100vh;background:var(--bg-canvas)}:global(button),:global(input),:global(select){font:inherit}:global(button){color:inherit}:global(button:focus-visible),:global(select:focus-visible),:global(input:focus-visible),:global(canvas:focus-visible){outline:2px solid #86b4f4;outline-offset:2px}
.practice-app{--surface:#20212a;--border:#363742;--muted:#9b9ca7;min-height:100vh;padding:8px 12px;background:linear-gradient(140deg,#1c1d26,#15161d);color:#eee}.practice-app.light{background:#f2f3f7;color:#222}.app-header{display:grid;grid-template-columns:auto minmax(100px,1fr) auto auto;align-items:center;gap:12px;min-height:50px;padding-bottom:7px}.app-mark{display:grid;place-items:center;width:42px;height:42px;border:1px solid #41424d;border-radius:12px;background:#292a34;text-decoration:none;font-size:24px}.header-stats{display:flex;gap:6px}.header-stats span{display:flex;align-items:center;gap:6px;padding:0 9px;height:36px;border:1px solid #33343f;border-radius:11px;background:#24252e;font-size:11px;white-space:nowrap}.header-actions{display:flex}.settings-toggle{height:37px;border:1px solid #474853;border-radius:10px;background:#292a34}.settings-toggle{width:36px;border:0;background:none;font-size:19px}.practice-layout{display:grid;gap:8px;max-width:1800px;margin:auto}.session-bar{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(220px,1fr);align-items:center;gap:8px;padding:6px 8px;border:1px solid #2d2e37;border-radius:10px;background:#20212a}.picker-tools{display:flex;align-items:center;gap:6px;min-width:0}.picker-tools select,.lane-options select{max-width:130px;height:31px;padding:0 7px;border:0;border-radius:8px;background:#2b2c36;color:inherit;font-size:10px}.segmented{display:flex;gap:2px;padding:3px;background:#181920;border-radius:12px}.segmented button{border:0;border-radius:10px;background:none;padding:6px 10px;color:var(--muted);transition:background-color 140ms ease,color 140ms ease}.segmented .segment-active{border-radius:10px;background:#383944;color:white}.picker-tools>button{padding:7px 9px;border:1px solid #383944;border-radius:8px;background:#292a34;white-space:nowrap}.lane-panel{padding:8px 10px 6px;border:1px solid #2d2e37;border-radius:12px;background:#20212a;min-width:0}.lane-heading{display:flex;align-items:center;gap:10px;min-height:26px}.lane-heading h1{margin:0;font-size:14px;font-weight:550}.ready-indicator{font-size:9px;color:#77bc92}.lane-options{display:flex;align-items:center;gap:12px;min-height:33px;overflow:auto}.lane-options label{display:flex;align-items:center;gap:5px;color:var(--muted);font-size:10px;white-space:nowrap}.lane-legend{margin-left:auto;color:var(--muted);font-size:9px;white-space:nowrap}.highway-wrap{position:relative;overflow:hidden;border:1px solid #383944;border-radius:10px;background:#1c1d25}.highway-canvas{display:block;width:100%;height:clamp(165px,35vh,380px);cursor:pointer;touch-action:manipulation}.lane-position{display:flex;justify-content:space-between;padding-top:4px;color:var(--muted);font-size:9px}.roll-canvas{width:100%;height:12px;display:block;margin-top:3px;border:0;border-radius:8px;background:#292a34;touch-action:none}.bottom-controls{display:contents}.session-bar,.lane-panel{grid-column:1/-1}.player-panel{grid-column:span 9}.mic-panel{grid-column:span 3}.player-panel,.mic-panel{position:relative;min-height:65px;display:flex;align-items:center;gap:10px;padding:7px 10px;border:1px solid #3a3b46;border-radius:14px;background:#20212a}.play-button{width:47px;height:47px;border:1px solid #45414f;border-radius:13px;background:#342e3d;font-size:18px}.speed-slider{position:relative;flex:1}.speed-slider input{width:100%;accent-color:#62ae89}.speed-slider output{position:absolute;right:0;top:-25px;padding:4px 8px;border:1px solid #3a3b46;border-radius:15px;background:#2a2b35;font-size:10px}.audio-bars{height:43px;flex:1;display:flex;align-items:end;gap:3px;border-left:1px solid #ddd;padding-left:5px}.audio-bars i{height:calc(20% + (var(--i,1)*1%));width:5%;background:#518dac}.audio-bars i:nth-child(3n){height:55%;background:#c99559}.audio-bars i:nth-child(4n){height:82%;background:#885fc0}.audio-bars i:nth-child(5n){height:95%;background:#c85562}.player-panel>button:not(.play-button){height:42px;padding:0 10px;border:1px solid #393a45;border-radius:9px;background:#282933}.option-active{color:var(--color-secondary)!important}.mic-panel{flex-direction:column;justify-content:center;gap:4px}.mic-panel>button{min-height:43px;display:flex;align-items:center;gap:8px;padding:5px 8px;border:1px solid #48434f;border-radius:11px;background:#302a39}.mic-panel>button span{width:34px;height:34px;display:grid;place-items:center;border-radius:9px;background:#40384b}.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}.toast{position:fixed;z-index:20;bottom:12px;left:50%;transform:translateX(-50%);padding:8px 12px;border:1px solid #555;border-radius:8px;background:#292a34}
@media(orientation:landscape) and (max-height:600px){.practice-app{padding:4px 8px}.app-header{min-height:37px;padding-bottom:3px}.app-mark{width:34px;height:34px}.header-stats span{height:29px}.settings-toggle{height:33px}.practice-layout{gap:6px}.lane-panel{padding:5px 7px}.lane-options{min-height:27px}.highway-canvas{height:clamp(120px,38vh,220px)}.player-panel{grid-column:span 8}.mic-panel{grid-column:span 4}.player-panel,.mic-panel{min-height:49px;padding:4px 7px}.play-button{width:37px;height:37px}.audio-bars{height:34px}.player-panel>button:not(.play-button){height:35px}.mic-panel>button{min-height:32px}}
@media(max-width:820px){.practice-app{padding:5px 7px}.app-header{grid-template-columns:auto minmax(60px,1fr) auto;gap:6px}.header-stats{grid-column:1/-1;grid-row:2;overflow:auto}.header-actions{grid-column:3;grid-row:1}.header-stats span{height:27px;font-size:9px}.session-bar{grid-template-columns:1fr}.picker-tools{overflow:auto}.player-panel{grid-column:span 8}.mic-panel{grid-column:span 4}.audio-bars{display:none}}
@media(max-width:820px) and (orientation:landscape){.app-header{grid-template-columns:minmax(70px,1fr) auto auto;grid-template-rows:1fr;min-height:35px}.app-mark{display:none}.header-stats{grid-column:2;grid-row:1;overflow:visible}.header-actions{grid-column:3;grid-row:1}.session-bar{grid-template-columns:minmax(0,1.1fr) minmax(140px,.9fr)}.picker-tools{overflow:visible}.highway-canvas{height:clamp(115px,36vh,205px)}.player-panel{grid-column:span 8}.mic-panel{grid-column:span 4}}
@media(max-width:520px) and (orientation:portrait){.app-header{grid-template-columns:auto minmax(0,1fr) auto}.app-mark{width:31px;height:31px}.picker-tools>button[aria-label="Import"],.picker-tools>button[aria-label="Export"]{display:none}.picker-tools select{max-width:86px}.lane-legend{display:none}.highway-canvas{height:clamp(170px,30vh,270px)}.player-panel,.mic-panel{grid-column:1/-1}.player-panel{flex-wrap:wrap}.loop-markers{display:flex;width:100%;justify-content:flex-end}.audio-bars{display:flex}}
.settings-modal{width:min(420px,calc(100vw - 28px));max-height:min(82vh,560px);padding:0;border:1px solid #484954;border-radius:14px;background:#20212a;color:#eee;box-shadow:0 24px 80px #0009}.settings-modal::backdrop{background:#090a10b8;backdrop-filter:blur(3px)}.settings-heading{display:flex;align-items:center;justify-content:space-between;margin-bottom:4px}.settings-heading strong{font-size:16px}.settings-heading .settings-close{width:34px;height:34px;padding:0;border:0;text-align:center;font-size:22px}.transport-icon{width:36px;height:42px;flex:none;border:1px solid #393a45;border-radius:9px;background:#282933}.speed-presets{display:grid;grid-template-columns:repeat(2,auto);gap:3px}.speed-presets button,.loop-markers button{padding:4px 6px;border:1px solid #393a45;border-radius:7px;background:#292a34;color:#c7c7d0;font-size:9px;white-space:nowrap}.speed-presets button.speed-active{border-color:#589276;color:#a4dfbd}.loop-markers{display:flex;gap:3px}.loop-markers button{font-size:8px}.player-panel{gap:6px}.speed-slider{min-width:65px}@media(max-width:820px) and (orientation:landscape){.speed-presets{display:none}.loop-markers{display:none}.transport-icon{width:30px;height:34px}}@media(max-width:520px) and (orientation:portrait){.transport-icon{width:32px;height:36px}.speed-presets{grid-template-columns:repeat(4,auto)}.loop-markers{display:none}}.practice-app{max-width:3600px;margin:0 auto;padding:clamp(8px,.8vw,24px) clamp(10px,1.2vw,40px)}.practice-layout{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));width:100%;max-width:3200px}.session-bar{grid-column:span 8;min-width:0}.lane-panel{grid-column:1/-1}.player-panel{grid-column:span 9;min-width:0}.mic-panel{grid-column:span 3;min-width:0}@media(min-width:1920px){.header-stats span{height:clamp(36px,2.2vw,52px);padding-inline:clamp(10px,.7vw,22px);font-size:clamp(12px,.42vw,16px)}.session-bar,.lane-panel,.player-panel,.mic-panel{border-radius:clamp(10px,.45vw,18px)}.lane-heading h1{font-size:clamp(15px,.6vw,22px)}.lane-options label{font-size:clamp(10px,.4vw,15px)}.lane-options select{font-size:clamp(10px,.4vw,15px);height:clamp(28px,1.5vw,42px)}.highway-canvas{height:clamp(320px,34vh,760px)}.player-panel,.mic-panel{min-height:clamp(72px,4vw,120px)}.play-button{width:clamp(48px,3vw,86px);height:clamp(48px,3vw,86px)}.settings-toggle{font-size:clamp(13px,.48vw,18px)}}@media(max-width:1100px){.session-bar{grid-column:1/-1}.player-panel{grid-column:span 8}.mic-panel{grid-column:span 4}}@media(max-width:820px) and (orientation:landscape){.practice-layout{gap:6px}.session-bar{grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr)}.player-panel{grid-column:span 8}.mic-panel{grid-column:span 4}.highway-canvas{height:clamp(200px,38vh,340px)}}@media(max-width:520px) and (orientation:portrait){.session-bar,.lane-panel,.player-panel,.mic-panel{grid-column:1/-1}.highway-canvas{height:clamp(190px,34vh,360px)}.picker-tools{flex-wrap:wrap}}.ui-icon{display:inline-block;width:18px;height:18px;flex:none;vertical-align:middle}.header-stats .ui-icon{width:15px;height:15px}.settings-toggle .ui-icon{width:19px;height:19px}.picker-tools>button .ui-icon{width:17px;height:17px}.picker-tools>button[title^="Add four random"]{display:inline-flex;align-items:center;gap:6px}.transport-icon{display:grid;place-items:center;padding:0}.transport-icon .ui-icon{width:20px;height:20px}.play-button{display:grid;place-items:center}.play-button .ui-icon{width:25px;height:25px}.player-panel>button .ui-icon{width:17px;height:17px}.player-panel>button:not(.play-button){display:inline-flex;align-items:center;justify-content:center;gap:6px}.mic-panel>button .mic-symbol{display:grid;place-items:center;flex:none}.mic-symbol .ui-icon{width:20px;height:20px}.ready-indicator{display:inline-flex;align-items:center;gap:6px}.ready-indicator i,.legend-root,.legend-tone{display:inline-block;width:7px;height:7px;border-radius:50%;background:#70bf8b}.lane-legend{display:flex;align-items:center;gap:5px}.legend-tone{margin-left:5px;background:#6096cf}
.session-bar{grid-template-columns:minmax(0,1fr);align-items:stretch;gap:7px}.picker-tools{grid-column:1/-1;width:100%;min-width:0;flex-wrap:nowrap;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:thin}.picker-tools>*{flex:0 0 auto}.picker-tools select{flex:0 1 155px;width:clamp(76px,12vw,155px);min-width:72px;max-width:155px}@media(max-width:820px) and (orientation:landscape){.session-bar{grid-template-columns:minmax(0,1fr)}.picker-tools{gap:4px}}@media(max-width:520px) and (orientation:portrait){.picker-tools{flex-wrap:wrap;overflow-x:visible}.picker-tools select{width:auto;max-width:105px;min-width:66px}}
.session-bar{grid-column:1/-1;width:100vw;max-width:none;margin-left:calc((100% - 100vw)/2)}




@media(max-width:820px){.app-header{grid-template-columns:auto minmax(0,1fr) auto}}@media(max-width:820px) and (orientation:landscape){.app-header{grid-template-columns:minmax(0,1fr) auto}.header-stats{grid-column:1;grid-row:1}.header-actions{grid-column:2;grid-row:1}}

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

.lab :is(button,a,input,select,canvas):focus-visible {outline:2px solid var(--color-primary);outline-offset:-2px}
.lab .lane-options{display:flex;align-items:center;gap:var(--space-2);overflow-x:auto;white-space:nowrap;min-width:0}
.lab .lane-options :is(input,select,button){font:500 var(--text-caption) var(--font-body);color:var(--text-primary);background:var(--bg-elevated);border:1px solid var(--border-subtle);padding:var(--space-1);border-radius:var(--radius-md);min-height:30px}
.lab .lane-options select{max-width:130px}
.lab .lane-panel{display:flex;flex-direction:column;min-height:0}
.lab .lane-panel>:not(.highway-wrap){flex:none}
.lab .lane-head{display:flex;align-items:center;justify-content:space-between;gap:var(--space-3);min-width:0}
.lab .lane-head .lane-heading{min-width:0}
.lab .lane-head .lane-heading h1{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lab .lane-head .lane-position{padding-top:0;align-items:center;gap:var(--space-2);white-space:nowrap}
.lab .speed-control{display:flex;flex-direction:column;justify-content:center;gap:var(--space-1);flex:1 1 180px;min-width:134px}
.lab .speed-control .speed-presets{display:flex;align-items:center;justify-content:space-between;gap:var(--space-1);align-self:stretch}
.lab .speed-control .speed-presets button{flex:1;min-width:0;padding:4px 1px;font-size:8px}
.lab .player-panel>.roll-canvas{flex:1.6 1 130px;min-width:100px;width:auto;height:43px!important;margin:0}
.lab .input-readout{display:grid;text-align:center;font:500 var(--text-caption) var(--font-body);color:var(--text-muted)}
.lab .input-readout strong{color:var(--text-primary);font-family:var(--font-mono)}
.lab .mic-panel:has(.input-readout),.lab .mic-controls:has(.input-readout){gap:var(--space-1)}
.lab .mic-controls{display:flex;align-items:center;justify-content:center;gap:var(--space-2);min-width:0}
.lab .live-cue{position:absolute;z-index:2;top:var(--space-2);right:var(--space-2);pointer-events:none;padding:var(--space-1) var(--space-2);background:var(--bg-canvas);color:var(--text-primary);border:1px solid currentColor;border-radius:var(--radius-md);font:600 var(--text-caption) var(--font-body)}
/* PracticeStage anchors the TAB play line at one quarter of its width. */
.lab .live-cue.above-chord{left:25%;right:auto;top:var(--space-1);padding-block:0;transform:translateX(-50%);white-space:nowrap}
.lab .live-cue.below-staff{top:calc(min(160px, 100% / 3) + var(--space-1))}
.lab .live-cue[data-tone="match"]{color:var(--feedback-hit)}
.lab .live-cue:is([data-tone="wrong"],[data-tone="miss"]){color:var(--feedback-miss)}
.lab .live-cue:is([data-tone="early"],[data-tone="late"]){color:var(--feedback-active)}
.lab .highway-wrap{position:relative;flex:1;min-height:0;height:auto}
.lab .practice-layout.noSession{grid-template-rows:minmax(0,1fr) auto}
.lab .bottom-controls.noMic{grid-template-columns:minmax(0,1fr)}
.lab .player-panel{grid-column:1/-1;overflow-x:auto;min-width:0}
.lab :global(#practice-copy){bottom:var(--space-3);left:50%;transform:translateX(-50%);width:max-content;text-align:center;overflow-wrap:anywhere}
.lab :global(#practice-copy),.lab :global(#practice-hint){position:fixed;z-index:1000;pointer-events:none;max-width:min(330px,95vw);padding:var(--space-2) var(--space-3);background:var(--bg-elevated);color:var(--text-primary);border:1px solid var(--color-primary);border-radius:var(--radius-md);font:500 var(--text-caption)/1.4 var(--font-body);box-shadow:var(--shadow-elevated)}
.lab .loop-markers{display:flex;flex:none;align-items:stretch;width:auto}
.lab .loop-markers button{height:42px;font-size:var(--text-caption)}
.lab .bottom-controls.noMic .player-panel{grid-column:1/-1}
.lab .player-panel .play-button{position:sticky;left:0;z-index:1}
.lab .play-button{background:var(--color-primary);color:var(--bg-canvas);border-color:var(--color-primary)}
.lab .picker-tools .app-mark{display:grid;place-items:center;flex:none;width:36px;height:36px;border:1px solid var(--border-subtle);border-radius:var(--radius-md);background:var(--bg-elevated);font-size:20px;text-decoration:none}
.lab .picker-tools .header-stats{margin-left:auto}
.lab .picker-tools .picker-actions{flex:none;align-items:center}
.practice-report{display:grid;min-width:0;gap:var(--space-2);padding:var(--space-3);border-radius:var(--radius-md);background:var(--bg-canvas);font-size:var(--text-label)}
.practice-report small{color:var(--text-muted);line-height:1.45}
.report-counts{display:grid;grid-template-columns:1fr 1fr;gap:var(--space-1) var(--space-3)}
.report-counts span{display:flex;justify-content:space-between;text-transform:capitalize}
.report-counts b{font-family:var(--font-mono);color:var(--color-primary)}
.practice-report summary{cursor:pointer}
.report-table{max-height:32dvh;overflow:auto}
.report-table table{width:100%;text-align:left;font-size:var(--text-caption);font-variant-numeric:tabular-nums}
.report-table th{position:sticky;top:0;background:var(--bg-elevated)}
.lab .tuner-toggle{display:inline-flex;align-items:center;gap:6px;min-height:36px;padding:0 var(--space-2);border:0;border-radius:var(--radius-sm);background:transparent;color:var(--text-muted);font:600 var(--text-label) var(--font-body);cursor:pointer;transition:color var(--duration-fast) ease,background-color var(--duration-fast) ease}
.lab .tuner-toggle:hover:enabled{background:var(--bg-interactive);color:var(--text-primary)}
.lab .tuner-toggle:disabled{opacity:.55;cursor:default}
.lab .picker-tools .settings-toggle{display:grid;place-items:center;width:36px;height:36px;border:0;border-radius:var(--radius-sm);background:transparent;color:var(--text-muted)}
.lab .picker-tools .settings-toggle:hover:enabled{background:var(--bg-interactive);color:var(--text-primary)}
.lab :is(.app-header,.session-bar,.lane-panel,.player-panel,.mic-panel) :disabled{opacity:.62}
@media (max-height:540px) and (orientation:landscape){
 .lab .session-bar{display:flex;align-items:center;gap:var(--space-1);padding:2px}
 .lab .picker-tools{flex:1;min-width:0;overflow-x:auto;scrollbar-width:thin}
 .lab .session-bar :global(.pl-bar){flex:1;min-width:0}
 
 .lab .lane-panel{display:grid;grid-template-rows:auto minmax(0,1fr);grid-template-columns:minmax(0,1fr) auto;gap:0 var(--space-2)}
 .lab .lane-head{grid-column:1;grid-row:1;min-width:0}
 .lab .lane-options{grid-column:2;grid-row:1;max-width:70vw}
 .lab .highway-wrap{grid-column:1/-1;grid-row:2}
 .lab .speed-control{flex:0 0 100px;min-width:100px}
 .lab .player-panel>.roll-canvas{flex:1 1 0;min-width:70px}
 .lab .loop-markers button{height:35px}
}
@media (min-width:1101px){
 .lab .player-panel{justify-content:space-between;gap:var(--space-1)}
 .lab .player-panel>*{flex:1.65 1 0;min-width:0;width:0;padding-inline:0}
 .lab .player-panel>[data-part="Transport.PlayPause"],.lab .player-panel>[data-part="Transport.Previous"],.lab .player-panel>[data-part="Transport.Next"],.lab .player-panel>[data-part="Transport.Restart"]{flex:0.5 1 0}
 .lab .player-panel>[data-part="Transport.Loop"],.lab .player-panel>[data-part="Transport.Metronome"]{flex:0.7 1 0}
 .lab [data-part="Transport.Loop"]{display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);padding-inline:var(--space-3)}
 .lab .loop-count{min-width:1.5em;padding-inline:var(--space-1);color:var(--text-primary);font:600 var(--text-caption)/1 var(--font-mono);font-variant-numeric:tabular-nums}
 .lab .player-panel>button{padding-inline:0}
 .lab .player-panel>.roll-canvas{flex:1.65 1 0;min-width:0;width:0;height:43px!important}
 .lab .player-panel>.loop-markers button{flex:1;min-width:0}
}
@media (min-height:601px){
 .lab .player-panel,.lab .mic-panel{min-height:0;padding:var(--space-1) var(--space-2)}
 .lab .mic-panel{gap:var(--space-2)}
}
.lab .lane-head{justify-content:flex-start}
.lab .lane-head .lane-heading{flex:0 1 auto}
.lab .lane-head .lane-heading .ready-indicator{flex:none}
.lab .lane-head-options{display:flex;align-items:center;gap:var(--space-2);flex:0 1 auto;min-width:0;overflow-x:auto;white-space:nowrap;scrollbar-width:none}
.lab .lane-head-options::-webkit-scrollbar{display:none}
.lab .lane-head-options label{display:flex;align-items:center;gap:5px;flex:none;color:var(--muted);font-size:10px;white-space:nowrap}
.lab .lane-head-options :is(input,select,button){flex:none;font:500 var(--text-caption) var(--font-body);color:var(--text-primary);background:var(--bg-elevated);border:1px solid var(--border-subtle);padding:var(--space-1);border-radius:var(--radius-md);min-height:30px}
.lab .lane-head-options input{width:64px}
.lab .lane-head-options select{max-width:130px}
.lab .lane-head .lane-position{margin-left:auto;flex:none}
@media(min-width:1920px){
 .lab .lane-head-options label{font-size:clamp(10px,.4vw,15px)}
 .lab .lane-head-options select{font-size:clamp(10px,.4vw,15px);height:clamp(28px,1.5vw,42px)}
}
@media(max-width:520px) and (orientation:portrait){
 .lab .lane-head{flex-wrap:wrap;row-gap:var(--space-1)}
 .lab .lane-head-options{flex:1 1 100%;flex-wrap:wrap;gap:var(--space-1)}
 .lab .picker-tools{flex-wrap:nowrap;overflow-x:auto}
 .lab .picker-tools>*{flex-shrink:0}
 .lab .lane-head .lane-position{flex:1 0 100%;justify-content:flex-end;margin-left:0}
}
.loop-markers button[data-part="Timeline.Start"],
.loop-markers button[data-part="Timeline.End"],
.player-panel>button[data-part="Transport.Metronome"],
.player-panel>button[data-part="Audio.guitar"] {
  box-sizing: border-box;
  flex: 0 0 39px;
  width: 39px;
  min-width: 39px;
  padding-inline: 0;
}
.lab .player-panel>.loop-markers{flex:0 0 auto;width:auto}
.lab .loop-markers button[data-part="Timeline.Start"],
.lab .loop-markers button[data-part="Timeline.End"],
.lab .player-panel>button[data-part="Audio.guitar"],
.lab .player-panel>button[data-part="Transport.Metronome"]{flex:0 0 39px;width:39px;min-width:39px}
.lab .player-panel>button[data-part="Transport.Loop"] svg{width:32px;height:32px;min-width:32px;min-height:32px}
.lab .player-panel>button[data-part="Audio.guitar"] svg,
.lab .player-panel>button[data-part="Transport.Metronome"] svg{width:36px;height:36px;min-width:36px;min-height:36px}
.lab .player-panel>button[data-part="Transport.Loop"],
.lab .player-panel>button[data-part="Audio.guitar"],
.lab .player-panel>button[data-part="Transport.Metronome"],
.lab .loop-markers button[data-part="Timeline.Start"],
.lab .loop-markers button[data-part="Timeline.End"]{
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 44px;
  overflow: visible;
}
.lab .player-panel>button[data-part="Transport.Loop"]{
  gap: 0.5em;
  padding-inline: var(--space-2);
}
.lab .player-panel>button[data-part="Transport.Loop"],
.lab .loop-markers button[data-part="Timeline.Start"],
.lab .loop-markers button[data-part="Timeline.End"]{
  font-family: var(--font-body);
  font-size: calc(var(--text-body) * 1.5);
  font-weight: 600;
  line-height: 1;
}
.lab .loop-markers button[data-part="Timeline.Start"],
.lab .loop-markers button[data-part="Timeline.End"]{
  font-variant-numeric: tabular-nums;
}
.lab .player-panel>.loop-markers{
  display: inline-flex;
  align-items: center;
  gap: 0.5em;
}
.lab .player-panel{
  gap: 0.5em;
}
.lab .loop-markers button[data-part="Timeline.Start"],
.lab .loop-markers button[data-part="Timeline.End"]{
  flex: 0 0 39px;
  width: 39px;
  min-width: 39px;
  white-space: nowrap;
}
.lab .loop-markers button[data-part="Timeline.Start"] svg,
.lab .loop-markers button[data-part="Timeline.End"] svg{
  width: 32px;
  height: 32px;
  min-width: 32px;
  min-height: 32px;
}
.lab .loop-markers button.option-active{
  color: var(--color-secondary);
}
.metronome-arm{transform-origin:12px 17.5px}
button[data-part="Transport.Metronome"].option-active .metronome-arm{animation:metronome-swing 1.1s ease-in-out infinite alternate}
@keyframes metronome-swing{from{transform:rotate(-22deg)}to{transform:rotate(0deg)}}
@media(prefers-reduced-motion:reduce){button[data-part="Transport.Metronome"].option-active .metronome-arm{animation:none}}

/* Deep Dark surfaces use the same semantic roles in both themes. */
.practice-app.lab { background:var(--bg-canvas); color:var(--text-primary) }
.lab .session-bar {
  background: transparent;
  border: 0;
  border-bottom: 1px solid var(--border-subtle);
  border-radius: 0;
  padding: var(--space-2) 0;
}
.lab .player-panel {
  background: transparent;
  border: 0;
  border-top: 1px solid var(--border-subtle);
  border-radius: 0;
  padding: var(--space-2) 0;
}
.lab .mic-panel { background:var(--bg-surface); border-color:var(--border-subtle) }
.measure-jump{display:flex;align-items:center;gap:4px;flex:none;margin:0}
.empty-stage{display:grid;place-items:center;height:100%;color:var(--text-muted)}
.lab .lane-panel,.lab .highway-wrap {
  background: transparent;
  border: 0;
  border-radius: 0;
}
.lab .lane-panel { padding: var(--space-2) 0 var(--space-1) }
.lab .segmented {
  background: transparent;
  border: 0;
  border-radius: 0;
  padding: 0;
  gap: var(--space-1);
}
.lab .segmented button {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 36px;
  padding: 0 10px;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--text-muted);
  font-weight: 500;
}
.lab .segmented button:hover:not(.segment-active) {
  background: transparent;
  color: var(--text-primary);
}
.lab .segmented button.segment-active {
  background: transparent;
  color: var(--color-primary);
  font-weight: 600;
}
.lab .segmented .tab-wave {
  position: absolute;
  right: 6px;
  bottom: 0;
  left: 6px;
  width: calc(100% - 12px);
  height: 9px;
  opacity: 0;
  pointer-events: none;
  transition: opacity var(--duration-fast) ease;
}
.lab .segmented button.segment-active .tab-wave {
  opacity: 1;
}
.lab .player-panel>.roll-canvas { background:var(--bg-surface); border:0 }
.lab .picker-tools select,.lab .lane-head-options input,.lab .lane-head-options select {
  background:var(--bg-interactive);
  border:1px solid var(--border-subtle);
  color:var(--text-primary);
}
.lab .picker-tools button:not(.segment-active):not(.play-button) {
  background: transparent;
  border: 0;
  color: var(--text-muted);
}
.lab .picker-tools button:not(.segment-active):not(.play-button):hover:enabled {
  background: var(--bg-interactive);
  color: var(--text-primary);
}
.lab .picker-tools select[data-part="Session.Song"],
.lab .picker-tools select[data-part="Session.Root"],
.lab .picker-tools select[data-part="Session.Chord"],
.lab .picker-tools select[data-part="Session.Scale"] {
  background: transparent;
  border: 0;
  color: var(--text-muted);
}
.lab .picker-tools select[data-part="Session.Song"]:hover:enabled,
.lab .picker-tools select[data-part="Session.Root"]:hover:enabled,
.lab .picker-tools select[data-part="Session.Chord"]:hover:enabled,
.lab .picker-tools select[data-part="Session.Scale"]:hover:enabled {
  background: var(--bg-interactive);
  color: var(--text-primary);
}
.lab .picker-tools select[data-part="Session.Root"] {
  flex: 0 1 47px;
  width: 47px;
  min-width: 47px;
  max-width: 47px;
}
.lab .picker-tools select[data-part="Session.Scale"],
.lab .picker-tools select[data-part="Session.Chord"] {
  flex: 0 1 78px;
  width: 78px;
  min-width: 78px;
  max-width: 78px;
}
.lab .picker-tools {
  align-items: center;
  min-height: 42px;
}
.lab .picker-tools button,
.lab .picker-tools select,
.lab .picker-tools .header-stats span {
  font-size: calc(var(--text-label) * 1.2);
  line-height: 1;
}
.lab .picker-tools .header-stats .ui-icon,
.lab .picker-tools .settings-toggle .ui-icon {
  width: 1.2em;
  height: 1.2em;
}
.lab .picker-tools .tuner-toggle svg {
  width: 1.56em;
  height: 1.56em;
}
.lab .picker-tools .app-mark {
  background: transparent;
  border: 0;
  color: var(--color-tertiary);
}
.lab .lane-head-options button {
  background: transparent;
  border: 0;
  color: var(--text-muted);
}
.lab .lane-head-options button:hover:enabled {
  background: var(--bg-interactive);
  color: var(--text-primary);
}
.lab .player-panel>button:not(.play-button),.lab .loop-markers button {
  background: transparent;
  border: 0;
  border-radius: var(--radius-sm);
  color: var(--text-muted);
}
.lab .player-panel>button.option-active:not(.play-button) {
  color: var(--color-secondary);
  border: 0;
  background: transparent;
}
.lab .player-panel>button.option-active:not(.play-button):hover:enabled {
  background: color-mix(in srgb, var(--color-secondary) 12%, transparent);
}
.lab .player-panel>button:not(.play-button):hover:enabled,.lab .loop-markers button:hover:enabled {
  background: var(--bg-interactive);
  color: var(--text-primary);
}
.lab .player-panel>button[data-part="Transport.Loop"] {
 display:inline-flex; align-items:center; justify-content:center; gap:var(--space-1); min-width:max-content; flex:0 0 auto; padding-inline:var(--space-2)
}
.lab .loop-count { font-family:var(--font-body); font-size:calc(var(--text-body) * 1.5); font-weight:600; line-height:1; font-variant-numeric:tabular-nums }
.lab .player-panel>.speed-control { min-width:160px; gap:2px }
.lab .speed-control :global(.ui-slider-head) { display:none }
.lab .speed-control :global(.ui-slider-input) { accent-color:var(--color-primary); margin:0; min-height:20px; height:20px }
.lab .header-stats span { background:transparent; color:var(--text-muted); border:0 }
.lab .ready-indicator { color:var(--color-secondary) }
.lab .ready-indicator i { background:currentColor }
.lab .picker-tools .picker-actions {gap:var(--space-1)}
.lab .lane-head .lane-position {color:var(--text-muted);min-width:0;max-width:100%}
.lab .lane-position .timing-readout {min-width:0;overflow:hidden;text-overflow:ellipsis}
.lab .lane-position>span:last-child {flex:none}
.lab .toast {background:var(--bg-elevated);border:1px solid var(--border-control);color:var(--text-primary);width:max-content;max-width:90vw;bottom:35%;pointer-events:none;box-shadow:var(--shadow-elevated)}
@media(min-width:521px){
 .lab .lane-head .lane-position {max-width:32%;flex-shrink:1}
}
.lab .speed-control .speed-presets {gap:2px}
.lab .speed-control .speed-presets button { font:500 10px var(--font-mono); min-height:24px; background:transparent; border:0; border-radius:var(--radius-sm); color:var(--text-muted); padding:2px 0 }
.lab .speed-control .speed-presets button:hover {background:var(--bg-interactive);color:var(--text-primary)}
.lab .speed-control .speed-presets button.speed-active {color:var(--color-primary); background:var(--bg-elevated); font-weight:600}
@media(max-width:1100px){
 .lab .player-panel { flex-wrap:wrap; gap:var(--space-1); justify-content:center }
 .lab .player-panel>.speed-control { flex:1 0 160px }
 .lab .player-panel>button.transport-icon { min-width:32px; padding-inline:var(--space-1) }
 .lab .player-panel>.roll-canvas {min-width:60px}
}
@media(max-width:600px){
 .lab .player-panel>.roll-canvas { flex:1 1 100%;height:22px!important }
 .lab .player-panel>.speed-control {flex:1 0 156px;min-width:156px}
 .lab .player-panel>button.transport-icon {width:30px;min-width:30px}
}

/* Shared settings modal */
.settings-modal {
  width: min(920px, calc(100vw - 32px));
  max-width: 960px;
  max-height: min(88vh, 900px);
  max-height: min(88dvh, 900px);
  margin: auto;
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-xl);
  background: var(--bg-surface);
  color: var(--text-primary);
  box-shadow: var(--shadow-elevated);
}
.settings-modal[open] { display: block; }
.settings-modal::backdrop {
  background: color-mix(in srgb, var(--bg-canvas) 78%, transparent);
  backdrop-filter: blur(3px);
}
.settings-shell {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  max-height: inherit;
  min-height: 0;
  overflow: hidden;
}
.settings-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-4);
  margin: 0;
  min-width: 0;
  padding: var(--space-5) var(--space-6);
  border-bottom: 1px solid var(--border-subtle);
  background: var(--bg-surface);
}
.settings-heading-text {
  display: grid;
  gap: var(--space-1);
  min-width: 0;
}
.settings-heading strong {
  font-family: var(--font-display);
  font-size: var(--text-emphasis);
  font-weight: 600;
  line-height: 1.25;
}
.settings-subtitle {
  color: var(--text-muted);
  font-size: var(--text-caption);
  line-height: 1.45;
  overflow-wrap: anywhere;
}
.settings-heading .settings-close {
  display: grid;
  place-items: center;
  flex: none;
  width: 40px;
  height: 40px;
  min-width: 40px;
  padding: 0;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  background: var(--bg-elevated);
  color: var(--text-muted);
  font-family: var(--font-body);
  font-size: 22px;
  line-height: 1;
  text-align: center;
  cursor: pointer;
  transition: border-color var(--duration-fast) ease, color var(--duration-fast) ease, background-color var(--duration-fast) ease;
}
.settings-heading .settings-close:hover:not(:disabled) {
  border-color: var(--color-primary);
  background: color-mix(in srgb, var(--color-primary) 12%, var(--bg-elevated));
  color: var(--text-primary);
}
.settings-heading .settings-close:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}
.settings-heading .settings-close:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.settings-body {
  display: grid;
  grid-template-columns: 208px minmax(0, 1fr);
  min-height: 0;
  overflow: hidden;
}
.settings-sidebar {
  min-width: 0;
  min-height: 0;
  padding: var(--space-4) var(--space-3);
  border-right: 1px solid var(--border-subtle);
  background: color-mix(in srgb, var(--bg-canvas) 42%, var(--bg-surface));
  overflow: hidden;
}
.settings-content {
  display: grid;
  align-content: start;
  gap: var(--space-4);
  min-width: 0;
  min-height: 0;
  padding: var(--space-5) var(--space-6);
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
}
.settings-pane {
  display: grid;
  align-content: start;
  gap: var(--space-4);
  min-width: 0;
}
.settings-pane[hidden] { display: none !important; }
.settings-pane:focus-visible {
  outline: none;
  border-radius: var(--radius-lg);
  box-shadow: var(--focus-ring);
}
.settings-content .ui-settings-help {
  margin: 0;
  color: var(--text-muted);
  font-size: var(--text-caption);
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.settings-action-row,
.settings-take-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
}
.settings-measure-row {
  display: grid;
  gap: var(--space-2);
  min-width: 0;
  padding-top: var(--space-1);
}
.settings-status-row {
  display: flex;
  align-items: center;
  min-width: 0;
}
.settings-status {
  display: inline-flex;
  align-items: flex-start;
  gap: var(--space-2);
  color: var(--text-muted);
  font-size: var(--text-caption);
  line-height: 1.45;
  overflow-wrap: anywhere;
}
.settings-status::before {
  content: "";
  flex: none;
  width: 8px;
  height: 8px;
  margin-top: 5px;
  border-radius: 50%;
  background: currentColor;
  box-shadow: 0 0 0 2px color-mix(in srgb, currentColor 20%, transparent);
}
.settings-status[data-tone="ok"] { color: var(--color-secondary); }
.settings-status[data-tone="warn"] { color: var(--color-primary); }
.settings-status[data-tone="error"] { color: var(--color-danger); }
.settings-status[data-tone="muted"] { color: var(--text-muted); }
.settings-mode-note {
  margin: 0;
  color: var(--text-primary);
  font-family: var(--font-mono);
  font-size: var(--text-caption);
  line-height: 1.4;
  overflow-wrap: anywhere;
}
.settings-details {
  min-width: 0;
  padding: 0;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  background: var(--bg-surface);
}
.settings-details > summary {
  display: flex;
  align-items: center;
  min-height: 40px;
  padding: var(--space-2) var(--space-3);
  color: var(--text-primary);
  font-size: var(--text-label);
  font-weight: 500;
  cursor: pointer;
  overflow-wrap: anywhere;
}
.settings-details > summary:focus-visible {
  outline: none;
  border-radius: var(--radius-md);
  box-shadow: var(--focus-ring);
}
.settings-details-body {
  display: grid;
  gap: var(--space-2);
  min-width: 0;
  padding: 0 var(--space-3) var(--space-3);
}
.settings-learning-readout {
  margin: 0;
  color: var(--text-primary);
  font-family: var(--font-mono);
  font-size: var(--text-caption);
  overflow-wrap: anywhere;
}
.settings-technique-list {
  display: grid;
  gap: var(--space-2);
  padding: 0 var(--space-3) var(--space-3);
}
.settings-checkbox-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-1) var(--space-4);
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}
.settings-checkbox-grid > legend {
  width: 100%;
  margin: 0 0 var(--space-2);
  padding: 0;
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: var(--text-caption);
}
.settings-checkbox-grid[disabled] { opacity: 0.6; }
.settings-checkbox-grid :global(.ui-checkbox) {
  width: 100%;
  align-items: flex-start;
}
.settings-modal .styleguide-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 40px;
  padding: 0 var(--space-3);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  background: var(--bg-elevated);
  color: var(--text-primary);
  font-size: var(--text-label);
  font-weight: 500;
  text-align: center;
  text-decoration: none;
  overflow-wrap: anywhere;
}
.settings-modal .styleguide-link:hover {
  border-color: var(--color-primary);
}
.settings-modal .styleguide-link:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}
.settings-modal .styleguide-link[inert] {
  opacity: 0.45;
  pointer-events: none;
}
.settings-content .practice-report .report-table {
  max-height: none;
  overflow: visible;
}
@media (min-width: 721px) and (max-width: 900px) {
  .settings-modal { width: min(820px, calc(100vw - 24px)); }
  .settings-body { grid-template-columns: 180px minmax(0, 1fr); }
  .settings-heading { padding: var(--space-4) var(--space-5); }
  .settings-content { padding: var(--space-4) var(--space-5); }
}
@media (max-width: 720px) {
  .settings-modal {
    width: min(calc(100vw - 16px), 640px);
    max-width: calc(100vw - 16px);
    max-height: min(92vh, 900px);
    max-height: min(92dvh, 900px);
    border-radius: var(--radius-lg);
  }
  .settings-heading {
    gap: var(--space-3);
    padding: var(--space-3) var(--space-4);
  }
  .settings-heading .settings-close {
    width: 44px;
    height: 44px;
    min-width: 44px;
  }
  .settings-body {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
  }
  .settings-sidebar {
    padding: var(--space-1) var(--space-2);
    border-right: 0;
    border-bottom: 1px solid var(--border-subtle);
    background: var(--bg-surface);
    overflow: hidden;
  }
  .settings-content {
    gap: var(--space-3);
    padding: var(--space-4);
  }
  .settings-checkbox-grid { grid-template-columns: minmax(0, 1fr); }
  .settings-content :global(.button),
  .settings-content :global(.ui-select-control),
  .settings-content :global(.ui-field-input),
  .settings-modal .styleguide-link,
  .settings-details > summary {
    min-height: 44px;
  }
  .settings-details > summary { min-height: 44px; }
}
@media (max-width: 420px) {
  .settings-heading { padding: var(--space-3); }
  .settings-content { padding: var(--space-3); }
}
@media (min-width: 721px) and (max-height: 560px) and (orientation: landscape) {
  .settings-modal {
    width: min(940px, calc(100vw - 16px));
    max-height: calc(100vh - 12px);
    max-height: calc(100dvh - 12px);
  }
  .settings-heading { padding: var(--space-2) var(--space-4); }
  .settings-heading .settings-close {
    width: 44px;
    height: 44px;
    min-width: 44px;
  }
  .settings-heading-text { gap: 0; }
  .settings-subtitle { display: none; }
  .settings-body { grid-template-columns: 168px minmax(0, 1fr); }
  .settings-sidebar {
    padding: var(--space-2);
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
  }
  .settings-sidebar :global(.ui-settings-tablist) { gap: 2px; }
  .settings-sidebar :global(.ui-settings-tab) {
    min-height: 40px;
    padding: var(--space-1) var(--space-2);
    font-size: var(--text-caption);
  }
  .settings-content { padding: var(--space-3) var(--space-4); }
}
@media (prefers-reduced-motion: reduce) {
  .settings-modal :global(*) {
    transition: none !important;
    animation: none !important;
    scroll-behavior: auto !important;
  }
}
</style>

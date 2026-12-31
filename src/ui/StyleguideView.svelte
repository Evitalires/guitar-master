<script lang="ts">
import { onDestroy, onMount, untrack } from "svelte";
import { BRIDGE_SAMPLES } from "../audio/clean-guitar";
import { LabBacking } from "../audio/lab-backing";
import { MIC_LEVEL_MAX } from "../audio/mic-level";
import advancedExample from "../content/songs/advanced-techniques.json";
import {
  arrangementExercise,
  rhythmCatalog,
  rhythmExercise,
} from "../engine/accompaniment";
import { pitchClassName } from "../engine/notation";
import {
  appendPlaylistEntries,
  clearPlaylist,
  createPlaylistEntry,
  createPlaylistState,
  removePlaylistEntry,
  reorderPlaylistEntries,
  selectPlaylistEntry,
} from "../engine/playlist";
import { chordGrids } from "../engine/rhythm-presets";
import { isSongFeel, rhythmMatches, songFeels } from "../engine/song-rhythm";
import { articulationLabel } from "../engine/technique";
import type { LabelMode, ScaleName } from "../engine/types";
import type { ChordFret } from "../renderer/chord-slab";
import {
  type NotePillInterval,
  type NotePillState,
  PRACTICE_PILL_APPEARANCE,
  type SlabSpecimen,
  type SlabState,
  type TimingFeedbackTone,
  drawHighwayScene,
  recordHighwayMark,
  recordVerdict,
} from "../renderer/highway-primitives";
import {
  type CameraMove,
  HIGHWAY_HIT_LATERAL,
  HIGHWAY_TRAVEL_SPAN,
  MAX_EXTRUSION,
  SONG_GUTTER,
  cameraAt,
} from "../renderer/highway-projection";
import {
  COMMON_GROUND,
  EM_STUDY,
  GESTURE_STUDY,
  HIGHWAY_SONGS,
  type HighwaySong,
  VOICE_STUDY,
  latestAttack,
  songAttacks,
  songHighwayScene,
  withDegreeRoot,
} from "../renderer/highway-songs";
import {
  HIGHWAY_VIEW_MODES,
  type HighwayViewMode,
  type LabView,
  transitionWindow,
  viewChange,
} from "../renderer/lab-transitions";
import { PlaybackClock } from "../renderer/playback-clock";
import {
  type LabScenario,
  labPulses,
  labSnapshot,
  loopBoundary,
  loopSection,
} from "../renderer/player-lab";
import { musicalGridFor, songRhythmChart } from "../renderer/rhythm-chart";
import {
  type SessionLoopMode,
  SessionTransport,
} from "../renderer/session-transport";
import { compileSongLibrary } from "../renderer/song-content";
import { compileSong } from "../renderer/song-content";
import { landings } from "../renderer/tempo-ball";
import PracticeStage from "./PracticeStage.svelte";
import ABLoopBrackets from "./components/ABLoopBrackets.svelte";
import ArticulationBadge from "./components/ArticulationBadge.svelte";
import Button from "./components/Button.svelte";
import Checkbox from "./components/Checkbox.svelte";
import ChromaticWheel from "./components/ChromaticWheel.svelte";
import ClassicTab from "./components/ClassicTab.svelte";
import ConcertStageCard from "./components/ConcertStageCard.svelte";
import CurriculumCard from "./components/CurriculumCard.svelte";
import DegreeColorReference from "./components/DegreeColorReference.svelte";
import DegreeFormulaStrip from "./components/DegreeFormulaStrip.svelte";
import Dialog from "./components/Dialog.svelte";
import DiatonicHarmonyMatrix from "./components/DiatonicHarmonyMatrix.svelte";
import Dropdown from "./components/Dropdown.svelte";
import DrumGrooveSelector from "./components/DrumGrooveSelector.svelte";
import EarTrainingPromptCard from "./components/EarTrainingPromptCard.svelte";
import EmptyState from "./components/EmptyState.svelte";
import EngravedStage from "./components/EngravedStage.svelte";
import FilterPillGroup from "./components/FilterPillGroup.svelte";
import FloatingDock from "./components/FloatingDock.svelte";
import FourDimensionBadge from "./components/FourDimensionBadge.svelte";
import FretboardDiagram from "./components/FretboardDiagram.svelte";
import HighwayCanvas from "./components/HighwayCanvas.svelte";
import HighwayTechniqueSpecimen from "./components/HighwayTechniqueSpecimen.svelte";
import HighwayTechniqueTransition from "./components/HighwayTechniqueTransition.svelte";
import IconBadge from "./components/IconBadge.svelte";
import InputGainMeter from "./components/InputGainMeter.svelte";
import IntervalLegend from "./components/IntervalLegend.svelte";
import LibraryItemCard from "./components/LibraryItemCard.svelte";
import LiveTunerMeter from "./components/LiveTunerMeter.svelte";
import LoopControl from "./components/LoopControl.svelte";
import MetricBar from "./components/MetricBar.svelte";
import MicrophoneInput from "./components/MicrophoneInput.svelte";
import MusicalNumberTranslator from "./components/MusicalNumberTranslator.svelte";
import PageHeader from "./components/PageHeader.svelte";
import PairSwitchDrillWidget from "./components/PairSwitchDrillWidget.svelte";
import PickingBadge from "./components/PickingBadge.svelte";
import PlaybackActions from "./components/PlaybackActions.svelte";
import PlaylistBar from "./components/PlaylistBar.svelte";
import PlaylistModal from "./components/PlaylistModal.svelte";
import PulseSetting from "./components/PulseSetting.svelte";
import RhythmNotationView from "./components/RhythmNotationView.svelte";
import RhythmPicker from "./components/RhythmPicker.svelte";
import SearchInput from "./components/SearchInput.svelte";
import Select from "./components/Select.svelte";
import SelfRecordingEvaluator from "./components/SelfRecordingEvaluator.svelte";
import SettingsGroup from "./components/SettingsGroup.svelte";
import SettingsNav from "./components/SettingsNav.svelte";
import SettingsRow from "./components/SettingsRow.svelte";
import SingleStringIntervalRuler from "./components/SingleStringIntervalRuler.svelte";
import Slider from "./components/Slider.svelte";
import SongFretboard from "./components/SongFretboard.svelte";
import SongSectionChips from "./components/SongSectionChips.svelte";
import Spinner from "./components/Spinner.svelte";
import StaffNotationView from "./components/StaffNotationView.svelte";
import StatusBadge from "./components/StatusBadge.svelte";
import StrumPatternGrid from "./components/StrumPatternGrid.svelte";
import SubdivisionTokens from "./components/SubdivisionTokens.svelte";
import Switch from "./components/Switch.svelte";
import TabNotationView from "./components/TabNotationView.svelte";
import Tabs from "./components/Tabs.svelte";
import TextField from "./components/TextField.svelte";
import Toast from "./components/Toast.svelte";
import Tooltip from "./components/Tooltip.svelte";
import TopNav from "./components/TopNav.svelte";
import TransportBar from "./components/TransportBar.svelte";
import MusicSymbolsLexicon from "./components/notation/MusicSymbolsLexicon.svelte";
import type { StaffPitch } from "./components/staff";
import type {
  FilterGroupData,
  FilterOption,
  TransportToggle,
} from "./components/types";
import {
  type View as PracticeView,
  playbackSpeedRange,
  views as practiceViews,
  speedPresets,
  usesUnifiedTab,
} from "./practice";
import {
  SETTINGS_CATEGORIES,
  type SettingsCategory,
} from "./settings-categories";
import {
  ARPEGGIO_SAMPLES,
  CAGED_SAMPLES,
  CARD_ACTIONS,
  CHORD_SAMPLES,
  CONCERT_LOCALES,
  CURRICULUM_SAMPLES,
  C_FINGER_SAMPLE,
  DEGREE_SCALE_SAMPLE,
  FILTER_GROUPS,
  FLOATING_DOCK_ITEMS,
  F_BARRE_SAMPLE,
  HIGHWAY_TECHNIQUES,
  LEVELS,
  MUTE_GHOST_RHYTHMS,
  NAV_ITEMS,
  NOTE_LEGEND,
  PROGRESSION_LEGEND,
  PROGRESSION_SAMPLE,
  PROGRESS_HEADER,
  PROGRESS_KPIS,
  RHYTHM_SAMPLES,
  SCALE_SAMPLES,
  SHELL_COPY,
  STATUS_SAMPLES,
  STRING_NAMES,
  STRUM_LEGEND,
  TRACKED_PITCH_LEGEND,
  TRACKED_PITCH_SAMPLE,
  TRANSPORT_COPY,
  TRIAD_SAMPLES,
  filterConcertStages,
} from "./styleguide-data";
import {
  ARTICULATIONS,
  DRUM_GROOVES,
  EAR_OPTIONS,
  PICK_DIRECTIONS,
  PRACTICE_DIMS_FULL,
  PRACTICE_DIMS_PARTIAL,
  RECORDING_CHECKLIST,
  SONG_SECTIONS,
  SONG_TOTAL_BEATS,
  THEORY_KEYS,
  THEORY_SCALES,
  staffPhrase,
} from "./styleguide-practice";
import { FIGURES, PHRASE, WRITING_STUDY } from "./styleguide-writing";

type PreviewColorMode = "degree" | "layers";
type PreviewLabelMode = "degree" | "name" | "finger";

const SECTION_LINKS: readonly {
  readonly id: string;
  readonly num: string;
  readonly label: string;
}[] = [
  { id: "tokens", num: "01", label: "Tokens & Color" },
  { id: "primitives", num: "02", label: "Base UI" },
  { id: "shell", num: "03", label: "Shell & Song" },
  { id: "fretboard", num: "04", label: "Fretboard" },
  { id: "technique", num: "05", label: "Technique" },
  { id: "rhythm", num: "06", label: "Rhythm & Groove" },
  { id: "notation", num: "07", label: "Staff & Harmony" },
  { id: "cards", num: "08", label: "Curriculum" },
  { id: "practice", num: "09", label: "Drills & Audio" },
  { id: "highway", num: "10", label: "3D Highway" },
  { id: "settings", num: "11", label: "Settings" },
  { id: "playlist", num: "12", label: "Playlist" },
  { id: "refinement", num: "13", label: "Visual Refinement" },
];

const PREVIEW_ROOTS: readonly {
  readonly name: string;
  readonly pc: number;
}[] = [
  { name: "C", pc: 0 },
  { name: "G", pc: 7 },
  { name: "D", pc: 2 },
  { name: "A", pc: 9 },
  { name: "E", pc: 4 },
  { name: "F", pc: 5 },
];

const HIGHWAY_VIEW_OPTIONS: readonly FilterOption[] = [
  { id: "tab", label: "TAB" },
  { id: "standard-tab", label: "Staff + TAB" },
  { id: "standard-fret", label: "Staff + Fret" },
  { id: "standard", label: "Staff" },
];

// VR.1 Chromatic Ink visual refinement prototype state (Styleguide-only)
let vrNavTab = $state<"scale" | "chord" | "song">("song");
let vrPlaying = $state(false);
let vrLoop = $state(true);
let vrMetronome = $state(false);
let vrMic = $state(false);
let vrTempo = $state(100);
let vrPlaylistEmpty = $state(false);

const techniqueReview = new URLSearchParams(location.search).has("techniques")
  ? compileSong(advancedExample)
  : null;
const detailReview = new URLSearchParams(location.search).has("ornaments")
  ? compileSong({
      version: "1.2",
      id: "ornaments",
      title: "Independent voices",
      root: "C",
      meter: [4, 4],
      bpm: 90,
      bars: [
        {
          rhythm: [
            3,
            3,
            3,
            3,
            ...Array(5).fill("q16"),
            ...Array(7).fill("sept16"),
          ],
          tab: [
            {
              shape: "0----5",
              holds: { "6": 12 },
              gestures: { "1": { articulation: "hammer", targetFret: 7 } },
            },
            { shape: "-----7", graceFret: 5 },
            {
              shape: "----5-",
              gesture: { articulation: "trill", targetFret: 7 },
            },
            { shape: "---5--", gesture: { articulation: "harmonic" } },
            ...Array(12).fill("-----[12]"),
          ],
        },
      ],
    })
  : null;
const tabReview = new URLSearchParams(location.search).has("tab-review")
  ? compileSong({
      version: "1.2",
      id: "review",
      title: "Technique check",
      root: "C",
      meter: [4, 4],
      bpm: 90,
      bars: [
        {
          rhythm: [3, 3, 3, 3, 3, 3, 3, 3],
          tab: [
            {
              shape: "0---10",
              direction: "down",
              holds: { "6": 12 },
              dynamic: "mf",
            },
            {
              shape: "-----3",
              gesture: { articulation: "hammer", targetFret: 5 },
            },
            "----[12]-",
            {
              shape: "----[10]-",
              gesture: { articulation: "pull", fromPrevious: true },
            },
            { shape: "-02210", direction: "up", accent: true },
            {
              shape: "---7--",
              gesture: { articulation: "slide", targetFret: 9 },
            },
            { shape: "--5---", gesture: { articulation: "vibrato" } },
            "rest",
          ],
        },
        {
          rhythm: [0.75, 0.75, 1.5, 3, 6, 12],
          tab: [
            "-----[12]",
            "rest",
            "-----[10]",
            "-----0",
            { shape: "dead", direction: "down" },
            "0----0",
          ],
        },
      ],
    })
  : null;
let showMirror = $state(false);
let productionView = $state<PracticeView>("classic");
let continuousPreview = $state(true);
let previewDepth = $state(true);
let previewPillHeight = $state(PRACTICE_PILL_APPEARANCE.heightScale * 100);
let previewPillFont = $state(PRACTICE_PILL_APPEARANCE.fontScale * 100);
let previewPillPadding = $state(PRACTICE_PILL_APPEARANCE.padding);
let previewPillExtrusion = $state(PRACTICE_PILL_APPEARANCE.extrusion);
const previewPillAppearance = $derived({
  heightScale: previewPillHeight / 100,
  fontScale: previewPillFont / 100,
  padding: previewPillPadding,
  extrusion: previewPillExtrusion,
});
const labSongs = [
  ...compileSongLibrary(
    import.meta.glob<string>("../content/songs/*.json", {
      eager: true,
      query: "?raw",
      import: "default",
    }),
    HIGHWAY_SONGS,
  ),
  ...HIGHWAY_SONGS,
  EM_STUDY,
  GESTURE_STUDY,
  WRITING_STUDY,
  VOICE_STUDY,
  COMMON_GROUND,
];
const pitchKey = "guitar-master.staff-pitch";
let staffPitch = $state<StaffPitch>("guitar");
let pitchStorageUnavailable = $state(false);
onMount(() => {
  try {
    if (localStorage.getItem(pitchKey) === "concert") staffPitch = "concert";
  } catch {
    pitchStorageUnavailable = true;
  }
});
function selectPitch(value: string) {
  staffPitch = value === "concert" ? "concert" : "guitar";
  try {
    localStorage.setItem(pitchKey, staffPitch);
    pitchStorageUnavailable = false;
  } catch {
    pitchStorageUnavailable = true;
  }
}
const slabDirections = ["down", "up"] as const;
const slabStates: readonly {
  readonly state: SlabState;
  readonly label: string;
  readonly detail: string;
}[] = [
  { state: "upcoming", label: "Upcoming", detail: "pending · amber" },
  {
    state: "active",
    label: "Active",
    detail: "current window · amber emphasis",
  },
  { state: "hit", label: "Hit", detail: "confirmed · emerald" },
  { state: "missed", label: "Missed", detail: "miss · coral" },
  { state: "ghosted", label: "Ghosted", detail: "unplayed · slate, static" },
];
const slabWidths = [
  { id: "full", label: "Full · 164", width: 164 },
  { id: "compact", label: "Compact · 124", width: 124 },
  { id: "narrow", label: "Narrow · 96", width: 96 },
] as const;
interface ChordSlabVoicing {
  readonly id: string;
  readonly title: string;
  readonly meta: string;
  readonly label: string;
  readonly width: number;
  readonly slab: SlabSpecimen;
}
function slabSpecimen(
  frets: readonly ChordFret[],
  kind: "full" | "power" | "dead",
  direction: "up" | "down",
  state: SlabState,
  palmMute = false,
): SlabSpecimen {
  return {
    state,
    strum: {
      kind,
      frets,
      direction,
      ...(palmMute ? { palmMute: true } : {}),
    },
  };
}
const slabVoicings: readonly ChordSlabVoicing[] = [
  {
    id: "six",
    title: "6-string · open Em",
    meta: "6 active · open strings",
    label: "Em",
    width: slabWidths[0].width,
    slab: slabSpecimen([0, 2, 2, 0, 0, 0], "full", "down", "upcoming"),
  },
  {
    id: "five",
    title: "5-string · open C",
    meta: "5 active · external × on low E",
    label: "C",
    width: slabWidths[0].width,
    slab: slabSpecimen([null, 3, 2, 0, 1, 0], "full", "down", "upcoming"),
  },
  {
    id: "four",
    title: "4-string · Cmaj7",
    meta: "4 active · external low E + internal × on D",
    label: "Cmaj7",
    width: slabWidths[0].width,
    slab: slabSpecimen([null, 3, null, 0, 0, 0], "full", "down", "upcoming"),
  },
  {
    id: "three",
    title: "3-string · power G5",
    meta: "3 active · upstrum",
    label: "G5",
    width: slabWidths[1].width,
    slab: slabSpecimen([3, 5, 5, null, null, null], "power", "up", "active"),
  },
  {
    id: "double-digit",
    title: "Double-digit frets · E5",
    meta: "12 / 14 markers · 3 active low strings",
    label: "E5",
    width: slabWidths[1].width,
    slab: slabSpecimen(
      [12, 14, 14, null, null, null],
      "power",
      "down",
      "upcoming",
    ),
  },
  {
    id: "long-fsharp",
    title: "Long name · F♯m7♭5",
    meta: "root + suffix stack · internal × on A",
    label: "F♯m7♭5",
    width: slabWidths[0].width,
    slab: slabSpecimen([2, null, 2, 2, 1, 0], "full", "down", "hit"),
  },
  {
    id: "long-cmaj",
    title: "Long name · Cmaj7(♯11)",
    meta: "compact width 124 · open strings · upstrum",
    label: "Cmaj7(♯11)",
    width: slabWidths[1].width,
    slab: slabSpecimen([null, 3, 2, 0, 0, 2], "full", "up", "missed"),
  },
  {
    id: "long-bflat",
    title: "Narrow · B♭13(♭9)",
    meta: "width 96 · ghosted, static · internal × on A",
    label: "B♭13(♭9)",
    width: slabWidths[2].width,
    slab: slabSpecimen([6, null, 6, 7, 8, 7], "full", "down", "ghosted"),
  },
  {
    id: "narrow",
    title: "Narrow · Cmaj7",
    meta: "width 96 · open strings · external low E ×",
    label: "Cmaj7",
    width: slabWidths[2].width,
    slab: slabSpecimen([null, 3, 2, 0, 0, 0], "full", "down", "active"),
  },
  {
    id: "dead",
    title: "Dead rake · ×",
    meta: "6 centered crosses · no capsule",
    label: "×",
    width: slabWidths[1].width,
    slab: slabSpecimen(
      ["x", "x", "x", "x", "x", "x"],
      "dead",
      "down",
      "upcoming",
    ),
  },
  {
    id: "palm",
    title: "Palm mute · E5 PM",
    meta: "power chord with PM badge",
    label: "E5",
    width: slabWidths[1].width,
    slab: slabSpecimen(
      [0, 2, 2, null, null, null],
      "power",
      "down",
      "upcoming",
      true,
    ),
  },
];
let showDiagrams = $state(true);
let loadedSamples = $state<number>();
function audition(beat: number) {
  guitarSound = true;
  seekMockLoop(beat + loopA);
  if (!highwayPlaying) void toggleMockLoop();
}
function attackOptions(song: HighwaySong) {
  return songAttacks(song)
    .filter((note, i, notes) => note.beat !== notes[i - 1]?.beat)
    .map((n) => ({
      id: n.id,
      beat: n.beat,
      title:
        "midi" in n
          ? n.strum
            ? n.chord
            : n.noteName + n.octave
          : "Dead strum",
    }));
}
function getHighwaySong(id: string) {
  return labSongs.find((song) => song.id === id) ?? HIGHWAY_SONGS[0];
}
const INITIAL_HIGHWAY_SONG: HighwaySong = HIGHWAY_SONGS[0];

function isHighwayViewMode(value: string): value is HighwayViewMode {
  return (HIGHWAY_VIEW_MODES as readonly string[]).includes(value);
}

let activeSection = $state("tokens");
let previewColorMode = $state<PreviewColorMode>("degree");
let previewLabelMode = $state<PreviewLabelMode>("degree");
let previewRoot = $state(0);
type DegreeReferenceMode = "key" | "chord" | "scale";
let degreeReferenceMode = $state<DegreeReferenceMode>("key");

const DEGREE_REFERENCE_EXAMPLES: Record<
  DegreeReferenceMode,
  {
    readonly context: string;
    readonly summary: string;
    readonly notes: readonly {
      readonly note: string;
      readonly degree: string;
      readonly degreeNum: 1 | 2 | 3 | 4 | 5 | 6 | 7;
      readonly role: string;
    }[];
  }
> = {
  key: {
    context: "Key of C major · C–E–G–B",
    summary: "Degrees stay anchored to the tonic key center (C = 1).",
    notes: [
      { note: "C", degree: "1", degreeNum: 1, role: "Tonic" },
      { note: "E", degree: "3", degreeNum: 3, role: "Major 3rd" },
      { note: "G", degree: "5", degreeNum: 5, role: "Perfect 5th" },
      { note: "B", degree: "7", degreeNum: 7, role: "Leading tone" },
    ],
  },
  chord: {
    context: "Over Am7 chord (in C major)",
    summary:
      "Degrees re-center on the active chord root (A = 1), so E shifts from 3 to 5.",
    notes: [
      { note: "A", degree: "1", degreeNum: 1, role: "Chord root" },
      { note: "C", degree: "♭3", degreeNum: 3, role: "Minor 3rd" },
      { note: "E", degree: "5", degreeNum: 5, role: "Chord 5th" },
      { note: "G", degree: "♭7", degreeNum: 7, role: "Minor 7th" },
    ],
  },
  scale: {
    context: "D Dorian mode (same C major notes)",
    summary:
      "Same fretboard positions, re-colored around the modal root (D = 1).",
    notes: [
      { note: "D", degree: "1", degreeNum: 1, role: "Modal root" },
      { note: "F", degree: "♭3", degreeNum: 3, role: "Characteristic 3rd" },
      { note: "A", degree: "5", degreeNum: 5, role: "Perfect 5th" },
      { note: "B", degree: "6", degreeNum: 6, role: "Dorian natural 6th" },
    ],
  },
};

let activeNav = $state("lessons");
let activeDock = $state("practice");
let query = $state("");
let concertQuery = $state("");
let concertTab = $state("all");
let concertLocale = $state<"en" | "es">("en");
let playing = $state(false);
let tempo = $state(72);
let loop = $state(false);
let metronome = $state(true);
let mic = $state(false);
let lastAction = $state("");

let highwayPitch = $state(0.18);
let highwayVanishingY = $state(0.18);
let stageWidth = $state(814);
// Below the 814 px design width, scaling the whole stage would push the staff
// gap under the legibility floor. Stack full-width views at 1:1 instead.
let viewportHeight = $state(800);
const stageStacked = $derived(stageWidth < 814 && viewportHeight > 520);
let tabLabel = $state<"fret" | "fret-above" | "fret-note">("fret");
let guitarSound = $state(true);
let tempoBall = $state(true);
let mirror = $state(false);
let follow = $state<"notes" | "beat">("notes");
let highwayExtrusion = $state(7);
function performanceSpecimen(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const scene = songHighwayScene(
    {
      ...EM_STUDY,
      notes: EM_STUDY.notes.map((n) =>
        n.id === "ember-12"
          ? {
              ...n,
              fret: 15,
              midi: 55,
              pitchClass: 7,
              noteName: "G",
              octave: 3,
              degree: "3",
              interval: "third",
            }
          : n,
      ),
    },
    "fret-note",
  );
  const heardPitches = new Map([
    ["ember-12", "G3"],
    ["ember-14", "E3"],
    ["ember-16", "C4"],
  ]);
  const length = EM_STUDY.loopBeats;
  let marks: ReturnType<typeof recordHighwayMark> | undefined;
  for (const [index, label] of [
    [12, "Perfect!"],
    [14, "Heard"],
    [16, "Wrong"],
    [25, "Early"],
  ] as const) {
    if (label === "Heard") {
      marks = recordVerdict(marks, 0, [`ember-${index}`], label);
      continue;
    }
    marks = recordHighwayMark(
      marks,
      0,
      `ember-${index}`,
      label === "Wrong" ? "missed" : "hit",
      0,
      label,
    );
  }
  if (!marks) return;
  drawHighwayScene(ctx, {
    width: canvas.width,
    height: canvas.height,
    mode: "scene",
    scene,
    songLoopBeats: length,
    songStartX: SONG_GUTTER + 80,
    showTimingBadge: false,
    scroll: (8 * HIGHWAY_TRAVEL_SPAN) / length - HIGHWAY_HIT_LATERAL,
    performanceFrame: {
      marks: { ...marks, heardPitches },
      lap: 0,
      now: 100,
      reduced: true,
    },
  });
}
let highwayPlaying = $state(false);
let restartCount = $state(0);
let fixedRoot = $state(false);
let notationLayers = $state({
  chords: true,
  fretboards: false,
  fingering: false,
  counts: true,
  strums: false,
  lyrics: false,
  nav: false,
});

let figureLayers = $state({
  chords: false,
  fretboards: false,
  fingering: true,
  counts: false,
  strums: false,
  lyrics: false,
  nav: false,
});
let phraseLayers = $state({
  chords: true,
  fretboards: false,
  fingering: true,
  counts: true,
  strums: true,
  lyrics: true,
  nav: false,
});
let requestedMode = $state<HighwayViewMode>("tab");
let highwaySongId = $state(INITIAL_HIGHWAY_SONG.id);
let highwayTempo = $state(INITIAL_HIGHWAY_SONG.bpm);
let tempoUnit = $state(1);
let playbackSpeed = $state(100);
let loopA = $state(0);
let loopB = $state(INITIAL_HIGHWAY_SONG.loopBeats);
let countIn = $state(true);
let click = $state(true);
let drums = $state(false);
let gap = $state(false);
let scenario = $state<LabScenario>("on-time");
let feedbackOpen = $state(false);
let recoveryStart = $state(0);
let cueLabel = $state<HTMLSpanElement>();
let diagnostics = $state<HTMLParagraphElement>();
let soundUnavailable = $state(false);
let audioStarting = $state(false);
let destroyed = false;
const backing = new LabBacking();
onDestroy(() => {
  destroyed = true;
  backing.close();
});
let highwayShowHitLine = $state(true);

let highwayShowInlays = $state(true);
let highwayFeedbackTone = $state<TimingFeedbackTone>("perfect");

/** One transport for the staff, the TAB highway and the static fretboard. */
const mockClock = new PlaybackClock(
  {
    loopBeats: INITIAL_HIGHWAY_SONG.loopBeats,
    countInBeats:
      INITIAL_HIGHWAY_SONG.beatsPerBar - INITIAL_HIGHWAY_SONG.pickup,
    bpm: INITIAL_HIGHWAY_SONG.bpm,
    playing: false,
  },
  performance.now(),
);
function stepMirror(offset: number) {
  const index = labSongs.findIndex((song) => song.id === highwaySongId);
  const next = labSongs[(index + offset + labSongs.length) % labSongs.length];
  if (next) selectHighwaySong(next.id);
}
function stopMirror() {
  if (highwayPlaying) void toggleMockLoop();
  restartMockLoop();
}
const fullSong = $derived(getHighwaySong(highwaySongId));
const sourceSong = $derived(loopSection(fullSong, loopA, loopB));
const highwaySong: HighwaySong = $derived(
  fixedRoot ? withDegreeRoot(sourceSong, previewRoot) : sourceSong,
);
const requestedView: LabView = $derived({
  mode: requestedMode,
  pitch: highwayPitch,
  vanishingY: highwayVanishingY,
  extrusion: highwayExtrusion,
  staffPercent: 35,
});
let shown = $state.raw<LabView>(untrack(() => requestedView));
let cameraMove = $state.raw<CameraMove>();
let stage = $state<HTMLDivElement>();
let reducedMotion = $state(false);
let waiting = $state<"layout" | "camera" | null>(null);
const highwayViewMode = $derived(shown.mode);
const combinedTab = $derived(highwayViewMode === "standard-tab");
const hasHighway = $derived(
  highwayViewMode !== "standard" && highwayViewMode !== "standard-fret",
);
const effectiveHorizon = $derived(shown.vanishingY);
const hasStaff = $derived(highwayViewMode.startsWith("standard"));
const layers = ["chords", "counts", "strums", "lyrics", "fingering"] as const;
let demoModal = $state<PlaylistModal>();
let demoPlaylistOpen = $state(false);
const demoCatalog = [
  ...rhythmCatalog,
  {
    id: "0:Major (Ionian)",
    category: "scale",
    title: "C Major",
    meta: "Ionian",
  },
  { id: "7:M", category: "chord", title: "G Major", meta: "Open chord" },
] as const;
function addDemoArrangement(key: string, pattern: string, title: string) {
  const item = arrangementExercise(key, pattern, title);
  if (item)
    demoPlaylist = appendPlaylistEntries(demoPlaylist, [
      createPlaylistEntry(item),
    ]);
}
function addDemo(id: string) {
  const [root, kind] = id.split(":");
  demoPlaylist = appendPlaylistEntries(demoPlaylist, [
    createPlaylistEntry(
      rhythmExercise(id) ??
        (kind === "M"
          ? { category: "chord", root: Number(root), quality: "M" }
          : { category: "scale", root: Number(root), scale: "Major (Ionian)" }),
    ),
  ]);
}
function removePlaylistEntryAt(index: number) {
  const entry = demoPlaylist.entries[index];
  return entry ? removePlaylistEntry(demoPlaylist, entry.id) : demoPlaylist;
}
let demoPlaylist = $state(
  appendPlaylistEntries(createPlaylistState(), [
    createPlaylistEntry({
      category: "song",
      songId: "ode-to-joy",
      title: "Ode to Joy",
    }),
    createPlaylistEntry({
      category: "scale",
      root: 0,
      scale: "Major (Ionian)",
    }),
    createPlaylistEntry({ category: "chord", root: 7, quality: "M" }),
  ]),
);
let previewLoopScope = $state<Exclude<SessionLoopMode, "ab">>("session");
let loopDemoCount = $state(0);
const previewLoop = $derived.by(() => {
  const transport = new SessionTransport({ playlist: demoPlaylist });
  const active = transport.sample(0).activeSegment;
  transport.setLoopMode(previewLoopScope, 0);
  return {
    title: active?.title,
    beats: transport.getTimeline().totalBeats
      ? transport.clock.getLoopBeats()
      : 0,
  };
});
const highwayRhythmChart = $derived(songRhythmChart(sourceSong));
const highwayScene = $derived(
  songHighwayScene(highwaySong, tabLabel, previewColorMode, highwayRhythmChart),
);
let refinedGrid = $state(true);
const musicalGrid = $derived(
  refinedGrid
    ? musicalGridFor(highwayScene.grid, highwayRhythmChart)
    : undefined,
);
// The optional simulation uses the diagnostic panel's exact observation.
const techniqueFeedback = $derived.by(() => {
  if (!feedbackOpen || !highwayScene.techniques?.length) return undefined;
  const material = sourceSong;
  const simulation = scenario;
  const rejoin = recoveryStart;
  return (now: number) => {
    const frame = labSnapshot(material, mockClock, now, simulation, rejoin);
    if (!frame.attack) return;
    const { observed, eventId, midi } = frame.attack;
    if (observed && observed.absoluteBeat > frame.absoluteBeat) return;
    return {
      eventId,
      state: observed?.midi === midi ? ("hit" as const) : ("missed" as const),
    };
  };
});
const targets = $derived(
  tempoBall ? landings(highwayRhythmChart, follow) : undefined,
);
const pulses = $derived(labPulses(highwayRhythmChart));
const tempoGlyph = $derived(tempoUnit === 1 ? "♩" : "♩.");
const highwayTimeSignature = $derived(
  `${highwaySong.timeSignature[0]}/${highwaySong.timeSignature[1]}`,
);
const highwayFilterGroups: readonly FilterGroupData[] = $derived([
  {
    id: "view",
    label: "View",
    value: requestedMode,
    options: HIGHWAY_VIEW_OPTIONS,
  },
  {
    id: "song",
    label: "Song",
    value: highwaySong.id,
    options: labSongs.map((song) => ({
      id: song.id,
      label: song.title,
    })),
  },
]);

let pendingStart: number | undefined;

$effect(() => {
  void restartCount;
  const now = performance.now();
  mockClock.configure(sourceSong.loopBeats, highwayTempo, now, tempoUnit);
  mockClock.setSpeed(playbackSpeed / 100, now);
  const mix = { click, drums, gap };
  if (highwayPlaying) {
    const begin = pendingStart ?? mockClock.loopAt(now).absoluteBeat;
    pendingStart = undefined;
    return backing.run(
      mockClock,
      pulses,
      mix,
      begin,
      undefined,
      guitarSound ? sourceSong.notes : [],
      guitarSound ? sourceSong.rakes : [],
    );
  }
});

onMount(() => {
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const sync = () => {
    reducedMotion = motion.matches;
  };
  sync();
  motion.addEventListener("change", sync);
  return () => motion.removeEventListener("change", sync);
});

// Only schedule on a request or transport change. The renderer interpolates
// the camera itself. This effect never configures the clock or the audio queue.
$effect(() => {
  void restartCount;
  void highwayPlaying;
  void playbackSpeed;
  void highwayTempo;
  void tempoUnit;
  const element = stage;
  if (!element) return;
  const reduced = reducedMotion;
  const material = sourceSong;
  const target = requestedView;
  const current = untrack(() => shown);
  const previousMove = untrack(() => cameraMove);
  let from = previousMove
    ? { ...current, ...cameraAt(previousMove, performance.now()) }
    : current;
  const change = viewChange(from, target);
  if (change !== "layout") from = { ...from, mode: target.mode };
  shown = from;
  cameraMove = undefined;
  let timer: number;

  const apply = () => {
    const startMs = performance.now();
    const { waitMs, durationMs } = transitionWindow(
      material,
      mockClock,
      startMs,
      change,
      reduced,
    );
    if (waitMs > 0) {
      waiting = change === "layout" ? "layout" : "camera";
      timer = window.setTimeout(apply, Math.ceil(waitMs));
      return;
    }
    waiting = null;
    if (!durationMs) {
      shown = target;
      return;
    }

    const finish = () => {
      cameraMove = undefined;
    };
    if (change === "camera") {
      shown = target;
      cameraMove = { from, to: target, startMs, durationMs };
      timer = window.setTimeout(finish, durationMs);
      return;
    }

    // The two fixed slots do not need a camera move when a layer changes.
    shown = target;
  };
  apply();
  return () => {
    window.clearTimeout(timer);
  };
});

// Sample the clock on the first frame of each occurrence. The displayed
// comparison separates frame sampling from the synthetic musician's attack.
$effect(() => {
  void restartCount;
  const meter = cueLabel;
  const panel = diagnostics;
  if (!meter || !panel) return;
  const material = sourceSong;
  const pattern = pulses;
  const simulation = scenario;
  const rejoinAfter = recoveryStart;
  const gaps = gap;
  const running = highwayPlaying;
  const origin = loopA;
  let previous = "";
  let frame = 0;
  const sample = (now: number) => {
    const { beat, lap, traversal, attack } = labSnapshot(
      material,
      mockClock,
      now,
      simulation,
      rejoinAfter,
    );
    const cue = latestAttack(pattern, beat);
    const label =
      beat < 0
        ? `In · ${cue?.count ?? "–"}`
        : `${gaps && lap % 2 ? "Gap" : "Lap"} ${lap + 1}`;
    if (meter.textContent !== label) meter.textContent = label;
    const key = `${traversal}/${lap}/${attack?.eventId ?? label}`;
    if (key !== previous) {
      previous = key;
      const observed = attack?.observed;
      const identity = `Run ${traversal} · Lap ${lap + 1} · ${attack?.eventId ?? "Count-in"}`;
      const frameQ = (origin + beat).toFixed(3);
      const predicted = attack
        ? `Target q ${origin + attack.target - lap * material.loopBeats} · ${attack.midi === null ? "Dead strum" : `MIDI ${attack.midi}`}`
        : label;
      const result = observed
        ? `Simulated q ${(origin + observed.absoluteBeat - lap * material.loopBeats).toFixed(3)} · ${observed.midi === null ? "Dead strum" : `MIDI ${observed.midi}`} · ${observed.offsetMs > 0 ? "+" : ""}${observed.offsetMs} ms`
        : attack
          ? "Simulated silence"
          : "Waiting for entry";
      panel.textContent = `${identity} · ${predicted} · Frame q ${frameQ} · ${result}`;
    }
    if (running) frame = requestAnimationFrame(sample);
  };
  sample(performance.now());
  return () => cancelAnimationFrame(frame);
});

async function toggleMockLoop(): Promise<void> {
  if (audioStarting) return;
  const playing = !highwayPlaying;
  if (playing) {
    audioStarting = true;
    let enabled = false;
    try {
      enabled = await backing.enable();
      loadedSamples = backing.sampleCount;
    } catch {
      // The simulation can still run in silence.
    }
    if (destroyed) return;
    soundUnavailable = !enabled;
    audioStarting = false;
  }
  const startMs = performance.now();
  mockClock.setPlaying(playing, startMs);
  pendingStart = mockClock.loopAt(startMs).absoluteBeat;
  highwayPlaying = playing;
}

function restartMockLoop(): void {
  const startMs = performance.now();
  mockClock.configure(sourceSong.loopBeats, highwayTempo, startMs, tempoUnit);
  mockClock.restart(
    startMs,
    countIn ? sourceSong.beatsPerBar - sourceSong.pickup : 0,
  );
  pendingStart = mockClock.loopAt(startMs).absoluteBeat;
  recoveryStart = pendingStart;
  restartCount++;
}

function seekMockLoop(q: number): void {
  const startMs = performance.now();
  mockClock.seek(q - loopA, startMs);
  pendingStart = q - loopA;
  recoveryStart = q - loopA;
  restartCount++;
}

function selectHighwayFilter(groupId: string, optionId: string): void {
  if (groupId === "view" && isHighwayViewMode(optionId)) {
    requestedMode = optionId;
    return;
  }
  if (groupId === "song") {
    selectHighwaySong(optionId);
  }
}

function selectHighwaySong(id: string): void {
  const song = getHighwaySong(id);
  if (song.id === highwaySongId) {
    return;
  }
  highwaySongId = song.id;
  highwayTempo = song.bpm;
  tempoUnit = 1;
  loopA = 0;
  loopB = song.loopBeats;
  restartMockLoop();
}

function showChordFixture(id: string, measure: number) {
  selectHighwaySong(id);
  seekMockLoop((measure - 1) * fullSong.beatsPerBar + fullSong.pickup);
}

let theoryLabelMode = $state<LabelMode>("int");
let theoryScale = $state<ScaleName>("Major (Ionian)");
let theoryKey = $state(0);
let theoryWheel = $state(7);
let theoryDegree = $state(5);

let rulerScale = $state<ScaleName>("Major (Ionian)");

let earResult = $state("—");
let grooveId = $state("rock");
let grooveAccompaniment = $state<"silent" | "click" | "drums" | "backing">(
  "drums",
);
let grooveGapTraining = $state(true);
let showPickingMarks = $state(true);
let tunerCents = $state(-12);
let primitiveSlider = $state(72);
let primitiveSwitch = $state(true);
let primitiveCheck = $state(true);
let rhythmQuery = $state("");
const rhythmChoices = $derived(
  [
    ...Object.entries(chordGrids).map(([label, value]) => ({
      label,
      value: String(value),
    })),
    ...songFeels.map((value) => ({ label: value, value })),
  ].filter(
    (o) =>
      o.value === rhythmGrid ||
      rhythmMatches(
        o.label as keyof typeof chordGrids | (typeof songFeels)[number],
        rhythmQuery,
      ),
  ),
);
let rhythmGrid = $state<string>(chordGrids["Folk syncopation"]);
let rhythmScope = $state("Current entry");
let primitiveSelect = $state("standard");
let primitiveText = $state("A minor pentatonic");
let primitiveTab = $state("focus");
let primitiveUnderlineTab = $state("study");
let primitiveDropdown = $state("am-pent");
let primitiveDialogOpen = $state(false);
let primitiveQuietText = $state("Warm-up loop");
let primitiveQuietSelect = $state("standard");
let primitiveQuietSlider = $state(84);
let primitiveErrorText = $state("");
let primitiveErrorSelect = $state("");
const primitiveTuningOptions = [
  { value: "standard", label: "Standard (E A D G B e)" },
  { value: "drop-d", label: "Drop D (D A D G B e)" },
  { value: "open-g", label: "Open G (D G D G B d)" },
] as const;
let settingsDemoCategory = $state<SettingsCategory>("practice");
let settingsDemoLight = $state(false);
let settingsDemoViewport = $state<"desktop" | "tablet" | "mobile">("desktop");
let settingsDemoGoal = $state("developing");
let settingsDemoFeedback = $state("detailed");
let settingsDemoCountIn = $state(true);
let settingsDemoDrums = $state(false);
let settingsDemoGap = $state(false);
let settingsDemoSound = $state(true);
let settingsDemoInstrument = $state("nylon");
let settingsDemoVolume = $state(68);
let settingsDemoPitch = $state("guitar");
let settingsDemoDegree = $state("chord");
let settingsDemoFretLabels = $state("name");
let settingsDemoFollow = $state("beat");
let settingsDemoColors = $state("degree");
let settingsDemoLayerChords = $state(true);
let settingsDemoLayerCounts = $state(true);
let settingsDemoLayerLyrics = $state(false);
let settingsDemoLayerDiagrams = $state(true);
let settingsDemoDelay = $state("");
let settingsDemoScenario = $state("off");
const settingsDemoActiveLabel = $derived(
  SETTINGS_CATEGORIES.find((item) => item.id === settingsDemoCategory)?.label ??
    "Practice",
);
const SETTINGS_DEMO_INSTRUMENTS = [
  { value: "nylon", label: "Nylon guitar · warm" },
  { value: "steel", label: "Steel string · bright" },
  { value: "electric", label: "Electric clean" },
  {
    value: "unavailable",
    label: "Unavailable instrument",
  },
] as const;
let navMode = $state<"guided" | "direct">("guided");
let compactShell = $state(false);
let gapTrainingEnabled = $state(true);

const GUIDED_NAV_ITEMS = [
  { id: "play", label: "Play" },
  { id: "learn", label: "Learn" },
  { id: "explore", label: "Explore" },
  { id: "songs", label: "Songs" },
  { id: "progress", label: "Progress" },
] as const;

const DIRECT_NAV_ITEMS = NAV_ITEMS;
const activeNavItems = $derived(
  navMode === "guided" ? GUIDED_NAV_ITEMS : DIRECT_NAV_ITEMS,
);
let explorerView = $state<
  "chord" | "scale" | "pentatonic" | "arpeggio" | "relative"
>("chord");
let assistanceStage = $state<"guided" | "familiar" | "recall">("guided");

const EXPLORER_SHAPES: Record<
  "chord" | "scale" | "pentatonic" | "arpeggio" | "relative",
  {
    readonly title: string;
    readonly formula: string;
    readonly sampleIndex: number;
    readonly source: "chord" | "scale" | "triad" | "arpeggio";
  }
> = {
  chord: {
    title: "Major chord",
    formula: "1 · 3 · 5",
    sampleIndex: 0,
    source: "chord",
  },
  scale: {
    title: "Major scale",
    formula: "1 · 2 · 3 · 4 · 5 · 6 · 7",
    sampleIndex: 0,
    source: "scale",
  },
  pentatonic: {
    title: "Major pentatonic",
    formula: "1 · 2 · 3 · 5 · 6",
    sampleIndex: 1,
    source: "scale",
  },
  arpeggio: {
    title: "Maj7 arpeggio",
    formula: "1 · 3 · 5 · 7",
    sampleIndex: 0,
    source: "arpeggio",
  },
  relative: {
    title: "Relative minor triad",
    formula: "6 · 1 · 3 (vi)",
    sampleIndex: 1,
    source: "triad",
  },
};

const explorerSample = $derived.by(() => {
  const spec = EXPLORER_SHAPES[explorerView];
  if (spec.source === "chord")
    return CHORD_SAMPLES[spec.sampleIndex] ?? CHORD_SAMPLES[0];
  if (spec.source === "scale")
    return SCALE_SAMPLES[spec.sampleIndex] ?? SCALE_SAMPLES[0];
  if (spec.source === "arpeggio")
    return ARPEGGIO_SAMPLES[spec.sampleIndex] ?? ARPEGGIO_SAMPLES[0];
  return TRIAD_SAMPLES[spec.sampleIndex] ?? TRIAD_SAMPLES[0];
});

const explorerLabelMode = $derived<PreviewLabelMode>(
  assistanceStage === "guided"
    ? previewLabelMode
    : assistanceStage === "familiar"
      ? "degree"
      : "finger",
);

let theorySyncRoot = $state(true);
const activeTheoryRoot = $derived(theorySyncRoot ? previewRoot : theoryKey);
let libraryViewMode = $state<"catalog" | "relationship">("catalog");
let practiceBehaviorMode = $state<"learn" | "practice" | "perform">("practice");
const micExamples = [
  ["Disconnected", "off", 0],
  ["Connecting", "calibrating", 0],
  ["Silent", "listening", 0],
  ["Low", "listening", 2],
  ["Normal", "listening", 6],
  ["High", "listening", 10],
  ["Clipping", "listening", 10],
  ["Error", "error", 0],
  ["Disabled", "off", 0],
] as const;
let demoLevel = $state(6);
let demoConnected = $state(true);
let earIntegrationLevel = $state<"passive" | "assisted" | "independent">(
  "assisted",
);
let songIndex = $state(3);

const songActive = $derived(SONG_SECTIONS[songIndex]?.id ?? "chorus");
const songLoopStart = $derived(
  SONG_SECTIONS.slice(0, songIndex).reduce(
    (sum, section) => sum + section.beats,
    0,
  ),
);
const songLoopEnd = $derived(
  songLoopStart + (SONG_SECTIONS[songIndex]?.beats ?? 0),
);

$effect(() => {
  const update = () => {
    let current = SECTION_LINKS[0]?.id ?? "tokens";
    for (const link of SECTION_LINKS) {
      const element = document.getElementById(`sg-${link.id}`);
      if (element && element.getBoundingClientRect().top <= 190) {
        current = link.id;
      }
    }
    activeSection = current;
  };

  update();
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  return () => {
    window.removeEventListener("scroll", update);
    window.removeEventListener("resize", update);
  };
});

function pairPreview(id: string) {
  const sample = CHORD_SAMPLES.find((entry) => entry.id === id);
  if (!sample) {
    return null;
  }
  return {
    strings: STRING_NAMES,
    notes: sample.notes,
    markers: sample.markers,
    frets: sample.frets,
    startFret: sample.startFret,
  };
}

const pairLeft = pairPreview("c-major");
const pairRight = pairPreview("g-major");

const highwayPills: readonly {
  readonly label: string;
  readonly interval: NotePillInterval;
  readonly stringIndex: number;
  readonly stringName: string;
}[] = [
  { label: "R", interval: "root", stringIndex: 1, stringName: "A string" },
  { label: "3", interval: "third", stringIndex: 2, stringName: "D string" },
  { label: "5", interval: "fifth", stringIndex: 3, stringName: "G string" },
  { label: "7", interval: "seventh", stringIndex: 4, stringName: "B string" },
];

const highwayPillStates: readonly {
  readonly name: string;
  readonly label: string;
  readonly interval: NotePillInterval;
  readonly state: NotePillState;
  readonly stringIndex: number;
}[] = [
  {
    name: "Neutral",
    label: "2",
    interval: "neutral",
    state: "default",
    stringIndex: 2,
  },
  {
    name: "Hit / Active",
    label: "R",
    interval: "root",
    state: "hit",
    stringIndex: 1,
  },
  {
    name: "Missed",
    label: "5",
    interval: "fifth",
    state: "missed",
    stringIndex: 3,
  },
  {
    name: "Ghost",
    label: "3",
    interval: "neutral",
    state: "ghost",
    stringIndex: 4,
  },
];

const techniquePillStates: readonly {
  readonly id: NotePillState;
  readonly label: string;
  readonly hint: string;
}[] = [
  {
    id: "default",
    label: "Default",
    hint: "Raised pill with the full 7px extrusion depth under the dual-tone face.",
  },
  {
    id: "hit",
    label: "Hit / Active",
    hint: "A successful hit turns the face green and presses it down while the base stays planted.",
  },
  {
    id: "missed",
    label: "Missed",
    hint: "A wrong pitch turns red with an amber bevel at 85% opacity.",
  },
  {
    id: "ghost",
    label: "Ghost",
    hint: "Unplayed notes fade to 45% opacity and keep their original colors.",
  },
];

const techniquePillDemo = HIGHWAY_TECHNIQUES.find(
  (technique) => technique.articulation === "slide",
);
let techniquePillState = $state<NotePillState>("default");
const techniquePillHint = $derived(
  techniquePillStates.find((state) => state.id === techniquePillState)?.hint ??
    "",
);

const highwayFeedbackTones: readonly {
  readonly id: TimingFeedbackTone;
  readonly label: string;
}[] = [
  { id: "perfect", label: "ON TIME" },
  { id: "early", label: "EARLY" },
  { id: "late", label: "LATE" },
  { id: "miss", label: "MISS" },
];

let filterValues = $state<Record<string, string>>({
  root: "all",
  type: "all",
  quality: "all",
  "string-set": "all",
});

const filterGroups: FilterGroupData[] = $derived(
  FILTER_GROUPS.map((group) => ({
    ...group,
    value: filterValues[group.id] ?? group.value,
  })),
);

const concert = $derived(CONCERT_LOCALES[concertLocale]);

const concertFilterGroups: FilterGroupData[] = $derived([
  {
    id: "show",
    label: concert.filterLabel,
    value: concertTab,
    options: concert.tabs,
  },
]);

const visibleConcertStages = $derived(
  filterConcertStages(concert.stages, concertTab),
);

const playLabel = $derived(
  playing ? TRANSPORT_COPY.pause : TRANSPORT_COPY.play,
);

const transportToggles: TransportToggle[] = $derived([
  {
    id: "loop",
    label: TRANSPORT_COPY.loop,
    icon: "loop",
    tone: "tertiary",
    active: loop,
    onToggle: () => {
      loop = !loop;
    },
  },
  {
    id: "metronome",
    label: TRANSPORT_COPY.metronome,
    icon: "metronome",
    tone: "secondary",
    active: metronome,
    onToggle: () => {
      metronome = !metronome;
    },
  },
  {
    id: "mic",
    label: TRANSPORT_COPY.microphone,
    icon: "mic",
    tone: "primary",
    active: mic,
    onToggle: () => {
      mic = !mic;
    },
  },
]);

function selectFilter(groupId: string, optionId: string): void {
  filterValues = { ...filterValues, [groupId]: optionId };
}

function selectConcertFilter(_groupId: string, optionId: string): void {
  concertTab = optionId;
}

function report(action: string, title: string): void {
  lastAction = `${action}: ${title}`;
}
</script>
<svelte:window bind:innerHeight={viewportHeight} />
          {#snippet pitchControl()}
            <label class="sg-control">Staff pitch
              <select value={staffPitch} onchange={(event)=>selectPitch(event.currentTarget.value)}>
                <option value="guitar">Guitar notation</option>
                <option value="concert">Concert pitch</option>
              </select>
            </label>
            {#if pitchStorageUnavailable}<span role="status">Staff pitch applies to this session only.</span>{/if}
          {/snippet}

<svelte:head>
  <title>UI Styleguide · Guitar Master</title>
</svelte:head>



{#snippet loopIcon()}
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path d="m17 2 4 4-4 4" />
    <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
    <path d="m7 22-4-4 4-4" />
    <path d="M21 13v1a4 4 0 0 1-4 4H3" />
  </svg>
{/snippet}

<main class="styleguide" aria-labelledby="sg-title">
{#if new URLSearchParams(location.search).has("rhythm-review")}
<section id="tab-review"><h2>Playlist · Progressions</h2><RhythmPicker/><h2>Chords</h2><RhythmPicker mode="chord"/></section>
{:else if new URLSearchParams(location.search).has("chord-review")}
<section id="tab-review"><h2>Classic TAB · Common Ground</h2>
<ClassicTab refined detail chordNames height={390} song={COMMON_GROUND} chart={songRhythmChart(COMMON_GROUND)} clock={{positionAt:()=>4}} playing={false} revision={0}/>
</section>
{:else if techniqueReview}
<section id="tab-review"><h2>Classic TAB · advanced techniques</h2>
<ClassicTab refined detail height={320} song={techniqueReview} chart={songRhythmChart(techniqueReview)} clock={{positionAt:()=>0}} playing={false} revision={0}/>
</section>
{:else if detailReview}
<section id="tab-review"><h2>Classic TAB · independent voices</h2>
<ClassicTab refined detail marks={{lap:0,animateUntil:0,events:new Map(),labels:new Map([[detailReview.notes[0]?.id??"","Perfect!"]])}} height={352} song={detailReview} chart={songRhythmChart(detailReview)} clock={{positionAt:()=>0}} playing={false} revision={0}/>
</section>
{:else if tabReview}
<section id="tab-review">
<h2>Classic TAB · technique check</h2>
<ClassicTab refined height={320} marks={{lap:0,animateUntil:0,events:new Map(),labels:new Map([[tabReview.notes[0]?.id??"","Perfect!"],[tabReview.notes[3]?.id??"","Early"],[tabReview.notes[4]?.id??"","Late"],[tabReview.notes[5]?.id??"","Wrong"]]),heardPitches:new Map([[tabReview.notes[3]?.id??"","G4"]])}} song={tabReview} chart={songRhythmChart(tabReview)} clock={{positionAt:()=>0}} playing={false} revision={0}/>
</section>
{/if}
  <div class="sg-shell">
    <header class="sg-header">
      <div>
        <span class="sg-kicker">Design system</span>
        <h1 id="sg-title">UI Styleguide</h1>
        <p class="sg-lead">
          Interactive mock data for every shared component. Open this page at
          <code>/uistyleguide</code> or append <code>?ui=preview</code> to any route.
        </p>
      </div>
      <a class="sg-back" href="/practice-lab">← Back to practice</a>
    </header>

    <div class="sg-layout">
      <aside class="sg-sidebar">
        <nav class="sg-toc" aria-label="Styleguide sections">
          <span class="sg-kicker">Contents</span>
          {#each SECTION_LINKS as link (link.id)}
            <a
              class="sg-toc-link"
              class:active={activeSection === link.id}
              href={`#sg-${link.id}`}
              aria-current={activeSection === link.id ? "location" : undefined}
            >
              <span class="sg-toc-num">{link.num}</span>
              <span class="sg-toc-label">{link.label}</span>
            </a>
          {/each}
        </nav>
      </aside>

      <div class="sg-main">
        <div class="sg-toolbar" role="region" aria-label="Global preview controls">
          <div class="sg-toolbar-group">
            <span class="sg-toolbar-label">Color mode</span>
            <div class="sg-seg" role="group" aria-label="Color mode">
              <button
                type="button"
                class="sg-seg-btn"
                class:active={previewColorMode === "degree"}
                aria-pressed={previewColorMode === "degree"}
                onclick={() => (previewColorMode = "degree")}
              >
                1–7 Degree Rainbow
              </button>
              <button
                type="button"
                class="sg-seg-btn"
                class:active={previewColorMode === "layers"}
                aria-pressed={previewColorMode === "layers"}
                onclick={() => (previewColorMode = "layers")}
              >
                SPJ Pedagogical Layers
              </button>
            </div>
          </div>

          <div class="sg-toolbar-group">
            <span class="sg-toolbar-label">Labels</span>
            <div class="sg-seg" role="group" aria-label="Note labels">
              <button
                type="button"
                class="sg-seg-btn"
                class:active={previewLabelMode === "degree"}
                aria-pressed={previewLabelMode === "degree"}
                onclick={() => (previewLabelMode = "degree")}
              >
                Degrees
              </button>
              <button
                type="button"
                class="sg-seg-btn"
                class:active={previewLabelMode === "name"}
                aria-pressed={previewLabelMode === "name"}
                onclick={() => (previewLabelMode = "name")}
              >
                Note names
              </button>
              <button
                type="button"
                class="sg-seg-btn"
                class:active={previewLabelMode === "finger"}
                aria-pressed={previewLabelMode === "finger"}
                onclick={() => (previewLabelMode = "finger")}
              >
                Fingers
              </button>
            </div>
          </div>

          <div class="sg-toolbar-group">
            <span class="sg-toolbar-label">Root key</span>
            <div class="sg-seg" role="group" aria-label="Root key">
              {#each PREVIEW_ROOTS as root (root.pc)}
                <button
                  type="button"
                  class="sg-seg-btn sg-seg-key"
                  class:active={previewRoot === root.pc}
                  aria-pressed={previewRoot === root.pc}
                  onclick={() => (previewRoot = root.pc)}
                >
                  {root.name}
                </button>
              {/each}
            </div>
          </div>
        </div>

        <!-- 01 · TOKENS & COLOR SEMANTICS -->
        <section id="sg-tokens" class="sg-card" aria-labelledby="sg-tokens-title">
          <div class="sg-section-head">
            <div>
              <span class="sg-kicker">01 · tokens &amp; color semantics</span>
              <h2 id="sg-tokens-title">Tokens &amp; Color Semantics</h2>
            </div>
            <p class="sg-note">
              One token per scale degree · triad primaries · SPJ layers · progression roles · shared tones · telemetry
            </p>
          </div>

          <h3 class="sg-subhead" id="sg-deep-dark-surfaces">Deep Dark surface hierarchy</h3>
          <p class="sg-note sg-note-left">
            Approved V1 surface ladder: Canvas → Stage → Panel → Interactive → Elevated, with a subtle border. Shared tokens mirror theme.css and palette.ts; the light theme keeps its existing surfaces.
          </p>
          <div class="sg-surface-grid" role="list" aria-label="Approved surface hierarchy tokens">
            <div class="sg-surface-sample canvas" role="listitem">
              <i class="sg-surface-chip" aria-hidden="true"></i>
              <strong>Canvas</strong>
              <code>--bg-canvas</code>
            </div>
            <div class="sg-surface-sample stage" role="listitem">
              <i class="sg-surface-chip" aria-hidden="true"></i>
              <strong>Stage</strong>
              <code>--bg-stage</code>
            </div>
            <div class="sg-surface-sample panel" role="listitem">
              <i class="sg-surface-chip" aria-hidden="true"></i>
              <strong>Panel</strong>
              <code>--bg-surface</code>
            </div>
            <div class="sg-surface-sample interactive" role="listitem">
              <i class="sg-surface-chip" aria-hidden="true"></i>
              <strong>Interactive</strong>
              <code>--bg-interactive</code>
            </div>
            <div class="sg-surface-sample elevated" role="listitem">
              <i class="sg-surface-chip" aria-hidden="true"></i>
              <strong>Elevated</strong>
              <code>--bg-elevated</code>
            </div>
            <div class="sg-surface-sample border" role="listitem">
              <i class="sg-surface-chip" aria-hidden="true"></i>
              <strong>Subtle border</strong>
              <code>--border-subtle</code>
            </div>
          </div>
          <h3 class="sg-subhead">1–7 degree palette</h3>
          <p class="sg-note sg-note-left">
            Grounded in AUG’s <em>Music by the Numbers</em>: each scale degree (1 Do → 7 Ti) keeps a fixed rainbow color across every key and fretboard position so you recognize intervals relationally. Triad primaries (1, 3, 5) anchor chord shapes, while altered degrees (♭3, ♭6, ♭7) retain their base degree’s color family with a ♭ marker.
          </p>
          <IntervalLegend items={NOTE_LEGEND} ariaLabel="Scale degree legend" />
          <div class="sg-top-gap">
            <DegreeColorReference />
          </div>

          <h3 class="sg-subhead">Musical reference modes</h3>
          <div class="sg-seg" role="group" aria-label="Degree reference mode">
            <button
              type="button"
              class="sg-seg-btn"
              class:active={degreeReferenceMode === "key"}
              aria-pressed={degreeReferenceMode === "key"}
              onclick={() => (degreeReferenceMode = "key")}
            >
              Key-relative
            </button>
            <button
              type="button"
              class="sg-seg-btn"
              class:active={degreeReferenceMode === "chord"}
              aria-pressed={degreeReferenceMode === "chord"}
              onclick={() => (degreeReferenceMode = "chord")}
            >
              Chord-relative
            </button>
            <button
              type="button"
              class="sg-seg-btn"
              class:active={degreeReferenceMode === "scale"}
              aria-pressed={degreeReferenceMode === "scale"}
              onclick={() => (degreeReferenceMode = "scale")}
            >
              Scale-relative
            </button>
          </div>
          <div class="sg-ref-preview sg-top-gap">
            <div class="sg-sample-head">
              <h4>{DEGREE_REFERENCE_EXAMPLES[degreeReferenceMode].context}</h4>
              <span class="sg-mono">{degreeReferenceMode}-relative</span>
            </div>
            <p class="sg-note sg-note-left">
              {DEGREE_REFERENCE_EXAMPLES[degreeReferenceMode].summary}
            </p>
            <div class="sg-ref-chips">
              {#each DEGREE_REFERENCE_EXAMPLES[degreeReferenceMode].notes as item (item.note)}
                <span class={`sg-ref-chip deg-${item.degreeNum}`}>
                  <strong>{item.degree}</strong>
                  <span>{item.note} · {item.role}</span>
                </span>
              {/each}
            </div>
          </div>

          <h3 class="sg-subhead">Degree faces &amp; extrusion</h3>
          <p class="sg-readout">Each degree keeps its hue on the darker edge. Numbers identify pitch function independently of feedback.</p>
          <label class="sg-control">
            Notes &amp; slabs · extrusion limit 0–{MAX_EXTRUSION}px · {highwayExtrusion}px
            <input type="range" min="0" max={MAX_EXTRUSION} step="1" bind:value={highwayExtrusion} aria-label="Degree and chord extrusion height"/>
          </label>
          <div class="sg-degrees" style:--relief={`${highwayExtrusion}px`}>
            {#each ["root","second","third","fourth","fifth","sixth","seventh"] as degree,i}
              <span style:--face={`var(--fret-degree-${i+1})`}
                style:--edge={`var(--highway-note-${degree}-extrusion)`}>{i+1}</span>
            {/each}
            <span class="sg-slab-token" style:--face="var(--highway-chord-fill)" style:--edge="var(--highway-chord-bevel)">C ↓</span>
          </div>
          <h3 class="sg-subhead">Foundation tokens · type, spacing, radii &amp; semantics</h3>
          <div class="sg-foundation-grid">
            <div class="sg-sample">
              <div class="sg-sample-head">
                <h4>Typography scale</h4>
                <span class="sg-mono">min 12px · guitar-distance</span>
              </div>
              <div class="sg-type-scale">
                <span class="sg-type-row" style="font-size: var(--text-caption)">Caption · 12px — Secondary metadata</span>
                <span class="sg-type-row" style="font-size: var(--text-label)">Label · 14px — Controls &amp; nav</span>
                <span class="sg-type-row" style="font-size: var(--text-body)">Body · 16px — Instructions</span>
                <span class="sg-type-row" style="font-size: var(--text-heading); font-family: var(--font-display)">Heading · 24px</span>
                <span class="sg-type-row" style="font-size: var(--text-performance); font-family: var(--font-display); line-height: 1">48px+</span>
              </div>
            </div>
            <div class="sg-sample">
              <div class="sg-sample-head">
                <h4>Spacing, radii &amp; semantic layers</h4>
                <span class="sg-mono">4px–64px · 3 color roles</span>
              </div>
              <div class="sg-token-bars">
                <div class="sg-space-row"><span class="sg-mono">--space-2 (8px)</span><i style="width: var(--space-2)"></i></div>
                <div class="sg-space-row"><span class="sg-mono">--space-4 (16px)</span><i style="width: var(--space-4)"></i></div>
                <div class="sg-space-row"><span class="sg-mono">--space-8 (32px)</span><i style="width: var(--space-8)"></i></div>
                <div class="sg-space-row"><span class="sg-mono">--space-16 (64px)</span><i style="width: var(--space-16)"></i></div>
              </div>
              <div class="sg-semantic-roles">
                <span class="sg-role-pill interface">Interface · --ui-accent</span>
                <span class="sg-role-pill musical">Musical · --fret-degree-*</span>
                <span class="sg-role-pill hit">Feedback · --feedback-hit</span>
                <span class="sg-role-pill miss">Feedback · --feedback-miss</span>
              </div>
            </div>
          </div>

          <h3 class="sg-subhead">Triad primaries &amp; SPJ overlays</h3>
          <div class="sg-swatch-row">
            <span class="sg-swatch-card">
              <i class="sg-swatch triad" aria-hidden="true"></i>
              <span>Triad · 1 / 3 / 5</span>
            </span>
            <span class="sg-swatch-card">
              <i class="sg-swatch pentatonic" aria-hidden="true"></i>
              <span>Pentatonic · 2 / 6</span>
            </span>
            <span class="sg-swatch-card">
              <i class="sg-swatch scale" aria-hidden="true"></i>
              <span>Full scale · 4 / 7</span>
            </span>
            <span class="sg-swatch-card">
              <i class="sg-swatch dual" aria-hidden="true"></i>
              <span>Shared chord tone · dual ring</span>
            </span>
          </div>

          <h3 class="sg-subhead">Progression roles &amp; shared tones</h3>
          <IntervalLegend
            items={PROGRESSION_LEGEND}
            ariaLabel="Progression role legend"
          />
          <div class="sg-preview-grid sg-top-gap">
            <div class="sg-sample">
              <div class="sg-sample-head">
                <h4>{DEGREE_SCALE_SAMPLE.title}</h4>
                <span class="sg-mono">{DEGREE_SCALE_SAMPLE.formula}</span>
              </div>
              <FretboardDiagram
                strings={STRING_NAMES}
                ariaLabel="C major scale colored by scale degree"
                frets={DEGREE_SCALE_SAMPLE.frets}
                startFret={DEGREE_SCALE_SAMPLE.startFret}
                notes={DEGREE_SCALE_SAMPLE.notes}
                fretLabel={DEGREE_SCALE_SAMPLE.fretLabel}
                colorMode={previewColorMode}
                labelMode={previewLabelMode}
                rootPitchClass={previewRoot}
              />
            </div>
            <div class="sg-sample">
              <div class="sg-sample-head">
                <h4>{PROGRESSION_SAMPLE.title}</h4>
                <span class="sg-mono">{PROGRESSION_SAMPLE.formula}</span>
              </div>
              <FretboardDiagram
                strings={STRING_NAMES}
                ariaLabel="G major progression with tonic, secondary and parent-scale colors"
                frets={PROGRESSION_SAMPLE.frets}
                startFret={PROGRESSION_SAMPLE.startFret}
                notes={PROGRESSION_SAMPLE.notes}
                fretLabel={PROGRESSION_SAMPLE.fretLabel}
                colorMode={previewColorMode}
                labelMode={previewLabelMode}
                rootPitchClass={previewRoot}
              />
            </div>
          </div>

          <h3 class="sg-subhead">Telemetry &amp; status badges</h3>
          <div class="sg-stack">
            <div class="sg-legend-block">
              <span class="sg-label">Strum marks</span>
              <IntervalLegend items={STRUM_LEGEND} ariaLabel="Strumming legend" />
            </div>
            <div class="sg-legend-block">
              <span class="sg-label">Statuses · pill</span>
              <div class="sg-row">
                {#each STATUS_SAMPLES as sample (sample.label)}
                  <StatusBadge status={sample.status} label={sample.label} />
                {/each}
                <StatusBadge status="error" label="ERROR" />
              </div>
            </div>
            <div class="sg-legend-block">
              <span class="sg-label">Statuses · dot (read-only)</span>
              <div class="sg-row">
                {#each STATUS_SAMPLES as sample (sample.label)}
                  <StatusBadge
                    variant="dot"
                    status={sample.status}
                    label={sample.label}
                  />
                {/each}
                <StatusBadge variant="dot" status="error" label="ERROR" />
              </div>
              <span class="sg-mono">
                Dot variant has no border, background or pointer cursor.
              </span>
            </div>
          </div>

          <h3 class="sg-subhead">FourDimensionBadge</h3>
          <div class="sg-row">
            <FourDimensionBadge active={PRACTICE_DIMS_FULL} />
            <FourDimensionBadge active={PRACTICE_DIMS_PARTIAL} />
          </div>
        </section>

        <!-- 02 · BASE UI PRIMITIVES -->
        <section
          id="sg-primitives"
          class="sg-card"
          aria-labelledby="sg-primitives-title"
        >
          <div class="sg-section-head">
            <div>
              <span class="sg-kicker">02 · base ui primitives</span>
              <h2 id="sg-primitives-title">Base UI Primitives</h2>
            </div>
            <p class="sg-note">
              Button · SearchInput · FilterPillGroup · MetricBar · IconBadge · FloatingDock
            </p>
          </div>

          <h3 class="sg-subhead" id="sg-deep-dark-buttons">Button · variants &amp; states</h3>
          <div class="sg-matrix">
            <div class="sg-matrix-row">
              <span class="sg-label">Variants</span>
              <div class="sg-row">
                <Button>Primary</Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="ghost">Ghost</Button>
                <Button variant="danger">Destructive</Button>
                <Button variant="inverted">Inverted</Button>
                <Button variant="outlined">Outlined</Button>
              </div>
            </div>
            <div class="sg-matrix-row">
              <span class="sg-label">Disabled</span>
              <div class="sg-row">
                <Button disabled>Disabled</Button>
                <Button variant="secondary" disabled>Disabled secondary</Button>
                <Button variant="ghost" disabled>Disabled ghost</Button>
                <Button variant="danger" disabled>Disabled destructive</Button>
              </div>
            </div>
            <p class="sg-contract-note">
              Visible text or <code>ariaLabel</code> supplies the accessible name.
              Hover, pressed and focus-visible states stay distinct; native
              <code>disabled</code> blocks activation with a muted treatment.
            </p>
          </div>

          <h3 class="sg-subhead">SearchInput</h3>
          <div class="sg-foundation-narrow">
            <SearchInput
              bind:value={query}
              placeholder="Search scales, chords, electives…"
              label="Styleguide search"
            />
            <p class="sg-readout">Value: {query || "—"}</p>
          </div>

          <h3 class="sg-subhead">FilterPillGroup</h3>
          <FilterPillGroup
            groups={filterGroups}
            ariaLabel="Chord library filters"
            onSelect={selectFilter}
          >
            {#snippet legend()}
              <IntervalLegend items={NOTE_LEGEND} ariaLabel="Note interval legend" />
            {/snippet}
          </FilterPillGroup>

          <h3 class="sg-subhead">MetricBar</h3>
          <div class="sg-foundation-narrow">
            <MetricBar
              value={32}
              tone="primary"
              label="Picking accuracy"
              showValue
            />
            <MetricBar
              value={68}
              tone="secondary"
              label="Pitch accuracy"
              showValue
            />
            <MetricBar
              value={91}
              tone="tertiary"
              label="Review progress"
              showValue
            />
          </div>

          <h3 class="sg-subhead" id="sg-deep-dark-icons">IconBadge · icon-only contract</h3>
          <div class="sg-matrix">
            <div class="sg-matrix-row">
              <span class="sg-label">Tones</span>
              <div class="sg-row">
                <IconBadge tone="primary" label="Play">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m8 5 11 7-11 7z" fill="currentColor" stroke="none" />
                  </svg>
                </IconBadge>
                <IconBadge tone="secondary" label="In tune">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m5 12 5 5 9-10" />
                  </svg>
                </IconBadge>
                <IconBadge tone="tertiary" label="Review">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z" />
                  </svg>
                </IconBadge>
                <IconBadge tone="danger" label="Missed note">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M12 8v5m0 3h.01" />
                    <path d="M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
                  </svg>
                </IconBadge>
                <IconBadge tone="neutral" label="Metronome">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M8 20h8M10 20l1.5-14h1L14 20M12 9l4-4" />
                  </svg>
                </IconBadge>
              </div>
            </div>
            <div class="sg-matrix-row">
              <span class="sg-label">Pressed / active</span>
              <div class="sg-row">
                <IconBadge tone="primary" label="Loop on (pressed)" active>
                  {@render loopIcon()}
                </IconBadge>
                <IconBadge tone="secondary" label="In tune (pressed)" active>
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m5 12 5 5 9-10" />
                  </svg>
                </IconBadge>
              </div>
            </div>
            <div class="sg-matrix-row">
              <span class="sg-label">Ghost appearance</span>
              <div class="sg-row">
                <IconBadge appearance="ghost" tone="neutral" label="Loop off">
                  {@render loopIcon()}
                </IconBadge>
                <IconBadge
                  appearance="ghost"
                  tone="primary"
                  label="Loop on (pressed, ghost)"
                  active
                >
                  {@render loopIcon()}
                </IconBadge>
              </div>
            </div>
            <div class="sg-matrix-row">
              <span class="sg-label">Disabled</span>
              <div class="sg-row">
                <IconBadge tone="primary" label="Play unavailable" disabled>
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m8 5 11 7-11 7z" fill="currentColor" stroke="none" />
                  </svg>
                </IconBadge>
                <IconBadge
                  appearance="ghost"
                  tone="neutral"
                  label="Loop unavailable"
                  disabled
                >
                  {@render loopIcon()}
                </IconBadge>
              </div>
            </div>
            <p class="sg-contract-note">
              Icon-only controls keep a 44×44 px target, expose <code>aria-label</code>
              with a matching title tooltip, report toggle state through
              <code>aria-pressed</code>, and retain the shared focus-visible ring.
              Ghost appearance drops the resting surface for utility actions.
            </p>
          </div>

          <h3 class="sg-subhead">FloatingDock</h3>
          <div class="sg-dock-stage">
            <FloatingDock
              items={[...FLOATING_DOCK_ITEMS]}
              activeId={activeDock}
              onSelect={(id) => (activeDock = id)}
            />
          </div>

          <h3 class="sg-subhead" id="sg-deep-dark-tabs">Tabs · filled &amp; underline</h3>
          <div class="sg-matrix">
            <div class="sg-matrix-row">
              <span class="sg-label">Filled (default)</span>
              <Tabs
                ariaLabel="Player mode tabs"
                bind:activeId={primitiveTab}
                items={[
                  { id: "focus", label: "Focus" },
                  { id: "study", label: "Study" },
                  { id: "explore", label: "Explore" },
                ]}
              />
            </div>
            <div class="sg-matrix-row">
              <span class="sg-label">Underline · selected &amp; disabled</span>
              <Tabs
                variant="underline"
                ariaLabel="Underline tab states"
                bind:activeId={primitiveUnderlineTab}
                items={[
                  { id: "focus", label: "Focus" },
                  { id: "study", label: "Study" },
                  { id: "explore", label: "Explore" },
                  { id: "locked", label: "Locked", disabled: true },
                ]}
              />
            </div>
            <p class="sg-contract-note">
              Selected tabs expose <code>aria-selected="true"</code>; disabled tabs
              use native <code>disabled</code>. Filled keeps the existing amber
              selection; underline uses amber text with a 2px underline and
              neutral inactive labels.
            </p>
          </div>

          <h3 class="sg-subhead" id="sg-deep-dark-fields">
            Form &amp; selection controls · variants &amp; states
          </h3>
          <div class="sg-matrix">
            <div class="sg-foundation-grid">
              <div class="sg-sample">
                <span class="sg-label">Surface · default</span>
                <TextField
                  id="sg-primitive-text"
                  label="Exercise title"
                  bind:value={primitiveText}
                  hint="Tokenized text input"
                />
                <Select
                  id="sg-primitive-select"
                  label="Tuning preset"
                  bind:value={primitiveSelect}
                  options={primitiveTuningOptions}
                />
                <Slider
                  id="sg-primitive-slider"
                  label="Playback speed"
                  bind:value={primitiveSlider}
                  min={40}
                  max={140}
                  unit="%"
                />
              </div>
              <div class="sg-sample">
                <span class="sg-label">Quiet · transparent at rest</span>
                <TextField
                  variant="quiet"
                  id="sg-primitive-text-quiet"
                  label="Quick exercise name"
                  bind:value={primitiveQuietText}
                  hint="Hover and focus restore the affordance"
                />
                <Select
                  variant="quiet"
                  id="sg-primitive-select-quiet"
                  label="Quick tuning"
                  bind:value={primitiveQuietSelect}
                  options={primitiveTuningOptions}
                />
                <Slider
                  variant="quiet"
                  id="sg-primitive-slider-quiet"
                  label="Quick speed"
                  bind:value={primitiveQuietSlider}
                  min={40}
                  max={140}
                  unit="%"
                />
              </div>
              <div class="sg-sample">
                <span class="sg-label">Error · aria-invalid + described-by</span>
                <TextField
                  id="sg-primitive-text-error"
                  label="Exercise title"
                  bind:value={primitiveErrorText}
                  error="Add a title before saving"
                  hint="Error text is linked through aria-describedby"
                />
                <Select
                  id="sg-primitive-select-error"
                  label="Tuning preset"
                  bind:value={primitiveErrorSelect}
                  error="Choose a valid tuning"
                  options={primitiveTuningOptions}
                />
              </div>
              <div class="sg-sample">
                <span class="sg-label">Disabled</span>
                <TextField
                  id="sg-primitive-text-disabled"
                  label="Exercise title"
                  value="Locked during playback"
                  disabled
                />
                <Select
                  id="sg-primitive-select-disabled"
                  label="Tuning preset"
                  value="standard"
                  options={primitiveTuningOptions}
                  disabled
                />
                <Slider
                  id="sg-primitive-slider-disabled"
                  label="Playback speed"
                  value={72}
                  min={40}
                  max={140}
                  unit="%"
                  disabled
                />
              </div>
            </div>
            <p class="sg-contract-note">
              Surface fields rest on <code>--bg-surface</code>. Quiet fields are
              transparent at rest and reveal hover/focus affordances; selects keep
              the native popup on <code>--bg-elevated</code>. Error states set
              <code>aria-invalid</code> and connect the message with
              <code>aria-describedby</code>; disabled uses native
              <code>disabled</code>.
            </p>
          </div>

          <div class="sg-foundation-grid sg-top-gap">
            <div class="sg-sample">
              <span class="sg-label">Toggles &amp; checks</span>
              <Switch
                label="Adaptive scaffolding"
                description="Fade fret numbers after 3 clean passes"
                bind:checked={primitiveSwitch}
              />
              <Checkbox
                label="Include count-in measure"
                bind:checked={primitiveCheck}
              />
            </div>
            <div class="sg-sample">
              <span class="sg-label">Menus &amp; overlays</span>
              <div class="sg-row">
                <Dropdown
                  label="Quick load"
                  bind:selectedId={primitiveDropdown}
                  items={[
                    { id: "am-pent", label: "A minor pentatonic" },
                    { id: "c-major", label: "C major scale" },
                    { id: "g-d-switch", label: "G ↔ D switch" },
                  ]}
                />
                <Tooltip text="Hands-free count-in starts in 2 beats">
                  <Button
                    variant="outlined"
                    onclick={() => (primitiveDialogOpen = true)}
                  >
                    Open Dialog
                  </Button>
                </Tooltip>
              </div>
            </div>
          </div>

          <h3 class="sg-subhead">Feedback, loading &amp; empty states</h3>
          <div class="sg-stack">
            <div class="sg-row">
              <Toast tone="info" message="Count-in ready · 4 beats" actionLabel="Undo" onAction={() => report("Toast", "Undo")} />
              <Toast tone="success" message="Clean take saved to history" />
              <Toast tone="warning" message="Check input gain before recording" />
              <Spinner label="Analyzing audio…" />
            </div>
            <EmptyState
              title="No custom exercises yet"
              description="Pick a scale, chord pair, or rhythm groove to start playing right away."
              actionLabel="Start playing"
              onAction={() => report("EmptyState", "Start playing")}
            />
          </div>

          <Dialog
            bind:open={primitiveDialogOpen}
            title="Session Calibration"
            description="Confirm your audio device latency before scoring timing."
          >
            <p class="sg-note sg-note-left">
              Tokenized modal dialog using --bg-surface, --shadow-elevated, and --focus-ring.
            </p>
          </Dialog>
        </section>

        <!-- 03 · APP SHELL & SONG NAVIGATION -->
        <section id="sg-shell" class="sg-card" aria-labelledby="sg-shell-title">
          <div class="sg-section-head">
            <div>
              <span class="sg-kicker">03 · app shell &amp; song navigation</span>
              <h2 id="sg-shell-title">App Shell &amp; Song Navigation</h2>
            </div>
            <p class="sg-note">
              Fixed nav · page headers · song section chips weighted by beats · A–B loop brackets · auto-tempo ramp
            </p>
          </div>

          <h3 class="sg-subhead">TopNav · Guided vs. Direct &amp; compact playback</h3>
          <div class="sg-row">
            <Tabs
              ariaLabel="Navigation style"
              bind:activeId={navMode}
              items={[
                { id: "guided", label: "Guided (Intent)" },
                { id: "direct", label: "Direct (Tools)" },
              ]}
            />
            <Switch label="Compact playback header (36px)" bind:checked={compactShell} />
          </div>
          <div class="sg-stage sg-top-gap">
            <TopNav
              brandName={SHELL_COPY.brandName}
              items={activeNavItems}
              activeId={navMode === "guided" ? "play" : activeNav}
              streak={SHELL_COPY.streak}
              streakLabel={SHELL_COPY.streakLabel}
              tunerLabel={SHELL_COPY.tunerLabel}
              profileLabel={SHELL_COPY.profileLabel}
              navLabel={SHELL_COPY.navLabel}
              pinned={false}
              compact={compactShell}
              navModeLabel={navMode === "guided" ? "Direct ↗" : "Guided ↗"}
              onToggleNavMode={() => (navMode = navMode === "guided" ? "direct" : "guided")}
              onNavigate={(id) => (activeNav = id)}
            />
          </div>

          <h3 class="sg-subhead">PageHeader variants</h3>
          <div class="sg-variant">
            <span class="sg-label">Header with search</span>
            <PageHeader
              title="Chord Library"
              subtitle="Master open, barre, and movable voicings across the fretboard."
              showSearch
              bind:searchValue={query}
              searchPlaceholder="Search chords, e.g. Cmaj7, Am…"
              searchLabel="Search chords"
            />
          </div>

          <div class="sg-divider"></div>

          <div class="sg-variant">
            <span class="sg-label">Header with KPIs and action</span>
            <PageHeader
              kicker={PROGRESS_HEADER.kicker}
              kickerMeta={PROGRESS_HEADER.kickerMeta}
              title={PROGRESS_HEADER.title}
              subtitle={PROGRESS_HEADER.subtitle}
              kpis={PROGRESS_KPIS}
            >
              {#snippet actions()}
                <Button>{PROGRESS_HEADER.continueLabel}</Button>
              {/snippet}
            </PageHeader>
          </div>

          <h3 class="sg-subhead">SongSectionChips, ABLoopBrackets &amp; landscape budget (844×390)</h3>
          <div class="sg-row">
            <Checkbox label="Gap training (3 play · 1 silent)" bind:checked={gapTrainingEnabled} />
          </div>
          <div class="sg-top-gap">
            <SongSectionChips
              sections={SONG_SECTIONS}
              activeId={songActive}
              onSelect={(id) => {
                const index = SONG_SECTIONS.findIndex((section) => section.id === id);
                if (index >= 0) {
                  songIndex = index;
                  report("Song section", id);
                }
              }}
            />
          </div>
          <div class="sg-top-gap">
            <ABLoopBrackets
              loopStartBeat={songLoopStart}
              loopEndBeat={songLoopEnd}
              totalBeats={SONG_TOTAL_BEATS}
              tempoRamp={{ from: 70, to: 100 }}
              gapTraining={gapTrainingEnabled ? { playBars: 3, silentBars: 1 } : undefined}
              handsFree={{ countInBeats: 4, restSeconds: 3 }}
            />
          </div>
          <p class="sg-readout">
            Active: {songActive} · loop beats {songLoopStart} → {songLoopEnd} of
            {SONG_TOTAL_BEATS} · auto-tempo 70% → 100% BPM
          </p>
          <div class="sg-landscape-budget sg-top-gap" aria-label="Landscape phone 390px vertical budget">
            <div class="sg-budget-row header"><span>Compact header</span><span class="sg-mono">36px</span></div>
            <div class="sg-budget-row notation"><span>Optional notation</span><span class="sg-mono">72px</span></div>
            <div class="sg-budget-row highway"><span>6-string guitar highway (Focus expands to 288px)</span><span class="sg-mono">216px</span></div>
            <div class="sg-budget-row transport"><span>Anchored playback controls</span><span class="sg-mono">54px</span></div>
          </div>
        </section>

        <!-- 04 · FRETBOARD DIAGRAMS -->
        <section id="sg-fretboard" class="sg-card" aria-labelledby="sg-fretboard-title">
          <div class="sg-section-head">
            <div>
              <span class="sg-kicker">04 · fretboard diagrams (2d svg)</span>
              <h2 id="sg-fretboard-title">Fretboard Diagrams (2D SVG)</h2>
            </div>
            <p class="sg-note">
              Pure SVG · degree / note-name / finger labels · barre filtering · hover gold border · CAGED, triads, and every octave
            </p>
          </div>

          <div class="sg-display-switch">
            <div class="sg-toolbar-group">
              <span class="sg-toolbar-label">Display labels</span>
              <div class="sg-seg" role="group" aria-label="Fretboard display labels">
                <button
                  type="button"
                  class="sg-seg-btn"
                  class:active={previewLabelMode === "degree"}
                  aria-pressed={previewLabelMode === "degree"}
                  onclick={() => (previewLabelMode = "degree")}
                >
                  Scale degrees
                </button>
                <button
                  type="button"
                  class="sg-seg-btn"
                  class:active={previewLabelMode === "name"}
                  aria-pressed={previewLabelMode === "name"}
                  onclick={() => (previewLabelMode = "name")}
                >
                  Note names
                </button>
                <button
                  type="button"
                  class="sg-seg-btn"
                  class:active={previewLabelMode === "finger"}
                  aria-pressed={previewLabelMode === "finger"}
                  onclick={() => (previewLabelMode = "finger")}
                >
                  Fingers
                </button>
              </div>
            </div>
          </div>

          <h3 class="sg-subhead">Interactive relationship explorer &amp; adaptive assistance</h3>
          <p class="sg-note sg-note-left">
            Transform one tonal center across chord, scale, pentatonic, arpeggio, and relative minor on the same fretboard while stepping down assistance from Guided to Recall.
          </p>
          <div class="sg-row">
            <Tabs
              ariaLabel="Fretboard concept transform"
              bind:activeId={explorerView}
              items={[
                { id: "chord", label: "Chord" },
                { id: "scale", label: "Scale" },
                { id: "pentatonic", label: "Pentatonic" },
                { id: "arpeggio", label: "Arpeggio" },
                { id: "relative", label: "Relative minor" },
              ]}
            />
            <Tabs
              ariaLabel="Adaptive assistance stage"
              bind:activeId={assistanceStage}
              items={[
                { id: "guided", label: "Guided" },
                { id: "familiar", label: "Familiar" },
                { id: "recall", label: "Recall" },
              ]}
            />
          </div>
          {#if explorerSample}
            <div class="sg-sample sg-top-gap">
              <div class="sg-sample-head">
                <h4>{EXPLORER_SHAPES[explorerView].title} · {pitchClassName(previewRoot)}</h4>
                <span class="sg-mono">{EXPLORER_SHAPES[explorerView].formula} · {assistanceStage}</span>
              </div>
              <FretboardDiagram
                strings={STRING_NAMES}
                ariaLabel={`${EXPLORER_SHAPES[explorerView].title} interactive explorer`}
                notes={assistanceStage === "recall" ? explorerSample.notes.slice(0, 2) : explorerSample.notes}
                markers={explorerSample.markers}
                frets={explorerSample.frets}
                startFret={explorerSample.startFret}
                fretLabel={explorerSample.fretLabel}
                positionLabel={explorerSample.positionLabel}
                showFretNumbers={assistanceStage !== "recall"}
                colorMode={previewColorMode}
                labelMode={explorerLabelMode}
                rootPitchClass={previewRoot}
              />
            </div>
          {/if}

          <h3 class="sg-subhead">Open chords</h3>
          <div class="sg-preview-grid">
            {#each CHORD_SAMPLES.slice(0, 2) as sample (sample.id)}
              <div class="sg-sample">
                <div class="sg-sample-head">
                  <h4>{sample.title}</h4>
                  <span class="sg-mono">{sample.formula}</span>
                </div>
                <FretboardDiagram
                  strings={STRING_NAMES}
                  ariaLabel={`${sample.title} chord diagram`}
                  notes={sample.notes}
                  markers={sample.markers}
                  frets={sample.frets}
                  startFret={sample.startFret}
                  fretLabel={sample.fretLabel}
                  positionLabel={sample.positionLabel}
                  showFretNumbers={sample.showFretNumbers}
                  colorMode={previewColorMode}
                  labelMode={previewLabelMode}
                  rootPitchClass={previewRoot}
                />
              </div>
            {/each}
          </div>

          <h3 class="sg-subhead">Scale positions</h3>
          <IntervalLegend items={NOTE_LEGEND} ariaLabel="Scale layer legend" />
          <div class="sg-preview-grid sg-top-gap">
            {#each SCALE_SAMPLES.slice(0, 2) as sample (sample.id)}
              <div class="sg-sample">
                <div class="sg-sample-head">
                  <h4>{sample.title}</h4>
                  <span class="sg-mono">{sample.formula}</span>
                </div>
                <FretboardDiagram
                  strings={STRING_NAMES}
                  ariaLabel={`${sample.title} scale diagram`}
                  notes={sample.notes}
                  markers={sample.markers}
                  frets={sample.frets}
                  startFret={sample.startFret}
                  fretLabel={sample.fretLabel}
                  positionLabel={sample.positionLabel}
                  showFretNumbers={sample.showFretNumbers}
                  colorMode={previewColorMode}
                  labelMode={previewLabelMode}
                  rootPitchClass={previewRoot}
                />
              </div>
            {/each}
          </div>

          <h3 class="sg-subhead">CAGED shapes</h3>
          <p class="sg-readout">
            Five movable C major shapes · the barre hides the notes it already
            covers, so only the independent fingers keep their dots.
          </p>
          <div class="sg-caged-grid">
            {#each CAGED_SAMPLES as shape (shape.id)}
              <div class="sg-sample">
                <div class="sg-sample-head">
                  <h4>{shape.title}</h4>
                  <span class="sg-mono">{shape.formula}</span>
                </div>
                <FretboardDiagram
                  strings={STRING_NAMES}
                  ariaLabel={`${shape.title} C major CAGED diagram`}
                  notes={shape.notes}
                  markers={shape.markers}
                  barre={shape.barre}
                  frets={shape.frets}
                  startFret={shape.startFret}
                  fretLabel={shape.fretLabel}
                  positionLabel={shape.positionLabel}
                  showFretNumbers={shape.showFretNumbers}
                  colorMode={previewColorMode}
                  labelMode={previewLabelMode}
                  rootPitchClass={previewRoot}
                />
              </div>
            {/each}
          </div>

          <h3 class="sg-subhead">Triads &amp; arpeggios</h3>
          <div class="sg-preview-grid sg-triad-grid">
            {#each [...TRIAD_SAMPLES.slice(0, 2), ...ARPEGGIO_SAMPLES.slice(0, 2)] as sample (sample.id)}
              <div class="sg-sample">
                <div class="sg-sample-head">
                  <h4>{sample.title}</h4>
                  <span class="sg-mono">{sample.formula}</span>
                </div>
                <FretboardDiagram
                  strings={STRING_NAMES}
                  ariaLabel={`${sample.title} fretboard diagram`}
                  notes={sample.notes}
                  markers={sample.markers}
                  frets={sample.frets}
                  startFret={sample.startFret}
                  fretLabel={sample.fretLabel}
                  positionLabel={sample.positionLabel}
                  showFretNumbers={sample.showFretNumbers}
                  colorMode={previewColorMode}
                  labelMode={previewLabelMode}
                  rootPitchClass={previewRoot}
                />
              </div>
            {/each}
          </div>

          <h3 class="sg-subhead">All Octaves</h3>
          <div class="sg-row">
            <IntervalLegend
              items={TRACKED_PITCH_LEGEND}
              ariaLabel="Tracked pitch legend"
            />
          </div>
          <div class="sg-sample sg-top-gap">
            <div class="sg-sample-head">
              <h4>{TRACKED_PITCH_SAMPLE.title}</h4>
              <span class="sg-mono">{TRACKED_PITCH_SAMPLE.formula}</span>
            </div>
            <FretboardDiagram
              strings={STRING_NAMES}
              ariaLabel="Every C pitch class across frets one to twelve"
              frets={TRACKED_PITCH_SAMPLE.frets}
              startFret={TRACKED_PITCH_SAMPLE.startFret}
              notes={TRACKED_PITCH_SAMPLE.notes}
              fretLabel={TRACKED_PITCH_SAMPLE.fretLabel}
              positionLabel={TRACKED_PITCH_SAMPLE.positionLabel}
              showFretNumbers={TRACKED_PITCH_SAMPLE.showFretNumbers}
              colorMode={previewColorMode}
              labelMode={previewLabelMode}
              rootPitchClass={previewRoot}
            />
          </div>

          <h3 class="sg-subhead">SingleStringIntervalRuler</h3>
          <div class="sg-row">
            {#each THEORY_SCALES as scale (scale)}
              <Button
                variant={rulerScale === scale ? "secondary" : "outlined"}
                onclick={() => (rulerScale = scale)}
              >
                {scale}
              </Button>
            {/each}
          </div>
          <div class="sg-top-gap">
            <SingleStringIntervalRuler
              openMidi={40}
              rootPitchClass={previewRoot}
              scaleName={rulerScale}
              stringName="E"
              maxFret={12}
              colorMode={previewColorMode}
              labelMode={previewLabelMode}
            />
          </div>
          <p class="sg-readout">
            Low E string · {pitchClassName(previewRoot)} root · {rulerScale}
          </p>

          <h3 class="sg-subhead">Hover lift</h3>
          <div class="sg-preview-grid">
            {#each CHORD_SAMPLES.slice(0, 1) as sample (sample.id)}
              <div class="sg-sample">
                <div class="sg-sample-head">
                  <h4>Default</h4>
                  <span class="sg-mono">rest</span>
                </div>
                <FretboardDiagram
                  strings={STRING_NAMES}
                  ariaLabel={`${sample.title} chord diagram`}
                  notes={sample.notes}
                  markers={sample.markers}
                  frets={sample.frets}
                  startFret={sample.startFret}
                  colorMode={previewColorMode}
                  labelMode={previewLabelMode}
                  rootPitchClass={previewRoot}
                />
              </div>
              <div class="sg-sample">
                <div class="sg-sample-head">
                  <h4>Hover (forced)</h4>
                  <span class="sg-mono">lift · gold border · nut glow</span>
                </div>
                <FretboardDiagram
                  strings={STRING_NAMES}
                  ariaLabel={`${sample.title} chord diagram, hovered`}
                  notes={sample.notes}
                  markers={sample.markers}
                  frets={sample.frets}
                  startFret={sample.startFret}
                  hovered
                  colorMode={previewColorMode}
                  labelMode={previewLabelMode}
                  rootPitchClass={previewRoot}
                />
              </div>
            {/each}
          </div>
        </section>

        <!-- 05 · TECHNIQUE & ARTICULATION -->
        <section
          id="sg-technique"
          class="sg-card"
          aria-labelledby="sg-technique-title"
        >
          <div class="sg-section-head">
            <div>
              <span class="sg-kicker">05 · technique &amp; articulation</span>
              <h2 id="sg-technique-title">Technique &amp; Articulation</h2>
            </div>
            <p class="sg-note">
              Finger numbers 1–4 · movable barre bar · down/up picking · legato, bend, tap, harmonic, palm-mute and trill pills
            </p>
          </div>

          <h3 class="sg-subhead">Finger numbers &amp; barre</h3>
          <div class="sg-preview-grid">
            <div class="sg-sample">
              <div class="sg-sample-head">
                <h4>{C_FINGER_SAMPLE.title}</h4>
                <span class="sg-mono">fingers 1 · 2 · 3</span>
              </div>
              <FretboardDiagram
                strings={STRING_NAMES}
                ariaLabel={`${C_FINGER_SAMPLE.title} with finger numbers`}
                notes={C_FINGER_SAMPLE.notes}
                markers={C_FINGER_SAMPLE.markers}
                colorMode={previewColorMode}
                labelMode={previewLabelMode}
                rootPitchClass={previewRoot}
              />
            </div>
            <div class="sg-sample">
              <div class="sg-sample-head">
                <h4>{F_BARRE_SAMPLE.title}</h4>
                <span class="sg-mono">barre at fret 1</span>
              </div>
              <FretboardDiagram
                strings={STRING_NAMES}
                ariaLabel={`${F_BARRE_SAMPLE.title} with barre and fingers`}
                notes={F_BARRE_SAMPLE.notes}
                markers={F_BARRE_SAMPLE.markers}
                barre={F_BARRE_SAMPLE.barre}
                colorMode={previewColorMode}
                labelMode={previewLabelMode}
                rootPitchClass={previewRoot}
              />
            </div>
          </div>

          <h3 class="sg-subhead">Picking &amp; articulation badges</h3>
          <div class="sg-row">
            {#each PICK_DIRECTIONS as direction (direction)}
              <PickingBadge {direction} />
            {/each}
            {#each ARTICULATIONS as articulation (articulation)}
              <ArticulationBadge {articulation} />
            {/each}
          </div>

          <h3 class="sg-subhead">Articulation &amp; technique visuals</h3>
          <p class="sg-readout">
            A single pill shows the fret you play. When a gesture connects two pitches, the second half shows the destination.
          </p>
          <div class="sg-highway-techniques">
            {#each HIGHWAY_TECHNIQUES as technique (technique.articulation)}
              <HighwayTechniqueSpecimen
                articulation={technique.articulation}
                description={technique.description}
                from={technique.from}
                to={technique.to}
              />
            {/each}
          </div>

          <h3 class="sg-subhead">Technique pill 3D states · interactive</h3>
          <p class="sg-readout">
            One technique pill with the same 3D extrusion and states as the 3D Highway NotePill: default, hit/active, missed and ghost.
          </p>
          {#if techniquePillDemo?.to}
            <div class="sg-technique-demo">
              <div class="sg-highway-sample sg-technique-preview">
                <div class="sg-sample-head">
                  <h4>{articulationLabel(techniquePillDemo.articulation)} · {techniquePillDemo.from.label} → {techniquePillDemo.to.label}</h4>
                  <span class="sg-mono">state · {techniquePillState}</span>
                </div>
                <HighwayTechniqueTransition
                  articulation={techniquePillDemo.articulation}
                  from={techniquePillDemo.from}
                  to={techniquePillDemo.to}
                  state={techniquePillState}
                />
              </div>
              <div class="sg-technique-state-panel">
                <div class="sg-row" role="group" aria-label="Technique pill state">
                  {#each techniquePillStates as option (option.id)}
                    <Button
                      variant={techniquePillState === option.id ? "secondary" : "outlined"}
                      onclick={() => (techniquePillState = option.id)}
                    >
                      {option.label}
                    </Button>
                  {/each}
                </div>
                <p class="sg-readout">{techniquePillHint}</p>
              </div>
            </div>
          {/if}

          <h3 class="sg-subhead">Phrase fingering &amp; sound quality</h3>
          <div class="sg-foundation-grid">
            <div class="sg-sample">
              <div class="sg-sample-head">
                <h4>Economy &amp; anchor fingers</h4>
                <span class="sg-mono">C → G · finger 3 anchor</span>
              </div>
              <p class="sg-note sg-note-left">
                Fingering adapts to the upcoming phrase: keep finger 1/3 anchored during chord switches, shift position on open strings, and allow valid alternative fingerings.
              </p>
            </div>
            <div class="sg-sample">
              <div class="sg-sample-head">
                <h4>Sound quality &amp; muting cues</h4>
                <span class="sg-mono">timbre · unwanted ring</span>
              </div>
              <p class="sg-note sg-note-left">
                Highlights adjacent-string muting, clean fretting near the fret wire, and dynamic accent control where microphone pitch alone cannot judge tone.
              </p>
            </div>
          </div>
        </section>

        <!-- 06 · RHYTHM & GROOVE -->
        <section id="sg-rhythm" class="sg-card" aria-labelledby="sg-rhythm-title">
          <div class="sg-section-head">
            <div>
              <span class="sg-kicker">06 · rhythm &amp; groove</span>
              <h2 id="sg-rhythm-title">Rhythm &amp; Groove</h2>
            </div>
            <p class="sg-note">
              Strum patterns with 6-beat and 8-beat rows · accents, arrows and mutes · subdivision and tie tokens · drum grooves
            </p>
          </div>

          <h3 class="sg-subhead">Progressions and chords</h3><RhythmPicker/><RhythmPicker mode="chord"/>
          <h3 class="sg-subhead">Playlist rhythm · 4/4</h3>
          <div class="sg-preview-grid" data-part="Rhythm.Preview">
            <SearchInput label="Search rhythms" placeholder="Genre or pattern…" bind:value={rhythmQuery}/>
            <Select label="Pattern" bind:value={rhythmGrid} options={rhythmChoices}/>
            <Select label="Apply to" bind:value={rhythmScope} options={["Current entry","Selected entries","Current to last","All compatible entries"].map(value=>({value,label:value}))}/>
            <div class="sg-sample">
              <span class="sg-mono">{isSongFeel(rhythmGrid)?rhythmGrid:rhythmGrid.replaceAll("D","↑").replaceAll("U","↓").replaceAll(".","·").replaceAll("-","–").replaceAll("x","×")}</span>
              <p class="sg-note">↑ thick to thin · ↓ thin to thick · × mute · – hold · dot rest</p>
            </div>
          </div>
          <h3 class="sg-subhead">StrumPatternGrid</h3>
          <IntervalLegend items={STRUM_LEGEND} ariaLabel="Strumming legend" />
          <div class="sg-preview-grid sg-top-gap">
            {#each RHYTHM_SAMPLES.slice(0, 3) as rhythm (rhythm.id)}
              <div class="sg-sample">
                <div class="sg-sample-head">
                  <h4>{rhythm.title}</h4>
                  <span class="sg-mono">{rhythm.meta}</span>
                </div>
                <span class="sg-feel">{rhythm.feel}</span>
                <StrumPatternGrid
                  beats={rhythm.beats}
                  beatCount={rhythm.beatCount ?? 6}
                  label={`${rhythm.title} strumming pattern`}
                />
              </div>
            {/each}
          </div>

          <h3 class="sg-subhead">Mute &amp; ghost rhythms</h3>
          <div class="sg-preview-grid">
            {#each MUTE_GHOST_RHYTHMS as rhythm (rhythm.id)}
              <div class="sg-sample">
                <div class="sg-sample-head">
                  <h4>{rhythm.title}</h4>
                  <span class="sg-mono">{rhythm.meta}</span>
                </div>
                <span class="sg-feel">{rhythm.feel}</span>
                <StrumPatternGrid
                  beats={rhythm.beats}
                  beatCount={rhythm.beatCount ?? 8}
                  label={`${rhythm.title} strumming pattern`}
                />
              </div>
            {/each}
          </div>

          <h3 class="sg-subhead">SubdivisionTokens &amp; ties</h3>
          <SubdivisionTokens />

          <h3 class="sg-subhead">DrumGrooveSelector · preview only</h3>
          <DrumGrooveSelector
            grooves={DRUM_GROOVES}
            selectedId={grooveId}
            accompaniment={grooveAccompaniment}
            gapTraining={grooveGapTraining}
            onSelect={(id) => (grooveId = id)}
            onAccompanimentChange={(level) => (grooveAccompaniment = level)}
            onGapToggle={(enabled) => (grooveGapTraining = enabled)}
          />

          <h3 class="sg-subhead">MusicSymbolsLexicon · atomic symbol reference</h3>
          <MusicSymbolsLexicon />


          <h3 class="sg-subhead">Writing &amp; technique · isolated figures</h3>
          {@render pitchControl()}
          <p class="sg-note">
            Fingering shows string and fret above the left-hand finger. Open e and B at fret 5 sound the same E4.
            A zero below the position means open. A blank leaves the finger unspecified. X means muted and parentheses mark a stroke without contact.
          </p>
          <RhythmNotationView {staffPitch} chart={FIGURES} playing={false} showFingeringControl bind:visible={figureLayers} />

          <h3 class="sg-subhead">Writing &amp; technique · phrase</h3>
          <p class="sg-note">
            Read D♭, D natural and E in one beat. Hold fret 5 on the B string across the bar without picking again.
            Compare the next E with the tied E, then hide Fingering or Suggested picking independently.
          </p>
          <RhythmNotationView {staffPitch} chart={PHRASE} playing={false} showFingeringControl bind:visible={phraseLayers} />

          <h3 class="sg-subhead">Voices, strokes and technique ranges</h3>
          <p class="sg-note">Read the close second, two Em strokes, then separate bass and upper voice. Compare links between attacks with changes inside one sustained note. PM ends at the vertical tick.</p>
          {#each [VOICE_STUDY,loopSection(EM_STUDY,4,7),loopSection(EM_STUDY,16,20),loopSection(GESTURE_STUDY,16,24)] as excerpt (excerpt.id+excerpt.notes[0]?.id)}
            <RhythmNotationView {staffPitch} chart={songRhythmChart(excerpt)} playing={false} showFingeringControl />
          {/each}
          <h3 class="sg-subhead">RhythmNotationView · note values &amp; strum staff</h3>
          <div class="sg-top-gap">
            <RhythmNotationView />
          </div>

          <h3 class="sg-subhead">TabNotationView · 6-string TAB</h3>
          <div
            class="sg-seg"
            role="group"
            aria-label="TAB notation specimen options"
          >
            <button
              type="button"
              class="sg-seg-btn"
              class:active={showPickingMarks}
              aria-pressed={showPickingMarks}
              onclick={() => (showPickingMarks = !showPickingMarks)}
            >
              Show Picking Marks
            </button>
          </div>
          <div class="sg-top-gap">
            <TabNotationView
              colorMode={previewColorMode}
              labelMode={previewLabelMode}
              rootPitchClass={previewRoot}
              showPickingMarks={showPickingMarks}
            />
          </div>
        </section>

        <!-- 07 · STAFF NOTATION & HARMONIC THEORY -->
        <section id="sg-notation" class="sg-card" aria-labelledby="sg-notation-title">
          <div class="sg-section-head">
            <div>
              <span class="sg-kicker">07 · staff notation &amp; harmonic theory</span>
              <h2 id="sg-notation-title">Staff Notation &amp; Harmonic Theory</h2>
            </div>
            <p class="sg-note">
              Staff and TAB aligned by beat · eighth-note beams · barlines · translator, formula strip, chromatic wheel and diatonic matrix
            </p>
          </div>

          <h3 class="sg-subhead">StaffNotationView</h3>
          {@render pitchControl()}
          <StaffNotationView
            {staffPitch} events={staffPhrase}
            ariaLabel="C major phrase with rests, beamed eighths and TAB"
            showTab
            rhythmic
          />
          <p class="sg-readout">
            Sounding C4 · E4 · G4 · A4 · C5 — TAB 1 · 0 · 3 · 5 · 13 (two 4/4 measures)
          </p>

          <h3 class="sg-subhead">MusicalNumberTranslator</h3>
          <div class="sg-row">
            <Switch label="Sync theory widgets with global Root key" bind:checked={theorySyncRoot} />
          </div>
          <div class="sg-stage sg-top-gap">
            <MusicalNumberTranslator
              pitchClass={(activeTheoryRoot + 7) % 12}
              rootPitchClass={activeTheoryRoot}
              fret={3}
              active={theoryLabelMode}
              onSelect={(mode) => (theoryLabelMode = mode)}
            />
          </div>
          <p class="sg-readout">Active label mode: {theoryLabelMode}</p>

          <h3 class="sg-subhead">DegreeFormulaStrip</h3>
          <div class="sg-row">
            {#each THEORY_SCALES as scale (scale)}
              <Button
                variant={theoryScale === scale ? "secondary" : "outlined"}
                onclick={() => (theoryScale = scale)}
              >
                {scale}
              </Button>
            {/each}
          </div>
          <div class="sg-top-gap">
            <DegreeFormulaStrip scaleName={theoryScale} />
          </div>

          <h3 class="sg-subhead">ChromaticWheel</h3>
          <div class="sg-stage">
            <ChromaticWheel
              rootPitchClass={activeTheoryRoot}
              selectedPitchClass={theoryWheel}
              onSelect={(pc) => (theoryWheel = pc)}
            />
          </div>
          <p class="sg-readout">
            Selected pitch: {pitchClassName(theoryWheel)}
          </p>

          <h3 class="sg-subhead">DiatonicHarmonyMatrix</h3>
          <div class="sg-row">
            {#each THEORY_KEYS as key (key.name)}
              <Button
                variant={activeTheoryRoot === key.pc ? "secondary" : "outlined"}
                onclick={() => {
                  theorySyncRoot = false;
                  theoryKey = key.pc;
                }}
              >
                {key.name} major
              </Button>
            {/each}
          </div>
          <div class="sg-top-gap">
            <DiatonicHarmonyMatrix
              keyPitchClass={activeTheoryRoot}
              activeDegree={theoryDegree}
              onSelect={(degree) => (theoryDegree = degree)}
            />
          </div>
          <p class="sg-readout">
            Key: {pitchClassName(activeTheoryRoot)} · Degree: {theoryDegree}
          </p>
        </section>

        <!-- 08 · CURRICULUM & LIBRARY CARDS -->
        <section id="sg-cards" class="sg-card" aria-labelledby="sg-cards-title">
          <div class="sg-section-head">
            <div>
              <span class="sg-kicker">08 · curriculum &amp; library cards</span>
              <h2 id="sg-cards-title">Curriculum &amp; Library Cards</h2>
            </div>
            <p class="sg-note">
              Library cards with SVG content · Practice + Listen · curriculum progress · staged concert cards
            </p>
          </div>

          <div class="sg-play-first">
            <div>
              <span class="sg-kicker">Pick up where you left off</span>
              <h4>A minor pentatonic · make it sound like music</h4>
              <p class="sg-note sg-note-left">
                Yesterday you learned Position 1. Today: 3-note call &amp; response over a relaxed 72 BPM blues groove.
              </p>
            </div>
            <Button onclick={() => report("Start playing", "A minor pentatonic · 5 min")}>
              ▶ Start playing · 5 min
            </Button>
          </div>

          <div class="sg-row sg-top-gap">
            <Tabs
              ariaLabel="Library view mode"
              bind:activeId={libraryViewMode}
              items={[
                { id: "catalog", label: "Catalog view" },
                { id: "relationship", label: "Relationship explorer" },
              ]}
            />
          </div>

          <h3 class="sg-subhead">LibraryItemCard</h3>
          <div class="sg-preview-grid">
            {#each CHORD_SAMPLES as sample (sample.id)}
              <LibraryItemCard
                title={sample.title}
                formula={sample.formula}
                badgeLabel={sample.badgeLabel}
                badgeTone={sample.badgeTone}
                practiceLabel={CARD_ACTIONS.practice}
                listenLabel={CARD_ACTIONS.listen}
                onPractice={() => report(CARD_ACTIONS.practice, sample.title)}
                onListen={() => report(CARD_ACTIONS.listen, sample.title)}
              >
                <FretboardDiagram
                  strings={STRING_NAMES}
                  ariaLabel={`${sample.title} chord diagram`}
                  notes={sample.notes}
                  markers={sample.markers}
                  colorMode={previewColorMode}
                  labelMode={previewLabelMode}
                  rootPitchClass={previewRoot}
                />
              </LibraryItemCard>
            {/each}
          </div>

          <h3 class="sg-subhead">Rhythm cards</h3>
          <div class="sg-preview-grid">
            {#each RHYTHM_SAMPLES.slice(0, 2) as rhythm (rhythm.id)}
              <LibraryItemCard
                title={rhythm.title}
                formula={rhythm.feel}
                badgeLabel={rhythm.meta}
                badgeTone="neutral"
                practiceLabel={CARD_ACTIONS.practice}
                listenLabel={CARD_ACTIONS.listen}
                onPractice={() => report(CARD_ACTIONS.practice, rhythm.title)}
                onListen={() => report(CARD_ACTIONS.listen, rhythm.title)}
              >
                <StrumPatternGrid
                  beats={rhythm.beats}
                  beatCount={rhythm.beatCount ?? 6}
                  label={`${rhythm.title} strumming pattern`}
                />
              </LibraryItemCard>
            {/each}
          </div>

          <h3 class="sg-subhead">CurriculumCard</h3>
          <div class="sg-preview-grid">
            {#each CURRICULUM_SAMPLES as sample (sample.id)}
              <CurriculumCard
                status={sample.status}
                statusLabel={sample.statusLabel}
                title={sample.title}
                description={sample.description}
                durationLabel={sample.durationLabel}
                progress={sample.progress}
                actionLabel={sample.actionLabel}
                actionIcon={sample.actionIcon}
                tone={sample.tone}
                locked={sample.locked}
                onAction={() => report(sample.actionLabel, sample.title)}
              />
            {/each}
          </div>

          <p class="sg-readout">Last action: {lastAction || "—"}</p>

          <div class="sg-subhead-row">
            <h3 class="sg-subhead">ConcertStageCard</h3>
            <div class="sg-concert-control">
              <span class="sg-control-label">Preview locale</span>
              <div
                class="sg-locale-switch"
                role="group"
                aria-label="Concert language"
              >
                <button
                  type="button"
                  class="locale-pill"
                  class:active={concertLocale === "en"}
                  onclick={() => (concertLocale = "en")}
                >
                  {CONCERT_LOCALES.en.localeName}
                </button>
                <button
                  type="button"
                  class="locale-pill"
                  class:active={concertLocale === "es"}
                  onclick={() => (concertLocale = "es")}
                >
                  {CONCERT_LOCALES.es.localeName}
                </button>
              </div>
            </div>
          </div>

          <PageHeader
            kicker={concert.kicker}
            kickerMeta={concert.kickerMeta}
            title={concert.title}
            subtitle={concert.subtitle}
            showSearch
            bind:searchValue={concertQuery}
            searchPlaceholder={concert.searchPlaceholder}
            searchLabel={concert.searchLabel}
            kpis={concert.kpis}
          >
            {#snippet actions()}
              <Button>{concert.continueLabel}</Button>
            {/snippet}
          </PageHeader>

          <div class="sg-top-gap">
            <FilterPillGroup
              groups={concertFilterGroups}
              ariaLabel={concert.tabsLabel}
              onSelect={selectConcertFilter}
            />
          </div>

          <h3 class="sg-subhead">{concert.stagesTitle}</h3>
          <div class="sg-preview-grid">
            {#each visibleConcertStages as stage, index (stage.id)}
              <ConcertStageCard
                stage={index + 1}
                status={stage.status}
                statusLabel={stage.statusLabel}
                title={stage.title}
                description={stage.description}
                durationLabel={stage.durationLabel}
                progress={stage.progress}
                actionLabel={stage.actionLabel}
                actionIcon={stage.actionIcon}
                tone={stage.tone}
                locked={stage.locked}
                onAction={() => report(stage.actionLabel, stage.title)}
              />
            {/each}
          </div>
        </section>

        <!-- 09 · PRACTICE DRILLS, AUDIO & SELF-REVIEW -->
        <section id="sg-practice" class="sg-card" aria-labelledby="sg-practice-title">
          <div class="sg-section-head">
            <div>
              <span class="sg-kicker">09 · practice drills, audio &amp; self-review</span>
              <h2 id="sg-practice-title">Practice Drills, Audio &amp; Self-Review</h2>
            </div>
            <p class="sg-note">
              Transport · input gain and noise gate · live tuner · C ↔ G pair drill with previews and a 4-beat counter · ear training and recording review
            </p>
          </div>

          <h3 class="sg-subhead">TransportBar · playback modes</h3>
          <div class="sg-row">
            <Tabs
              ariaLabel="Playback evaluation mode"
              bind:activeId={practiceBehaviorMode}
              items={[
                { id: "learn", label: "Learn (Wait)" },
                { id: "practice", label: "Practice (Continue)" },
                { id: "perform", label: "Perform (Uninterrupted)" },
              ]}
            />
          </div>
          <div class="sg-top-gap">
            <TransportBar
              bind:tempo
              playing={playing}
              playLabel={playLabel}
              tempoLabel={TRANSPORT_COPY.tempo}
              levelsLabel={TRANSPORT_COPY.levelsLabel}
              levels={LEVELS}
              toggles={transportToggles}
              onTogglePlay={() => (playing = !playing)}
            />
          </div>
          <p class="sg-readout">
            Mode: {practiceBehaviorMode} · Playing: {playing ? "yes" : "no"} · Tempo: {tempo}
            {TRANSPORT_COPY.tempoUnit} · Loop: {loop ? "on" : "off"} · Metronome:
            {metronome ? "on" : "off"} · Mic: {mic ? "on" : "off"}
          </p>

          <section class="mic-demo">
            <h3 class="sg-subhead">MicrophoneInput · simulated input</h3>
            <div class="mic-examples">
              {#each micExamples as [name, status, level]}
                <div>
                  <MicrophoneInput {status} {level} clipping={name === "Clipping"} disabled={name === "Disabled"}
                    onclick={() => {
                      demoConnected = status === "listening";
                      demoLevel = name === "Clipping" ? 11 : level;
                    }} />
                  {name}
                </div>
              {/each}
            </div>
            <div class="sg-row">
              <MicrophoneInput status={demoConnected ? "listening" : "off"} level={demoLevel}
                clipping={demoLevel > MIC_LEVEL_MAX} onclick={() => demoConnected = !demoConnected} />
              <Slider id="sg-mic-level" label={`Input level · ${MIC_LEVEL_MAX} high · ${MIC_LEVEL_MAX+1} clipping`} bind:value={demoLevel} min={0} max={MIC_LEVEL_MAX+1} step={1} />
            </div>
          </section>
          <section class="sg-stack">
            <h3 class="sg-subhead">LoopControl · progressive stroke & counter pulse</h3>
            <div class="sg-row sg-loop-grid">
              <div class="sg-variant">
                <LoopControl enabled={false} count={0} disabled title="Disabled" />
                <span class="sg-label">Disabled · static neutral</span>
              </div>
              <div class="sg-variant">
                <LoopControl enabled playing={false} progress={0} count={0} title="Enabled, idle" />
                <span class="sg-label">Enabled · static emerald</span>
              </div>
              <div class="sg-variant">
                <LoopControl enabled playing progress={0.45} count={2} title="Playing" />
                <span class="sg-label">Playing · 45% stroke</span>
              </div>
              <div class="sg-variant">
                <LoopControl enabled playing={false} paused progress={0.65} count={3} title="Paused" />
                <span class="sg-label">Paused · frozen at 65%</span>
              </div>
              <div class="sg-variant">
                <LoopControl enabled playing progress={0} count={loopDemoCount} title="Loop completed" />
                <span class="sg-label">Loop completed · {loopDemoCount}</span>
              </div>
            </div>
            <div class="sg-row">
              <Button variant="secondary" onclick={() => (loopDemoCount += 1)}>Simulate loop completion</Button>
              <span class="sg-readout">Enabled states tint the counter emerald and trace the icon. Completion resets the stroke to the loop start and pulses the counter 1 → 1.15 → 1 for ~220 ms. Reduced motion skips the pulse.</span>
            </div>
          </section>
          <h3 class="sg-subhead">InputGainMeter</h3>
          <div class="sg-live-grid">
            <InputGainMeter level={0.42} threshold={0.18} gainDb={6} />
            <InputGainMeter level={0.1} threshold={0.18} gainDb={6} />
            <InputGainMeter level={0.98} threshold={0.18} gainDb={6} />
          </div>

          <h3 class="sg-subhead">LiveTunerMeter</h3>
          <div class="sg-live-grid">
            <LiveTunerMeter note="E2" cents={-12} targetHz={82.4} detectedHz={81.8} />
            <LiveTunerMeter note="A2" cents={0} targetHz={110} detectedHz={110} />
            <LiveTunerMeter note="D3" cents={9} targetHz={146.8} detectedHz={147.6} />
          </div>
          <div class="sg-foundation-narrow sg-top-gap">
            <Slider
              id="sg-tuner-cents"
              label="Tuner offset"
              bind:value={tunerCents}
              min={-50}
              max={50}
              step={1}
              unit="¢"
            />
          </div>
          <div class="sg-tuner-narrow sg-top-gap">
            <LiveTunerMeter note="G3" cents={tunerCents} />
          </div>

          <h3 class="sg-subhead">PairSwitchDrillWidget</h3>
          <PairSwitchDrillWidget
            leftChord="C"
            rightChord="G"
            leftPreview={pairLeft}
            rightPreview={pairRight}
            targetReps={8}
            onSwitch={({ chord }) => report("Pair switch", chord)}
          />
          <p class="sg-readout">Last switch: {lastAction || "—"}</p>

          <h3 class="sg-subhead">EarTrainingPromptCard · progressive integration</h3>
          <div class="sg-row">
            <Tabs
              ariaLabel="Ear training integration level"
              bind:activeId={earIntegrationLevel}
              items={[
                { id: "passive", label: "Passive (Hear context)" },
                { id: "assisted", label: "Assisted (Visual + audio)" },
                { id: "independent", label: "Independent (Ear only)" },
              ]}
            />
          </div>
          <div class="sg-top-gap">
            <EarTrainingPromptCard
              prompt="Which chord did you hear?"
              options={EAR_OPTIONS}
              correctId="G"
              hint={earIntegrationLevel === "independent" ? undefined : "Listen for the open B string"}
              onPlay={() => report("Play phrase", "ear training")}
              onAnswer={(id, correct) => (earResult = `${id} · ${correct ? "correct" : "miss"}`)}
            />
          </div>
          <p class="sg-readout">Ear level: {earIntegrationLevel} · Answer: {earResult}</p>

          <h3 class="sg-subhead">SelfRecordingEvaluator · preview only</h3>
          <p class="sg-note sg-note-left">
            Non-blocking self-review: listen back, compare with the reference, or jump straight to the next exercise without interruption.
          </p>
          <SelfRecordingEvaluator checklist={RECORDING_CHECKLIST} />
        </section>

        <!-- 10 · 3D HIGHWAY CANVAS & SANDBOX -->
        <section id="sg-highway" class="sg-card" aria-labelledby="sg-highway-title">
          <div class="sg-section-head">
            <div>
              <span class="sg-kicker">10 · 3d highway canvas &amp; sandbox</span>
              <h2 id="sg-highway-title">3D Highway Canvas &amp; Sandbox</h2>
            </div>
            <p class="sg-note">
              Pure projection · degree palette pills · hit / miss / ghost states · chord slab &amp; fretboard plane · timing badges · endless sandbox
            </p>
          </div>

          <h3 class="sg-subhead">NotePill R / 3 / 5 / 7</h3>
          <div class="sg-highway-quad">
            {#each highwayPills as pill (pill.label)}
              <div class="sg-highway-sample">
                <div class="sg-sample-head">
                  <h4>{pill.label}</h4>
                  <span class="sg-mono">{pill.stringName} · {pill.interval}</span>
                </div>
                <HighwayCanvas
                  mode="pill" extrusion={highwayExtrusion}
                  interval={pill.interval}
                  stringIndex={pill.stringIndex}
                  pillLabel={pill.label}
                  height={190}
                  ariaLabel={`${pill.label} interval note pill`}
                />
              </div>
            {/each}
          </div>

          <h3 class="sg-subhead">NotePill States</h3>
          <p class="sg-readout">
            Hit / Active turns green on a successful attack, presses down and springs back. An unplayed note fades to Ghost. A wrong pitch turns red.
          </p>
          <div class="sg-highway-quad">
            {#each highwayPillStates as sample (sample.name)}
              <div class="sg-highway-sample">
                <div class="sg-sample-head">
                  <h4>{sample.name}</h4>
                  <span class="sg-mono">state · {sample.state}</span>
                </div>
                <HighwayCanvas
                  mode="pill" extrusion={highwayExtrusion}
                  interval={sample.interval}
                  pillState={sample.state}
                  stringIndex={sample.stringIndex}
                  pillLabel={sample.label}
                  height={190}
                  ariaLabel={`${sample.name} note pill state`}
                />
              </div>
            {/each}
          </div>

          <h3 class="sg-subhead">ChordSlab &amp; FretboardPlane</h3>
          <p class="sg-readout">
            A new voicing shows the frets, stroke arrow and name. Repeats keep the arrow. A muted strum shows one cross per string. Downstrokes flow from thick to thin strings (↑). Upstrokes reverse that path (↓). Upcoming is amber, Active keeps amber with restrained emphasis, Hit is emerald, Missed is coral and Ghosted is desaturated slate with motion disabled. The Mock Loop and Practice Lab paint the same shared slab engine from real song data.
          </p>

          <h4 class="sg-subhead">Flow direction</h4>
          <div class="sg-highway-duo">
            {#each slabDirections as direction (direction)}
              <div class="sg-highway-sample">
                <div class="sg-sample-head">
                  <PickingBadge {direction}/>
                  <span class="sg-mono">{direction === "up" ? "upstroke · thin to thick" : "downstroke · thick to thin"}</span>
                </div>
                <HighwayCanvas
                  mode="chord"
                  height={182}
                  vanishingY={0.11}
                  chordWidth={slabWidths[0].width}
                  chordLabel="G5"
                  slab={slabSpecimen([3, 5, 5, null, null, null], "power", direction, "active")}
                  extrusion={highwayExtrusion}
                  ariaLabel={`ChordSlab ${direction}strum · liquid chevron flow`}
                />
              </div>
            {/each}
          </div>

          <h4 class="sg-subhead">Full chord · repeat · muted strum</h4>
          <div class="sg-highway-quad">
            {#each [
              {label:"C",width:160,detail:"Full · C",slab:slabSpecimen([null,3,2,0,1,0],"full","down","upcoming")},
              {label:"C",width:80,detail:"Repeat · C",slab:{...slabSpecimen([null,3,2,0,1,0],"full","up","upcoming"),variant:"ContinuationChordSlab" as const}},
              {label:"×",width:80,detail:"Muted · down",slab:slabSpecimen(["x","x","x","x","x","x"],"dead","down","upcoming")},
              {label:"G5",width:40,detail:"Minimal · G5",slab:slabSpecimen([3,5,5,null,null,null],"power","down","upcoming",true)}
            ] as sample (sample.detail)}
              <div class="sg-highway-sample">
                <div class="sg-sample-head"><h4>{sample.detail}</h4></div>
                <HighwayCanvas mode="chord" height={182} vanishingY={0.11}
                  chordWidth={sample.width} chordLabel={sample.label} slab={sample.slab}
                  ariaLabel={sample.detail}/>
              </div>
            {/each}
          </div>

          <h4 class="sg-subhead">Evaluation states</h4>
          <div class="sg-highway-quad">
            {#each slabStates as sample (sample.state)}
              <div class="sg-highway-sample">
                <div class="sg-sample-head">
                  <h4>{sample.label}</h4>
                  <span class="sg-mono">{sample.detail}</span>
                </div>
                <HighwayCanvas
                  mode="chord"
                  height={182}
                  vanishingY={0.11}
                  chordWidth={slabWidths[0].width}
                  chordLabel="Em"
                  slab={slabSpecimen([0, 2, 2, 0, 0, 0], "full", "down", sample.state)}
                  extrusion={highwayExtrusion}
                  ariaLabel={`ChordSlab ${sample.detail} · open Em`}
                />
              </div>
            {/each}
          </div>

          <h4 class="sg-subhead">Voicings, adaptive slab &amp; typography</h4>
          <p class="sg-readout">
            6 / 5 / 4 / 3-string voicings shrink the slab to the first and last active strings with symmetric clearance; external excluded strings stay outside the slab and capsule, internal exclusions sit on the capsule as bare ×, open strings use a hollow dark circle and double-digit frets step down without resizing the marker. Long names stack root + suffix, and narrow slabs fit the complete name without widening the slab.
          </p>
          <div class="sg-highway-quad">
            {#each slabVoicings as voicing (voicing.id)}
              <div class="sg-highway-sample">
                <div class="sg-sample-head">
                  <h4>{voicing.title}</h4>
                  <span class="sg-mono">{voicing.meta}</span>
                </div>
                <HighwayCanvas
                  mode="chord"
                  height={182}
                  vanishingY={0.11}
                  chordWidth={voicing.width}
                  chordLabel={voicing.label}
                  slab={voicing.slab}
                  extrusion={highwayExtrusion}
                  ariaLabel={`ChordSlab ${voicing.title} · ${voicing.meta}`}
                />
              </div>
            {/each}
          </div>

          <div class="sg-highway-duo">
            <div class="sg-highway-sample">
              <div class="sg-sample-head">
                <h4>ChordSlab</h4>
                <span class="sg-mono">chevrons · bevel · fitted label</span>
              </div>
              <HighwayCanvas
                mode="chord" extrusion={highwayExtrusion}
                chordLabel="Cmaj7"
                height={230}
                ariaLabel="Chord slab with chevrons, bevel, and fitted label"
              />
            </div>
            <div class="sg-highway-sample">
              <div class="sg-sample-head">
                <h4>FretboardPlane</h4>
                <span class="sg-mono">wound / plain strings · fret wires · inlays</span>
              </div>
              <HighwayCanvas
                mode="fretboard"
                height={230}
                ariaLabel="Perspective fretboard plane with inlay markers"
              />
            </div>
          </div>

          <h3 class="sg-subhead">Playhead, Jump Arc &amp; Timing Feedback</h3>
          <div class="sg-highway-sample">
            <div class="sg-sample-head">
              <h4>Simulated feedback · hit-line · parabolic arc · guide ball</h4>
              <div class="sg-locale-switch" role="group" aria-label="Timing feedback tone">
                {#each highwayFeedbackTones as tone (tone.id)}
                  <button
                    type="button"
                    class="locale-pill"
                    class:active={highwayFeedbackTone === tone.id}
                    onclick={() => (highwayFeedbackTone = tone.id)}
                  >
                    {tone.label}
                  </button>
                {/each}
              </div>
            </div>
            <HighwayCanvas
              mode="tricks"
              feedbackTone={highwayFeedbackTone}
              height={240}
              ariaLabel="3D playhead hit-line, parabolic jump arc, guide ball, and timing feedback"
            />
          </div>

          <h3 id="sg-performance-labels" class="sg-subhead">Note and chord feedback · simulation</h3>
          <canvas use:performanceSpecimen width="820" height="320" style="max-width:100%;height:auto" aria-label="Simulated verdicts and detected pitches above notes, with timing above a chord"></canvas>
          <h3 class="sg-subhead">Assembled sandbox</h3>
          <a href="/practice-lab">Open Practice Lab</a>
          <div id="sg-playlist-loop-scope" class="sg-mock-toolbar">
            <Select
              label="Playlist loop scope"
              options={[
                { value: "session", label: "Full playlist" },
                { value: "entry", label: "Current entry" },
                { value: "remaining", label: "Current entry to end" },
              ]}
              value={previewLoopScope}
              disabled={!previewLoop.title}
              onchange={(scope) => {
                if (scope === "session" || scope === "entry" || scope === "remaining") previewLoopScope = scope;
              }}
            />
            <output aria-live="polite">
              {previewLoop.beats} beats{previewLoopScope === "entry" && previewLoop.title ? ` · ${previewLoop.title}` : ""}
            </output>
          </div>
          <h3 class="sg-subhead" id="sg-deep-dark">Chromatic Ink · Deep Dark</h3>
          <nav class="sg-deep-dark-links" aria-label="Deep Dark contracts">
            <a href="#sg-deep-dark-surfaces">Surfaces</a>
            <a href="#sg-deep-dark-buttons">Buttons</a>
            <a href="#sg-deep-dark-icons">Icons</a>
            <a href="#sg-deep-dark-tabs">Tabs</a>
            <a href="#sg-deep-dark-fields">Fields</a>
            <a href="#sg-deep-dark-grid">Grid</a>
            <a href="#sg-deep-dark-transport">Transport</a>
            <a href="/practice-lab">Practice Lab</a>
          </nav>
          <p class="sg-contract-note">Use the Mock Loop to compare the legacy and approved grids with the same music, view and clock.</p>
          <div id="sg-mock-loop" class="sg-highway-sandbox">
            <div class="sg-highway-sample">
              <div class="sg-mock-header">
                <StatusBadge variant="dot" status="pending" label="Simulation" />
                <h4 aria-live="polite">{waiting === "layout" ? "Next bar/A" : waiting === "camera" ? "After note" : "Mock loop"}</h4>
                <span class="sg-mock-meter">{highwayTimeSignature}{highwayTimeSignature === "6/8" ? " (3+3)" : ""} · {tempoGlyph} = {highwayTempo}{playbackSpeed === 100 ? "" : ` × ${playbackSpeed}%`}</span>
                <span class="sg-mock-meter" bind:this={cueLabel}></span>
                {#if highwayViewMode !== "standard"}
                  <span class="sg-mock-meter">{previewColorMode === "degree" ? "Degrees" : "SPJ"} · {fixedRoot ? pitchClassName(previewRoot) + " root" : "chord root"}</span>
                {/if}
                {#if highwayViewMode === "standard-fret" && previewLabelMode === "finger"}
                  <span class="sg-mock-meter">No fingering · names</span>
                {/if}
              </div>
              <div class="sg-mock-toolbar">
                {#each highwayFilterGroups as group (group.id)}
                  <label class:sg-mock-song={group.id === "song"}>
                    <span>{group.label}</span>
                    <select
                      aria-label={group.label}
                      value={group.value}
                      onchange={(event) => selectHighwayFilter(group.id, event.currentTarget.value)}
                    >
                      {#each group.options as option (option.id)}
                        <option value={option.id}>{option.label}</option>
                      {/each}
                    </select>
                  </label>
                {/each}
                <Button
                  variant={highwayPlaying ? "secondary" : "primary"}
                  ariaLabel={highwayPlaying ? "Pause mock loop" : "Play mock loop"}
                  onclick={toggleMockLoop}
                >
                  {audioStarting ? "Starting…" : highwayPlaying ? "Pause" : "Play"}
                </Button>
                <Button variant="ghost" onclick={restartMockLoop}>Restart</Button>
                <label><input type="checkbox" bind:checked={guitarSound}/> Guitar sound</label>
              </div>
              <label class="sg-grid-toggle"><input type="checkbox" bind:checked={showMirror} data-part="Mirror.Toggle"/> Practice Lab · production preview</label>
              {#if showMirror}
                <section class="sg-practice-preview" data-part="Mirror" aria-label="Practice Lab preview">
                  <div class="sg-row">
                    <select aria-label="Preview musical view" bind:value={productionView}>
                      {#each Object.entries(practiceViews) as [id,label]}<option value={id}>{label}</option>{/each}
                    </select>
                    <PlaybackActions playing={highwayPlaying} toggle={toggleMockLoop} previous={()=>stepMirror(-1)} next={()=>stepMirror(1)} restart={stopMirror} visible={()=>true} enabled={()=>!audioStarting}>
                      {#snippet children(action)}
                        <Button variant="outlined" disabled={action.disabled} onclick={action.onclick}>{action.icon==="play"?"Play":action.icon==="pause"?"Pause":action.title}</Button>
                      {/snippet}
                    </PlaybackActions>
                  </div>
                  {#if usesUnifiedTab(productionView)}
                    <div class="sg-row" role="group" aria-label="Chord geometry comparison">
                      <label><input type="checkbox" bind:checked={continuousPreview}/> Continuous strums</label>
                      <label><input type="checkbox" bind:checked={previewDepth}/> 3D effect</label>
                      <Button variant="outlined" onclick={()=>showChordFixture("autumn-leaves-paul-davids",2)}>Autumn Leaves · bar 2</Button>
                      <Button variant="outlined" onclick={()=>showChordFixture("autumn-leaves-paul-davids",16)}>Autumn Leaves · bar 16</Button>
                      <Button variant="outlined" onclick={()=>showChordFixture("let-ring-68",1)}>Let Ring · bar 1</Button>
                      <Button variant="outlined" onclick={()=>showChordFixture("let-ring-68",17)}>Let Ring · bar 17</Button>
                      <Button variant="outlined" onclick={()=>showChordFixture("let-ring-68",50)}>Let Ring · bar 50</Button>
                    </div>
                    <div class="sg-row" aria-label="Unified Staff and TAB regression examples" role="group">
                      <Button variant="outlined" onclick={()=>selectHighwaySong(EM_STUDY.id)}>Short notes and repeated strums</Button>
                      <Button variant="outlined" onclick={()=>selectHighwaySong(GESTURE_STUDY.id)}>Chord changes and legato</Button>
                      <Button variant="outlined" onclick={()=>selectHighwaySong(VOICE_STUDY.id)}>Simultaneous notes and sustain</Button>
                    </div>
                  {/if}
                  {#if usesUnifiedTab(productionView)}
                    <div class="sg-pill-controls" role="group" aria-label="Note pill appearance">
                      <Slider label="Note pill height" min={75} max={400} unit="%" bind:value={previewPillHeight}/>
                      <Slider label="Note pill font size" min={75} max={150} unit="%" bind:value={previewPillFont}/>
                      <Slider label="Note pill text padding" min={0} max={8} unit="px" bind:value={previewPillPadding}/>
                      <Slider label="Note pill extrusion" min={0} max={MAX_EXTRUSION} unit="px" bind:value={previewPillExtrusion} disabled={!previewDepth}/>
                    </div>
                  {/if}
                  <div class="sg-practice-viewport">
                    <PracticeStage notePillAppearance={usesUnifiedTab(productionView)?previewPillAppearance:undefined} revision={restartCount} song={highwaySong} clock={mockClock} chart={highwayRhythmChart} preview tap={()=>{}}
                      view={productionView} separateStrums={!continuousPreview} extrusion={usesUnifiedTab(productionView)&&!previewDepth?0:undefined} playing={highwayPlaying} tempo={highwayTempo} tempoUnit={tempoUnit===1?1:1.5}
                      degreeRoot="chord" colors={previewColorMode} fretLabels={previewLabelMode==="finger"?"name":previewLabelMode} {follow} pitch={staffPitch}
                      visible={{...notationLayers,pulse:true,mirror,diagrams:showDiagrams,inlays:highwayShowInlays,hitLine:highwayShowHitLine}}/>
                  </div>
                </section>
              {/if}
              <h4 class="sg-subhead" id="sg-deep-dark-grid">Musical grid</h4>
              <ul class="sg-grid-key" aria-label="Musical grid roles">
                <li><i style:background="var(--highway-grid-string)" aria-hidden="true"></i>String</li>
                <li><i style:background="var(--highway-grid-measure)" aria-hidden="true"></i>Measure</li>
                <li><i style:background="var(--highway-grid-beat)" aria-hidden="true"></i>Beat</li>
                <li><i style:background="var(--highway-grid-subdivision)" aria-hidden="true"></i>Subdivision</li>
              </ul>
              <label class="sg-grid-toggle"><input type="checkbox" bind:checked={refinedGrid}/> Refined musical grid</label>
              {#key restartCount}
              <div class="sg-highway-stage" class:is-stacked={stageStacked} bind:clientWidth={stageWidth} bind:this={stage} data-view={highwayViewMode}
                data-transition={waiting ? "waiting" : cameraMove ? "moving" : "idle"}>
                <div class="sg-design" class:is-stacked={stageStacked} style:transform={stageStacked ? undefined : `scale(${stageWidth/814})`}>
                  <div class="sg-score">
                    {#if hasStaff}
                      <EngravedStage {staffPitch} compact stageOnly showFingeringControl
                        bind:visible={notationLayers} chartMaxHeight={stageStacked ? undefined : highwayViewMode === "standard" ? 240 : 200}
                        chart={highwayRhythmChart} clock={mockClock}
                        targets={!combinedTab || mirror ? targets : undefined}
                        tempo={highwayTempo} {tempoUnit} playing={highwayPlaying}
                        ariaLabel={`${highwaySong.title} standard notation`}/>
                    {/if}
                  </div>
                  <div class="sg-instrument">
                    {#if hasHighway}
                      <HighwayCanvas mode="scene" height={240} pitch={shown.pitch}
                        vanishingY={shown.vanishingY} extrusion={shown.extrusion}
                        {cameraMove} {targets} playing={highwayPlaying} clock={mockClock}
                        showHitLine={highwayShowHitLine} showJumpArc={false}
                        showTimingBadge={false} showInlays={highwayShowInlays}
                        scene={highwayScene} {musicalGrid} {techniqueFeedback} anchorTabAtStart diagrams={!hasStaff&&showDiagrams}
                        ariaLabel={`${highwaySong.title} scrolling tab highway`}/>
                    {:else if highwayViewMode === "standard-fret"}
                      <SongFretboard song={highwaySong} clock={mockClock}
                        playing={highwayPlaying} colorMode={previewColorMode}
                        labelMode={previewLabelMode === "finger" ? "name" : previewLabelMode}
                        ariaLabel={`${highwaySong.title} fretboard revealed on the beat`}/>
                    {/if}
                  </div>
                </div>
              </div>
              {/key}
              <h4 class="sg-subhead" id="sg-deep-dark-transport">
                Chromatic transport reference · visual only
              </h4>
              <div class="sg-matrix">
                <div
                  class="sg-ref-cluster"
                  role="group"
                  aria-label="Chromatic transport visual reference, not interactive"
                >
                  <div class="sg-ref-speed">
                    <div class="sg-ref-track" aria-hidden="true">
                      <span></span>
                    </div>
                    <div class="sg-ref-presets">
                      {#each speedPresets as preset}
                        <span class="sg-ref-preset" class:selected={preset.value===100}>{preset.label}</span>
                      {/each}
                    </div>
                  </div>
                  <svg
                    class="sg-ref-indicator"
                    viewBox="0 0 94 34"
                    role="img"
                    aria-label="Twelve-step ascending chromatic reference indicator"
                  >
                    <rect x="0" y="31" width="5.5" height="3" rx="1" fill="var(--chromatic-ref-1)" />
                    <rect x="7.8" y="28.5" width="5.5" height="5.5" rx="1" fill="var(--chromatic-ref-2)" />
                    <rect x="15.6" y="26" width="5.5" height="8" rx="1" fill="var(--chromatic-ref-3)" />
                    <rect x="23.4" y="23.5" width="5.5" height="10.5" rx="1" fill="var(--chromatic-ref-4)" />
                    <rect x="31.2" y="21" width="5.5" height="13" rx="1" fill="var(--chromatic-ref-5)" />
                    <rect x="39" y="18.5" width="5.5" height="15.5" rx="1" fill="var(--chromatic-ref-6)" />
                    <rect x="46.8" y="16" width="5.5" height="18" rx="1" fill="var(--chromatic-ref-7)" />
                    <rect x="54.6" y="13.5" width="5.5" height="20.5" rx="1" fill="var(--chromatic-ref-8)" />
                    <rect x="62.4" y="11" width="5.5" height="23" rx="1" fill="var(--chromatic-ref-9)" />
                    <rect x="70.2" y="8.5" width="5.5" height="25.5" rx="1" fill="var(--chromatic-ref-10)" />
                    <rect x="78" y="6" width="5.5" height="28" rx="1" fill="var(--chromatic-ref-11)" />
                    <rect x="85.8" y="3.5" width="5.5" height="30.5" rx="1" fill="var(--chromatic-ref-12)" />
                  </svg>
                  <span class="sg-ref-separator" aria-hidden="true"></span>
                  <span class="sg-ref-loop">
                    {@render loopIcon()}
                    <span>Loop</span>
                  </span>
                </div>
                <p class="sg-contract-note">
                  Styleguide-only visual reference: speed track + five presets,
                  12-step chromatic indicator (tokens
                  <code>--chromatic-ref-1</code>…<code>--chromatic-ref-12</code>),
                  vertical separator, and Loop with icon + visible label. Not wired to
                  playback, data or production state; adoption awaits explicit
                  functional approval.
                </p>
              </div>
              {#if sourceSong.id===GESTURE_STUDY.id || sourceSong.id===EM_STUDY.id}
                <p class="sg-readout">{hasStaff?"Switch to TAB for moving chord diagrams.":"Select a moving chord to inspect its fingering."} ↓ bass to treble · ↑ treble to bass · × dead rake · PM pitched palm mute.</p>
              {/if}
              {#if sourceSong.id===GESTURE_STUDY.id}
                <details class="sg-highway-settings">
                  <summary>Technique guide · select an attack to listen</summary>
                  <div class="sg-gesture-list">
                    {#each sourceSong.notes.filter(n=>n.gesture) as note (note.id)}
                      {@const example=HIGHWAY_TECHNIQUES.find(t=>t.articulation===note.gesture?.articulation)}
                      {#if example}
                        <button type="button" onclick={()=>audition(note.beat)}>
                          <ArticulationBadge articulation={example.articulation}/>
                          <span>q {note.beat+loopA} · {example.description}</span>
                        </button>
                      {/if}
                    {/each}
                    {#each sourceSong.rakes??[] as rake (rake.id)}
                      <button type="button" onclick={()=>audition(rake.beat)}>
                        <PickingBadge direction={rake.strum.direction}/><span>q {rake.beat+loopA} · × Dead strum. Loosen the fretting hand and brush all six strings for a dry chuck.</span>
                      </button>
                    {/each}
                  </div>
                </details>
              {/if}
            </div>

            <details class="sg-highway-settings">
              <summary>Tuning Sandbox</summary>
              <p class="sg-readout">
                Clean electric · <a href="https://github.com/freepats/electric-guitar-FSBS-clean/tree/192cf0d9bf2c4ba6ead8e3524ba3f78818e4fe91">FreePats FSBS bridge</a> · CC0 1.0
                {#if loadedSamples!==undefined} · {loadedSamples}/{BRIDGE_SAMPLES.length} samples{loadedSamples<BRIDGE_SAMPLES.length?" · synthesized fallback for missing samples":""}{/if}
              </p>
              <p class="sg-readout">
                {highwaySong.title} · {highwaySong.loopBeats} quarter notes per loop
                {#if sourceSong.id===EM_STUDY.id}
                  · H hammer-on · P pull-off · PM palm mute · alternate down/up on eighths
                {/if}
                {#if hasStaff && notationLayers.fingering && sourceSong.notes.some(n=>n.chordId)}
                  · Chord frets run from low E to high e. A dot means the string is omitted.
                {/if}
                {#if hasHighway}
                  · Tilt {shown.pitch.toFixed(2)} · Horizon {Math.round(effectiveHorizon * 100)}%
                {/if}
              </p>
              <div class="sg-highway-controls">
                {#if !hasStaff && highwayScene.chords.some(c=>c.diagram)}
                  <label><input type="checkbox" bind:checked={showDiagrams}/> Chord diagrams</label>
                {/if}
                <label><input type="checkbox" bind:checked={tempoBall}/> Tempo ball</label>
                {#if tempoBall}
                  <label class="sg-control">Follow
                    <select bind:value={follow}>
                      <option value="notes">Follow notes</option>
                      <option value="beat">Follow beat</option>
                    </select>
                  </label>
                  {#if combinedTab}<label><input type="checkbox" bind:checked={mirror}/> Mirror on staff</label>{/if}
                {/if}
                {#if hasHighway}
                  <label class="sg-control">TAB labels
                    <select bind:value={tabLabel}>
                      <option value="fret">Fret</option>
                      <option value="fret-above">Fret + note above</option>
                      <option value="fret-note">Fret + note inside</option>
                    </select>
                  </label>
                {/if}
                {#if hasStaff}
                  {@render pitchControl()}
                  {#each layers as layer}
                    {#if (layer !== "lyrics" || sourceSong.notes.some(note=>note.syllable))}
                      <label><input type="checkbox" bind:checked={notationLayers[layer]}/> {layer==="strums"?"Picking":layer==="fingering"?"String & fret":layer}</label>
                    {/if}
                  {/each}
                {/if}
                {#if highwayViewMode !== "standard"}
                  <label class="sg-control">
                    <span>Degree reference</span>
                    <select bind:value={fixedRoot}>
                      <option value={false}>Chord root</option>
                      <option value={true}>Fixed root · {pitchClassName(previewRoot)}</option>
                    </select>
                  </label>
                  {#if fixedRoot}
                    <label class="sg-control">
                      <span>Root key</span>
                      <select bind:value={previewRoot}>
                        {#each PREVIEW_ROOTS as root (root.pc)}
                          <option value={root.pc}>{root.name}</option>
                        {/each}
                      </select>
                    </label>
                  {/if}
                  <label class="sg-control">
                    <span>Color mode</span>
                    <select bind:value={previewColorMode}>
                      <option value="degree">1–7 Degree Rainbow</option>
                      <option value="layers">SPJ Pedagogical Layers</option>
                    </select>
                  </label>
                  {#if highwayViewMode === "standard-fret"}
                    <label class="sg-control">
                      <span>Neck labels</span>
                      <select bind:value={previewLabelMode}>
                        <option value="degree">Degrees</option>
                        <option value="name">Note names</option>
                        <option disabled value="finger">Fingering unavailable</option>
                      </select>
                    </label>
                  {/if}
                {/if}
                {#if hasHighway}
  
                <label class="sg-control">
                  <span class="sg-control-head">
                    <span class="sg-label">Camera Pitch</span>
                    <span class="sg-mono">{highwayPitch.toFixed(2)}</span>
                  </span>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.01"
                    bind:value={highwayPitch}
                    aria-label="Camera pitch"
                  />
                </label>
  
                <label class="sg-control">
                  <span class="sg-control-head">
                    <span class="sg-label">Vanishing Point Y</span>
                    <span class="sg-mono">{Math.round(highwayVanishingY * 100)}%</span>
                  </span>
                  <input
                    type="range"
                    min="0.12"
                    max="0.26"
                    step="0.01"
                    bind:value={highwayVanishingY}
                    aria-label="Vanishing point vertical position"
                  />
                </label>
  
                <label class="sg-control">
                  <span class="sg-control-head">
                    <span class="sg-label">Pill Extrusion · notes &amp; slabs · 0–8px</span>
                    <span class="sg-mono">{highwayExtrusion}px</span>
                  </span>
                  <input
                    type="range"
                    min="0"
                    max={MAX_EXTRUSION}
                    step="1"
                    bind:value={highwayExtrusion}
                    aria-label="Pill extrusion height"
                  />
                </label>
  
                {/if}
                <label class="sg-control">
                  <span class="sg-control-head">
                    <span class="sg-label">Loop Tempo</span>
                    <span class="sg-mono">{tempoGlyph} = {highwayTempo}</span>
                  </span>
                  <input
                    type="range"
                    min="40"
                    max="160"
                    step="1"
                    bind:value={highwayTempo}
                    aria-label="Mock loop tempo"
                  />
                </label>
  
                {#if hasHighway}
                <div class="sg-highway-toggles">
                  <Button
                    variant={highwayShowHitLine ? "secondary" : "outlined"}
                    onclick={() => (highwayShowHitLine = !highwayShowHitLine)}
                  >
                    Hit-line: {highwayShowHitLine ? "On" : "Off"}
                  </Button>
                  <Button
                    variant={highwayShowInlays ? "secondary" : "outlined"}
                    onclick={() => (highwayShowInlays = !highwayShowInlays)}
                  >
                    Inlays: {highwayShowInlays ? "On" : "Off"}
                  </Button>
                </div>
                {/if}
              </div>
            </details>
            <details class="sg-highway-settings" bind:open={feedbackOpen}>
              <summary>Playback &amp; feedback preview</summary>
              <p class="sg-readout" bind:this={diagnostics}></p>
              <p class="sg-readout">
                q = written quarter notes · Frame = first sample after attack or control change.
                Simulated attacks show how timing and pitch feedback would look. No microphone, scores or history.
                {#if soundUnavailable}Audio unavailable. The clock continues silently.{/if}
              </p>
              <p class="sg-readout">
                Labels change in place. During playback, a new layout waits for a bar or loop start.
                Pause to switch immediately. {reducedMotion ? "Reduced motion · stationary cue." : ""}
              </p>
              <div class="sg-highway-controls">
                <label class="sg-control">
                  A · included
                  <select value={loopA} onchange={(event) => {
                    loopA = Number(event.currentTarget.value);
                    restartMockLoop();
                  }}>
                    {#each attackOptions(fullSong).filter(note=>loopBoundary(fullSong,note.beat) && note.beat < loopB) as note (note.id)}
                      <option value={note.beat}>q {note.beat} · {note.title}</option>
                    {/each}
                  </select>
                </label>
                <label class="sg-control">
                  B · excluded
                  <select value={loopB} onchange={(event) => {
                    loopB = Number(event.currentTarget.value);
                    restartMockLoop();
                  }}>
                    {#each attackOptions(fullSong).filter(note=>loopBoundary(fullSong,note.beat) && note.beat > loopA) as note (note.id)}
                      <option value={note.beat}>q {note.beat} · {note.title}</option>
                    {/each}
                    <option value={fullSong.loopBeats}>q {fullSong.loopBeats} · End</option>
                  </select>
                </label>
                <label class="sg-control">
                  Seek to attack
                  <select aria-label="Seek to attack" onchange={(event) => {
                    seekMockLoop(Number(event.currentTarget.value));
                    event.currentTarget.selectedIndex = 0;
                  }}>
                    <option value="" disabled selected>Choose position</option>
                    {#each attackOptions(sourceSong) as note (note.id)}
                      <option value={note.beat + loopA}>q {note.beat + loopA} · {note.title}</option>
                    {/each}
                  </select>
                </label>
                <div class="sg-control">
                  <Slider label="Speed" {...playbackSpeedRange} unit="%" bind:value={playbackSpeed}/>
                </div>
                <label class="sg-control">
                  Tempo unit
                  <select bind:value={tempoUnit}>
                    <option value={1}>Quarter</option>
                    <option value={1.5}>Dotted quarter</option>
                  </select>
                </label>
                <label class="sg-control">
                  Simulated attack
                  <select bind:value={scenario} onchange={() => {
                    recoveryStart = mockClock.loopAt(performance.now()).absoluteBeat;
                  }}>
                    <option value="on-time">On time</option>
                    <option value="early">Early · −50 ms</option>
                    <option value="late">Late · +50 ms</option>
                    <option value="silent">Silence</option>
                    <option value="wrong">Wrong pitch · +1 semitone</option>
                    <option value="recover">Rejoin on next downbeat</option>
                  </select>
                  {#if scenario === "recover" && sourceSong.pickup >= sourceSong.loopBeats}
                    No downbeat in this loop.
                  {/if}
                </label>
                <label><input type="checkbox" checked={countIn} onchange={(event) => {
                  countIn = event.currentTarget.checked;
                  if (!highwayPlaying && mockClock.positionAt(performance.now()) <= 0) restartMockLoop();
                }} /> Count-in on restart</label>
                <label><input type="checkbox" bind:checked={click} /> Click</label>
                <label><input type="checkbox" bind:checked={drums} /> Synth drums</label>
                <label><input type="checkbox" bind:checked={gap} /> Mute every second lap</label>
                <Button variant="outlined" onclick={() => {
                  loopA = 0;
                  loopB = fullSong.loopBeats;
                  restartMockLoop();
                }}>Full song</Button>
              </div>
            </details>

          </div>
        </section>

        <!-- 11 - SETTINGS MODAL SYSTEM -->
        <section id="sg-settings" class="sg-card" aria-labelledby="sg-settings-title">
          <div class="sg-section-head">
            <div>
              <span class="sg-kicker">11 · settings</span>
              <h2 id="sg-settings-title">Settings Modal System</h2>
            </div>
            <p class="sg-note">
              Sidebar navigation · groups &amp; rows · switches · selects · sliders · checkbox groups · contextual help · status indicators
            </p>
          </div>

          <div class="sg-settings-toolbar">
            <div class="sg-settings-toolbar-group">
              <span class="sg-label">Theme preview</span>
              <div class="sg-seg" role="group" aria-label="Settings preview theme">
                <button
                  type="button"
                  class="sg-seg-btn"
                  class:active={!settingsDemoLight}
                  aria-pressed={!settingsDemoLight}
                  onclick={() => (settingsDemoLight = false)}
                >Dark</button>
                <button
                  type="button"
                  class="sg-seg-btn"
                  class:active={settingsDemoLight}
                  aria-pressed={settingsDemoLight}
                  onclick={() => (settingsDemoLight = true)}
                >Light</button>
              </div>
            </div>
            <div class="sg-settings-toolbar-group">
              <span class="sg-label">Responsive layout</span>
              <div class="sg-seg" role="group" aria-label="Settings preview width">
                <button
                  type="button"
                  class="sg-seg-btn"
                  class:active={settingsDemoViewport === "desktop"}
                  aria-pressed={settingsDemoViewport === "desktop"}
                  onclick={() => (settingsDemoViewport = "desktop")}
                >Desktop</button>
                <button
                  type="button"
                  class="sg-seg-btn"
                  class:active={settingsDemoViewport === "tablet"}
                  aria-pressed={settingsDemoViewport === "tablet"}
                  onclick={() => (settingsDemoViewport = "tablet")}
                >Tablet</button>
                <button
                  type="button"
                  class="sg-seg-btn"
                  class:active={settingsDemoViewport === "mobile"}
                  aria-pressed={settingsDemoViewport === "mobile"}
                  onclick={() => (settingsDemoViewport = "mobile")}
                >Mobile</button>
              </div>
            </div>
            <span class="sg-readout">Active category: {settingsDemoActiveLabel} · {settingsDemoViewport} · {settingsDemoLight ? "light" : "dark"}</span>
          </div>

          <div class="sg-settings-stage">
            <div
              class="sg-settings-shell sg-viewport-{settingsDemoViewport}"
              class:sg-theme-light={settingsDemoLight}
              role="group"
              aria-label="Practice settings modal preview"
            >
              <header class="sg-settings-head">
                <div class="sg-settings-head-text">
                  <strong>Practice settings</strong>
                  <span>Choose how practice looks, sounds, and responds.</span>
                </div>
                <button
                  type="button"
                  class="sg-settings-close"
                  title="Close settings preview"
                  aria-label="Close settings preview"
                  onclick={() => report("Settings preview", "Close")}
                >×</button>
              </header>
              <div class="sg-settings-body">
                <div class="sg-settings-sidebar">
                  <SettingsNav
                    items={SETTINGS_CATEGORIES}
                    active={settingsDemoCategory}
                    idPrefix="sg-settings-demo"
                    ariaLabel="Settings preview categories"
                    orientation={settingsDemoViewport === "mobile"
                      ? "horizontal"
                      : "vertical"}
                    onSelect={(id) => (settingsDemoCategory = id as SettingsCategory)}
                  />
                  <div class="sg-settings-nav-note">
                    <span class="sg-label">Disabled item</span>
                    <SettingsNav
                      items={[
                        {
                          id: "diagnostics",
                          label: "Diagnostics · locked",
                          icon: "diagnostics",
                          disabled: true,
                        },
                      ]}
                      active=""
                      idPrefix="sg-settings-disabled"
                      ariaLabel="Disabled navigation example"
                    />
                  </div>
                </div>
                <div class="sg-settings-content">
                  <div
                    class="sg-settings-pane"
                    id="sg-settings-demo-panel-practice"
                    role="tabpanel"
                    aria-labelledby="sg-settings-demo-tab-practice"
                    hidden={settingsDemoCategory !== "practice"}
                    tabindex="0"
                  >
                    <SettingsGroup
                      title="Practice focus"
                      description="Set the goal and tolerance used for live feedback."
                    >
                      <SettingsRow
                        label="Chord goal"
                        description="Goal applied to strummed chord practice."
                        forId="sg-settings-goal"
                      >
                        <Select
                          id="sg-settings-goal"
                          label="Chord goal"
                          hideLabel
                          bind:value={settingsDemoGoal}
                          options={[
                            { value: "foundation", label: "Foundation · strum" },
                            { value: "developing", label: "Developing · chord tones" },
                            { value: "mastery", label: "Mastery · tones and timing" },
                          ]}
                        />
                      </SettingsRow>
                      <p class="ui-settings-help">
                        On time within ±120 ms. Mute backing and click before measuring delay for timing.
                      </p>
                      <SettingsRow
                        label="Locked lesson choice"
                        description="Locks come from the current lesson and cannot be overridden here."
                        forId="sg-settings-locked"
                      >
                        <Select
                          id="sg-settings-locked"
                          label="Locked lesson choice"
                          hideLabel
                          value="fixed"
                          disabled
                          options={[{ value: "fixed", label: "Set by lesson" }]}
                        />
                      </SettingsRow>
                    </SettingsGroup>
                    <SettingsGroup title="Live feedback">
                      <SettingsRow label="Live feedback" forId="sg-settings-feedback">
                        <Select
                          id="sg-settings-feedback"
                          label="Live feedback"
                          hideLabel
                          bind:value={settingsDemoFeedback}
                          options={[
                            { value: "detailed", label: "Detailed · tones and timing" },
                            { value: "brief", label: "Brief · short cues and marks" },
                            { value: "marks", label: "Marks only" },
                            { value: "off", label: "Off" },
                          ]}
                        />
                      </SettingsRow>
                      <div class="sg-settings-status-row">
                        <StatusBadge status="active" label="Listening" />
                        <span>Timing enabled · measured delay 24 ms</span>
                      </div>
                    </SettingsGroup>
                  </div>

                  <div
                    class="sg-settings-pane"
                    id="sg-settings-demo-panel-playback"
                    role="tabpanel"
                    aria-labelledby="sg-settings-demo-tab-playback"
                    hidden={settingsDemoCategory !== "playback"}
                    tabindex="0"
                  >
                    <SettingsGroup
                      title="Tempo and pulse"
                      description="Control the pulse and the layers that accompany playback."
                    >
                      <PulseSetting dataPart="Audio.countIn" checked={settingsDemoCountIn} onchange={value=>settingsDemoCountIn=value}/>
                      <PulseSetting dataPart="Audio.drums" checked={settingsDemoDrums} onchange={value=>settingsDemoDrums=value}/>
                      <PulseSetting dataPart="Audio.gap" checked={settingsDemoGap} onchange={value=>settingsDemoGap=value}/>
                      <SettingsRow
                        label="Guitar volume"
                        description="Level for synthesized guitar playback."
                        forId="sg-settings-volume"
                      >
                        <Slider
                          id="sg-settings-volume"
                          label="Guitar volume"
                          hideLabel
                          bind:value={settingsDemoVolume}
                          unit="%"
                        />
                      </SettingsRow>
                    </SettingsGroup>
                    <SettingsGroup title="Guitar sound">
                      <SettingsRow
                        label="Playback instrument"
                        description="Unavailable option demonstrates the disabled select state."
                        forId="sg-settings-instrument"
                      >
                        <Select
                          id="sg-settings-instrument"
                          label="Playback instrument"
                          hideLabel
                          value="unavailable"
                          disabled
                          options={[SETTINGS_DEMO_INSTRUMENTS[3]]}
                        />
                      </SettingsRow>
                      <p class="ui-settings-help">
                        Long descriptions wrap inside the row without clipping the control.
                      </p>
                    </SettingsGroup>
                  </div>

                  <div
                    class="sg-settings-pane"
                    id="sg-settings-demo-panel-notation"
                    role="tabpanel"
                    aria-labelledby="sg-settings-demo-tab-notation"
                    hidden={settingsDemoCategory !== "notation"}
                    tabindex="0"
                  >
                    <SettingsGroup
                      title="Staff and note labels"
                      description="Control how notes are named on the staff and fretboard."
                    >
                      <SettingsRow label="Staff pitch" forId="sg-settings-pitch">
                        <Select
                          id="sg-settings-pitch"
                          label="Staff pitch"
                          hideLabel
                          bind:value={settingsDemoPitch}
                          options={[
                            { value: "guitar", label: "Guitar" },
                            { value: "concert", label: "Concert" },
                          ]}
                        />
                      </SettingsRow>
                      <SettingsRow label="Fret labels" forId="sg-settings-fret-labels">
                        <Select
                          id="sg-settings-fret-labels"
                          label="Fret labels"
                          hideLabel
                          bind:value={settingsDemoFretLabels}
                          options={[
                            { value: "name", label: "Note" },
                            { value: "degree", label: "Degree" },
                            { value: "none", label: "None" },
                          ]}
                        />
                      </SettingsRow>
                    </SettingsGroup>
                    <SettingsGroup
                      title="Musical layers"
                      description="Choose the layers shown in Practice Lab."
                    >
                      <fieldset class="sg-settings-checkbox-grid">
                        <legend>Musical layers</legend>
                        <Checkbox
                          label="Chord names"
                          description="Show chord symbols above the notes."
                          bind:checked={settingsDemoLayerChords}
                        />
                        <Checkbox
                          label="Counts"
                          description="Beat counts under each bar."
                          bind:checked={settingsDemoLayerCounts}
                        />
                        <Checkbox
                          label="Lyrics"
                          bind:checked={settingsDemoLayerLyrics}
                        />
                        <Checkbox
                          label="Chord diagrams"
                          bind:checked={settingsDemoLayerDiagrams}
                        />
                        <Checkbox
                          label="Locked layer from lesson"
                          description="Disabled by the current lesson."
                          checked
                          disabled
                        />
                      </fieldset>
                    </SettingsGroup>
                  </div>

                  <div
                    class="sg-settings-pane"
                    id="sg-settings-demo-panel-visualization"
                    role="tabpanel"
                    aria-labelledby="sg-settings-demo-tab-visualization"
                    hidden={settingsDemoCategory !== "visualization"}
                    tabindex="0"
                  >
                    <SettingsGroup
                      title="Visual motion and color"
                      description="Tune how the stage follows the beat and colors notes."
                    >
                      <SettingsRow label="Tempo ball follows" forId="sg-settings-follow">
                        <Select
                          id="sg-settings-follow"
                          label="Tempo ball follows"
                          hideLabel
                          bind:value={settingsDemoFollow}
                          options={[
                            { value: "notes", label: "Attacks" },
                            { value: "beat", label: "Beat" },
                          ]}
                        />
                      </SettingsRow>
                      <SettingsRow label="Color mode" forId="sg-settings-colors">
                        <Select
                          id="sg-settings-colors"
                          label="Color mode"
                          hideLabel
                          bind:value={settingsDemoColors}
                          options={[
                            { value: "degree", label: "Scale degrees" },
                            { value: "layers", label: "SPJ layers" },
                          ]}
                        />
                      </SettingsRow>
                      <p class="ui-settings-help">
                        Reduced motion keeps stage transitions static while preserving the selected color mode.
                      </p>
                    </SettingsGroup>
                  </div>

                  <div
                    class="sg-settings-pane"
                    id="sg-settings-demo-panel-input"
                    role="tabpanel"
                    aria-labelledby="sg-settings-demo-tab-input"
                    hidden={settingsDemoCategory !== "input"}
                    tabindex="0"
                  >
                    <SettingsGroup
                      title="Microphone"
                      description="Input and private takes stay on this device."
                    >
                      <div class="sg-settings-status-stack">
                        <StatusBadge status="active" label="Listening" />
                        <StatusBadge status="completed" label="Measured" />
                        <StatusBadge status="error" label="Input unavailable" />
                        <StatusBadge status="pending" label="Optional" />
                      </div>
                      <div class="sg-settings-action-row">
                        <Button
                          variant="primary"
                          onclick={() => report("Settings preview", "Connect input")}
                        >Connect and calibrate input</Button>
                        <Button variant="secondary" disabled>Measure delay</Button>
                      </div>
                      <SettingsRow
                        label="Measured round-trip delay"
                        description="Pause to enter your measured value (0–1000). Mute click, drums and guitar to score. Wait mode can check pitch without delay."
                        forId="sg-settings-delay"
                      >
                        <TextField
                          id="sg-settings-delay"
                          label="Measured round-trip delay (ms)"
                          hideLabel
                          bind:value={settingsDemoDelay}
                          placeholder="Unknown"
                        />
                      </SettingsRow>
                      <p class="ui-settings-help">
                        Use speakers the mic can hear. Stay quiet for three short tones. No audio is saved.
                      </p>
                    </SettingsGroup>
                    <SettingsGroup
                      title="Private takes"
                      description="Up to two takes, 2 minutes each. Excluded from export."
                    >
                      <div class="sg-settings-action-row">
                        <Button
                          variant="outlined"
                          onclick={() => report("Settings preview", "Listen to take")}
                        >Listen to take 1</Button>
                        <Button
                          variant="danger"
                          onclick={() => report("Settings preview", "Delete take")}
                        >Delete take 1</Button>
                      </div>
                    </SettingsGroup>
                  </div>

                  <div
                    class="sg-settings-pane"
                    id="sg-settings-demo-panel-appearance"
                    role="tabpanel"
                    aria-labelledby="sg-settings-demo-tab-appearance"
                    hidden={settingsDemoCategory !== "appearance"}
                    tabindex="0"
                  >
                    <SettingsGroup
                      title="Appearance"
                      description="Choose the color theme used across the practice space."
                    >
                      <SettingsRow
                        label="Light theme"
                        description="Use the light color theme across the practice space."
                      >
                        <Switch
                          label="Light theme"
                          hideLabel
                          bind:checked={settingsDemoLight}
                        />
                      </SettingsRow>
                      <p class="ui-settings-help">
                        Theme tokens scope both surfaces and semantic colors for dark and light appearances.
                      </p>
                    </SettingsGroup>
                    <SettingsGroup title="Semantic status colors">
                      <div class="sg-settings-status-stack">
                        <StatusBadge status="active" label="Active amber" />
                        <StatusBadge status="completed" label="Success green" />
                        <StatusBadge status="error" label="Error red" />
                        <StatusBadge status="pending" label="Secondary muted" />
                      </div>
                    </SettingsGroup>
                  </div>

                  <div
                    class="sg-settings-pane"
                    id="sg-settings-demo-panel-diagnostics"
                    role="tabpanel"
                    aria-labelledby="sg-settings-demo-tab-diagnostics"
                    hidden={settingsDemoCategory !== "diagnostics"}
                    tabindex="0"
                  >
                    <SettingsGroup
                      title="Simulation"
                      description="Preview feedback and diagnostics without scoring a real pass."
                    >
                      <SettingsRow
                        label="Simulated feedback"
                        description="Replay a scenario on the next run."
                        forId="sg-settings-scenario"
                      >
                        <Select
                          id="sg-settings-scenario"
                          label="Simulated feedback"
                          hideLabel
                          bind:value={settingsDemoScenario}
                          options={[
                            { value: "off", label: "Off" },
                            { value: "on-time", label: "on-time" },
                            { value: "early", label: "early" },
                            { value: "late", label: "late" },
                            { value: "silent", label: "silent" },
                            { value: "wrong", label: "wrong" },
                            { value: "recover", label: "recover" },
                          ]}
                        />
                      </SettingsRow>
                    </SettingsGroup>
                    <SettingsGroup title="Practice report">
                      <div class="sg-settings-status-row">
                        <StatusBadge status="completed" label="Reviewed" />
                        <span>2 of 3 loops matched · 14 observations captured</span>
                      </div>
                      <div class="sg-settings-action-row">
                        <Button
                          variant="secondary"
                          onclick={() => report("Settings preview", "Download JSON")}
                        >Download JSON</Button>
                        <Button
                          variant="danger"
                          onclick={() => report("Settings preview", "Clear report")}
                        >Clear</Button>
                      </div>
                    </SettingsGroup>
                  </div>

                  <div
                    class="sg-settings-pane"
                    id="sg-settings-demo-panel-developer"
                    role="tabpanel"
                    aria-labelledby="sg-settings-demo-tab-developer"
                    hidden={settingsDemoCategory !== "developer"}
                    tabindex="0"
                  >
                    <SettingsGroup
                      title="Developer tools"
                      description="Jump to shared component and practice lab references."
                    >
                      <SettingsRow
                        label="Practice Lab"
                        description="Open guided lessons, diagnostics, and lab tools."
                      >
                        <a class="sg-settings-link" href="/practice-lab">Practice Lab</a>
                      </SettingsRow>
                      <SettingsRow
                        label="UI styleguide"
                        description="Open the shared UI components and design tokens page."
                      >
                        <a class="sg-settings-link" href="/uistyleguide#sg-settings">UI styleguide</a>
                      </SettingsRow>
                      <SettingsRow
                        label="Disabled developer link"
                        description="Unavailable until developer links are enabled."
                      >
                        <a class="sg-settings-link" inert href="/uistyleguide">Unavailable</a>
                      </SettingsRow>
                    </SettingsGroup>
                    <SettingsGroup
                      title="Long labels and wrapping"
                      description="Rows grow vertically while keeping controls aligned and readable."
                    >
                      <SettingsRow
                        label="Long setting labels wrap onto multiple lines without pushing their control out of view"
                        description="At narrow widths the control stacks beneath the label."
                      >
                        <Switch
                          label="Long label example"
                          hideLabel
                          checked
                        />
                      </SettingsRow>
                    </SettingsGroup>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="sg-settings-notes">
            <div class="sg-sample">
              <div class="sg-sample-head">
                <h4>Navigation &amp; focus states</h4>
              </div>
              <p class="sg-readout">
                Active sidebar items use a subtle amber-tinted background and marker. Hover, keyboard focus, disabled, and all categories are available through the live preview above.
              </p>
            </div>
            <div class="sg-sample">
              <div class="sg-sample-head">
                <h4>Responsive behavior</h4>
              </div>
              <p class="sg-readout">
                Desktop keeps a vertical sidebar; tablet narrows it; mobile turns categories into horizontally scrollable tabs and stacks row controls beneath labels. Content scrolls independently inside the modal.
              </p>
            </div>
          </div>
        </section>

        <section id="sg-playlist" class="sg-card" aria-labelledby="sg-playlist-title">
          <h2 id="sg-playlist-title">12 · Playlist bar</h2>
          <p>Click a chip to make it NOW, drag chips to reorder, or clear the list.</p>
          <PlaylistBar
            entries={demoPlaylist.entries}
            activeEntryId={demoPlaylist.activeEntryId}
            open={demoPlaylistOpen} onOpen={() => {demoPlaylistOpen=true;demoModal?.open()}}
            onSelectEntry={(id) => (demoPlaylist = selectPlaylistEntry(demoPlaylist, id))}
            onReorder={(from, to) => (demoPlaylist = reorderPlaylistEntries(demoPlaylist, from, to))}
            onClear={() => (demoPlaylist = clearPlaylist(demoPlaylist))}
          />
          {#snippet demoActions()}<button type="button" disabled={!demoPlaylist.entries.length} onclick={()=>{if(window.confirm("Clear the whole playlist?"))demoPlaylist=clearPlaylist(demoPlaylist)}}>Clear playlist</button>{/snippet}
          {#snippet sampleSongRhythm()}<RhythmPicker songPreview={COMMON_GROUND}/>{/snippet}
          {#snippet sampleBuilders(mode:"progression"|"chord",query:string)}
            {#key mode}<RhythmPicker {mode} {query} onadd={addDemoArrangement} playing={highwayPlaying}/>{/key}
          {/snippet}
          <PlaylistModal
            actions={demoActions} builders={sampleBuilders} songRhythm={sampleSongRhythm}
            bind:this={demoModal} onClose={()=>demoPlaylistOpen=false}
            entries={demoPlaylist.entries}
            activeEntryId={demoPlaylist.activeEntryId}
            catalog={demoCatalog}
            onAdd={addDemo}
            onSelect={(id) => (demoPlaylist = selectPlaylistEntry(demoPlaylist, id))}
            onRemove={(index) => (demoPlaylist = removePlaylistEntryAt(index))}
            onReorder={(from, to) => (demoPlaylist = reorderPlaylistEntries(demoPlaylist, from, to))}
          />
        </section>

        <section id="sg-refinement" class="sg-card" aria-labelledby="sg-refinement-title">
          <div class="sg-section-head">
            <div>
              <span class="sg-kicker">13 · chromatic ink · vr.1 prototype</span>
              <h2 id="sg-refinement-title">Visual Refinement (Before &amp; After)</h2>
            </div>
          </div>
          <p class="sg-contract-note">
            Styleguide-only visual refinement prototype for human approval before modifying
            production Practice Lab. Preserves layout geometry, control order, and all existing
            semantic tokens while eliminating box-in-box nesting.
          </p>

          <!-- 1. Navigation Tabs with Golden Wavy SVG Underline -->
          <h3 class="sg-subhead">Navigation · Scale, Chord &amp; Song (golden wavy underline)</h3>
          <div class="vr-compare-grid">
            <div class="vr-pane">
              <span class="vr-badge">Before · filled pill</span>
              <div class="vr-nav-before" role="tablist" aria-label="Before navigation tabs">
                <button type="button" class="vr-tab-before" role="tab" aria-selected="false">Scale</button>
                <button type="button" class="vr-tab-before" role="tab" aria-selected="false">Chord</button>
                <button type="button" class="vr-tab-before is-active" role="tab" aria-selected="true">Song</button>
              </div>
            </div>
            <div class="vr-pane">
              <span class="vr-badge is-after">After · wavy golden underline</span>
              <div class="vr-nav-after" role="tablist" aria-label="Refined navigation tabs">
                {#each [{ id: "scale", label: "Scale" }, { id: "chord", label: "Chord" }, { id: "song", label: "Song" }] as item (item.id)}
                  {@const active = vrNavTab === item.id}
                  <button
                    type="button"
                    class="vr-tab-wave"
                    class:is-active={active}
                    role="tab"
                    aria-selected={active}
                    onclick={() => (vrNavTab = item.id as "scale" | "chord" | "song")}
                  >
                    <span class="vr-tab-label">{item.label}</span>
                    <svg
                      class="vr-tab-svg"
                      viewBox="0 0 64 14"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M2 6 C12 -2 22 -2 32 6 S52 14 62 6"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2"
                        stroke-linecap="round"
                      />
                    </svg>
                  </button>
                {/each}
              </div>
            </div>
          </div>

          <!-- 2. Toolbar Refinement -->
          <h3 class="sg-subhead">Toolbar · transparent structural container &amp; subtle separators</h3>
          <div class="vr-compare-stack">
            <div class="vr-pane">
              <span class="vr-badge">Before · nested bordered boxes</span>
              <div class="vr-toolbar-before">
                <div class="vr-group-before">
                  <span class="vr-meta">View</span>
                  <span class="vr-pill-before is-selected">TAB</span>
                  <span class="vr-pill-before">Staff</span>
                </div>
                <div class="vr-group-before">
                  <span class="vr-meta">Root</span>
                  <span class="vr-pill-before">C</span>
                  <span class="vr-pill-before is-selected">G</span>
                </div>
                <div class="vr-group-before">
                  <span class="vr-pill-before">Tuner</span>
                  <span class="vr-pill-before">Settings</span>
                </div>
              </div>
            </div>
            <div class="vr-pane">
              <span class="vr-badge is-after">After · open workspace with hairline dividers</span>
              <div class="vr-toolbar-after">
                <div class="vr-group-after">
                  <span class="vr-meta">View</span>
                  <button type="button" class="vr-ghost-btn is-selected">TAB</button>
                  <button type="button" class="vr-ghost-btn">Staff</button>
                </div>
                <span class="vr-vdiv" aria-hidden="true"></span>
                <div class="vr-group-after">
                  <span class="vr-meta">Root</span>
                  <button type="button" class="vr-ghost-btn">C</button>
                  <button type="button" class="vr-ghost-btn is-selected">G</button>
                </div>
                <span class="vr-vdiv" aria-hidden="true"></span>
                <div class="vr-group-after vr-group-right">
                  <button type="button" class="vr-ghost-btn">Tuner</button>
                  <button type="button" class="vr-ghost-btn">Settings</button>
                </div>
              </div>
            </div>
          </div>

          <!-- 3. Playlist Single-Row Refinement -->
          <h3 class="sg-subhead">Playlist · single-row Now, Up Next &amp; Clear</h3>
          <div class="vr-compare-stack">
            <div class="vr-pane">
              <span class="vr-badge">Before · triple-nested card + solid red Clear</span>
              <div class="vr-pl-before">
                <button type="button" class="vr-pl-open-before">Playlist</button>
                <div class="vr-pl-now-before">
                  <span class="vr-dot-green" aria-hidden="true"></span>
                  <span class="vr-kicker-green">NOW</span>
                  <span class="vr-vdiv" aria-hidden="true"></span>
                  <span class="vr-type-song">Song</span>
                  <strong class="vr-pl-title">Common Ground</strong>
                </div>
                <div class="vr-pl-next-before">
                  <span class="vr-meta">UP NEXT</span>
                  <span class="vr-pl-chip-before">C Major Scale</span>
                  <span class="vr-pl-chip-before">G7 Arpeggio</span>
                  <button type="button" class="vr-pl-clear-before" aria-label="Clear playlist">Clear</button>
                </div>
              </div>
            </div>
            <div class="vr-pane">
              <div class="vr-pane-head">
                <span class="vr-badge is-after">After · continuous surface with hairline separation</span>
                <button
                  type="button"
                  class="vr-ghost-btn"
                  onclick={() => (vrPlaylistEmpty = !vrPlaylistEmpty)}
                >
                  {vrPlaylistEmpty ? "Show populated" : "Preview empty"}
                </button>
              </div>
              <div class="vr-pl-after">
                <button type="button" class="vr-pl-open-after">Playlist</button>
                <div class="vr-pl-now-after">
                  {#if vrPlaylistEmpty}
                    <span class="vr-meta">NOW · Empty</span>
                  {:else}
                    <span class="vr-dot-green" aria-hidden="true"></span>
                    <span class="vr-kicker-green">NOW</span>
                    <span class="vr-vdiv" aria-hidden="true"></span>
                    <span class="vr-type-song">Song</span>
                    <strong class="vr-pl-title">Common Ground</strong>
                  {/if}
                </div>
                <span class="vr-vdiv" aria-hidden="true"></span>
                <div class="vr-pl-next-after">
                  <span class="vr-meta">UP NEXT</span>
                  {#if vrPlaylistEmpty}
                    <span class="vr-meta">No upcoming exercises</span>
                  {:else}
                    <button type="button" class="vr-pl-chip-after">C Major Scale</button>
                    <button type="button" class="vr-pl-chip-after">G7 Arpeggio</button>
                  {/if}
                  <button
                    type="button"
                    class="vr-pl-clear-after"
                    aria-label="Clear playlist"
                    disabled={vrPlaylistEmpty}
                  >
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M3 6h18" />
                      <path d="M8 6V4h8v2" />
                      <path d="M19 6l-1 14H6L5 6" />
                    </svg>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- 4. Stage Header Refinement -->
          <h3 class="sg-subhead">Stage header · typographic hierarchy over nested frames</h3>
          <div class="vr-compare-grid">
            <div class="vr-pane">
              <span class="vr-badge">Before · boxed header card</span>
              <div class="vr-stage-head-before">
                <div>
                  <div class="vr-meta">Song · 90 BPM · 4/4</div>
                  <div class="vr-stage-title">Common Ground</div>
                </div>
                <span class="vr-pill-before">Position 1</span>
              </div>
            </div>
            <div class="vr-pane">
              <span class="vr-badge is-after">After · bottom rule &amp; clean hierarchy</span>
              <div class="vr-stage-head-after">
                <div>
                  <div class="vr-meta">Song · 90 BPM · 4/4</div>
                  <div class="vr-stage-title">Common Ground</div>
                </div>
                <span class="vr-meta">Position 1</span>
              </div>
            </div>
          </div>

          <!-- 5. Playback Transport Refinement -->
          <h3 class="sg-subhead">Playback transport · purposeful gold &amp; green semantics</h3>
          <div class="vr-compare-stack">
            <div class="vr-pane">
              <span class="vr-badge">Before · heavy floating card &amp; shadow</span>
              <div class="vr-transport-before">
                <button type="button" class="vr-play-btn" aria-label="Play">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
                    <path d="m8 5 11 7-11 7z" />
                  </svg>
                </button>
                <span class="vr-mono-val">100%</span>
                <span class="vr-pill-before">Loop</span>
                <span class="vr-pill-before">Metronome</span>
                <span class="vr-pill-before">Mic</span>
              </div>
            </div>
            <div class="vr-pane">
              <span class="vr-badge is-after">After · hairline strip, gold primary, green active states</span>
              <div class="vr-transport-after">
                <button
                  type="button"
                  class="vr-play-btn"
                  aria-label={vrPlaying ? "Pause" : "Play"}
                  onclick={() => (vrPlaying = !vrPlaying)}
                >
                  {#if vrPlaying}
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
                      <path d="M8 5v14M16 5v14" />
                    </svg>
                  {:else}
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
                      <path d="m8 5 11 7-11 7z" />
                    </svg>
                  {/if}
                </button>
                <div class="vr-tempo-wrap">
                  <span class="vr-meta">SPEED</span>
                  <input
                    class="vr-tempo-input"
                    type="range"
                    min="25"
                    max="150"
                    bind:value={vrTempo}
                    aria-label="Playback speed"
                  />
                  <span class="vr-mono-val">{vrTempo}%</span>
                </div>
                <span class="vr-vdiv" aria-hidden="true"></span>
                <div class="vr-transport-toggles">
                  <button
                    type="button"
                    class="vr-toggle-btn"
                    class:is-on={vrLoop}
                    aria-label="Loop"
                    title="Loop"
                    aria-pressed={vrLoop}
                    onclick={() => (vrLoop = !vrLoop)}
                  >
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M4 8h12a4 4 0 0 1 0 8H8" />
                      <path d="m8 4-4 4 4 4M16 20l4-4-4-4" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    class="vr-toggle-btn"
                    class:is-on={vrMetronome}
                    aria-label="Metronome"
                    title="Metronome"
                    aria-pressed={vrMetronome}
                    onclick={() => (vrMetronome = !vrMetronome)}
                  >
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M9 4h6l4 16H5z" />
                      <path d="m12 16 2-8" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    class="vr-toggle-btn"
                    class:is-on={vrMic}
                    aria-label="Mic"
                    title="Mic"
                    aria-pressed={vrMic}
                    onclick={() => (vrMic = !vrMic)}
                  >
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <rect x="9" y="3" width="6" height="11" rx="3" />
                      <path d="M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6" />
                    </svg>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  </div>
</main>

<style>
  .mic-demo { padding-block: 16px; }
  .mic-examples {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
    margin-block: 16px 24px;
    font-size: var(--text-caption);
    color: var(--text-muted);
  }
  .mic-examples > div { display: grid; justify-items: center; gap: 4px; }
  @media (min-width: 1240px) {
    .mic-examples { grid-template-columns: repeat(9, 1fr); }
  }
  .styleguide,
  .styleguide :global(.sg-theme-light) {
    --control-danger-text: var(--text-danger);
    --control-primary: var(--color-control-primary);
    --control-boundary: var(--border-control);
  }

  .styleguide {
    min-height: 100vh;
    padding: clamp(16px, 4vw, 40px);
    padding-bottom: 64px;
    background: var(--bg-canvas);
    color: var(--text-primary);
    font-family: var(--font-body);
  }

  .sg-shell {
    display: grid;
    gap: 18px;
    width: min(100%, 1320px);
    margin: 0 auto;
  }

  .sg-header {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 16px;
    padding-bottom: 4px;
  }

  .sg-kicker {
    display: block;
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 10px;
    letter-spacing: 0.16em;
    text-transform: uppercase;
  }

  .sg-header h1 {
    margin: 4px 0 0;
    font-family: var(--font-display);
    font-size: clamp(26px, 4vw, 38px);
    line-height: 1;
    letter-spacing: -0.03em;
  }

  .sg-lead {
    margin: 10px 0 0;
    max-width: 70ch;
    color: var(--text-muted);
    font-size: 13px;
    line-height: 1.55;
  }

  .sg-lead code {
    padding: 1px 5px;
    border: 1px solid var(--border-subtle);
    border-radius: 5px;
    background: var(--bg-surface);
    color: var(--color-primary);
    font-size: 11px;
  }

  .sg-back {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 8px 14px;
    border: 1px solid var(--border-subtle);
    border-radius: 10px;
    background: var(--bg-surface);
    color: var(--text-primary);
    font-size: 12px;
    font-weight: 600;
    text-decoration: none;
    transition:
      border-color 140ms ease,
      background-color 140ms ease;
  }

  .sg-back:hover {
    border-color: var(--color-primary);
    background: var(--bg-elevated);
  }

  .sg-back:focus-visible {
    outline: 2px solid var(--color-primary);
    outline-offset: 2px;
  }

  /* Layout: sticky TOC + scrollable specimen column */
  .sg-layout {
    display: grid;
    grid-template-columns: 210px minmax(0, 1fr);
    align-items: start;
    gap: 22px;
  }

  .sg-sidebar {
    position: sticky;
    top: 16px;
    align-self: start;
  }

  .sg-toc {
    display: grid;
    gap: 2px;
    padding: 12px;
    border: 1px solid var(--border-subtle);
    border-radius: 14px;
    background: var(--bg-surface);
  }

  .sg-toc .sg-kicker {
    margin: 2px 6px 8px;
    font-size: 9px;
  }

  .sg-toc-link {
    display: flex;
    align-items: baseline;
    gap: 10px;
    padding: 7px 8px;
    border-radius: 8px;
    color: var(--text-muted);
    text-decoration: none;
    transition:
      color 140ms ease,
      background-color 140ms ease;
  }

  .sg-toc-link:hover {
    background: var(--bg-elevated);
    color: var(--text-primary);
  }

  .sg-toc-link:focus-visible {
    outline: 2px solid var(--color-primary);
    outline-offset: 1px;
  }

  .sg-toc-link.active {
    background: color-mix(in srgb, var(--color-primary) 14%, transparent);
    color: var(--text-primary);
  }

  .sg-toc-num {
    color: var(--color-primary);
    font-family: var(--font-mono);
    font-size: 9px;
    font-weight: 700;
    letter-spacing: 0.08em;
  }

  .sg-toc-label {
    font-family: var(--font-mono);
    font-size: 10px;
    letter-spacing: 0.02em;
  }

  .sg-main {
    display: grid;
    gap: 18px;
    min-width: 0;
  }

  /* Sticky global preview toolbar */
  .sg-toolbar {
    position: sticky;
    top: 12px;
    z-index: 20;
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 12px 22px;
    padding: 10px 14px;
    border: 1px solid var(--border-subtle);
    border-radius: 14px;
    background: color-mix(in srgb, var(--bg-surface) 92%, transparent);
    box-shadow: 0 10px 26px
      color-mix(in srgb, var(--bg-canvas) 70%, transparent);
    backdrop-filter: blur(10px);
  }

  .sg-toolbar-group {
    display: grid;
    gap: 5px;
  }

  .sg-toolbar-label {
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 8px;
    font-weight: 600;
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }

  .sg-seg {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 3px;
    padding: 3px;
    border: 1px solid var(--border-subtle);
    border-radius: 9px;
    background: var(--bg-canvas);
  }

  .sg-seg-btn {
    padding: 5px 9px;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 9px;
    font-weight: 600;
    letter-spacing: 0.02em;
    cursor: pointer;
    transition:
      color 140ms ease,
      background-color 140ms ease;
  }

  .sg-seg-btn:hover {
    color: var(--text-primary);
  }

  .sg-seg-btn:focus-visible {
    outline: 2px solid var(--color-primary);
    outline-offset: 1px;
  }

  .sg-seg-btn.active {
    background: var(--color-primary);
    color: var(--bg-canvas);
  }

  .sg-seg-key {
    min-width: 26px;
    text-align: center;
  }

  .sg-display-switch {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    padding: 10px 12px;
    border: 1px dashed var(--border-subtle);
    border-radius: 12px;
    background: var(--bg-canvas);
  }

  .sg-surface-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
    gap: 8px;
    margin-top: 10px;
  }

  .sg-surface-sample {
    display: grid;
    gap: 5px;
    min-width: 0;
    padding: 9px;
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    background: var(--bg-canvas);
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 10px;
  }

  .sg-surface-sample strong {
    color: var(--text-primary);
    font-family: var(--font-body);
    font-size: 12px;
  }

  .sg-surface-chip {
    display: block;
    height: 34px;
    border: 1px solid var(--border-subtle);
    border-radius: 6px;
  }

  .sg-surface-sample.canvas .sg-surface-chip { background: var(--bg-canvas); }
  .sg-surface-sample.stage .sg-surface-chip { background: var(--bg-stage); }
  .sg-surface-sample.panel .sg-surface-chip { background: var(--bg-surface); }
  .sg-surface-sample.interactive .sg-surface-chip { background: var(--bg-interactive); }
  .sg-surface-sample.elevated .sg-surface-chip { background: var(--bg-elevated); }
  .sg-surface-sample.border .sg-surface-chip { background: var(--border-subtle); }

  .sg-swatch-row {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }

  .sg-swatch-card {
    display: inline-flex;
    align-items: center;
    gap: 9px;
    padding: 8px 12px;
    border: 1px solid var(--border-subtle);
    border-radius: 10px;
    background: var(--bg-canvas);
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 9px;
    letter-spacing: 0.04em;
  }

  .sg-swatch {
    width: 14px;
    height: 14px;
    border-radius: 4px;
    background: var(--color-neutral);
  }

  .sg-swatch.triad {
    background: var(--fret-layer-triad);
  }

  .sg-swatch.pentatonic {
    background: var(--fret-layer-pentatonic);
  }

  .sg-swatch.scale {
    background: var(--fret-layer-scale);
  }

  .sg-swatch.dual {
    border-radius: 50%;
    background: var(--fret-progression-tonic);
    box-shadow:
      0 0 0 2px var(--fret-progression-tonic),
      0 0 0 4px var(--fret-progression-secondary);
  }

  .sg-subhead-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin: 22px 0 10px;
  }

  .sg-subhead-row .sg-subhead {
    margin: 0;
  }

  .sg-concert-control {
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }

  .sg-control-label {
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 9px;
    font-weight: 600;
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }

  .sg-card {
    min-width: 0;
    padding: 18px;
    border: 1px solid var(--border-subtle);
    border-radius: 16px;
    background: var(--bg-surface);
    scroll-margin-top: 96px;
  }

  .sg-section-head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px 18px;
    margin-bottom: 16px;
  }

  .sg-section-head h2 {
    margin: 3px 0 0;
    font-family: var(--font-display);
    font-size: 17px;
    letter-spacing: -0.01em;
  }

  .sg-note {
    margin: 0;
    max-width: 58ch;
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 10px;
    line-height: 1.6;
    text-align: right;
  }

  .sg-stage {
    padding: 12px;
    border: 1px dashed var(--border-subtle);
    border-radius: 14px;
    background: var(--bg-canvas);
  }

  .sg-variant {
    display: grid;
    gap: 8px;
  }

  .sg-row.sg-loop-grid {
    align-items: start;
    gap: 18px 24px;
  }

  .sg-loop-grid .sg-variant {
    justify-items: center;
    max-width: 150px;
    text-align: center;
  }

  .sg-label,
  .sg-mono,
  .sg-feel {
    font-family: var(--font-mono);
  }

  .sg-label {
    color: var(--text-muted);
    font-size: 9px;
    font-weight: 600;
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }

  .sg-mono {
    color: var(--text-muted);
    font-size: 10px;
  }

  .sg-feel {
    color: var(--color-secondary);
    font-size: 9px;
    letter-spacing: 0.08em;
  }

  .sg-divider {
    height: 1px;
    margin: 18px 0;
    background: var(--border-subtle);
  }

  .sg-stack {
    display: grid;
    gap: 14px;
  }

  .sg-legend-block {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px 20px;
    padding: 10px 12px;
    border: 1px solid var(--border-subtle);
    border-radius: 10px;
    background: var(--bg-canvas);
  }

  .sg-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
  }

  .sg-matrix {
    display: grid;
    gap: 10px;
  }

  .sg-matrix-row {
    display: grid;
    grid-template-columns: minmax(120px, 160px) minmax(0, 1fr);
    align-items: center;
    gap: 8px 14px;
  }

  .sg-contract-note {
    margin: 2px 0 0;
    max-width: 86ch;
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: 1.55;
  }

  .sg-contract-note code {
    color: var(--text-primary);
  }

  .sg-ref-cluster {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px 16px;
    padding: 12px;
    border: 1px dashed var(--border-subtle);
    border-radius: 12px;
    background: var(--bg-canvas);
  }

  .sg-ref-speed {
    display: grid;
    gap: 8px;
    flex: 1 1 210px;
    min-width: 0;
    max-width: 300px;
  }

  .sg-ref-track {
    position: relative;
    display: block;
    width: 100%;
    height: 3px;
    border-radius: var(--radius-full);
    background: var(--bg-elevated);
  }

  .sg-ref-track > span {
    position: absolute;
    inset-block: 0;
    left: 0;
    width: 58%;
    border-radius: inherit;
    background: var(--color-secondary);
  }

  .sg-ref-track > span::after {
    content: "";
    position: absolute;
    top: 50%;
    right: -4px;
    width: 10px;
    height: 10px;
    border: 2px solid var(--bg-canvas);
    border-radius: 50%;
    background: var(--color-secondary);
    transform: translateY(-50%);
  }

  .sg-ref-presets {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }

  .sg-ref-preset {
    padding: 3px 6px;
    border-radius: 6px;
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 10px;
    font-weight: 600;
    line-height: 1.3;
  }

  .sg-ref-preset.selected {
    background: color-mix(in srgb, var(--color-secondary) 14%, transparent);
    color: var(--color-secondary);
  }

  .sg-ref-indicator {
    flex: none;
    width: 94px;
    height: 34px;
  }

  .sg-ref-separator {
    flex: none;
    width: 1px;
    height: 28px;
    background: var(--border-subtle);
  }

  .sg-ref-loop {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 10px;
    border: 1px solid var(--border-subtle);
    border-radius: 10px;
    background: var(--bg-interactive);
    color: var(--text-primary);
    font-size: 12px;
    font-weight: 600;
    line-height: 1;
  }

  .sg-ref-loop :global(svg) {
    width: 18px;
    height: 18px;
  }

  @media (max-width: 640px) {
    .sg-matrix-row {
      grid-template-columns: 1fr;
    }
  }

  .sg-live-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(214px, 1fr));
    gap: 14px;
  }

  .sg-tuner-narrow {
    width: min(100%, 340px);
  }

  .sg-slider-row {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 12px;
    border: 1px solid var(--border-subtle);
    border-radius: 10px;
    background: var(--bg-surface);
  }

  .sg-slider-label {
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 9px;
    font-weight: 600;
    letter-spacing: 0.12em;
    text-transform: uppercase;
  }

  .sg-slider {
    flex: 1;
    min-width: 0;
    accent-color: var(--color-primary);
  }

  .sg-preview-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
    gap: 14px;
  }

  .sg-caged-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 176px), 1fr));
    gap: 12px;
  }

  .sg-triad-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .sg-sample {
    display: grid;
    gap: 8px;
    min-width: 0;
    padding: 12px;
    border: 1px solid var(--border-subtle);
    border-radius: 12px;
    background: var(--bg-canvas);
  }

  .sg-sample-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px;
  }

  .sg-sample-head h4 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 13px;
    font-weight: 600;
  }

  .sg-subhead {
    margin: 22px 0 10px;
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 9px;
    font-weight: 600;
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }

  .sg-subhead:first-of-type {
    margin-top: 0;
  }

  .sg-top-gap {
    margin-top: 14px;
  }

  .sg-readout {
    margin: 12px 0 0;
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 11px;
  }

  .sg-foundation-narrow {
    display: grid;
    gap: 12px;
    max-width: 560px;
  }

  .sg-dock-stage {
    display: grid;
    place-items: center;
    padding: 32px 16px;
    border: 1px dashed var(--border-subtle);
    border-radius: 14px;
    background: var(--bg-canvas);
  }

  .sg-locale-switch {
    display: inline-flex;
    gap: 4px;
    padding: 3px;
    border: 1px solid var(--border-subtle);
    border-radius: 9px;
    background: var(--bg-canvas);
  }

  .locale-pill {
    padding: 6px 11px;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 10px;
    font-weight: 600;
    cursor: pointer;
  }

  .locale-pill:hover {
    color: var(--text-primary);
  }

  .locale-pill:focus-visible {
    outline: 2px solid var(--color-primary);
    outline-offset: 2px;
  }

  .locale-pill.active {
    background: var(--color-primary);
    color: var(--bg-canvas);
  }

  .sg-highway-quad {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr));
    gap: 14px;
  }

  .sg-highway-techniques {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 190px), 1fr));
    gap: 16px;
  }

  .sg-technique-demo {
    display: grid;
    grid-template-columns: minmax(min(100%, 220px), 280px) minmax(0, 1fr);
    gap: 16px;
    margin-top: 12px;
  }

  .sg-technique-preview {
    align-content: start;
  }

  .sg-technique-state-panel {
    display: grid;
    align-content: start;
    gap: 12px;
    padding: 12px;
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-lg);
    background: var(--bg-canvas);
  }

  .sg-technique-state-panel .sg-readout {
    margin: 0;
  }

  @media (max-width: 640px) {
    .sg-technique-demo {
      grid-template-columns: 1fr;
    }
  }

  .sg-highway-duo {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr));
    gap: 14px;
  }

  .sg-highway-toggles {
    grid-column: 1 / -1;
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }

  .sg-highway-sandbox {
    --mock-space: var(--space-2);
    --mock-control-height: 38px;
    /* Keep the last example anchored even when switching from a shorter view. */
    scroll-margin-top: 112px;
    min-height: min(100dvh, 720px);
    align-content: start;
    min-width: 0;
    display: grid;
    gap: var(--space-3);
  }

  .sg-highway-sample {
    display: grid;
    gap: var(--space-2);
    min-width: 0;
    padding: var(--space-3);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-lg);
    background: var(--bg-canvas);
  }

  .sg-highway-sandbox .sg-highway-sample {
    gap: var(--mock-space);
    background: var(--bg-surface);
  }

  .sg-practice-preview {
    min-width: 0;
  }

  .sg-pill-controls {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 10rem), 1fr));
    gap: var(--space-3);
  }

  .sg-practice-viewport {
    height: 390px;
    contain: inline-size;
  }

  .sg-deep-dark-links,
  .sg-mock-header {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2) var(--space-4);
  }

  .sg-deep-dark-links a {
    color: var(--text-primary);
    text-underline-offset: 0.2em;
  }

  .sg-deep-dark-links a:focus-visible {
    outline: 2px solid var(--control-primary);
    outline-offset: 2px;
  }

  .sg-mock-header {
    align-items: center;
  }

  .sg-grid-toggle {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 28px;
  }

  [id^="sg-deep-dark"] {
    scroll-margin-top: 6rem;
  }

  .sg-grid-key {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem 1rem;
    padding: 0.5rem;
    list-style: none;
    background: var(--highway-surface);
    color: var(--highway-string-plain);
  }

  .sg-grid-key li {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .sg-grid-key i {
    display: block;
    width: 1.5rem;
    height: 1px;
  }

  .sg-grid-key li:nth-child(2) i {
    height: 2px;
  }

  .sg-mock-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--mock-space);
  }

  .sg-mock-header h4 {
    margin: 0;
    font: 600 var(--text-body)/1.25 var(--font-display);
  }

  .sg-mock-meter {
    color: var(--text-muted);
    font: var(--text-caption)/1.25 var(--font-mono);
  }

  .sg-mock-toolbar label {
    display: flex;
    align-items: center;
    gap: var(--mock-space);
    min-width: 0;
    color: var(--text-muted);
    font: 500 var(--text-label)/1.25 var(--font-body);
  }

  .sg-highway-settings select,
  .sg-mock-toolbar select {
    min-width: 0;
    min-height: var(--mock-control-height);
    padding-inline: var(--space-2);
    border: 1px solid var(--control-boundary);
    border-radius: var(--radius-md);
    background: var(--bg-elevated);
    color: var(--text-primary);
    font: inherit;
  }

  .sg-highway-settings select:focus-visible,
  .sg-mock-toolbar select:focus-visible,
  .sg-highway-controls input:focus-visible {
    outline: 2px solid var(--color-primary);
    outline-offset: 2px;
  }

  .sg-highway-sandbox .sg-highway-stage {
    background: var(--bg-stage);
    width: min(100%, 814px, max(320px, calc((100dvh - 112px) * 814 / 440)));
    aspect-ratio:814/440;
    position:relative;
    overflow:hidden;
    margin-inline:auto;
  }

  @media (max-height: 680px), (max-width: 1090px) {
    .sg-toolbar {
      position: static;
    }

    .sg-highway-sandbox {
      scroll-margin-top: 4px;
    }
  }

  @media (max-width: 740px) {
    .sg-mock-toolbar label > span {
      position: absolute;
      clip-path: inset(50%);
    }

    .sg-mock-toolbar label {
      flex: 1 1 108px;
    }

    .sg-mock-toolbar select {
      width: 100%;
    }
  }

  @media (max-width: 420px) {
    .sg-mock-toolbar .sg-mock-song {
      flex-basis: 100%;
    }
  }

  @media (max-height: 540px) {
    .sg-highway-sandbox {
      --mock-space: var(--space-1);
    }

    .sg-highway-sandbox .sg-highway-sample {
      padding: var(--space-1);
    }
  }

  .sg-design {
    position:absolute;
    inset:0 auto auto 0;
    transform-origin:top left;
    display:grid;
    grid-template-rows:200px 240px;
    width:814px;
    height:440px;
    --neck-limit:240px;
  }
  .sg-score,.sg-instrument { min-width:0; overflow:hidden; }
  .sg-highway-stage[data-view="standard"] .sg-score { grid-row:2; }
  .sg-highway-stage[data-view="standard"] .sg-instrument { display:none; }
  .sg-highway-stage[data-view="tab"] .sg-instrument {overflow:visible;}
  .sg-highway-stage.is-stacked {
    aspect-ratio:auto;
    overflow:hidden;
  }
  .sg-highway-stage.is-stacked .sg-design {
    position:static;
    transform:none;
    width:100%;
    height:auto;
    grid-template-rows:auto 240px;
  }
  .sg-highway-stage.is-stacked[data-view="standard"] .sg-design {
    grid-template-rows:0 auto;
  }
  .sg-gesture-list {display:grid;gap:var(--space-1);}
  .sg-gesture-list button {display:flex;align-items:center;gap:var(--space-3);padding:var(--space-2);text-align:left;color:var(--text-primary);background:var(--bg-elevated);border:1px solid var(--border-subtle);border-radius:var(--radius-md);cursor:pointer;}
  .sg-gesture-list button:hover {border-color:var(--ui-accent);}
  .sg-readout a {color:var(--ui-accent);}
  .sg-instrument :global(.highway-canvas) {border:0; border-radius:var(--radius-md);}
  .sg-highway-sandbox :is(summary,input,select,button):focus-visible {box-shadow:var(--focus-ring);}
  .sg-highway-sandbox input {accent-color:var(--ui-accent);}
  .sg-highway-sandbox .sg-highway-controls label {font:500 var(--text-label)/1.4 var(--font-body);}
  .sg-highway-sandbox :is(input,select,button):disabled {color:var(--text-muted);cursor:not-allowed;}
  .sg-highway-sandbox summary:focus-visible {border-radius:var(--radius-sm);}
  .sg-highway-sandbox label:has(input:checked) {color:var(--feedback-active);}

  .sg-highway-controls {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
    align-items: end;
    gap: var(--space-3);
    padding: var(--space-3);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-lg);
    background: var(--bg-canvas);
  }

  .sg-highway-settings > summary {
    width: fit-content;
    padding: 8px 0;
    cursor: pointer;
  }

  .sg-highway-settings > summary:focus-visible {
    outline: 2px solid var(--color-primary);
    outline-offset: 2px;
  }

  .sg-control {
    display: grid;
    gap: 7px;
  }

  .sg-control-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 10px;
  }

  .sg-control input[type="range"] {
    width: 100%;
    accent-color: var(--color-primary);
    cursor: pointer;
  }

  .sg-note-left {
    text-align: left;
  }

  .sg-ref-preview {
    display: grid;
    gap: var(--space-2);
    padding: var(--space-3) var(--space-4);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-lg);
    background: var(--bg-surface);
  }

  .sg-ref-chips {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  .sg-ref-chip {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    padding: 4px 10px;
    border-radius: var(--radius-full);
    border: 1px solid var(--border-subtle);
    background: var(--bg-elevated);
    font-size: var(--text-caption);
  }

  .sg-ref-chip.deg-1 { border-color: var(--fret-degree-1); color: var(--fret-degree-1); }
  .sg-ref-chip.deg-2 { border-color: var(--fret-degree-2); color: var(--fret-degree-2); }
  .sg-ref-chip.deg-3 { border-color: var(--fret-degree-3); color: var(--fret-degree-3); }
  .sg-ref-chip.deg-4 { border-color: var(--fret-degree-4); color: var(--fret-degree-4); }
  .sg-ref-chip.deg-5 { border-color: var(--fret-degree-5); color: var(--fret-degree-5); }
  .sg-ref-chip.deg-6 { border-color: var(--fret-degree-6); color: var(--fret-degree-6); }
  .sg-ref-chip.deg-7 { border-color: var(--fret-degree-7); color: var(--fret-degree-7); }

  .sg-foundation-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
    gap: var(--space-3);
  }

  .sg-type-scale,
  .sg-degrees { display:flex; flex-wrap:wrap; gap:var(--space-3); padding-block:var(--space-2) var(--space-4); }
  .sg-degrees span {
    background:var(--face);
    box-shadow:0 var(--relief) var(--edge);
    border-radius:var(--radius-full);
    padding:var(--space-2) var(--space-5);
    color:var(--highway-pill-ink);
    -webkit-text-stroke:2px var(--highway-pill-outline);
    paint-order:stroke fill;
    font:700 var(--text-body)/1 var(--font-mono);
  }
  .sg-degrees .sg-slab-token {border-radius:var(--radius-md);}
  .sg-token-bars {
    display: grid;
    gap: var(--space-2);
  }

  .sg-type-row {
    color: var(--text-primary);
  }

  .sg-space-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
  }

  .sg-space-row i {
    display: block;
    height: 8px;
    border-radius: var(--radius-sm);
    background: var(--color-primary);
  }

  .sg-semantic-roles {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin-top: var(--space-2);
  }

  .sg-role-pill {
    padding: 3px 8px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--border-subtle);
    font-family: var(--font-mono);
    font-size: var(--text-caption);
  }

  .sg-role-pill.interface { border-color: var(--ui-accent); color: var(--ui-accent); }
  .sg-role-pill.musical { border-color: var(--fret-degree-5); color: var(--fret-degree-5); }
  .sg-role-pill.hit { border-color: var(--feedback-hit); color: var(--feedback-hit); }
  .sg-role-pill.miss { border-color: var(--feedback-miss); color: var(--feedback-miss); }

  .sg-landscape-budget {
    display: grid;
    gap: 4px;
    padding: var(--space-3);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-lg);
    background: var(--bg-surface);
  }

  .sg-budget-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 4px 10px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--border-subtle);
    background: var(--bg-elevated);
    font-size: var(--text-caption);
  }

  .sg-budget-row.highway {
    min-height: 54px;
    border-color: var(--color-primary);
    color: var(--color-primary);
  }

  .sg-play-first {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    padding: var(--space-4);
    border: 1px solid var(--color-primary);
    border-radius: var(--radius-lg);
    background: var(--bg-surface);
  }

  .sg-play-first h4 {
    margin: 4px 0;
    font-size: var(--text-emphasis);
    color: var(--text-primary);
  }

  @media (max-width: 900px) {
    .sg-layout {
      grid-template-columns: minmax(0, 1fr);
      gap: 14px;
    }

    .sg-sidebar {
      position: static;
    }

    .sg-toc {
      display: flex;
      align-items: center;
      gap: 4px;
      overflow-x: auto;
      padding: 8px;
    }

    .sg-toc .sg-kicker {
      margin: 0 6px;
      white-space: nowrap;
    }

    .sg-toc-link {
      flex: 0 0 auto;
      padding: 6px 8px;
    }

    .sg-toolbar {
      top: 8px;
    }
  }

  @media (max-width: 720px) {
    .sg-note {
      text-align: left;
    }

    .sg-toolbar {
      position: static;
    }

    .sg-triad-grid {
      grid-template-columns: minmax(0, 1fr);
    }

    .sg-card {
      scroll-margin-top: 16px;
    }
  }

  /* Settings modal system preview */
  .sg-settings-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 12px 18px;
    margin-bottom: 14px;
  }

  .sg-settings-toolbar-group {
    display: grid;
    gap: 5px;
  }

  .sg-settings-toolbar .sg-readout {
    margin: 0 0 4px;
  }

  .sg-settings-stage {
    padding: 14px;
    border: 1px dashed var(--border-subtle);
    border-radius: 14px;
    background: var(--bg-canvas);
    overflow: hidden;
  }

  .sg-settings-shell {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    width: 100%;
    max-width: 920px;
    margin-inline: auto;
    overflow: hidden;
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-xl);
    background: var(--bg-surface);
    color: var(--text-primary);
    box-shadow: var(--shadow-elevated);
  }

  .sg-settings-shell.sg-viewport-tablet {
    max-width: 680px;
  }

  .sg-settings-shell.sg-viewport-mobile {
    max-width: 380px;
  }

  .sg-settings-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--space-4);
    min-width: 0;
    padding: var(--space-4) var(--space-5);
    border-bottom: 1px solid var(--border-subtle);
    background: var(--bg-surface);
  }

  .sg-settings-head-text {
    display: grid;
    gap: var(--space-1);
    min-width: 0;
  }

  .sg-settings-head-text strong {
    font-family: var(--font-display);
    font-size: var(--text-emphasis);
    font-weight: 600;
    line-height: 1.25;
  }

  .sg-settings-head-text span {
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: 1.45;
    overflow-wrap: anywhere;
  }

  .sg-settings-close {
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
    cursor: pointer;
  }

  .sg-settings-close:hover {
    border-color: var(--color-primary);
    color: var(--text-primary);
  }

  .sg-settings-close:focus-visible {
    outline: none;
    box-shadow: var(--focus-ring);
  }

  .sg-settings-body {
    display: grid;
    grid-template-columns: 208px minmax(0, 1fr);
    min-height: 0;
    overflow: hidden;
  }

  .sg-settings-sidebar {
    min-width: 0;
    padding: var(--space-4) var(--space-3);
    border-right: 1px solid var(--border-subtle);
    background: color-mix(in srgb, var(--bg-canvas) 42%, var(--bg-surface));
    overflow: hidden;
  }

  .sg-settings-nav-note {
    display: grid;
    gap: 6px;
    margin-top: var(--space-4);
    padding-top: var(--space-4);
    border-top: 1px solid var(--border-subtle);
  }

  .sg-settings-content {
    display: grid;
    align-content: start;
    gap: var(--space-4);
    min-width: 0;
    min-height: 0;
    padding: var(--space-5) var(--space-6);
  }

  .sg-settings-pane {
    display: grid;
    align-content: start;
    gap: var(--space-4);
    min-width: 0;
  }

  .sg-settings-pane[hidden] {
    display: none !important;
  }

  .sg-settings-pane:focus-visible {
    outline: none;
    border-radius: var(--radius-lg);
    box-shadow: var(--focus-ring);
  }

  .sg-settings-status-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: 1.45;
    overflow-wrap: anywhere;
  }

  .sg-settings-status-stack {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
  }

  .sg-settings-action-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
  }

  .sg-settings-checkbox-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-1) var(--space-4);
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }

  .sg-settings-checkbox-grid > legend {
    grid-column: 1 / -1;
    margin: 0 0 var(--space-2);
    padding: 0;
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: var(--text-caption);
  }

  .sg-settings-checkbox-grid :global(.ui-checkbox) {
    width: 100%;
    align-items: flex-start;
  }

  .sg-settings-link {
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

  .sg-settings-link:hover {
    border-color: var(--color-primary);
  }

  .sg-settings-link:focus-visible {
    outline: none;
    box-shadow: var(--focus-ring);
  }

  .sg-settings-link[inert] {
    opacity: 0.45;
    pointer-events: none;
  }

  .sg-settings-notes {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    gap: 12px;
    margin-top: 14px;
  }

  .sg-settings-notes .sg-readout {
    margin: 0;
    line-height: 1.55;
  }

  /* Tablet preview */
  .sg-settings-shell.sg-viewport-tablet .sg-settings-body {
    grid-template-columns: 176px minmax(0, 1fr);
  }

  .sg-settings-shell.sg-viewport-tablet .sg-settings-head {
    padding: var(--space-3) var(--space-4);
  }

  .sg-settings-shell.sg-viewport-tablet .sg-settings-content {
    padding: var(--space-4);
  }

  /* Mobile preview: horizontal tabs + stacked rows */
  .sg-settings-shell.sg-viewport-mobile .sg-settings-head {
    gap: var(--space-3);
    padding: var(--space-3) var(--space-4);
  }

  .sg-settings-shell.sg-viewport-mobile .sg-settings-close {
    width: 44px;
    height: 44px;
    min-width: 44px;
  }

  .sg-settings-shell.sg-viewport-mobile .sg-settings-body {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
  }

  .sg-settings-shell.sg-viewport-mobile .sg-settings-sidebar {
    padding: var(--space-1) var(--space-2);
    border-right: 0;
    border-bottom: 1px solid var(--border-subtle);
    background: var(--bg-surface);
  }

  .sg-settings-shell.sg-viewport-mobile .sg-settings-nav-note {
    display: none;
  }

  .sg-settings-shell.sg-viewport-mobile :global(.ui-settings-tablist) {
    flex-direction: row;
    gap: var(--space-1);
    overflow-x: auto;
    overscroll-behavior-x: contain;
    padding: var(--space-1) var(--space-1) var(--space-2);
    scrollbar-width: thin;
  }

  .sg-settings-shell.sg-viewport-mobile :global(.ui-settings-tab) {
    flex: 0 0 auto;
    width: auto;
    min-height: 44px;
    padding-inline: var(--space-3);
    white-space: nowrap;
  }

  .sg-settings-shell.sg-viewport-mobile :global(.ui-settings-tab-marker) {
    top: auto;
    bottom: 0;
    left: 50%;
    width: 26px;
    height: 3px;
    transform: translate(-50%, 50%);
  }

  .sg-settings-shell.sg-viewport-mobile .sg-settings-content {
    padding: var(--space-4);
  }

  .sg-settings-shell.sg-viewport-mobile :global(.ui-settings-row) {
    grid-template-columns: minmax(0, 1fr);
    align-items: stretch;
    gap: var(--space-2);
    padding-block: var(--space-3);
  }

  .sg-settings-shell.sg-viewport-mobile :global(.ui-settings-row-control) {
    justify-content: flex-start;
  }

  .sg-settings-shell.sg-viewport-mobile :global(.ui-select),
  .sg-settings-shell.sg-viewport-mobile :global(.ui-field),
  .sg-settings-shell.sg-viewport-mobile :global(.ui-slider) {
    width: 100%;
  }

  .sg-settings-shell.sg-viewport-mobile :global(.ui-select-control),
  .sg-settings-shell.sg-viewport-mobile :global(.ui-field-input),
  .sg-settings-shell.sg-viewport-mobile .sg-settings-link {
    min-height: 44px;
  }

  .sg-settings-shell.sg-viewport-mobile .sg-settings-checkbox-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  @media (max-width: 720px) {
    .sg-settings-stage {
      padding: 8px;
    }

    .sg-settings-toolbar .sg-readout {
      width: 100%;
    }

    .sg-settings-shell,
    .sg-settings-shell.sg-viewport-tablet,
    .sg-settings-shell.sg-viewport-mobile {
      max-width: 100%;
    }

    .sg-settings-shell .sg-settings-head {
      gap: var(--space-3);
      padding: var(--space-3) var(--space-4);
    }

    .sg-settings-shell .sg-settings-close {
      width: 44px;
      height: 44px;
      min-width: 44px;
    }

    .sg-settings-shell .sg-settings-body {
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: auto minmax(0, 1fr);
    }

    .sg-settings-shell .sg-settings-sidebar {
      padding: var(--space-1) var(--space-2);
      border-right: 0;
      border-bottom: 1px solid var(--border-subtle);
      background: var(--bg-surface);
    }

    .sg-settings-shell .sg-settings-nav-note {
      display: none;
    }

    .sg-settings-shell :global(.ui-settings-tablist) {
      flex-direction: row;
      overflow-x: auto;
      overscroll-behavior-x: contain;
      padding: var(--space-1) var(--space-1) var(--space-2);
      scrollbar-width: thin;
    }

    .sg-settings-shell :global(.ui-settings-tab) {
      flex: 0 0 auto;
      width: auto;
      min-height: 44px;
      padding-inline: var(--space-3);
      white-space: nowrap;
    }

    .sg-settings-shell :global(.ui-settings-tab-marker) {
      top: auto;
      bottom: 0;
      left: 50%;
      width: 26px;
      height: 3px;
      transform: translate(-50%, 50%);
    }

    .sg-settings-shell .sg-settings-content {
      padding: var(--space-4);
    }

    .sg-settings-shell :global(.ui-settings-row) {
      grid-template-columns: minmax(0, 1fr);
      align-items: stretch;
      gap: var(--space-2);
      padding-block: var(--space-3);
    }

    .sg-settings-shell :global(.ui-settings-row-control) {
      justify-content: flex-start;
    }

    .sg-settings-shell :global(.ui-select),
    .sg-settings-shell :global(.ui-field),
    .sg-settings-shell :global(.ui-slider) {
      width: 100%;
    }

    .sg-settings-shell :global(.ui-select-control),
    .sg-settings-shell :global(.ui-field-input),
    .sg-settings-shell .sg-settings-link {
      min-height: 44px;
    }

    .sg-settings-shell .sg-settings-checkbox-grid {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .sg-settings-shell {
      transition: none;
    }
  }

  /* VR.1 Chromatic Ink visual refinement prototype (Styleguide-only) */
  .vr-compare-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
    gap: var(--space-4);
    margin-bottom: var(--space-4);
  }

  .vr-compare-stack {
    display: grid;
    gap: var(--space-3);
    margin-bottom: var(--space-4);
  }

  .vr-pane {
    display: grid;
    gap: var(--space-2);
    padding: var(--space-3);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    background: var(--bg-canvas);
  }

  .vr-pane-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }

  .vr-badge {
    justify-self: start;
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 11px;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  .vr-badge.is-after {
    color: var(--color-primary);
  }

  .vr-meta {
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 11px;
    font-weight: 500;
    white-space: nowrap;
  }

  .vr-vdiv {
    width: 1px;
    height: 16px;
    flex: none;
    background: var(--border-subtle);
  }

  /* 1. Navigation */
  .vr-nav-before,
  .vr-nav-after {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 40px;
  }

  .vr-tab-before {
    height: 32px;
    padding: 0 12px;
    border: 0;
    border-radius: var(--radius-md);
    background: transparent;
    color: var(--text-muted);
    font-family: var(--font-body);
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
  }

  .vr-tab-before.is-active {
    background: var(--color-primary);
    color: var(--bg-canvas);
    font-weight: 600;
  }

  .vr-tab-wave {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 36px;
    padding: 0 10px 6px;
    border: 0;
    background: transparent;
    color: var(--text-muted);
    font-family: var(--font-body);
    font-size: 14px;
    font-weight: 500;
    white-space: nowrap;
    cursor: pointer;
    transition: color var(--duration-fast) ease;
  }

  .vr-tab-wave:hover {
    color: var(--text-primary);
  }

  .vr-tab-wave:focus-visible {
    outline: none;
    box-shadow: var(--focus-ring);
    border-radius: var(--radius-sm);
  }

  .vr-tab-wave.is-active {
    color: var(--color-primary);
    font-weight: 600;
  }

  .vr-tab-svg {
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

  .vr-tab-wave.is-active .vr-tab-svg {
    opacity: 1;
  }

  /* 2. Toolbar */
  .vr-toolbar-before,
  .vr-toolbar-after {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3);
    min-height: 44px;
  }

  .vr-toolbar-before {
    padding: 6px;
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    background: var(--bg-surface);
  }

  .vr-group-before {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 4px 8px;
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-sm);
    background: var(--bg-elevated);
  }

  .vr-pill-before {
    padding: 4px 9px;
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-sm);
    background: var(--bg-interactive);
    color: var(--text-muted);
    font-size: 12px;
  }

  .vr-pill-before.is-selected {
    background: var(--color-primary);
    border-color: var(--color-primary);
    color: var(--bg-canvas);
    font-weight: 600;
  }

  .vr-toolbar-after {
    padding: 4px 0;
    border-bottom: 1px solid var(--border-subtle);
    background: transparent;
  }

  .vr-group-after {
    display: flex;
    align-items: center;
    gap: var(--space-1);
  }

  .vr-group-right {
    margin-left: auto;
  }

  .vr-ghost-btn {
    height: 30px;
    padding: 0 10px;
    border: 0;
    border-radius: var(--radius-sm);
    background: transparent;
    color: var(--text-muted);
    font-family: var(--font-body);
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    transition: color var(--duration-fast) ease, background var(--duration-fast) ease;
  }

  .vr-ghost-btn:hover {
    background: var(--bg-interactive);
    color: var(--text-primary);
  }

  .vr-ghost-btn:focus-visible {
    outline: none;
    box-shadow: var(--focus-ring);
  }

  .vr-ghost-btn.is-selected {
    background: var(--bg-elevated);
    color: var(--text-primary);
    font-weight: 600;
  }

  /* 3. Playlist */
  .vr-pl-before,
  .vr-pl-after {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 44px;
    overflow-x: auto;
  }

  .vr-pl-before {
    padding: 6px;
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    background: var(--bg-surface);
  }

  .vr-pl-open-before {
    height: 32px;
    padding: 0 12px;
    border: 0;
    border-radius: var(--radius-md);
    background: var(--color-primary);
    color: var(--bg-canvas);
    font-size: 12px;
    font-weight: 600;
  }

  .vr-pl-now-before {
    display: flex;
    align-items: center;
    gap: 8px;
    height: 32px;
    padding: 0 10px;
    border: 1px solid color-mix(in srgb, var(--color-secondary) 35%, transparent);
    border-radius: var(--radius-md);
    background: color-mix(in srgb, var(--color-secondary) 8%, transparent);
    white-space: nowrap;
  }

  .vr-pl-next-before {
    display: flex;
    flex: 1;
    align-items: center;
    gap: 6px;
    height: 32px;
    padding: 0 6px;
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    background: var(--bg-canvas);
    white-space: nowrap;
  }

  .vr-pl-chip-before {
    padding: 3px 8px;
    border-radius: var(--radius-sm);
    background: var(--bg-interactive);
    color: var(--text-primary);
    font-size: 12px;
  }

  .vr-pl-clear-before {
    margin-left: auto;
    height: 24px;
    padding: 0 8px;
    border: 0;
    border-radius: var(--radius-sm);
    background: var(--color-danger);
    color: var(--bg-canvas);
    font-size: 11px;
    font-weight: 600;
  }

  .vr-pl-after {
    padding: 4px 0;
    border-bottom: 1px solid var(--border-subtle);
    background: transparent;
  }

  .vr-pl-open-after {
    height: 32px;
    padding: 0 12px;
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-sm);
    background: var(--bg-surface);
    color: var(--text-primary);
    font-family: var(--font-body);
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
  }

  .vr-pl-now-after {
    display: flex;
    align-items: center;
    gap: 8px;
    height: 32px;
    padding: 0 8px;
    white-space: nowrap;
  }

  .vr-pl-next-after {
    display: flex;
    flex: 1;
    align-items: center;
    gap: var(--space-2);
    height: 32px;
    white-space: nowrap;
  }

  .vr-pl-chip-after {
    height: 28px;
    padding: 0 8px;
    border: 0;
    border-radius: var(--radius-sm);
    background: transparent;
    color: var(--text-muted);
    font-family: var(--font-body);
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
  }

  .vr-pl-chip-after:hover {
    background: var(--bg-interactive);
    color: var(--text-primary);
  }

  .vr-pl-clear-after {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    margin-left: auto;
    width: 28px;
    height: 28px;
    border: 0;
    border-radius: var(--radius-sm);
    background: transparent;
    color: var(--text-danger);
    cursor: pointer;
  }

  .vr-pl-clear-after:hover:not(:disabled) {
    background: color-mix(in srgb, var(--color-danger) 14%, transparent);
  }

  .vr-pl-clear-after:disabled {
    opacity: 0.4;
    cursor: default;
  }

  .vr-dot-green {
    width: 6px;
    height: 6px;
    border-radius: var(--radius-full);
    background: var(--color-secondary);
  }

  .vr-kicker-green {
    color: var(--color-secondary);
    font-family: var(--font-mono);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.05em;
  }

  .vr-type-song {
    color: var(--color-primary);
    font-size: 12px;
    font-weight: 600;
  }

  .vr-pl-title {
    color: var(--text-primary);
    font-size: 13px;
    font-weight: 600;
  }

  /* 4. Stage Header */
  .vr-stage-head-before,
  .vr-stage-head-after {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
  }

  .vr-stage-head-before {
    padding: 12px;
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    background: var(--bg-surface);
  }

  .vr-stage-head-after {
    padding: 8px 0 12px;
    border-bottom: 1px solid var(--border-subtle);
    background: transparent;
  }

  .vr-stage-title {
    color: var(--text-primary);
    font-family: var(--font-display);
    font-size: 18px;
    font-weight: 600;
  }

  /* 5. Transport */
  .vr-transport-before,
  .vr-transport-after {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3);
  }

  .vr-transport-before {
    padding: 10px 14px;
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-xl);
    background: var(--bg-surface);
    box-shadow: var(--shadow-elevated);
  }

  .vr-transport-after {
    padding: 8px 0;
    border-top: 1px solid var(--border-subtle);
    background: transparent;
  }

  .vr-play-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    border: 0;
    border-radius: var(--radius-full);
    background: var(--color-primary);
    color: var(--bg-canvas);
    cursor: pointer;
  }

  .vr-play-btn:focus-visible {
    outline: none;
    box-shadow: var(--focus-ring);
  }

  .vr-tempo-wrap {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .vr-tempo-input {
    width: 110px;
    accent-color: var(--color-primary);
    cursor: pointer;
  }

  .vr-mono-val {
    color: var(--color-primary);
    font-family: var(--font-mono);
    font-size: 12px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    min-width: 38px;
  }

  .vr-transport-toggles {
    display: flex;
    align-items: center;
    gap: var(--space-1);
  }

  .vr-toggle-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    padding: 0;
    border: 1px solid transparent;
    border-radius: var(--radius-sm);
    background: transparent;
    color: var(--text-muted);
    cursor: pointer;
    transition: color var(--duration-fast) ease, background var(--duration-fast) ease;
  }

  .vr-toggle-btn:hover {
    background: var(--bg-interactive);
    color: var(--text-primary);
  }

  .vr-toggle-btn.is-on {
    background: color-mix(in srgb, var(--color-secondary) 14%, transparent);
    color: var(--color-secondary);
    font-weight: 600;
  }

  .vr-toggle-btn:focus-visible {
    outline: none;
    box-shadow: var(--focus-ring);
  }
</style>

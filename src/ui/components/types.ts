/** Shared data contracts for the Guitar Master UI components. */

import type { FretFinger } from "../../engine/types";

export type DegreeTone =
  | "degree-1"
  | "degree-2"
  | "degree-3"
  | "degree-4"
  | "degree-5"
  | "degree-6"
  | "degree-7";

export type ProgressionTone =
  | "progression-tonic"
  | "progression-secondary"
  | "progression-context"
  | "progression-shared";

export type IntervalTone =
  | "root"
  | "third-fifth"
  | "seventh-extension"
  | "neutral"
  | DegreeTone
  | ProgressionTone
  | "tracked";

export type StringMarker = "open" | "muted" | "none";

export interface FretNote {
  /** Zero-based string index, from the thickest string (E) to the thinnest (e). */
  string: number;
  /** One-based visible fret relative to `startFret`. */
  fret: number;
  label: string;
  tone: IntervalTone;
  /** Optional left-hand finger (1 index .. 4 little). */
  finger?: FretFinger;
}

export type StatusKind =
  | "completed"
  | "in-progress"
  | "practicing"
  | "pending"
  | "stage"
  | "position"
  | "level"
  | "locked"
  | "active"
  | "error";

export type SettingsIcon =
  | "practice"
  | "playback"
  | "notation"
  | "visualization"
  | "input"
  | "appearance"
  | "diagnostics"
  | "developer";

export interface SettingsNavItem {
  readonly id: string;
  readonly label: string;
  readonly icon: SettingsIcon;
  readonly disabled?: boolean;
}

export type LibraryBadgeTone = "neutral" | "primary" | "secondary" | "tertiary";

export type LegendMark = "dot" | "down" | "up" | "mute" | "ghost";

export interface LegendItem {
  label: string;
  tone: IntervalTone;
  mark?: LegendMark;
}

/** Tone set shared by the technique pills and their tablature transition preview. */
export type TechniqueTone =
  | "amber"
  | "green"
  | "blue"
  | "purple"
  | "teal"
  | "slate";

export interface TechniqueNote {
  /** Fret number shown inside one half of the technique pill. */
  label: string;
  /** Gradient tone for this half of the pill. */
  tone: TechniqueTone;
}

export type StrumStroke = "down" | "up" | "mute" | "ghost" | "pluck" | "none";

export interface StrumBeat {
  /** One-based beat number. */
  beat: number;
  stroke: StrumStroke;
  accent?: boolean;
  /** Optional custom glyph, for example the fingerstyle letters P, i and m. */
  glyph?: string;
  /** Optional interval tone override for the cell color. */
  tone?: IntervalTone;
}

export interface NavItem {
  id: string;
  label: string;
}

export interface FilterOption {
  id: string;
  label: string;
}

export interface FilterGroupData {
  id: string;
  label: string;
  value: string;
  options: readonly FilterOption[];
}

export interface KpiItem {
  value: string;
  label: string;
  tone?: "primary" | "secondary" | "tertiary";
}

export type CurriculumActionIcon =
  | "review"
  | "start"
  | "explore"
  | "continue"
  | "begin";

export type TransportToggleIcon = "loop" | "metronome" | "mic";

export interface TransportToggle {
  id: string;
  label: string;
  icon: TransportToggleIcon;
  tone: "primary" | "secondary" | "tertiary" | "danger";
  active: boolean;
  onToggle?: () => void;
}

/** Four practice dimensions: Think, Read, Hear, Speak. */
export type PracticeDimension = "think" | "read" | "hear" | "speak";

export interface EarOption {
  id: string;
  label: string;
}

export interface DrumGroove {
  id: string;
  name: string;
  bpm: number;
  feel: string;
  /** Sixteen steps: 0 = silent, 1 = ghost, 2 = accent. */
  pattern: readonly (0 | 1 | 2)[];
}

export interface RecordingChecklistItem {
  id: string;
  label: string;
  checked: boolean;
}

export type SongSectionKind =
  | "intro"
  | "verse"
  | "pre-chorus"
  | "chorus"
  | "bridge"
  | "solo";

export interface SongSection {
  readonly id: string;
  readonly label: string;
  readonly kind: SongSectionKind;
  /** Length in beats; chips are sized proportionally. */
  readonly beats: number;
}

import type { SettingsNavItem } from "./components/types";

export type SettingsCategory =
  | "practice"
  | "playback"
  | "notation"
  | "visualization"
  | "input"
  | "appearance"
  | "diagnostics"
  | "developer";

export const SETTINGS_CATEGORIES = [
  { id: "practice", label: "Practice", icon: "practice" },
  { id: "playback", label: "Playback", icon: "playback" },
  { id: "notation", label: "Musical notation", icon: "notation" },
  { id: "visualization", label: "Visualization", icon: "visualization" },
  { id: "input", label: "Guitar input", icon: "input" },
  { id: "appearance", label: "Appearance", icon: "appearance" },
  { id: "diagnostics", label: "Diagnostics", icon: "diagnostics" },
  { id: "developer", label: "Developer", icon: "developer" },
] as const satisfies readonly SettingsNavItem[];

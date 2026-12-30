import type { PlaylistCategory } from "../engine/playlist";

export type PlaylistIconName =
  | "music"
  | "scale"
  | "guitar"
  | "hand"
  | "drum"
  | "disc"
  | "ear"
  | "activity"
  | "grid"
  | "search"
  | "x"
  | "plus"
  | "trash"
  | "play"
  | "up"
  | "down"
  | "grip";

export interface PlaylistCategoryMeta {
  readonly category: PlaylistCategory;
  readonly label: string;
  readonly pluralLabel: string;
  readonly icon: PlaylistIconName;
  readonly colorVar: `--${string}`;
}

/**
 * Chromatic Ink — Refined category metadata mapped onto existing theme.css
 * tokens so Playlist components never declare raw hex literals (ADR-009/010).
 */
export const PLAYLIST_CATEGORY_META: Record<
  PlaylistCategory,
  PlaylistCategoryMeta
> = {
  song: {
    category: "song",
    label: "Song",
    pluralLabel: "Songs",
    icon: "music",
    colorVar: "--fret-degree-7",
  },
  scale: {
    category: "scale",
    label: "Scale",
    pluralLabel: "Scales",
    icon: "scale",
    colorVar: "--fret-degree-5",
  },
  chord: {
    category: "chord",
    label: "Chord",
    pluralLabel: "Chords",
    icon: "guitar",
    colorVar: "--color-primary",
  },
  technique: {
    category: "technique",
    label: "Technique",
    pluralLabel: "Techniques",
    icon: "hand",
    colorVar: "--color-tertiary",
  },
  rhythm: {
    category: "rhythm",
    label: "Rhythm",
    pluralLabel: "Rhythms",
    icon: "drum",
    colorVar: "--fret-degree-2",
  },
  genre: {
    category: "genre",
    label: "Genre",
    pluralLabel: "Genres",
    icon: "disc",
    colorVar: "--fret-degree-7",
  },
  ear: {
    category: "ear",
    label: "Ear training",
    pluralLabel: "Ear training",
    icon: "ear",
    colorVar: "--fret-tracked",
  },
  warmup: {
    category: "warmup",
    label: "Warm-up",
    pluralLabel: "Warm-ups",
    icon: "activity",
    colorVar: "--text-muted",
  },
};

export const PLAYLIST_CATEGORY_LIST: readonly PlaylistCategoryMeta[] = [
  PLAYLIST_CATEGORY_META.song,
  PLAYLIST_CATEGORY_META.scale,
  PLAYLIST_CATEGORY_META.chord,
  PLAYLIST_CATEGORY_META.technique,
  PLAYLIST_CATEGORY_META.rhythm,
  PLAYLIST_CATEGORY_META.genre,
  PLAYLIST_CATEGORY_META.ear,
  PLAYLIST_CATEGORY_META.warmup,
];

export function playlistCategoryColor(category: PlaylistCategory): string {
  return `var(${PLAYLIST_CATEGORY_META[category].colorVar})`;
}

/** One addable row in the Library. */
export interface CatalogItem {
  readonly id: string;
  readonly category: PlaylistCategory;
  readonly title: string;
  readonly meta: string;
}

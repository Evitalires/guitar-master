import type { HighwaySong } from "../renderer/highway-songs";
import { compatibleStyle, harmony, styles } from "./accompaniment";
import type { PlaylistState } from "./playlist";
import {
  type GridName,
  isChordPattern,
  isScalePattern,
} from "./rhythm-presets";
import { type SongFeel, isSongFeel, varySong } from "./song-rhythm";

function isGroove(p: string | null): p is `groove:${string}` {
  return !!p?.startsWith("groove:");
}
export type RhythmScope = "current" | "remaining" | "all" | ReadonlySet<string>;

/** Pure preview. Applying a plan must go through the existing playlist owner. */
export function planChordRhythm(
  state: PlaylistState,
  scope: RhythmScope,
  pattern: GridName | SongFeel | null | `groove:${string}`,
  library: readonly HighwaySong[] = [],
) {
  const start = state.entries.findIndex((e) => e.id === state.activeEntryId);
  let compatible = 0;
  let skipped = 0;
  let changed = 0;
  const reasons = new Set<string>();
  const groove = styles.find((s) => `groove:${s.id}` === pattern);
  const entries: PlaylistState["entries"] = state.entries.map((entry, i) => {
    const inScope =
      typeof scope !== "string"
        ? scope.has(entry.id)
        : scope === "all" ||
          (start >= 0 && (scope === "current" ? i === start : i >= start));
    if (!inScope) return entry;
    const a = entry.artifact;
    const [key = "", base] =
      a.category === "song" && a.songId.startsWith("rhythm-")
        ? a.songId.slice(7).split("--")
        : [];
    if (
      a.category === "song" &&
      base &&
      styles.some((s) => s.id === base) &&
      harmony(key).length
    ) {
      if (pattern !== null && !groove) {
        skipped++;
        reasons.add("Choose a progression rhythm");
        return entry;
      }
      compatible++;
      const target = groove?.id === base ? undefined : groove?.id;
      if (a.pattern === target) return entry;
      changed++;
      const { pattern: _, ...source } = a;
      return {
        ...entry,
        artifact: target ? { ...source, pattern: target } : source,
      };
    }
    if (
      a.category === "song" &&
      (groove || (pattern === null && a.pattern?.startsWith("groove:")))
    ) {
      const source = library.find((song) => song.id === a.songId);
      if (!source || (groove && !compatibleStyle(source, groove))) {
        skipped++;
        reasons.add("Requires one sustained chord per bar in the same meter");
        return entry;
      }
      compatible++;
      if (a.pattern === pattern) return entry;
      changed++;
      const { pattern: _, ...rest } = a;
      return { ...entry, artifact: pattern ? { ...rest, pattern } : rest };
    }
    if (isGroove(pattern)) {
      skipped++;
      reasons.add("Genre patterns require a progression or arranged chord");
      return entry;
    }
    if (a.category === "song" && a.songId !== "common-ground") {
      const score = library.find((s) => s.id === a.songId);
      if (
        pattern === null
          ? !isSongFeel(a.pattern)
          : !isSongFeel(pattern) || !score || varySong(score, pattern) === score
      ) {
        skipped++;
        reasons.add(
          !score
            ? "Song unavailable"
            : "No compatible passage for this pattern",
        );
        return entry;
      }
      compatible++;
      if (a.pattern === pattern) return entry;
      changed++;
      const { pattern: _, ...base } = a;
      return { ...entry, artifact: pattern ? { ...base, pattern } : base };
    }
    if (
      isSongFeel(pattern) ||
      (a.category !== "chord" &&
        a.category !== "song" &&
        a.category !== "scale") ||
      (a.category === "scale" &&
        pattern !== null &&
        !isScalePattern(pattern)) ||
      (a.category === "chord" && pattern !== null && !isChordPattern(pattern))
    ) {
      skipped++;
      reasons.add(
        a.category === "scale"
          ? "Scales require a supported subdivision"
          : a.category === "chord"
            ? "Use a strum without dead strokes"
            : "Unsupported exercise",
      );
      return entry;
    }
    compatible++;
    if ((a.pattern ?? "One downstroke") === (pattern ?? "One downstroke"))
      return entry;
    changed++;
    const { pattern: _, ...song } = a;
    return { ...entry, artifact: pattern ? { ...song, pattern } : song };
  });
  return {
    state: changed ? { ...state, entries } : state,
    compatible,
    skipped,
    reasons: [...reasons],
    changed,
  };
}

<script lang="ts">
import type {
  HighwayBadge,
  HighwayMarks,
  NotePillAppearance,
} from "../renderer/highway-primitives";
import {
  PRACTICE_PILL_APPEARANCE,
  unifiedTabBeatWidth,
} from "../renderer/highway-primitives";
import { practiceStartX } from "../renderer/highway-projection";
import type { HighwaySong } from "../renderer/highway-songs";
import { songHighwayScene, withDegreeRoot } from "../renderer/highway-songs";
import type { PlaybackClock } from "../renderer/playback-clock";
import { loopSection } from "../renderer/player-lab";
import type { PracticePlayer } from "../renderer/practice-player";
import {
  fitStaffCounts,
  musicalGridFor,
  songRhythmChart,
  unifiedStaffChart,
} from "../renderer/rhythm-chart";
import { landings } from "../renderer/tempo-ball";
import ClassicTab from "./components/ClassicTab.svelte";
import EngravedStage from "./components/EngravedStage.svelte";
import HighwayCanvas from "./components/HighwayCanvas.svelte";
import SongFretboard from "./components/SongFretboard.svelte";
import {
  type Layer,
  type View,
  projectionClock,
  usesUnifiedTab,
} from "./practice";

type Source =
  | { player: PracticePlayer; now: () => number; chart?: never; clock?: never }
  | {
      player?: never;
      now?: never;
      chart: ReturnType<typeof songRhythmChart>;
      clock: PlaybackClock;
    };

let {
  revision,
  marks,
  badge,
  song,
  densitySong,
  tempo,
  tempoUnit,
  degreeRoot,
  colors,
  fretLabels,
  follow,
  view,
  playing,
  pitch,
  visible,
  tap,
  preview,
  separateStrums = false,
  notePillAppearance,
  extrusion,
  ...input
}: Source & {
  revision: number;
  marks?: HighwayMarks;
  badge?: HighwayBadge;
  song: HighwaySong;
  densitySong?: HighwaySong;
  tempo: number;
  tempoUnit: 1 | 1.5;
  degreeRoot: number | "chord";
  colors: "degree" | "layers";
  fretLabels: "name" | "degree" | "none";
  follow: "beat" | "notes";
  view: View;
  playing: boolean;
  pitch: "guitar" | "concert";
  visible: Record<Layer, boolean>;
  tap: () => void;
  preview: boolean;
  separateStrums?: boolean;
  notePillAppearance?: NotePillAppearance;
  extrusion?: number;
} = $props();
let height = $state(240);
let width = $state(0);
const songStartX = $derived(practiceStartX(width));
const staff = $derived(view.startsWith("staff"));
const unified = $derived(usesUnifiedTab(view));
const pillDefaults = $derived(unified ? PRACTICE_PILL_APPEARANCE : undefined);
const chordAppearance = $derived(
  pillDefaults && notePillAppearance
    ? { ...pillDefaults, fontScale: notePillAppearance.fontScale }
    : pillDefaults,
);
const continuous = $derived(unified && !separateStrums);
const scoreBudget = $derived(
  view === "staff"
    ? height
    : Math.min(
        200,
        Math.floor(height * (continuous ? 0.44 : unified ? 0.34 : 0.4)),
      ),
);
const scoreHeight = $derived(scoreBudget);
const instrumentHeight = $derived(
  Math.max(1, height - (staff ? scoreHeight : 0)),
);
const source = $derived(
  !input.player || input.player.usesSessionClock()
    ? song
    : loopSection(song, input.player.start, input.player.end),
);
const section = $derived(
  degreeRoot === "chord" ? source : withDegreeRoot(source, degreeRoot),
);
// A paused seek changes the traversal without starting another animation loop.
// Refresh the projection, preserving both the underlying clock and the Stage.
const clock = $derived.by(() => {
  void revision;
  return input.player
    ? projectionClock(
        input.player.clock,
        input.now,
        input.player.usesSessionClock() ? song.loopBeats : undefined,
      )
    : projectionClock(input.clock, (stamp) => stamp);
});
const chart = $derived(input.chart ?? songRhythmChart(section));
// Only the engraved staff also writes arrival notes; cues keep the attacks.
const engravedChart = $derived.by(() => {
  const score = songRhythmChart(section, undefined, { arrivals: true });
  if (!continuous || beatWidth === undefined) return score;
  const unifiedScore = unifiedStaffChart(score);
  return { ...unifiedScore, counts: fitStaffCounts(unifiedScore, beatWidth) };
});
const targets = $derived(visible.pulse ? landings(chart, follow) : undefined);
const scene = $derived(
  songHighwayScene(
    section,
    view === "notes" ? "note" : view === "both" ? "fret-note" : "fret",
    colors,
    chart,
    { authoredStrums: continuous },
  ),
);
const musicalGrid = $derived.by(() => {
  const grid = musicalGridFor(scene.grid, chart);
  return unified && grid ? { subdivisionBeats: [] } : grid;
});
const sessionBeatWidth = $derived(
  continuous && densitySong
    ? unifiedTabBeatWidth(
        songHighwayScene(densitySong, "fret", colors, undefined, {
          authoredStrums: true,
        }),
      )
    : undefined,
);
const preferredBeatWidth = $derived(
  !continuous
    ? undefined
    : (sessionBeatWidth ??
        unifiedTabBeatWidth(
          source === song || !input.player
            ? scene
            : songHighwayScene(song, "fret", colors, undefined, {
                authoredStrums: true,
              }),
        )),
);
let playingBeatWidth = $state<number>();
const beatWidth = $derived(
  sessionBeatWidth ??
    (continuous && playing
      ? (playingBeatWidth ?? preferredBeatWidth)
      : preferredBeatWidth),
);
$effect(() => {
  if (!playing) playingBeatWidth = undefined;
  else if (playingBeatWidth === undefined)
    playingBeatWidth = preferredBeatWidth;
});
</script>

<div class="practice-stage" class:unified data-part="Stage" data-view={view} bind:clientHeight={height} bind:clientWidth={width}>
 {#if staff}
  <div data-part="Stage.Staff" style:height={scoreHeight+"px"}>
   <EngravedStage compact tabStartX={unified?songStartX:undefined} {beatWidth} stageOnly showFingeringControl staffPitch={pitch} {visible} chart={engravedChart} {clock} targets={unified?(input.player&&visible.mirror?targets:undefined):targets} {playing} chartMaxHeight={Math.max(1,scoreBudget)} {tempo} {tempoUnit} ariaLabel={song.title+" staff"}/>
  </div>
 {/if}
 {#if view==="classic"}
  <ClassicTab refined detail chordNames song={section} {chart} {clock} {playing} {revision} {marks} height={instrumentHeight} hitLine={visible.hitLine}/>
 {:else if view==="staff-fret"}
  <div data-part="Stage.Fretboard" style:--neck-limit={instrumentHeight+"px"}>
   <SongFretboard song={section} {playing} {clock} labelMode={fretLabels} colorMode={colors} ariaLabel={song.title+" fretboard"}/>
  </div>
 {:else if view!=="staff"}
  <div data-part="Stage.Highway">
   <HighwayCanvas notePillAppearance={notePillAppearance ?? pillDefaults} chordAppearance={chordAppearance} {badge} {songStartX} {marks} extrusion={extrusion ?? pillDefaults?.extrusion} mode="scene" height={instrumentHeight} {scene} {musicalGrid} targets={unified&&staff?(input.player&&!visible.mirror?targets:undefined):targets} {clock} {playing} diagrams={visible.diagrams&&!staff} showInlays={visible.inlays} showHitLine={visible.hitLine&&!unified} anchorTabAtStart layout={unified?{chordNames:visible.chords,continuous,beatWidth}:undefined} showJumpArc={false} showTimingBadge={false} ariaLabel={song.title+" scrolling TAB"}/>
  </div>
 {/if}
 {#if unified && visible.hitLine}
  <div class="unified-playhead" aria-hidden="true" style:left={songStartX+"px"}></div>
 {/if}
 {#if !preview}
  <button type="button" class="tap" data-part="Stage.Attack" aria-label="Tap the current attack" onclick={tap}></button>
 {/if}
</div>

<style>
 .practice-stage{height:100%;width:100%;position:relative;overflow:hidden;background:var(--bg-canvas)}
 .practice-stage>div{overflow:hidden}
 .unified :global(.b2-playhead),.unified :global(.rv-playhead){display:none}
 .unified :global(.highway-stage){border:0;border-radius:0}
 .unified-playhead{position:absolute;inset-block:0;width:2px;transform:translateX(-50%);background:var(--color-secondary);pointer-events:none}
 .practice-stage .tap{position:absolute;inset:0;width:100%;height:100%;padding:0;min-height:0;background:transparent;border:0;cursor:pointer}
 .practice-stage .tap:focus-visible{outline:2px solid var(--color-primary);outline-offset:-3px}
</style>

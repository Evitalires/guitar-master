<script lang="ts">
import type {
  HighwayBadge,
  HighwayMarks,
} from "../renderer/highway-primitives";
import { practiceStartX } from "../renderer/highway-projection";
import type { HighwaySong } from "../renderer/highway-songs";
import { songHighwayScene, withDegreeRoot } from "../renderer/highway-songs";
import type { PlaybackClock } from "../renderer/playback-clock";
import { loopSection } from "../renderer/player-lab";
import type { PracticePlayer } from "../renderer/practice-player";
import { musicalGridFor, songRhythmChart } from "../renderer/rhythm-chart";
import { landings } from "../renderer/tempo-ball";
import ClassicTab from "./components/ClassicTab.svelte";
import EngravedStage from "./components/EngravedStage.svelte";
import HighwayCanvas from "./components/HighwayCanvas.svelte";
import SongFretboard from "./components/SongFretboard.svelte";
import { type Layer, type View, projectionClock } from "./practice";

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
  ...input
}: Source & {
  revision: number;
  marks?: HighwayMarks;
  badge?: HighwayBadge;
  song: HighwaySong;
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
} = $props();
let height = $state(240);
let width = $state(0);
const songStartX = $derived(practiceStartX(width));
const staff = $derived(view.startsWith("staff"));
const scoreBudget = $derived(
  view === "staff" ? height : Math.min(200, Math.floor(height * 0.4)),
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
const engravedChart = $derived(
  songRhythmChart(section, undefined, { arrivals: true }),
);
const targets = $derived(visible.pulse ? landings(chart, follow) : undefined);
const scene = $derived(
  songHighwayScene(
    section,
    view === "notes" ? "note" : view === "both" ? "fret-note" : "fret",
    colors,
    chart,
  ),
);
const musicalGrid = $derived(musicalGridFor(scene.grid, chart));
</script>

<div class="practice-stage" data-part="Stage" data-view={view} bind:clientHeight={height} bind:clientWidth={width}>
 {#if staff}
  <div data-part="Stage.Staff" style:height={scoreHeight+"px"}>
   <EngravedStage compact tabStartX={view==="staff-tab"?songStartX:undefined} stageOnly showFingeringControl staffPitch={pitch} {visible} chart={engravedChart} {clock} targets={view==="staff-tab"&&!visible.mirror?undefined:targets} {playing} chartMaxHeight={Math.max(1,scoreBudget)} {tempo} {tempoUnit} ariaLabel={song.title+" staff"}/>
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
   <HighwayCanvas {badge} {songStartX} {marks} mode="scene" height={instrumentHeight} {scene} {musicalGrid} {targets} {clock} {playing} diagrams={visible.diagrams&&!staff} showInlays={visible.inlays} showHitLine={visible.hitLine} anchorTabAtStart showJumpArc={false} showTimingBadge={false} ariaLabel={song.title+" scrolling TAB"}/>
  </div>
 {/if}
 {#if !preview}
  <button type="button" class="tap" data-part="Stage.Attack" aria-label="Tap the current attack" onclick={tap}></button>
 {/if}
</div>

<style>
 .practice-stage{height:100%;width:100%;position:relative;overflow:hidden;background:var(--bg-canvas)}
 .practice-stage>div{overflow:hidden}
 .practice-stage .tap{position:absolute;inset:0;width:100%;height:100%;padding:0;min-height:0;background:transparent;border:0;cursor:pointer}
 .practice-stage .tap:focus-visible{outline:2px solid var(--color-primary);outline-offset:-3px}
</style>

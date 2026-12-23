<script lang="ts">
import type {
  HighwayBadge,
  HighwayMarks,
} from "../renderer/highway-primitives";
import { practiceStartX } from "../renderer/highway-projection";
import type { HighwaySong } from "../renderer/highway-songs";
import { songHighwayScene, withDegreeRoot } from "../renderer/highway-songs";
import { loopSection } from "../renderer/player-lab";
import type { PracticePlayer } from "../renderer/practice-player";
import { songRhythmChart } from "../renderer/rhythm-chart";
import { landings } from "../renderer/tempo-ball";
import EngravedStage from "./components/EngravedStage.svelte";
import HighwayCanvas from "./components/HighwayCanvas.svelte";
import SongFretboard from "./components/SongFretboard.svelte";
import { type Layer, type View, projectionClock } from "./practice";

let {
  marks,
  badge,
  song,
  tempo,
  tempoUnit,
  degreeRoot,
  colors,
  fretLabels,
  follow,
  player,
  view,
  playing,
  now,
  pitch,
  visible,
  tap,
  preview,
}: {
  marks?: HighwayMarks;
  badge?: HighwayBadge;
  song: HighwaySong;
  tempo: number;
  tempoUnit: 1 | 1.5;
  degreeRoot: number | "chord";
  colors: "degree" | "layers";
  fretLabels: "name" | "degree" | "none";
  follow: "beat" | "notes";
  player: PracticePlayer;
  view: View;
  playing: boolean;
  now: () => number;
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
// The staff takes what its notation needs, plus room below the counts.
const SCORE_PADDING = 10;
let drawnHeight = $state<number>();
const scoreHeight = $derived(
  view === "staff" || drawnHeight === undefined
    ? scoreBudget
    : Math.min(drawnHeight + SCORE_PADDING, Math.floor(height * 0.55)),
);
const instrumentHeight = $derived(
  Math.max(1, height - (staff ? scoreHeight : 0)),
);
const source = $derived(loopSection(song, player.start, player.end));
const section = $derived(
  degreeRoot === "chord" ? source : withDegreeRoot(source, degreeRoot),
);
const clock = $derived(projectionClock(player.clock, now));
const chart = $derived(songRhythmChart(section));
const targets = $derived(visible.pulse ? landings(chart, follow) : undefined);
const scene = $derived(
  songHighwayScene(
    section,
    view === "notes" ? "note" : view === "both" ? "fret-note" : "fret",
    colors,
    chart,
  ),
);
</script>

<div class="practice-stage" data-part="Stage" data-view={view} bind:clientHeight={height} bind:clientWidth={width}>
 {#if staff}
  <div data-part="Stage.Staff" style:height={scoreHeight+"px"}>
   <EngravedStage compact tabStartX={view==="staff-tab"?songStartX:undefined} stageOnly showFingeringControl staffPitch={pitch} {visible} {chart} {clock} targets={view==="staff-tab"&&!visible.mirror?undefined:targets} {playing} chartMaxHeight={Math.max(1,scoreBudget)} onHeight={(value:number|undefined)=>(drawnHeight=value)} {tempo} {tempoUnit} ariaLabel={song.title+" staff"}/>
  </div>
 {/if}
 {#if view==="staff-fret"}
  <div data-part="Stage.Fretboard" style:--neck-limit={instrumentHeight+"px"}>
   <SongFretboard song={section} {playing} {clock} labelMode={fretLabels} colorMode={colors} ariaLabel={song.title+" fretboard"}/>
  </div>
 {:else if view!=="staff"}
  <div data-part="Stage.Highway">
   <HighwayCanvas {badge} {songStartX} {marks} mode="scene" height={instrumentHeight} {scene} {targets} {clock} {playing} diagrams={visible.diagrams&&!staff} showInlays={visible.inlays} showHitLine={visible.hitLine&&view!=="staff-tab"} anchorTabAtStart showJumpArc={false} showTimingBadge={false} ariaLabel={song.title+" scrolling TAB"}/>
  </div>
 {/if}
 {#if view==="staff-tab"&&visible.hitLine}
  <div class="hit-line" style:left={songStartX+"px"} aria-hidden="true"></div>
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
 .practice-stage>.hit-line{position:absolute;top:0;bottom:0;width:3px;margin-left:-1.5px;background:var(--feedback-hit);box-shadow:0 0 10px var(--feedback-hit);pointer-events:none}
 /* Staff + TAB shares one continuous hit line. */
 .practice-stage[data-view="staff-tab"] :global(:is(.b2-playhead,.rv-playhead)){display:none}
</style>

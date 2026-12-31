<script lang="ts">
import { onMount } from "svelte";
import { chordChevronBeatPhase } from "../../renderer/chord-slab";
import type { MockHighwayScene } from "../../renderer/highway-mock";
import {
  CHORD_CHEVRON_CYCLE_MS,
  type HighwayBadge,
  type HighwayMarks,
  type HighwaySceneMode,
  type HighwaySceneOptions,
  type MusicalGridStyle,
  type NotePillInterval,
  type NotePillState,
  type SlabSpecimen,
  type TimingFeedbackTone,
  chordChevronPhase,
  drawHighwayScene,
  hitPressAmount,
} from "../../renderer/highway-primitives";
import {
  type CameraMove,
  HIGHWAY_HIT_LATERAL,
  HIGHWAY_TRAVEL_SPAN,
  SONG_GUTTER,
  STAFF_TAB_SIZE_SCALE,
  cameraAt,
  projectFretboardRow,
  resolveHighwayProjection,
  stringDepth,
} from "../../renderer/highway-projection";
import { displayBeat } from "../../renderer/highway-songs";
import type { ProjectionClock } from "../practice";
import HighwayCues from "./HighwayCues.svelte";
import { markProjection } from "./projection-marker";
import type { TechniqueFeedback } from "./technique-pill";

interface Props {
  musicalGrid?: MusicalGridStyle;
  marks?: HighwayMarks;
  badge?: HighwayBadge;
  songStartX?: number;
  targets?: readonly import("../../renderer/tempo-ball").Landing[];
  diagrams?: boolean;
  techniqueFeedback?: (timestamp: number) => TechniqueFeedback | undefined;
  ariaLabel: string;
  mode?: HighwaySceneMode;
  height?: number;
  pitch?: number;
  vanishingY?: number;
  extrusion?: number;
  cameraMove?: CameraMove;
  scrollSpeed?: number;
  playing?: boolean;
  interval?: NotePillInterval;
  pillState?: NotePillState;
  stringIndex?: number;
  pillLabel?: string;
  chordLabel?: string;
  /** Fixed specimen width for `chord` previews (full / compact / narrow). */
  chordWidth?: number;
  slab?: SlabSpecimen;
  feedbackTone?: TimingFeedbackTone;
  showHitLine?: boolean;
  showJumpArc?: boolean;
  showTimingBadge?: boolean;
  showInlays?: boolean;
  /** Scene drawn in `scene` mode; defaults to the built-in mock loop. */
  scene?: MockHighwayScene;
  /** Hide the scrolling fret grid for a bare TAB highway. */
  showFretWires?: boolean;
  /** Align the leading edge of each TAB pill to the staff attack. */
  anchorTabAtStart?: boolean;
  layout?: HighwaySceneOptions["layout"];
  notePillAppearance?: HighwaySceneOptions["notePillAppearance"];
  chordAppearance?: HighwaySceneOptions["chordAppearance"];
  /** Render string letters in a DOM gutter beside the canvas. */
  showStringNames?: boolean;
  /** Top-to-bottom labels: high e first, low E last. */
  stringNames?: readonly string[];
  /**
   * Shared Mock Loop clock. When present the highway derives its scroll from
   * the clock, putting each note on the hit line exactly on its beat.
   */
  clock?: ProjectionClock;
}

const STRING_COUNT = 6;

let {
  musicalGrid,
  ariaLabel,
  mode = "fretboard",
  diagrams = false,
  marks,
  badge,
  songStartX,
  techniqueFeedback,
  height = 220,
  pitch = 0.18,
  vanishingY = 0.17,
  extrusion = 7,
  cameraMove,
  scrollSpeed = 0.25,
  playing = false,
  interval = "root",
  pillState = "default",
  stringIndex = 2,
  pillLabel = "R",
  chordLabel = "Cmaj7",
  chordWidth,
  slab,
  feedbackTone = "perfect",
  showHitLine = true,
  showJumpArc = true,
  showTimingBadge = true,
  showInlays = true,
  scene,
  showFretWires = true,
  targets,
  anchorTabAtStart = false,
  layout,
  notePillAppearance,
  chordAppearance,
  showStringNames = true,
  stringNames = ["e", "B", "G", "D", "A", "E"],
  clock,
}: Props = $props();

const laneLabels = $derived.by(() => {
  const projection = resolveHighwayProjection({
    width: 1000,
    nearY: mode === "chord" ? 0.89 : undefined,
    songLoopBeats: clock?.getLoopBeats(),
    songStartX,
    height,
    pitch,
    vanishingY,
  });

  return stringNames.slice(0, STRING_COUNT).map((name, index) => {
    const lane = STRING_COUNT - 1 - index;
    const y = projectFretboardRow(
      stringDepth(lane, STRING_COUNT),
      projection,
    ).y;
    return { name, top: (y / Math.max(1, height)) * 100 };
  });
});

let cues = $state<HighwayCues>();
let canvas: HTMLCanvasElement | undefined = $state();
let gutter: HTMLDivElement | undefined = $state();
let moving = false;
let reducedMotion = $state(false);
const pressLoop = $derived(mode === "pill" && pillState === "hit");
const chordFlow = $derived(mode === "chord");
const sceneChordFlow = $derived(mode === "scene" && playing);
let context: CanvasRenderingContext2D | null = null;
let overlay: HTMLCanvasElement | undefined = $state();
let foreground: CanvasRenderingContext2D | undefined;
let frameId = 0;
let lastTimestamp = 0;
let scroll = 0;
let pressClock = 0;
let flowClock = 0;
let size = { width: 0, height: 0 };
let heldCue = Number.NaN;
// Fingering belongs to the traversal, not the previous slab's moving left edge.
let entryClock: ProjectionClock | undefined;
let entryTraversal = -1;
let entryLap = -1;
let viewportBeat = 0;
let dpr = 1;
let canvasBorder = 0;

function resize(): void {
  if (!canvas) {
    return;
  }

  const width = Math.max(1, canvas.clientWidth);
  const heightPx = Math.max(1, canvas.clientHeight);
  dpr = Math.min(2, window.devicePixelRatio || 1);

  if (canvas.width !== width * dpr || canvas.height !== heightPx * dpr) {
    canvas.width = width * dpr;
    canvas.height = heightPx * dpr;
  }

  canvasBorder = canvas.clientLeft;
  size = { width, height: heightPx };
  context = canvas.getContext("2d");
  context?.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (overlay) {
    overlay.width = canvas.width;
    overlay.height = canvas.height;
    foreground = overlay.getContext("2d") ?? undefined;
    foreground?.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
}

function draw(timestamp = performance.now(), animated = false): void {
  if (!context || size.width === 0 || size.height === 0) {
    return;
  }

  let frameLap = 0;
  if (clock) {
    // The hit line sits left of centre, so offset the shared beat by it: a note
    // reaches the line exactly on its scheduled beat.
    const length = clock.getLoopBeats();
    const positionAtFrame = clock.loopAt(timestamp);
    frameLap = positionAtFrame.lap;
    if (
      clock !== entryClock ||
      entryTraversal !== positionAtFrame.traversal ||
      frameLap !== entryLap
    ) {
      entryClock = clock;
      entryLap = frameLap;
      entryTraversal = positionAtFrame.traversal;
      viewportBeat =
        positionAtFrame.absoluteBeat < 0 ? 0 : positionAtFrame.beat;
    }
    const progress =
      positionAtFrame.absoluteBeat < 0
        ? positionAtFrame.absoluteBeat / length
        : clock.progressAt(timestamp);
    if (canvas && scene?.attacks)
      markProjection(canvas, scene.attacks, positionAtFrame);
    const position =
      reducedMotion && scene?.attacks
        ? displayBeat(
            scene.attacks,
            positionAtFrame.absoluteBeat < 0
              ? positionAtFrame.absoluteBeat
              : positionAtFrame.beat,
            true,
          ) / length
        : progress;
    const next = position * HIGHWAY_TRAVEL_SPAN - HIGHWAY_HIT_LATERAL;
    const cueBeat =
      reducedMotion && targets
        ? displayBeat(targets, positionAtFrame.beat, true)
        : 0;
    if (animated && reducedMotion && scroll === next && heldCue === cueBeat)
      return;
    heldCue = cueBeat;
    scroll = next;
  }

  // Canvas coordinates start inside the border. DOM cues share this origin.
  const startX =
    songStartX === undefined ? undefined : songStartX - canvasBorder;
  const camera =
    cameraMove && !reducedMotion && playing
      ? cameraAt(cameraMove, timestamp)
      : { pitch, vanishingY, extrusion };
  if (gutter && (cameraMove || moving)) {
    // Keep the DOM string names on the same projected rows as the canvas.
    const projection = resolveHighwayProjection({
      ...size,
      ...camera,
      songLoopBeats: clock?.getLoopBeats(),
      songStartX: startX,
    });
    for (let i = 0; i < gutter.children.length; i++) {
      const label = gutter.children[i];
      if (label instanceof HTMLElement) {
        const row = projectFretboardRow(
          stringDepth(STRING_COUNT - 1 - i),
          projection,
        );
        label.style.top = `${(100 * row.y) / size.height}%`;
      }
    }
  }
  moving = Boolean(cameraMove);
  if (clock && cues)
    cues.paint(
      scroll,
      resolveHighwayProjection({
        ...size,
        ...camera,
        songLoopBeats: clock.getLoopBeats(),
        songStartX: startX,
      }),
      reducedMotion,
      playing,
      techniqueFeedback?.(timestamp),
      marks?.lap === frameLap ? marks.events : undefined,
    );
  drawHighwayScene(context, {
    musicalGrid,
    chordEntryBeat: frameLap === 0 ? clock?.getTraversalStart() : undefined,
    chordViewportBeat: clock ? viewportBeat : undefined,
    foreground,
    badge,
    overlayGestures: !!cues,
    performanceFrame: marks
      ? { marks, lap: frameLap, now: timestamp, reduced: reducedMotion }
      : undefined,
    width: size.width,
    songLoopBeats: clock?.getLoopBeats(),
    songStartX: startX,
    height: size.height,
    ...camera,
    mode,
    scroll,
    press: pressLoop && !reducedMotion ? hitPressAmount(pressClock) : undefined,
    interval,
    pillState,
    stringIndex,
    pillLabel,
    chordLabel,
    chordWidth,
    slab,
    // Scene slabs derive their chevron phase from the shared playback beat so
    // pause, seek, restart and loop wrap stay deterministic; specimens keep
    // the lightweight demo clock. Ghosted slabs ignore the phase in the renderer.
    chevronPhase: reducedMotion
      ? undefined
      : chordFlow
        ? chordChevronPhase(flowClock)
        : mode === "scene" && (sceneChordFlow || clock)
          ? clock
            ? chordChevronBeatPhase(clock.beatAt(timestamp))
            : chordChevronPhase(flowClock)
          : undefined,
    feedbackTone,
    showHitLine,
    showJumpArc: showJumpArc && !reducedMotion,
    showTimingBadge,
    showInlays,
    scene,
    showFretWires,
    ball:
      targets && clock
        ? {
            targets,
            beat:
              clock.positionAt(timestamp) < 0 ? -1 : clock.beatAt(timestamp),
            reduced: reducedMotion,
          }
        : undefined,
    anchorTabAtStart,
    layout,
    notePillAppearance,
    chordAppearance,
  });
}

function animate(timestamp: number): void {
  if (
    !playing &&
    !pressLoop &&
    !chordFlow &&
    marks &&
    !reducedMotion &&
    timestamp >= marks.animateUntil
  ) {
    draw(timestamp);
    frameId = 0;
    return;
  }
  if (
    (!playing && !pressLoop && !chordFlow && !marks) ||
    (reducedMotion && !clock)
  ) {
    frameId = 0;
    return;
  }

  const delta =
    lastTimestamp === 0 ? 0 : Math.min(64, timestamp - lastTimestamp);
  lastTimestamp = timestamp;
  if (playing && !clock) {
    scroll = (scroll + (scrollSpeed * delta) / 1000) % HIGHWAY_TRAVEL_SPAN;
  }
  if (pressLoop) {
    pressClock = (pressClock + delta) % 1500;
  }
  if ((chordFlow || (sceneChordFlow && !clock)) && !reducedMotion) {
    flowClock = (flowClock + delta) % CHORD_CHEVRON_CYCLE_MS;
  }
  draw(timestamp, true);
  frameId = requestAnimationFrame(animate);
}

function startLoop(): void {
  if (frameId !== 0) {
    return;
  }
  lastTimestamp = 0;
  frameId = requestAnimationFrame(animate);
}

function stopLoop(): void {
  if (frameId !== 0) {
    cancelAnimationFrame(frameId);
  }
  frameId = 0;
  lastTimestamp = 0;
}

$effect(() => {
  // Track every visual prop so the canvas repaints even when paused.
  void mode;
  void pitch;
  void vanishingY;
  void extrusion;
  void cameraMove;
  void scrollSpeed;
  void interval;
  void pillState;
  void stringIndex;
  void pillLabel;
  void chordLabel;
  void chordWidth;
  void slab;
  void feedbackTone;
  void badge;
  void showHitLine;
  void showJumpArc;
  void showTimingBadge;
  void showInlays;
  void scene;
  void musicalGrid;
  void showFretWires;
  void targets;
  void techniqueFeedback;
  void anchorTabAtStart;
  void layout;
  void notePillAppearance;
  void chordAppearance;
  void songStartX;
  void playing;
  void reducedMotion;
  void pressLoop;
  void chordFlow;
  void sceneChordFlow;
  void clock;

  draw();
  if (
    ((playing || pressLoop || chordFlow) && (!reducedMotion || clock)) ||
    (!reducedMotion && marks && marks.animateUntil > performance.now())
  ) {
    startLoop();
  } else {
    stopLoop();
  }

  return stopLoop;
});

onMount(() => {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  reducedMotion = media.matches;

  const handleMediaChange = (event: MediaQueryListEvent): void => {
    reducedMotion = event.matches;
  };

  media.addEventListener("change", handleMediaChange);

  const observer = new ResizeObserver(() => {
    resize();
    draw();
  });
  if (canvas) {
    observer.observe(canvas);
  }

  resize();
  draw();

  return () => {
    media.removeEventListener("change", handleMediaChange);
    observer.disconnect();
    stopLoop();
  };
});
</script>

<div class="highway-stage" class:with-labels={showStringNames} style:--gutter={`${showStringNames ? SONG_GUTTER : 0}px`}>
  {#if showStringNames}
    <div class="string-gutter" bind:this={gutter} aria-hidden="true">
      {#each laneLabels as label (label.name)}
        <span class="string-letter" style:top={`${label.top}%`} style:font-size={`${10 * (layout ? STAFF_TAB_SIZE_SCALE : 1)}px`}>{label.name}</span>
      {/each}
    </div>
  {/if}
  {#if !layout && scene && clock && (scene.chords.length || scene.techniques?.length)}
    <HighwayCues bind:this={cues} {scene} {diagrams} {extrusion} length={scene.loopBeats ?? clock.getLoopBeats()}/>
  {/if}
  <canvas
    bind:this={canvas}
    class="highway-canvas"
    style={`height:${height}px`}
    aria-label={ariaLabel}
  ></canvas>
  {#if clock && mode==="scene"}
    <canvas bind:this={overlay} class="highway-foreground" aria-hidden="true"></canvas>
  {/if}
</div>

<style>
  .highway-stage {
    position:relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-items: stretch;
    gap: 8px;
    min-width: 0;
  }

  .highway-stage.with-labels {
    grid-template-columns: calc(var(--gutter) - 8px) minmax(0, 1fr);
  }

  .string-gutter {
    position: relative;
  }

  .string-letter {
    position: absolute;
    left: 0;
    transform: translateY(-50%);
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-weight: 600;
    line-height: 1;
  }

  .highway-foreground {
    position:absolute;
    inset:1px 1px 1px calc(var(--gutter) + 1px);
    width:calc(100% - var(--gutter) - 2px);
    height:calc(100% - 2px);
    pointer-events:none;
    z-index:2;
  }
  .highway-canvas {
    display: block;
    width: 100%;
    border: 1px solid var(--border-subtle);
    border-radius: 12px;
    background: var(--bg-canvas);
  }
</style>

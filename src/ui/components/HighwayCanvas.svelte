<script lang="ts">
import { onMount } from "svelte";
import type { MockHighwayScene } from "../../renderer/highway-mock";
import {
  CHORD_CHEVRON_CYCLE_MS,
  type HighwaySceneMode,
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
  cameraAt,
  projectFretboardRow,
  resolveHighwayProjection,
  stringDepth,
} from "../../renderer/highway-projection";
import { displayBeat } from "../../renderer/highway-songs";
import type { PlaybackClock } from "../../renderer/playback-clock";
import HighwayCues from "./HighwayCues.svelte";
import { markProjection } from "./projection-marker";
import type { TechniqueFeedback } from "./technique-pill";

interface Props {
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
  /** Render string letters in a DOM gutter beside the canvas. */
  showStringNames?: boolean;
  /** Top-to-bottom labels: high e first, low E last. */
  stringNames?: readonly string[];
  /**
   * Shared Mock Loop clock. When present the highway derives its scroll from
   * the clock, putting each note on the hit line exactly on its beat.
   */
  clock?: PlaybackClock;
}

const STRING_COUNT = 6;

let {
  ariaLabel,
  mode = "fretboard",
  diagrams = false,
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
  showStringNames = true,
  stringNames = ["e", "B", "G", "D", "A", "E"],
  clock,
}: Props = $props();

const laneLabels = $derived.by(() => {
  const projection = resolveHighwayProjection({
    width: 1000,
    songLoopBeats: clock?.getLoopBeats(),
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
let frameId = 0;
let lastTimestamp = 0;
let scroll = 0;
let pressClock = 0;
let flowClock = 0;
let size = { width: 0, height: 0 };
let heldCue = Number.NaN;
let dpr = 1;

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

  size = { width, height: heightPx };
  context = canvas.getContext("2d");
  context?.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function draw(timestamp = performance.now(), animated = false): void {
  if (!context || size.width === 0 || size.height === 0) {
    return;
  }

  if (clock) {
    // The hit line sits left of centre, so offset the shared beat by it: a note
    // reaches the line exactly on its scheduled beat.
    const length = clock.getLoopBeats();
    const positionAtFrame = clock.loopAt(timestamp);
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
      }),
      reducedMotion,
      playing,
      techniqueFeedback?.(timestamp),
    );
  drawHighwayScene(context, {
    overlayGestures: !!cues,
    width: size.width,
    songLoopBeats: clock?.getLoopBeats(),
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
    slab,
    chevronPhase:
      (chordFlow || sceneChordFlow) && !reducedMotion
        ? chordChevronPhase(flowClock)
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
  });
}

function animate(timestamp: number): void {
  if ((!playing && !pressLoop && !chordFlow) || (reducedMotion && !clock)) {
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
  if ((chordFlow || sceneChordFlow) && !reducedMotion) {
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
  void slab;
  void feedbackTone;
  void showHitLine;
  void showJumpArc;
  void showTimingBadge;
  void showInlays;
  void scene;
  void showFretWires;
  void targets;
  void techniqueFeedback;
  void anchorTabAtStart;
  void playing;
  void reducedMotion;
  void pressLoop;
  void chordFlow;
  void sceneChordFlow;
  void clock;

  draw();
  if ((playing || pressLoop || chordFlow) && (!reducedMotion || clock)) {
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
        <span class="string-letter" style={`top:${label.top}%`}>{label.name}</span>
      {/each}
    </div>
  {/if}
  {#if scene && clock && (scene.chords.length || scene.techniques?.length)}
    <HighwayCues bind:this={cues} {scene} {diagrams} length={scene.loopBeats ?? clock.getLoopBeats()}/>
  {/if}
  <canvas
    bind:this={canvas}
    class="highway-canvas"
    style={`height:${height}px`}
    aria-label={ariaLabel}
  ></canvas>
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
    font-size: 10px;
    font-weight: 600;
    line-height: 1;
  }

  .highway-canvas {
    display: block;
    width: 100%;
    border: 1px solid var(--border-subtle);
    border-radius: 12px;
    background: var(--bg-canvas);
  }
</style>

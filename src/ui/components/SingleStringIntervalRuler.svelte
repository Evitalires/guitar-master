<script lang="ts">
import { pitchClassName } from "../../engine/notation";
import { singleStringIntervals } from "../../engine/technique";
import type { ScaleName } from "../../engine/types";
import { layerForDegree } from "./degree-colors";

interface Props {
  openMidi: number;
  rootPitchClass: number;
  scaleName: ScaleName;
  stringName: string;
  maxFret?: number;
  ariaLabel?: string;
  colorMode?: "degree" | "layers";
  labelMode?: "degree" | "name" | "finger";
}

let {
  openMidi,
  rootPitchClass,
  scaleName,
  stringName,
  maxFret = 24,
  ariaLabel,
  colorMode = "degree",
  labelMode = "degree",
}: Props = $props();

const CELL = 34;
const LEFT = 26;
const NOTE_Y = 42;
const STEP_Y = 78;
const height = 100;

const intervals = $derived(
  singleStringIntervals(openMidi, rootPitchClass, scaleName, maxFret),
);
const frets = $derived(
  Array.from({ length: Math.max(0, Math.floor(maxFret)) + 1 }, (_, i) => i),
);
const width = $derived(LEFT + Math.max(1, Math.floor(maxFret)) * CELL + 26);

function xFor(fret: number): number {
  return LEFT + fret * CELL;
}
</script>

<svg
  class="interval-ruler"
  viewBox={`0 0 ${width} ${height}`}
  role="img"
  aria-label={ariaLabel ?? `${stringName} string ${scaleName} intervals`}
>
  <text class="string-name" x={LEFT} y="14">{stringName}</text>

  {#each frets as fret (fret)}
    {@const x = xFor(fret)}
    <line
      class="fret"
      class:nut={fret === 0}
      x1={x}
      y1="20"
      x2={x}
      y2="58"
    />
    <text class="fret-number" x={x} y="94" text-anchor="middle">{fret}</text>
  {/each}

  {#each intervals as interval, index (interval.fret)}
    {@const x = xFor(interval.fret)}
    {@const toneClass =
      colorMode === "layers"
        ? `layer-${layerForDegree(interval.label)}`
        : `degree-${interval.degree}`}
    {@const displayLabel =
      labelMode === "name" ? pitchClassName(interval.pitchClass) : interval.label}
    <g class="note {toneClass}">
      <circle cx={x} cy={NOTE_Y} r="11" />
      <text x={x} y={NOTE_Y + 3.4} text-anchor="middle">{displayLabel}</text>
    </g>
    {#if interval.stepFromPrevious !== null && index > 0}
      {@const previous = intervals[index - 1]}
      {@const midX =
        previous === undefined
          ? x
          : (xFor(previous.fret) + x) / 2}
      <text class="step" x={midX} y={STEP_Y} text-anchor="middle">
        {interval.stepFromPrevious === 1 ? "H" : "W"}
      </text>
    {/if}
  {/each}
</svg>

<style>
  .interval-ruler {
    display: block;
    width: 100%;
    height: auto;
    padding: 8px 10px;
    border: 1px solid var(--border-subtle);
    border-radius: 12px;
    background: var(--bg-canvas);
    overflow: visible;
  }

  .string-name {
    fill: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 10px;
    letter-spacing: 0.1em;
  }

  .fret {
    stroke: var(--border-subtle);
    stroke-width: 1;
  }

  .fret.nut {
    stroke: var(--text-muted);
    stroke-width: 3;
    stroke-linecap: round;
  }

  .fret-number {
    fill: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 8px;
  }

  .step {
    fill: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 8px;
    font-weight: 600;
  }

  .note {
    --note-tone: var(--color-neutral);
  }

  .note circle {
    fill: var(--note-tone);
    stroke: color-mix(in srgb, var(--bg-canvas) 55%, transparent);
    stroke-width: 1;
  }

  .note text {
    fill: var(--bg-canvas);
    font-family: var(--font-mono);
    font-size: 10px;
    font-weight: 700;
  }

  .root {
    --note-tone: var(--color-primary);
  }

  .third-fifth {
    --note-tone: var(--color-secondary);
  }

  .seventh-extension {
    --note-tone: var(--color-tertiary);
  }

  .neutral {
    --note-tone: var(--color-neutral);
  }

  .degree-1 {
    --note-tone: var(--fret-degree-1);
  }

  .degree-2 {
    --note-tone: var(--fret-degree-2);
  }

  .degree-3 {
    --note-tone: var(--fret-degree-3);
  }

  .degree-4 {
    --note-tone: var(--fret-degree-4);
  }

  .degree-5 {
    --note-tone: var(--fret-degree-5);
  }

  .degree-6 {
    --note-tone: var(--fret-degree-6);
  }

  .degree-7 {
    --note-tone: var(--fret-degree-7);
  }

  .layer-triad {
    --note-tone: var(--fret-layer-triad);
  }

  .layer-pentatonic {
    --note-tone: var(--fret-layer-pentatonic);
  }

  .layer-scale {
    --note-tone: var(--fret-layer-scale);
  }

  .degree-6 text {
    fill: var(--text-primary);
  }

  .neutral text {
    fill: var(--text-primary);
  }
</style>

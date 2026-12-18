<script lang="ts">
import { pitchClassName } from "../../engine/notation";
import { type BarreShape, assignFingers } from "../../engine/technique";
import {
  degreeForPitchClass,
  isDegreeLabel,
  layerForDegree,
} from "./degree-colors";
import {
  barreRect,
  computeFretboardGeometry,
  fretCenterY,
  fretLineY,
  isVisibleFret,
  stringCenterX,
} from "./fretboard";
import type { FretNote, StringMarker } from "./types";

export type FretColorMode = "degree" | "layers";
export type FretLabelMode = "degree" | "name" | "finger";

const STANDARD_TUNING = [40, 45, 50, 55, 59, 64] as const;

interface Props {
  compact?: boolean;
  strings: readonly string[];
  ariaLabel: string;
  frets?: number;
  startFret?: number;
  notes?: readonly FretNote[];
  markers?: readonly StringMarker[];
  fretLabel?: string;
  positionLabel?: string;
  showFretNumbers?: boolean;
  openMarker?: string;
  mutedMarker?: string;
  /** Shows left-hand finger numbers inside the dots instead of note labels. */
  fingerMode?: boolean;
  /** Draws a barre bar across the given strings at the given fret. */
  barre?: BarreShape | null;
  /** Forces the hover lift so the styleguide can preview it without a pointer. */
  hovered?: boolean;
  /** Global styleguide color mode. */
  colorMode?: FretColorMode;
  /** Global styleguide label mode. */
  labelMode?: FretLabelMode;
  /** Key used to derive degrees when a sample label is not a degree token. */
  rootPitchClass?: number;
  /** Open MIDI notes, thickest string first. */
  tuning?: readonly number[];
}

let {
  compact = false,
  strings,
  ariaLabel,
  frets = 5,
  startFret = 1,
  notes = [],
  markers = [],
  fretLabel,
  positionLabel,
  showFretNumbers = false,
  openMarker = "O",
  mutedMarker = "X",
  fingerMode = false,
  barre = null,
  hovered = false,
  colorMode = "degree",
  labelMode = "degree",
  rootPitchClass = 0,
  tuning = STANDARD_TUNING,
}: Props = $props();

const geometry = $derived(computeFretboardGeometry(frets, strings.length));
const lineIndexes = $derived(
  Array.from({ length: frets + 1 }, (_, index) => index),
);
const fretIndexes = $derived(
  Array.from({ length: frets }, (_, index) => index),
);
const stringMarkers = $derived(
  strings.map((_, index) => markers[index] ?? "none"),
);
const visibleNotes = $derived(
  notes.filter(
    (note) =>
      isVisibleFret(note.fret, frets) &&
      note.string >= 0 &&
      note.string < strings.length &&
      !(
        barre !== null &&
        note.fret === barre.fret &&
        note.string >= Math.min(barre.from, barre.to) &&
        note.string <= Math.max(barre.from, barre.to)
      ),
  ),
);
const computedFingers = $derived(
  assignFingers(
    strings.map((_, index) => {
      const note = visibleNotes.find((entry) => entry.string === index);
      return note ? note.fret : null;
    }),
  ),
);
const barreBox = $derived(
  barre === null
    ? null
    : barreRect(
        geometry,
        barre.fret,
        barre.from,
        barre.to,
        frets,
        strings.length,
      ),
);

function pitchClassFor(stringIndex: number, fret: number): number {
  const open = tuning[stringIndex] ?? STANDARD_TUNING[stringIndex] ?? 40;
  return (open + startFret + fret - 1) % 12;
}
</script>

<svg
  class="fretboard" class:compact
  class:hovered
  viewBox={compact?"16 19 238 247":`0 0 ${geometry.width} ${geometry.height}`}
  role="img"
  aria-label={ariaLabel}
>
  <title>{ariaLabel}</title>

  <rect
    class="board-bg"
    x="0"
    y="0"
    width={geometry.width}
    height={geometry.height}
    rx="10"
  ></rect>

  <rect
    class="board-border"
    x="0.75"
    y="0.75"
    width={geometry.width - 1.5}
    height={geometry.height - 1.5}
    rx="9.25"
  ></rect>

  {#if fretLabel}
    <text class="fret-label" x={geometry.left} y="24">{fretLabel}</text>
  {/if}
  {#if positionLabel}
    <text
      class="position-label"
      x={geometry.right}
      y="24"
      text-anchor="end">{positionLabel}</text
    >
  {/if}

  {#each stringMarkers as marker, index (index)}
    {@const x = stringCenterX(geometry, index, strings.length)}
    {#if marker === "open"}
      <text
        class="marker open"
        x={x}
        y={geometry.top - 8}
        text-anchor="middle">{openMarker}</text
      >
    {:else if marker === "muted"}
      <text
        class="marker muted"
        x={x}
        y={geometry.top - 8}
        text-anchor="middle">{mutedMarker}</text
      >
    {/if}
  {/each}

  {#each lineIndexes as line (line)}
    <line
      class="fret-line"
      class:nut={line === 0 && startFret === 1}
      class:top={line === 0}
      x1={geometry.left}
      x2={geometry.right}
      y1={fretLineY(geometry, line, frets)}
      y2={fretLineY(geometry, line, frets)}
    ></line>
  {/each}

  {#each strings as _, index (index)}
    {@const x = stringCenterX(geometry, index, strings.length)}
    <line
      class="string-line"
      x1={x}
      x2={x}
      y1={geometry.top}
      y2={geometry.bottom}
    ></line>
  {/each}

  {#if showFretNumbers}
    {#each fretIndexes as index (index)}
      {@const y = fretCenterY(geometry, index + 1, frets)}
      <text
        class="fret-number"
        x={geometry.left - 18}
        y={y + 3}
        text-anchor="end">{startFret + index}</text
      >
    {/each}
  {/if}

  {#if barreBox}
    <g class="barre">
      <rect
        x={barreBox.x}
        y={barreBox.y}
        width={barreBox.width}
        height={barreBox.height}
        rx={barreBox.height / 2}
      ></rect>
      {#if fingerMode || labelMode === "finger"}
        <text
          class="barre-finger"
          x={barreBox.centerX}
          y={barreBox.y + barreBox.height / 2 + (compact?8:3.4)}
          text-anchor="middle">1</text
        >
      {/if}
    </g>
  {/if}

  {#each visibleNotes as note, noteIndex (`${note.string}-${note.fret}-${noteIndex}`)}
    {@const x = stringCenterX(geometry, note.string, strings.length)}
    {@const y = fretCenterY(geometry, note.fret, frets)}
    {@const pitchClass = pitchClassFor(note.string, note.fret)}
    {@const degree = isDegreeLabel(note.label)
      ? note.label
      : degreeForPitchClass(pitchClass, rootPitchClass)}
    {@const noteTone =
      colorMode === "layers" ? `layer-${layerForDegree(degree)}` : note.tone}
    {@const displayLabel =
      fingerMode || labelMode === "finger"
        ? `${note.finger ?? computedFingers[note.string] ?? degree}`
        : labelMode === "name"
          ? pitchClassName(pitchClass)
          : degree}
    <g class="note {noteTone}">
      {#if note.tone === "progression-shared"}
        <circle class="shared-halo" cx={x} cy={y} r="13"></circle>
      {/if}
      <circle cx={x} cy={y} r={compact?17:10}></circle>
      <text x={x} y={y + (compact?8:3.2)} text-anchor="middle">{displayLabel}</text>
    </g>
  {/each}

  {#each strings as stringName, index (index)}
    {@const x = stringCenterX(geometry, index, strings.length)}
    <text
      class="string-name"
      x={x}
      y={geometry.height - 16}
      text-anchor="middle">{stringName}</text
    >
  {/each}
</svg>

<style>
  .fretboard {
    display: block;
    width: 100%;
    height: auto;
    border-radius: 10px;
    transform: translateY(0);
    transition:
      transform 160ms ease,
      filter 160ms ease;
  }

  .fretboard.hovered {
    transform: translateY(-4px);
    filter: drop-shadow(
      0 8px 16px color-mix(in srgb, var(--color-primary) 16%, transparent)
    );
  }

  .fretboard.hovered .board-bg {
    fill: var(--bg-elevated);
  }

  .fretboard.hovered .board-border {
    stroke: var(--color-primary);
  }

  .fretboard.hovered .fret-line.top {
    stroke: var(--color-primary);
    stroke-width: 5;
    stroke-linecap: round;
    filter: drop-shadow(
      0 0 7px color-mix(in srgb, var(--color-primary) 72%, transparent)
    );
  }

  @media (hover: hover) and (prefers-reduced-motion: no-preference) {
    .fretboard:hover {
      transform: translateY(-4px);
      filter: drop-shadow(
        0 8px 16px color-mix(in srgb, var(--color-primary) 16%, transparent)
      );
    }

    .fretboard:hover .board-bg {
      fill: var(--bg-elevated);
    }

    .fretboard:hover .board-border {
      stroke: var(--color-primary);
    }

    .fretboard:hover .fret-line.top {
      stroke: var(--color-primary);
      stroke-width: 5;
      stroke-linecap: round;
      filter: drop-shadow(
        0 0 7px color-mix(in srgb, var(--color-primary) 72%, transparent)
      );
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .fretboard,
    .board-bg,
    .board-border,
    .fret-line.top {
      transition: none;
    }
  }

  .board-bg {
    fill: var(--bg-canvas);
    transition: fill 160ms ease;
  }

  .board-border {
    fill: none;
    stroke: transparent;
    stroke-width: 1.5;
    pointer-events: none;
    transition: stroke 160ms ease;
  }

  .fret-label,
  .position-label,
  .fret-number,
  .string-name,
  .marker {
    font-family: var(--font-mono);
    font-size: 10px;
  }

  .fret-label,
  .position-label {
    fill: var(--text-muted);
    font-size: 9px;
    letter-spacing: 0.04em;
  }

  .fret-number {
    fill: var(--text-muted);
    font-size: 9px;
  }

  .string-name {
    fill: var(--text-muted);
    font-size: 9px;
    letter-spacing: 0.08em;
  }

  .marker {
    font-size: 11px;
    font-weight: 600;
  }

  .marker.open {
    fill: var(--color-secondary);
  }

  .marker.muted {
    fill: var(--text-muted);
  }

  .fret-line {
    stroke: var(--border-subtle);
    stroke-width: 1;
  }

  .fret-line.nut {
    stroke: var(--text-muted);
    stroke-width: 3;
    stroke-linecap: round;
  }

  .fret-line.top {
    transition:
      stroke 160ms ease,
      stroke-width 160ms ease,
      filter 160ms ease;
  }

  .string-line {
    stroke: color-mix(in srgb, var(--text-muted) 42%, transparent);
    stroke-width: 1;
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
    font-size: 9px;
    font-weight: 700;
  }

  .note.neutral text {
    fill: var(--text-primary);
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

  .progression-tonic {
    --note-tone: var(--fret-progression-tonic);
  }

  .progression-secondary {
    --note-tone: var(--fret-progression-secondary);
  }

  .progression-context {
    --note-tone: var(--fret-progression-context);
  }

  .progression-shared {
    --note-tone: var(--fret-progression-tonic);
  }

  .note .shared-halo {
    fill: none;
    stroke: var(--fret-progression-secondary);
    stroke-width: 2.4;
  }

  .tracked {
    --note-tone: var(--fret-tracked);
  }

  .compact .string-name {display:none;}
  .compact .marker,.compact .note text,.compact .barre-finger {font-size:26px;}
  .compact .barre rect {stroke-width:8;fill:var(--color-primary);}
  .compact .barre-finger {fill:var(--bg-canvas);}
  .compact .string-line,.compact .fret-line {stroke-width:2;}
  .compact.fretboard:hover {transform:none;}
  .barre rect {
    fill: color-mix(in srgb, var(--color-primary) 26%, transparent);
    stroke: var(--color-primary);
    stroke-width: 1.4;
  }

  .barre-finger {
    fill: var(--color-primary);
    font-family: var(--font-mono);
    font-size: 9px;
    font-weight: 700;
  }
</style>

<script lang="ts">
import {
  type HighwaySong,
  type HighwaySongNote,
  latestAttack,
  songAttacks,
} from "../../renderer/highway-songs";
import type { PlaybackClock } from "../../renderer/playback-clock";
import { layerForDegree } from "./degree-colors";
import { markProjection } from "./projection-marker";

/**
 * Static full-neck fretboard in the visual language of
 * `docs/examples/Fretboard.html`: a horizontal neck from the nut to the highest required fret,
 * tapered spacing up to 12 frets and equal spacing on longer necks, wood board, inlay dots and one marker per song
 * position. Markers stay hidden until the shared Mock Loop clock reaches their
 * beat, so the staff and neck agree on when each note sounds.
 */

interface Props {
  song: HighwaySong;
  clock: Pick<PlaybackClock, "loopAt">;
  playing?: boolean;
  ariaLabel?: string;
  colorMode?: "degree" | "layers";
  labelMode?: "degree" | "name" | "none";
}

let {
  song,
  clock,
  playing = true,
  ariaLabel,
  colorMode = "degree",
  labelMode = "name",
}: Props = $props();

const VIEW_WIDTH = 1000;
const VIEW_HEIGHT = 270;
const NUT_X = 70;
const OCTAVE_SPAN = 900;
const STRING_TOP = 34;
const STRING_GAP = 40;
const FRET_COUNT = $derived(Math.max(12, ...song.notes.map((n) => n.fret)));
const BOARD_TOP = STRING_TOP - 16;
const BOARD_HEIGHT = STRING_GAP * 5 + 32;
const OPEN_STRING_X = 48;
const STRING_LABELS = ["e", "B", "G", "D", "A", "E"] as const;

const FRET_WIRES = $derived(
  Array.from({ length: FRET_COUNT + 1 }, (_, index) => index),
);
const FRET_NUMBERS = $derived(
  Array.from({ length: FRET_COUNT }, (_, index) => index + 1),
);
const INLAY_FRETS = $derived(
  [3, 5, 7, 9, 12, 15, 17, 19, 21, 24].filter((f) => f <= FRET_COUNT),
);
const INLAY_ROWS: readonly number[] = [2.5];

/** Boundary of a fret cell, with the reference file's compressed octave taper. */
function fretLineX(fret: number): number {
  if (FRET_COUNT > 12) return NUT_X + (OCTAVE_SPAN * fret) / FRET_COUNT;
  return (
    NUT_X +
    (OCTAVE_SPAN / (1 - 2 ** (-FRET_COUNT / 12))) * (1 - 2 ** (-fret / 12))
  );
}

/** Centre of a fret cell; open strings sit just left of the nut. */
function cellCenterX(fret: number): number {
  return fret === 0
    ? OPEN_STRING_X
    : (fretLineX(fret) + fretLineX(fret - 1)) / 2;
}

/** Row 0 is the high e at the top; song string 0 is the low E at the bottom. */
function stringRowY(string: number): number {
  return STRING_TOP + STRING_GAP * (5 - string);
}

const neckNotes = $derived.by(() => {
  const cells = new Map<string, HighwaySongNote[]>();
  for (const note of song.notes) {
    const key = `${note.string}-${note.fret}`;
    const attacks = cells.get(key);
    if (attacks) attacks.push(note);
    else cells.set(key, [note]);
  }
  return cells;
});

const resolvedAriaLabel = $derived(
  ariaLabel ??
    `${song.title} notes across a static fretboard, revealed on their beat`,
);

let svgEl = $state<SVGSVGElement | null>(null);

$effect(() => {
  const root = svgEl;
  const activeSong = song;
  const activeClock = clock;
  if (!root) {
    return;
  }

  const timeline = songAttacks(activeSong);
  const cells = neckNotes;
  const labels = labelMode;
  const colors = colorMode;
  const entries = Array.from(
    root.querySelectorAll<SVGGElement>(".neck-note"),
  ).map((node) => ({
    node,
    attacks: cells.get(node.dataset.cell ?? "") ?? [],
    text: node.querySelector("text"),
    previous: undefined as HighwaySongNote | undefined,
    lap: -1,
    traversal: -1,
  }));

  const apply = (now: number): void => {
    const position = activeClock.loopAt(now);
    markProjection(root, timeline, position);
    const { lap, traversal } = position;
    const beat =
      position.absoluteBeat < 0 ? position.absoluteBeat : position.beat;
    for (const entry of entries) {
      const { node, attacks, text } = entry;
      const event = latestAttack(attacks, beat);
      node.classList.toggle("revealed", Boolean(event));
      node.classList.toggle("active", !!event && beat - event.beat < 0.25);
      if (
        !event ||
        (event === entry.previous &&
          lap === entry.lap &&
          traversal === entry.traversal)
      )
        continue;
      entry.previous = event;
      entry.lap = lap;
      entry.traversal = traversal;
      const family = event.degree.replace(/^[b#]/, "");
      const layer = layerForDegree(event.degree);
      node.dataset.eventId = event.id;
      node.dataset.lap = String(lap);
      node.dataset.traversal = String(traversal);
      node.dataset.beat = String(event.beat);
      node.style.fill =
        colors === "layers"
          ? `var(--fret-layer-${layer})`
          : `var(--fret-degree-${family})`;
      if (text) {
        text.textContent =
          labels === "degree"
            ? event.degree.replace("b", "♭").replace("#", "♯")
            : event.noteName;
        text.classList.toggle("dark", colors === "layers" || family !== "6");
      }
    }
  };

  apply(performance.now());
  if (!playing) {
    return;
  }

  let frame = 0;
  const tick = (now: number): void => {
    apply(now);
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
});
</script>

<div class="song-neck">
  <svg
    bind:this={svgEl}
    class="neck-svg"
    viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
    role="img"
    aria-label={resolvedAriaLabel}
  >
    <title>{resolvedAriaLabel}</title>
    <desc>
      Horizontal guitar neck from the open strings to fret {FRET_COUNT}. Each song note
      appears on its string and fret when the playhead reaches its beat.
    </desc>

    <rect
      class="neck-wood"
      x={NUT_X}
      y={BOARD_TOP}
      width={fretLineX(FRET_COUNT) - NUT_X}
      height={BOARD_HEIGHT}
      rx="5"
    ></rect>

    {#each FRET_WIRES as fret (fret)}
      <line
        class="neck-fret"
        class:nut={fret === 0}
        x1={fretLineX(fret)}
        y1={BOARD_TOP}
        x2={fretLineX(fret)}
        y2={BOARD_TOP + BOARD_HEIGHT}
      />
    {/each}

    {#each INLAY_FRETS as fret (fret)}
      {@const x = cellCenterX(fret)}
      {@const rows = fret % 12 === 0 ? [1.5, 3.5] : INLAY_ROWS}
      {#each rows as row (row)}
        <circle
          class="neck-inlay"
          cx={x}
          cy={STRING_TOP + STRING_GAP * row}
          r="7"
        />
      {/each}
    {/each}

    {#each STRING_LABELS as label, row (label)}
      {@const y = STRING_TOP + row * STRING_GAP}
      <line
        class="neck-string"
        x1={NUT_X}
        y1={y}
        x2={fretLineX(FRET_COUNT)}
        y2={y}
      />
      <text class="neck-string-label" x="16" y={y + 6} text-anchor="middle">
        {label}
      </text>
    {/each}

    {#each FRET_NUMBERS as fret (fret)}
      {@const x = cellCenterX(fret)}
      <text class="neck-fret-number" x={x} y="14" text-anchor="middle">
        {fret}
      </text>
      <text class="neck-fret-number" x={x} y="266" text-anchor="middle">
        {fret}
      </text>
    {/each}

    {#each neckNotes as [key, attacks] (key)}
      {@const first = attacks[0]}
      {#if first}
        {@const cx = cellCenterX(first.fret)}
        {@const cy = stringRowY(first.string)}
        <g class="neck-note" data-cell={key} data-beat={first.beat} role="presentation">
          <circle class="neck-note-dot" {cx} {cy} r="17" />
          {#if labelMode !== "none"}
            <text class="neck-note-label" x={cx} y={cy + 5} text-anchor="middle"></text>
          {/if}
        </g>
      {/if}
    {/each}
  </svg>
</div>

<style>
  .song-neck {
    width: 100%;
    min-width: 0;
  }

  .neck-svg {
    display: block;
    width: 100%;
    height: auto;
    max-height: var(--neck-limit, 240px);
    border: 1px solid var(--border-subtle);
    border-radius: 12px;
    background: var(--bg-surface);
  }

  .neck-wood {
    fill: var(--bg-elevated);
  }

  .neck-fret {
    stroke: var(--border-subtle);
    stroke-width: 2;
  }

  .neck-fret.nut {
    stroke: var(--text-muted);
    stroke-width: 6;
  }

  .neck-inlay {
    fill: var(--border-subtle);
    opacity: 0.55;
  }

  .neck-string {
    stroke: var(--text-muted);
    stroke-width: 1.4;
    opacity: 0.7;
  }

  .neck-string-label,
  .neck-fret-number {
    fill: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 18px;
  }

  .neck-note {
    opacity: 0;
  }

  :global(.neck-note.revealed) {
    opacity: 1;
  }

  :global(.neck-note.active) .neck-note-dot {
    stroke: var(--text-primary);
    stroke-width: 4;
  }

  .neck-note-label {
    fill: var(--text-primary);
    font-family: var(--font-mono);
    font-size: 18px;
    font-weight: 700;
  }

  .neck-note-label:global(.dark) {
    fill: var(--bg-canvas);
  }
</style>

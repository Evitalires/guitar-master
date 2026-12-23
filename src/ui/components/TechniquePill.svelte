<script lang="ts">
import { articulationLabel } from "../../engine/technique";
import type { Articulation } from "../../engine/types";
import {
  type TechniquePosition,
  type TechniqueState,
  techniqueSize,
} from "./technique-pill";

let {
  positions,
  marks,
  state = "default",
  spans,
}: {
  positions: readonly TechniquePosition[];
  marks: readonly Articulation[];
  state?: TechniqueState;
  /** Duration of each position. When given, the body covers the whole sustain. */
  spans?: readonly number[];
} = $props();
const total = $derived(spans?.reduce((sum, span) => sum + span, 0) ?? 0);
// The icon sits where the next note starts; a lone note keeps it beside its number.
function markLeft(index: number) {
  if (spans && positions.length === 1) return "calc(50% + 40px)";
  if (spans && total > 0) {
    const before = spans.slice(0, index + 1).reduce((sum, v) => sum + v, 0);
    return `${(100 * before) / total}%`;
  }
  return `${positions.length === 1 ? 65 : (100 * (index + 1)) / positions.length}%`;
}
const size = $derived(techniqueSize(positions.length));
let body: HTMLDivElement | undefined;

// Playback may cross a boundary outside Svelte's update cycle.
export function paintState(next: TechniqueState) {
  if (body && body.dataset.state !== next) body.dataset.state = next;
}

type Connector =
  | "slur"
  | "slide"
  | "bend"
  | "wave"
  | "dotted"
  | "harmonic"
  | "mute";

const CONNECTORS: Record<Articulation, Connector> = {
  slide: "slide",
  hammer: "slur",
  pull: "slur",
  bend: "bend",
  vibrato: "wave",
  tap: "dotted",
  harmonic: "harmonic",
  "palm-mute": "mute",
  trill: "wave",
};

/** Standard tablature marks, mirroring the tab legend used by the app. */
const TAB_MARKS: Record<Articulation, string> = {
  slide: "/",
  hammer: "H",
  pull: "P",
  bend: "b",
  vibrato: "~",
  tap: "T",
  harmonic: "◇",
  "palm-mute": "M",
  trill: "tr",
};

const description = $derived(
  marks
    .map((articulation, index) => {
      const from = positions[index]?.label;
      const to = positions[index + 1]?.label;
      const name = articulationLabel(articulation);
      return to
        ? `${name} transition from ${from} to ${to}`
        : `${name} at ${from}`;
    })
    .join(", "),
);
</script>

<div
  bind:this={body}
  class="pill"
  data-state={state}
  class:single={positions.length === 1}
  class:stretched={Boolean(spans)}
  style:width={`var(--pill-width, ${size.width}px)`}
  style:--pill-height={`${size.face}px`}
  style:--pill-lift={`var(--cue-lift, ${size.lift}px)`}
  role="img"
  aria-label={description}
>
  <span class="pill-depth" aria-hidden="true">
    {#each positions as p, i}
      <span class="depth-half {p.tone}" style:flex-grow={spans?.[i]}></span>
    {/each}
  </span>
  <span class="pill-face" aria-hidden="true">
    {#each positions as p, i}
      <span class="half {p.tone}" class:long={p.label.length > 4} data-event-id={p.id} style:flex-grow={spans?.[i]}>
        {#if p.above}<span class="name">{p.above}</span>{/if}
        {p.label}
      </span>
    {/each}
    {#each marks as mark, index}
      {@const connector = CONNECTORS[mark]}
      {@const origin = positions[index]}
      {@const left = markLeft(index)}
      <span class="symbol" style:left={left}>
        {#if connector === "slide"}
          <svg
            class="sym slide-sym"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
          >
            <line x1="6" y1="18" x2="18" y2="6" />
          </svg>
        {:else if connector === "slur"}
          <svg
            class="sym arc-sym"
            viewBox="0 0 48 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
          >
            <path d="M6,16 C12,6 36,6 42,16" />
          </svg>
        {:else if connector === "bend"}
          <svg
            class="sym bend-sym"
            viewBox="0 0 28 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M6,16 Q18,16 18,6 M14,10 L18,6 L22,10" />
          </svg>
        {:else if connector === "wave"}
          <svg
            class="sym wave-sym"
            viewBox="0 0 40 12"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M2,6 Q6,1 10,6 T18,6 T26,6 T34,6 T38,6" />
          </svg>
        {:else if connector === "dotted"}
          <svg
            class="sym arc-sym"
            viewBox="0 0 48 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-dasharray="2 3"
          >
            <path d="M6,16 C12,6 36,6 42,16" />
          </svg>
        {:else if connector === "harmonic"}
          <svg
            class="sym diamond-sym"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
          >
            <rect
              x="3.5"
              y="3.5"
              width="9"
              height="9"
              transform="rotate(45 8 8)"
            />
          </svg>
        {:else if connector === "mute"}
          <svg
            class="sym line-sym"
            viewBox="0 0 40 8"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-dasharray="2 3"
          >
            <line x1="2" y1="4" x2="38" y2="4" />
          </svg>
        {/if}
      </span>
      <span class="badge {origin?.tone ?? ''}" style:left={left}>{TAB_MARKS[mark]}</span>
    {/each}
  </span>
</div>

<style>
  .pill {
    position: relative;
    display: block;
    --pill-depth: var(--pill-lift);
    height: calc(var(--pill-height) + var(--pill-lift));
  }

  .pill-depth,
  .pill-face {
    position: absolute;
    right: 0;
    left: 0;
    display: flex;
    height: var(--pill-height);
    overflow: hidden;
    border-radius: var(--radius-full);
  }

  .pill-depth {
    top: var(--pill-lift);
    z-index: 0;
  }

  .pill-face {
    top: calc(var(--pill-lift) - var(--pill-depth));
    z-index: 1;
    border: 1px solid
      color-mix(in srgb, var(--text-primary) 14%, transparent);
    transition:
      top 140ms ease,
      border-color 140ms ease,
      box-shadow 140ms ease;
  }

  .depth-half {
    display: block;
    height: 100%;
    background: var(--tone-extrusion);
  }

  .half {
    position: relative;
    display: grid;
    min-width: 0;
    height: 100%;
    place-items: center;
    background: var(--tone-top);
    color: var(--text-primary);
    font-family: var(--font-display);
    font-size: 18px;
    font-weight: 700;
    letter-spacing: -0.02em;
    line-height: 1;
  }

  .half + .half {
    box-shadow: inset 1px 0 0
      color-mix(in srgb, var(--bg-canvas) 28%, transparent);
  }

  .single .half {
    padding-right: 35%;
  }

  .pill .half {
    color: var(--highway-pill-ink);
    font-size: 35px;
  }

  .pill .half:is(.slate *, .slate) {
    color: var(--text-primary);
  }

  .pill .badge {
    color: var(--text-primary);
    -webkit-text-stroke: 2px var(--highway-pill-outline);
    paint-order: stroke fill;
  }

  .symbol {
    position: absolute;
    bottom: 2px;
    transform: translateX(-50%);
    z-index: 1;
    display: grid;
    height: 13px;
    place-items: center;
    color: var(--highway-pill-ink);
    pointer-events: none;
  }

  .sym {
    opacity: 0.94;
    filter: drop-shadow(
      0 1px 1px color-mix(in srgb, var(--bg-canvas) 65%, transparent)
    );
  }

  .slide-sym {
    width: 13px;
    height: 13px;
  }

  .arc-sym {
    width: 40px;
    height: 13px;
  }

  .bend-sym {
    width: 18px;
    height: 13px;
  }

  .wave-sym {
    width: 34px;
    height: 10px;
  }

  .diamond-sym {
    width: 12px;
    height: 12px;
  }

  .line-sym {
    width: 36px;
    height: 7px;
  }

  .badge {
    position: absolute;
    top: 3px;
    left: 50%;
    z-index: 2;
    display: grid;
    min-width: 24px;
    height: 24px;
    place-items: center;
    padding: 0 5px;
    border: 1px solid color-mix(in srgb, var(--tone-top) 42%, transparent);
    border-radius: var(--radius-full);
    background: color-mix(in srgb, var(--tone-top) 20%, var(--bg-elevated));
    box-shadow: 0 2px 5px color-mix(in srgb, var(--bg-canvas) 50%, transparent);
    color: color-mix(in srgb, var(--tone-top) 72%, var(--text-primary));
    font-family: var(--font-mono);
    font-size: 18px;
    font-weight: 700;
    line-height: 1;
    transform: translateX(-50%);
    transition: transform 0.2s ease;
  }

  .pill:hover .badge {
    transform: translate(-50%, -1px);
  }

  .pill:is([data-state="active"], [data-state="hit"]) {
    --pill-depth: 2px;
  }

  .pill:is([data-state="active"], [data-state="hit"]) .pill-face {
    border-color: var(--text-primary);
    box-shadow: 0 0 0 2px
      color-mix(in srgb, var(--ring, var(--feedback-hit)) 60%, transparent);
  }

  .pill[data-state="hit"] :is(.half, .depth-half, .badge) {
    --tone-top: var(--feedback-hit);
    --tone-extrusion: var(--highway-chord-hit-bevel);
  }

  .pill[data-state="missed"] :is(.half, .depth-half, .badge) {
    --tone-top: var(--feedback-miss);
    --tone-extrusion: var(--highway-chord-bevel);
  }

  .pill[data-state="missed"] {
    opacity: 0.85;
  }

  .pill[data-state="ghost"] {
    opacity: 0.45;
  }

  .half, .depth-half {
    flex: 1 1 0;
  }

  .pill.stretched :is(.half, .depth-half) {
    min-width: 72px;
  }

  /* Centred numbers, and no padding: face and depth must split at the same x. */
  .pill.stretched .half {
    padding: 0;
  }

  .pill.stretched .depth-half + .depth-half {
    box-shadow: inset 1px 0 0
      color-mix(in srgb, var(--bg-canvas) 28%, transparent);
  }

  .pill.stretched .badge {
    top: 2px;
    min-width: 30px;
    height: 30px;
    font-size: 24px;
  }

  .pill.stretched.single .name {
    left: 50%;
  }

  .half.long {
    font-size: var(--text-caption);
  }

  .name {
    position: absolute;
    top: 1px;
    font-size: 10px;
  }

  .single .name {
    left: 32.5%;
    transform: translateX(-50%);
  }

  .pill[data-state="active"] {
    --ring: var(--feedback-active);
  }

  .amber {
    --tone-top: var(--highway-note-root-top);
    --tone-extrusion: var(--highway-note-root-extrusion);
  }

  .green {
    --tone-top: var(--highway-note-third-top);
    --tone-extrusion: var(--highway-note-third-extrusion);
  }

  .blue {
    --tone-top: var(--highway-note-blue-top);
    --tone-extrusion: var(--highway-note-blue-extrusion);
  }

  .purple {
    --tone-top: var(--highway-note-fifth-top);
    --tone-extrusion: var(--highway-note-fifth-extrusion);
  }

  .teal {
    --tone-top: var(--highway-note-seventh-top);
    --tone-extrusion: var(--highway-note-seventh-extrusion);
  }

  .slate {
    --tone-top: var(--color-neutral);
    --tone-extrusion: var(--border-subtle);
  }

  @media (prefers-reduced-motion: reduce) {
    .pill-face,
    .badge {
      transition: none;
    }
  }
</style>

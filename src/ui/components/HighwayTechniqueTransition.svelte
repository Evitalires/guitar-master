<script lang="ts">
import { articulationLabel } from "../../engine/technique";
import type { Articulation } from "../../engine/types";
import type { TechniqueNote } from "./types";

interface Props {
  articulation: Articulation;
  from: TechniqueNote;
  to: TechniqueNote;
}

let { articulation, from, to }: Props = $props();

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
  "palm-mute": "P.M.",
  trill: "tr",
};

const connector = $derived(CONNECTORS[articulation]);
const mark = $derived(TAB_MARKS[articulation]);
const name = $derived(articulationLabel(articulation));
/** Harmonic tints its badge with the target tone, the rest with the start tone. */
const badgeTone = $derived(articulation === "harmonic" ? to.tone : from.tone);
</script>

<div
  class="transition"
  role="img"
  aria-label={`${name} transition from fret ${from.label} to fret ${to.label}`}
>
  <span class="string" aria-hidden="true"></span>
  <span class="pill-wrap" aria-hidden="true">
    <span class="pill">
      <span class="half left {from.tone}">{from.label}</span>
      <span class="half right {to.tone}">{to.label}</span>
      <span class="symbol">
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
    </span>
    <span class="badge {badgeTone}">{mark}</span>
  </span>
</div>

<style>
  .transition {
    position: relative;
    display: grid;
    min-height: 96px;
    place-items: center;
  }

  .string {
    position: absolute;
    right: 0;
    left: 0;
    top: 50%;
    height: 2px;
    border-radius: 999px;
    background: var(--highway-fret-wire);
  }

  .pill-wrap {
    position: relative;
    z-index: 1;
  }

  .pill {
    position: relative;
    display: flex;
    width: 124px;
    height: 38px;
    overflow: hidden;
    border: 1px solid color-mix(in srgb, var(--text-primary) 14%, transparent);
    border-radius: 999px;
    box-shadow: 0 4px 16px color-mix(in srgb, var(--bg-canvas) 65%, transparent);
  }

  .half {
    display: grid;
    width: 50%;
    height: 100%;
    place-items: center;
    background: linear-gradient(
      135deg,
      var(--tone-top),
      color-mix(in srgb, var(--tone-top) 65%, var(--tone-extrusion))
    );
    color: var(--text-primary);
    font-family: var(--font-display);
    font-size: 14px;
    font-weight: 700;
    letter-spacing: -0.02em;
    line-height: 1;
  }

  .half.left {
    box-shadow: inset -1px 0 0
      color-mix(in srgb, var(--bg-canvas) 28%, transparent);
  }

  .symbol {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    color: var(--text-primary);
    pointer-events: none;
  }

  .sym {
    opacity: 0.94;
    filter: drop-shadow(
      0 1px 1px color-mix(in srgb, var(--bg-canvas) 65%, transparent)
    );
  }

  .slide-sym {
    width: 18px;
    height: 24px;
  }

  .arc-sym {
    width: 48px;
    height: 24px;
  }

  .bend-sym {
    width: 28px;
    height: 24px;
  }

  .wave-sym {
    width: 40px;
    height: 12px;
  }

  .diamond-sym {
    width: 16px;
    height: 16px;
  }

  .line-sym {
    width: 40px;
    height: 8px;
  }

  .badge {
    position: absolute;
    top: -10px;
    left: 50%;
    z-index: 2;
    display: grid;
    min-width: 20px;
    height: 20px;
    place-items: center;
    padding: 0 6px;
    border: 1px solid color-mix(in srgb, var(--tone-top) 42%, transparent);
    border-radius: 999px;
    background: color-mix(in srgb, var(--tone-top) 20%, var(--bg-elevated));
    box-shadow: 0 4px 10px color-mix(in srgb, var(--bg-canvas) 55%, transparent);
    color: color-mix(in srgb, var(--tone-top) 72%, var(--text-primary));
    font-family: var(--font-mono);
    font-size: 10px;
    font-weight: 700;
    line-height: 1;
    transform: translateX(-50%);
    transition: transform 0.2s ease;
  }

  .transition:hover .badge {
    transform: translate(-50%, -1px);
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
</style>

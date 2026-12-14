<script lang="ts">
import { articulationGlyph, articulationLabel } from "../../engine/technique";
import type { Articulation } from "../../engine/types";
import type { TechniqueTone } from "./types";

interface Props {
  articulation: Articulation;
  showLabel?: boolean;
}

let { articulation, showLabel = true }: Props = $props();

/** Mirrors the start tone used by the unified technique pills. */
const TONES: Record<Articulation, TechniqueTone> = {
  slide: "amber",
  hammer: "amber",
  pull: "green",
  bend: "purple",
  vibrato: "green",
  tap: "green",
  harmonic: "green",
  "palm-mute": "slate",
  trill: "purple",
};

const name = $derived(articulationLabel(articulation));
const glyph = $derived(articulationGlyph(articulation));
const tone = $derived(TONES[articulation]);
</script>

<span class="articulation {articulation} {tone}" title={name}>
  <span class="glyph" aria-hidden="true">{glyph}</span>
  {#if showLabel}
    <span class="name">{name}</span>
  {/if}
</span>

<style>
  .articulation {
    --badge-tone: var(--color-neutral);
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 4px 7px 4px 5px;
    border: 1px solid var(--border-subtle);
    border-radius: 8px;
    background: var(--bg-canvas);
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 9px;
    line-height: 1;
  }

  .glyph {
    display: grid;
    min-width: 15px;
    height: 15px;
    place-items: center;
    padding: 0 3px;
    border-radius: 5px;
    background: var(--badge-tone);
    color: var(--text-primary);
    font-size: 9px;
    font-weight: 700;
  }

  .articulation.amber {
    --badge-tone: var(--highway-note-root-top);
  }

  .articulation.green {
    --badge-tone: var(--highway-note-third-top);
  }

  .articulation.blue {
    --badge-tone: var(--highway-note-blue-top);
  }

  .articulation.purple {
    --badge-tone: var(--highway-note-fifth-top);
  }

  .articulation.teal {
    --badge-tone: var(--highway-note-seventh-top);
  }

  .articulation.slate {
    --badge-tone: var(--color-neutral);
  }
</style>

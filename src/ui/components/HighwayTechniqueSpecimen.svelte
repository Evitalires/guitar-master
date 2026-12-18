<script lang="ts">
import { articulationLabel } from "../../engine/technique";
import type { Articulation } from "../../engine/types";
import HighwayTechniqueTransition from "./HighwayTechniqueTransition.svelte";
import type { TechniqueNote } from "./types";

interface Props {
  articulation: Articulation;
  description: string;
  from: TechniqueNote;
  to?: TechniqueNote;
}

let { articulation, description, from, to }: Props = $props();

const name = $derived(articulationLabel(articulation));
</script>

<article class="technique">
  <HighwayTechniqueTransition {articulation} {from} {to} />
  <div class="copy">
    <h4>{name}</h4>
    <p>{description}</p>
  </div>
</article>

<style>
  .technique {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-height: 196px;
    padding: 14px 16px 16px;
    border: 1px solid var(--border-subtle);
    border-radius: 12px;
    background: var(--bg-elevated);
    transition:
      background-color 0.2s ease,
      border-color 0.2s ease;
  }

  .technique:hover {
    border-color: color-mix(in srgb, var(--text-muted) 32%, var(--border-subtle));
    background: color-mix(in srgb, var(--bg-elevated) 92%, var(--text-primary));
  }

  .copy {
    display: grid;
    gap: 6px;
    margin-top: auto;
  }

  h4 {
    margin: 0;
    color: var(--text-primary);
    font-family: var(--font-display);
    font-size: 14px;
    font-weight: 600;
    letter-spacing: -0.01em;
  }

  p {
    margin: 0;
    color: var(--text-muted);
    font-size: 12px;
    line-height: 1.45;
  }
</style>

<script lang="ts">
import type { LegendItem } from "./types";

interface Props {
  items: readonly LegendItem[];
  ariaLabel: string;
}

let { items, ariaLabel }: Props = $props();
</script>

<ul class="interval-legend" aria-label={ariaLabel}>
  {#each items as item (item.label)}
    {@const mark = item.mark ?? "dot"}
    <li class="legend-item">
      <span class="mark {item.tone} {mark}" aria-hidden="true">
        {#if mark === "dot"}
          <span class="dot"></span>
        {:else if mark === "down"}
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M12 4v14m-5-5 5 5 5-5" />
          </svg>
        {:else if mark === "up"}
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M12 20V6m-5 5 5-5 5 5" />
          </svg>
        {:else if mark === "mute"}
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
          >
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
        {:else}
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
          >
            <path d="M9 6v12M15 6v12" stroke-dasharray="2 3" />
          </svg>
        {/if}
      </span>
      <span class="label">{item.label}</span>
    </li>
  {/each}
</ul>

<style>
  .interval-legend {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 16px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .legend-item {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    white-space: nowrap;
  }

  .mark {
    --legend-tone: var(--color-neutral);
    display: inline-grid;
    place-items: center;
    width: 22px;
    height: 22px;
    border: 1px solid
      color-mix(in srgb, var(--legend-tone) 50%, var(--border-subtle));
    border-radius: 6px;
    background: color-mix(in srgb, var(--legend-tone) 14%, transparent);
    color: var(--legend-tone);
  }

  .mark.dot {
    width: 12px;
    height: 12px;
    border: 0;
    background: transparent;
  }

  .dot {
    display: block;
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: var(--legend-tone);
    box-shadow: 0 0 0 2px
      color-mix(in srgb, var(--legend-tone) 20%, transparent);
  }

  .mark svg {
    width: 14px;
    height: 14px;
  }

  .mark.ghost {
    color: var(--text-muted);
  }

  .label {
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 10px;
    letter-spacing: 0.01em;
  }

  .root {
    --legend-tone: var(--color-primary);
  }

  .third-fifth {
    --legend-tone: var(--color-secondary);
  }

  .seventh-extension {
    --legend-tone: var(--color-tertiary);
  }

  .neutral {
    --legend-tone: var(--color-neutral);
  }

  .degree-1 {
    --legend-tone: var(--fret-degree-1);
  }

  .degree-2 {
    --legend-tone: var(--fret-degree-2);
  }

  .degree-3 {
    --legend-tone: var(--fret-degree-3);
  }

  .degree-4 {
    --legend-tone: var(--fret-degree-4);
  }

  .degree-5 {
    --legend-tone: var(--fret-degree-5);
  }

  .degree-6 {
    --legend-tone: var(--fret-degree-6);
  }

  .degree-7 {
    --legend-tone: var(--fret-degree-7);
  }

  .progression-tonic {
    --legend-tone: var(--fret-progression-tonic);
  }

  .progression-secondary {
    --legend-tone: var(--fret-progression-secondary);
  }

  .progression-context {
    --legend-tone: var(--fret-progression-context);
  }

  .progression-shared {
    --legend-tone: var(--fret-progression-tonic);
  }

  .progression-shared .dot {
    box-shadow:
      0 0 0 2px var(--fret-progression-tonic),
      0 0 0 4px var(--fret-progression-secondary);
  }

  .tracked {
    --legend-tone: var(--fret-tracked);
  }
</style>

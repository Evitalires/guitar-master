<script lang="ts">
import type { PracticeDimension } from "./types";

interface Props {
  active: readonly PracticeDimension[];
  ariaLabel?: string;
}

let { active, ariaLabel = "Four practice dimensions" }: Props = $props();

const DIMENSIONS: readonly {
  readonly id: PracticeDimension;
  readonly label: string;
  readonly glyph: string;
}[] = [
  { id: "think", label: "Think", glyph: "T" },
  { id: "read", label: "Read", glyph: "R" },
  { id: "hear", label: "Hear", glyph: "H" },
  { id: "speak", label: "Speak", glyph: "S" },
];
</script>

<div class="four-dim" role="list" aria-label={ariaLabel}>
  {#each DIMENSIONS as dimension (dimension.id)}
    {@const on = active.includes(dimension.id)}
    <span
      class="dim {dimension.id}"
      class:on
      role="listitem"
      aria-label={`${dimension.label}: ${on ? "active" : "inactive"}`}
    >
      <span class="glyph" aria-hidden="true">{dimension.glyph}</span>
      <span class="label">{dimension.label}</span>
    </span>
  {/each}
</div>

<style>
  .four-dim {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .dim {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 4px 8px 4px 4px;
    border: 1px solid var(--border-subtle);
    border-radius: 999px;
    background: var(--bg-canvas);
    color: var(--text-muted);
  }

  .glyph {
    display: grid;
    place-items: center;
    width: 17px;
    height: 17px;
    border-radius: 50%;
    background: var(--bg-elevated);
    font-family: var(--font-mono);
    font-size: 9px;
    font-weight: 700;
  }

  .label {
    font-family: var(--font-mono);
    font-size: 9px;
    letter-spacing: 0.04em;
  }

  .dim.on {
    border-color: currentColor;
  }

  .dim.think.on {
    color: var(--color-primary);
  }

  .dim.read.on {
    color: var(--color-secondary);
  }

  .dim.hear.on {
    color: var(--color-tertiary);
  }

  .dim.speak.on {
    color: var(--color-danger);
  }
</style>

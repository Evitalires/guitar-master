<script lang="ts">
import type { StrumBeat } from "./types";

interface Props {
  beats: readonly StrumBeat[];
  label: string;
  beatCount?: number;
}

let { beats, label, beatCount = 6 }: Props = $props();

const columns = $derived(
  Array.from({ length: beatCount }, (_, index) => {
    const beatNumber = index + 1;
    const data = beats.find((beat) => beat.beat === beatNumber);
    return {
      beat: beatNumber,
      stroke: data?.stroke ?? "none",
      accent: data?.accent ?? false,
      glyph: data?.glyph,
      tone: data?.tone,
    };
  }),
);
</script>

<div
  class="strum-pattern"
  style={`--beat-count:${beatCount}`}
  role="img"
  aria-label={label}
>
  <span class="beat-range">Beats 1–{beatCount}</span>
  {#each columns as column (column.beat)}
    <div class="beat-column">
      <span class="accent" class:on={column.accent} aria-hidden="true">></span>
      <span class="beat-number">{column.beat}</span>
      <span
        class="cell {column.stroke} {column.tone ?? ''}"
        class:accented={column.accent}
        aria-hidden="true"
      >
        {#if column.stroke === "down"}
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
        {:else if column.stroke === "up"}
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
        {:else if column.stroke === "mute"}
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
          >
            <path d="m7 7 10 10M17 7 7 17" />
          </svg>
        {:else if column.stroke === "ghost"}
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
          >
            <path d="M9 7v10M15 7v10" stroke-dasharray="2 3" />
          </svg>
        {:else if column.stroke === "pluck"}
          <span class="glyph">{column.glyph ?? ""}</span>
        {/if}
      </span>
    </div>
  {/each}
</div>

<style>
  .strum-pattern {
    display: grid;
    grid-template-columns: repeat(var(--beat-count), minmax(0, 1fr));
    gap: 6px;
    padding: 14px 16px;
    border: 1px solid var(--border-subtle);
    border-radius: 12px;
    background: var(--bg-canvas);
  }

  .beat-column {
    display: grid;
    justify-items: center;
    gap: 5px;
    min-width: 0;
  }

  .beat-range {
    grid-column: 1 / -1;
    justify-self: start;
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 8px;
    font-weight: 600;
    letter-spacing: 0.14em;
    line-height: 1;
    text-transform: uppercase;
  }

  .accent {
    height: 12px;
    color: var(--color-primary);
    font-family: var(--font-mono);
    font-size: 11px;
    font-weight: 700;
    line-height: 1;
    opacity: 0;
  }

  .accent.on {
    opacity: 1;
  }

  .beat-number {
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 10px;
    line-height: 1;
  }

  .cell {
    --strum-tone: var(--text-muted);
    display: grid;
    place-items: center;
    width: 100%;
    max-width: 44px;
    aspect-ratio: 1;
    border: 1px solid
      color-mix(in srgb, var(--strum-tone) 42%, var(--border-subtle));
    border-radius: 8px;
    background: color-mix(in srgb, var(--strum-tone) 10%, var(--bg-elevated));
    color: var(--strum-tone);
  }

  .cell.accented {
    box-shadow: 0 0 0 1px
      color-mix(in srgb, var(--strum-tone) 25%, transparent);
  }

  .cell svg {
    width: 18px;
    height: 18px;
  }

  .glyph {
    font-family: var(--font-mono);
    font-size: 12px;
    font-weight: 600;
    line-height: 1;
  }

  .down {
    --strum-tone: var(--color-primary);
  }

  .up {
    --strum-tone: var(--color-secondary);
  }

  .mute {
    --strum-tone: var(--color-tertiary);
  }

  .ghost {
    --strum-tone: var(--text-primary);
    border-style: dashed;
  }

  .pluck {
    --strum-tone: var(--color-primary);
  }

  .root {
    --strum-tone: var(--color-primary);
  }

  .third-fifth {
    --strum-tone: var(--color-secondary);
  }

  .seventh-extension {
    --strum-tone: var(--color-tertiary);
  }

  .neutral {
    --strum-tone: var(--color-neutral);
  }
</style>

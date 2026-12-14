<script lang="ts">
import IconBadge from "./IconBadge.svelte";
import type { TransportToggle } from "./types";

interface Props {
  playing: boolean;
  playLabel: string;
  tempoLabel: string;
  levelsLabel: string;
  toggles: readonly TransportToggle[];
  tempo?: number;
  tempoMin?: number;
  tempoMax?: number;
  levels?: readonly number[];
  onTogglePlay?: () => void;
  onTempoChange?: (value: number) => void;
}

let {
  playing,
  playLabel,
  tempoLabel,
  levelsLabel,
  toggles,
  tempo = $bindable(72),
  tempoMin = 25,
  tempoMax = 150,
  levels = [],
  onTogglePlay,
  onTempoChange,
}: Props = $props();

const toneCycle = ["primary", "secondary", "tertiary"] as const;

const bars = $derived(
  levels.map((level, index) => ({
    height: Math.max(4, Math.min(100, level * 100)),
    tone: toneCycle[index % toneCycle.length] ?? "primary",
  })),
);

function handleTempo(event: Event): void {
  const input = event.currentTarget as HTMLInputElement;
  tempo = Number(input.value);
  onTempoChange?.(tempo);
}
</script>

<div class="transport-bar">
  <IconBadge
    tone="primary"
    label={playLabel}
    active={playing}
    onclick={onTogglePlay}
  >
    {#if playing}
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        aria-hidden="true"
      >
        <path d="M8 5v14M16 5v14" />
      </svg>
    {:else}
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="m8 5 11 7-11 7z" fill="currentColor" stroke="none" />
      </svg>
    {/if}
  </IconBadge>

  <div class="tempo">
    <div class="tempo-head">
      <span class="tempo-label">{tempoLabel}</span>
      <span class="tempo-value">{tempo}%</span>
    </div>
    <input
      class="tempo-range"
      type="range"
      min={tempoMin}
      max={tempoMax}
      value={tempo}
      aria-label={tempoLabel}
      oninput={handleTempo}
    />
  </div>

  <div class="levels" role="img" aria-label={levelsLabel}>
    {#each bars as bar, index (index)}
      <span
        class="level {bar.tone}"
        style={`height:${bar.height}%`}
        aria-hidden="true"
      ></span>
    {/each}
  </div>

  <div class="toggles">
    {#each toggles as toggle (toggle.id)}
      <IconBadge
        tone={toggle.tone}
        label={toggle.label}
        active={toggle.active}
        onclick={toggle.onToggle}
      >
        {#if toggle.icon === "loop"}
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M4 8h12a4 4 0 0 1 0 8H8" />
            <path d="m8 4-4 4 4 4M16 20l4-4-4-4" />
          </svg>
        {:else if toggle.icon === "metronome"}
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M9 4h6l4 16H5z" />
            <path d="m12 16 2-8" />
          </svg>
        {:else}
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <rect x="9" y="3" width="6" height="11" rx="3" />
            <path d="M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6" />
          </svg>
        {/if}
      </IconBadge>
    {/each}
  </div>
</div>

<style>
  .transport-bar {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 10px 14px;
    border: 1px solid var(--border-subtle);
    border-radius: 16px;
    background: color-mix(in srgb, var(--bg-surface) 96%, transparent);
    box-shadow: 0 14px 34px
      color-mix(in srgb, var(--bg-canvas) 55%, transparent);
    backdrop-filter: blur(14px);
  }

  .tempo {
    display: grid;
    gap: 5px;
    width: clamp(130px, 18vw, 210px);
    flex: none;
  }

  .tempo-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .tempo-label {
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 9px;
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }

  .tempo-value {
    color: var(--color-primary);
    font-family: var(--font-mono);
    font-size: 10px;
    font-weight: 600;
  }

  .tempo-range {
    width: 100%;
    height: 4px;
    margin: 0;
    border-radius: 999px;
    background: var(--bg-elevated);
    accent-color: var(--color-primary);
    cursor: pointer;
    appearance: none;
  }

  .tempo-range::-webkit-slider-thumb {
    width: 12px;
    height: 12px;
    border: 0;
    border-radius: 50%;
    background: var(--color-primary);
    appearance: none;
  }

  .tempo-range:focus-visible {
    outline: 2px solid var(--color-primary);
    outline-offset: 3px;
  }

  .levels {
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: center;
    gap: 3px;
    height: 34px;
    min-width: 0;
    overflow: hidden;
  }

  .level {
    width: 4px;
    min-height: 4px;
    border-radius: 999px;
    background: var(--text-muted);
  }

  .level.primary {
    background: var(--color-primary);
  }

  .level.secondary {
    background: var(--color-secondary);
  }

  .level.tertiary {
    background: var(--color-tertiary);
  }

  .toggles {
    display: flex;
    flex: none;
    align-items: center;
    gap: 6px;
  }

  @media (max-width: 720px) {
    .transport-bar {
      flex-wrap: wrap;
      gap: 10px;
    }

    .tempo {
      flex: 1;
      width: auto;
    }

    .levels {
      order: 4;
      flex-basis: 100%;
      height: 24px;
    }
  }
</style>

<script lang="ts">
import type { DrumGroove } from "./types";

interface Props {
  grooves: readonly DrumGroove[];
  selectedId: string;
  ariaLabel?: string;
  onSelect?: (id: string) => void;
}

let {
  grooves,
  selectedId,
  ariaLabel = "Drum groove selector (preview only)",
  onSelect,
}: Props = $props();

const selected = $derived(
  grooves.find((groove) => groove.id === selectedId) ?? grooves[0],
);
</script>

<div class="groove-selector" role="group" aria-label={ariaLabel}>
  <div class="head">
    <span class="kicker">Mock · Phase 2</span>
    <span class="mock-note">Groove audio arrives in Phase 2.</span>
  </div>

  <div class="grooves">
    {#each grooves as groove (groove.id)}
      <button
        type="button"
        class="groove"
        class:active={groove.id === selectedId}
        aria-pressed={groove.id === selectedId}
        onclick={() => onSelect?.(groove.id)}
      >
        <span class="name">{groove.name}</span>
        <span class="meta">{groove.bpm} BPM · {groove.feel}</span>
      </button>
    {/each}
  </div>

  {#if selected}
    <div class="lane" aria-label={`${selected.name} pattern preview`}>
      {#each selected.pattern as step, index (index)}
        <span
          class="step"
          class:accent={step === 2}
          class:ghost={step === 1}
          class:beat={index % 4 === 0}
        ></span>
      {/each}
    </div>
    <p class="readout">
      {selected.name} · {selected.bpm} BPM · {selected.feel}
    </p>
  {/if}
</div>

<style>
  .groove-selector {
    display: grid;
    gap: 12px;
    padding: 14px;
    border: 1px solid var(--border-subtle);
    border-radius: 14px;
    background: var(--bg-canvas);
  }

  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
  }

  .kicker,
  .mock-note {
    font-family: var(--font-mono);
    font-size: 8px;
    letter-spacing: 0.12em;
    text-transform: uppercase;
  }

  .kicker {
    color: var(--text-muted);
  }

  .mock-note {
    color: var(--color-tertiary);
    letter-spacing: 0.04em;
    text-transform: none;
  }

  .grooves {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
    gap: 8px;
  }

  .groove {
    display: grid;
    gap: 3px;
    padding: 9px 10px;
    border: 1px solid var(--border-subtle);
    border-radius: 10px;
    background: var(--bg-surface);
    color: var(--text-primary);
    text-align: left;
    cursor: pointer;
    transition:
      border-color 140ms ease,
      background-color 140ms ease;
  }

  .groove:hover,
  .groove:focus-visible {
    border-color: var(--color-primary);
    outline: none;
  }

  .groove.active {
    border-color: var(--color-primary);
    background: var(--bg-elevated);
  }

  .name {
    font-family: var(--font-display);
    font-size: 13px;
  }

  .meta {
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 8px;
  }

  .lane {
    display: grid;
    grid-template-columns: repeat(16, minmax(0, 1fr));
    gap: 3px;
    padding: 8px;
    border: 1px solid var(--border-subtle);
    border-radius: 8px;
    background: var(--bg-surface);
  }

  .step {
    height: 26px;
    border-radius: 3px;
    background: var(--bg-canvas);
  }

  .step.beat {
    background: var(--border-subtle);
  }

  .step.ghost {
    background: color-mix(in srgb, var(--color-secondary) 40%, var(--bg-canvas));
  }

  .step.accent {
    background: var(--color-primary);
  }

  .readout {
    margin: 0;
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 9px;
  }
</style>

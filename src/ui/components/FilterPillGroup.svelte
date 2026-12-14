<script lang="ts">
import type { Snippet } from "svelte";
import type { FilterGroupData } from "./types";

interface Props {
  groups: readonly FilterGroupData[];
  legend?: Snippet;
  ariaLabel?: string;
  onSelect?: (groupId: string, optionId: string) => void;
}

let { groups, legend, ariaLabel, onSelect }: Props = $props();
</script>

<div class="filter-panel" role="group" aria-label={ariaLabel}>
  <div class="groups">
    {#each groups as group (group.id)}
      <div class="filter-group">
        <span class="filter-label">{group.label}</span>
        <div class="options">
          {#each group.options as option (option.id)}
            <button
              type="button"
              class="pill"
              class:active={option.id === group.value}
              aria-pressed={option.id === group.value}
              onclick={() => onSelect?.(group.id, option.id)}
            >
              {option.label}
            </button>
          {/each}
        </div>
      </div>
    {/each}
  </div>

  {#if legend}
    <div class="legend">{@render legend()}</div>
  {/if}
</div>

<style>
  .filter-panel {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 18px 28px;
    padding: 14px 16px;
    border: 1px solid var(--border-subtle);
    border-radius: 14px;
    background: var(--bg-surface);
  }

  .groups {
    display: grid;
    gap: 10px;
    flex: 1;
    min-width: min(100%, 320px);
  }

  .filter-group {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
  }

  .filter-label {
    min-width: 62px;
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 9px;
    font-weight: 600;
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }

  .options {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }

  .pill {
    min-height: 30px;
    padding: 0 11px;
    border: 1px solid var(--border-subtle);
    border-radius: 7px;
    background: var(--bg-elevated);
    color: var(--text-muted);
    font-family: var(--font-body);
    font-size: 12px;
    font-weight: 500;
    white-space: nowrap;
    cursor: pointer;
    transition:
      background-color 140ms ease,
      border-color 140ms ease,
      color 140ms ease;
  }

  .pill:hover {
    border-color: color-mix(in srgb, var(--color-primary) 55%, transparent);
    color: var(--text-primary);
  }

  .pill:focus-visible {
    outline: 2px solid var(--color-primary);
    outline-offset: 2px;
  }

  .pill.active {
    border-color: var(--color-primary);
    background: var(--color-primary);
    color: var(--bg-canvas);
    font-weight: 600;
  }

  .legend {
    display: flex;
    align-items: center;
    gap: 16px;
    margin-left: auto;
  }

  @media (max-width: 720px) {
    .legend {
      width: 100%;
      margin-left: 0;
      padding-top: 12px;
      border-top: 1px solid var(--border-subtle);
    }
  }
</style>

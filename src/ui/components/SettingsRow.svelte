<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  label: string;
  description?: string;
  forId?: string;
  dataPart?: string;
  children: Snippet;
}

let { label, description, forId, dataPart, children }: Props = $props();
</script>

<div class="ui-settings-row" data-part={dataPart}>
  <div class="ui-settings-row-text">
    {#if forId}
      <label class="ui-settings-row-label" for={forId}>{label}</label>
    {:else}
      <span class="ui-settings-row-label">{label}</span>
    {/if}
    {#if description}
      <span class="ui-settings-row-desc">{description}</span>
    {/if}
  </div>
  <div class="ui-settings-row-control">
    {@render children()}
  </div>
</div>

<style>
  .ui-settings-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(120px, 230px);
    align-items: center;
    gap: var(--space-3);
    min-width: 0;
    min-height: 52px;
    padding-block: var(--space-2);
  }

  .ui-settings-row-text {
    display: grid;
    gap: 2px;
    min-width: 0;
  }

  .ui-settings-row-label {
    color: var(--text-primary);
    font-family: var(--font-body);
    font-size: var(--text-label);
    font-weight: 500;
    line-height: 1.35;
    overflow-wrap: anywhere;
  }

  .ui-settings-row-desc {
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: 1.45;
    overflow-wrap: anywhere;
  }

  .ui-settings-row-control {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: var(--space-2);
    min-width: 0;
    max-width: 100%;
  }

  .ui-settings-row-control > :global(*) {
    min-width: 0;
    max-width: 100%;
  }

  @media (max-width: 560px) {
    .ui-settings-row {
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-2);
      align-items: stretch;
      padding-block: var(--space-3);
    }

    .ui-settings-row-control {
      justify-content: flex-start;
    }

    .ui-settings-row-control > :global(.ui-select),
    .ui-settings-row-control > :global(.ui-field),
    .ui-settings-row-control > :global(.ui-slider) {
      width: 100%;
    }
  }
</style>

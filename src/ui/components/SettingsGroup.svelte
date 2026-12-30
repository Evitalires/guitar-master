<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  title?: string;
  description?: string;
  dataPart?: string;
  children: Snippet;
}

let { title, description, dataPart, children }: Props = $props();
</script>

<section class="ui-settings-group" data-part={dataPart}>
  {#if title || description}
    <header class="ui-settings-group-head">
      {#if title}
        <h3 class="ui-settings-group-title">{title}</h3>
      {/if}
      {#if description}
        <p class="ui-settings-group-desc">{description}</p>
      {/if}
    </header>
  {/if}
  <div class="ui-settings-group-body">
    {@render children()}
  </div>
</section>

<style>
  .ui-settings-group {
    display: grid;
    gap: var(--space-3);
    min-width: 0;
    padding: var(--space-4);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-lg);
    background: color-mix(in srgb, var(--bg-surface) 78%, transparent);
  }

  .ui-settings-group-head {
    display: grid;
    gap: var(--space-1);
    min-width: 0;
  }

  .ui-settings-group-title {
    margin: 0;
    color: var(--text-primary);
    font-family: var(--font-display);
    font-size: var(--text-label);
    font-weight: 600;
    letter-spacing: 0.02em;
    overflow-wrap: anywhere;
  }

  .ui-settings-group-desc {
    margin: 0;
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: 1.45;
    overflow-wrap: anywhere;
  }

  .ui-settings-group-body {
    display: grid;
    gap: var(--space-1);
    min-width: 0;
  }

  .ui-settings-group-body > :global(.ui-settings-row + .ui-settings-row) {
    border-top: 1px solid color-mix(in srgb, var(--border-subtle) 64%, transparent);
  }

  .ui-settings-group-body > :global(.ui-settings-help) {
    margin: 0;
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: 1.45;
    overflow-wrap: anywhere;
  }
</style>

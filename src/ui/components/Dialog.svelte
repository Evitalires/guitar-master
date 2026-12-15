<script lang="ts">
import type { Snippet } from "svelte";
import Button from "./Button.svelte";

interface Props {
  open?: boolean;
  title: string;
  description?: string;
  closeLabel?: string;
  children?: Snippet;
  onClose?: () => void;
}

let {
  open = $bindable(false),
  title,
  description,
  closeLabel = "Close",
  children,
  onClose,
}: Props = $props();

function close(): void {
  open = false;
  onClose?.();
}
</script>

{#if open}
  <div class="ui-dialog-backdrop" role="presentation">
    <div
      class="ui-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ui-dialog-title"
    >
      <header class="ui-dialog-head">
        <h4 id="ui-dialog-title">{title}</h4>
        <Button variant="outlined" onclick={close}>{closeLabel}</Button>
      </header>
      {#if description}
        <p class="ui-dialog-desc">{description}</p>
      {/if}
      {#if children}
        <div class="ui-dialog-body">
          {@render children()}
        </div>
      {/if}
    </div>
  </div>
{/if}

<style>
  .ui-dialog-backdrop {
    position: fixed;
    inset: 0;
    display: grid;
    place-items: center;
    padding: var(--space-4);
    background: rgb(0 0 0 / 0.6);
    z-index: 50;
  }

  .ui-dialog {
    width: min(440px, 100%);
    display: grid;
    gap: var(--space-3);
    padding: var(--space-4);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-lg);
    background: var(--bg-surface);
    box-shadow: var(--shadow-elevated);
  }

  .ui-dialog-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
  }

  .ui-dialog-head h4 {
    margin: 0;
    font-size: var(--text-emphasis);
    color: var(--text-primary);
  }

  .ui-dialog-desc {
    margin: 0;
    color: var(--text-muted);
    font-size: var(--text-label);
  }

  .ui-dialog-body {
    display: grid;
    gap: var(--space-2);
  }
</style>

<script lang="ts">
import Button from "./Button.svelte";

interface Props {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

let { title, description, actionLabel, onAction }: Props = $props();
</script>

<div class="ui-empty">
  <h4 class="ui-empty-title">{title}</h4>
  <p class="ui-empty-desc">{description}</p>
  {#if actionLabel && onAction}
    <Button onclick={onAction}>{actionLabel}</Button>
  {/if}
</div>

<style>
  .ui-empty {
    display: grid;
    justify-items: center;
    gap: var(--space-2);
    padding: var(--space-6);
    border: 1px dashed var(--border-subtle);
    border-radius: var(--radius-lg);
    background: var(--bg-surface);
    text-align: center;
  }

  .ui-empty-title {
    margin: 0;
    color: var(--text-primary);
    font-size: var(--text-body);
  }

  .ui-empty-desc {
    margin: 0;
    max-width: 42ch;
    color: var(--text-muted);
    font-size: var(--text-caption);
  }
</style>

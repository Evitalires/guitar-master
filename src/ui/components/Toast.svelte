<script lang="ts">
interface Props {
  message: string;
  tone?: "info" | "success" | "warning";
  actionLabel?: string;
  onAction?: () => void;
}

let { message, tone = "info", actionLabel, onAction }: Props = $props();
</script>

<div class={`ui-toast ${tone}`} role="status" aria-live="polite">
  <span class="ui-toast-msg">{message}</span>
  {#if actionLabel && onAction}
    <button type="button" class="ui-toast-action" onclick={onAction}>
      {actionLabel}
    </button>
  {/if}
</div>

<style>
  .ui-toast {
    display: inline-flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--border-subtle);
    border-left-width: 3px;
    border-radius: var(--radius-md);
    background: var(--bg-elevated);
    color: var(--text-primary);
    font-size: var(--text-caption);
    box-shadow: var(--shadow-surface);
  }

  .ui-toast.info {
    border-left-color: var(--color-primary);
  }

  .ui-toast.success {
    border-left-color: var(--color-secondary);
  }

  .ui-toast.warning {
    border-left-color: var(--color-danger);
  }

  .ui-toast-action {
    border: 0;
    background: transparent;
    color: var(--color-primary);
    font-family: var(--font-mono);
    font-size: var(--text-caption);
    font-weight: 600;
    cursor: pointer;
  }
</style>

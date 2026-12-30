<script lang="ts">
interface Props {
  label: string;
  checked?: boolean;
  disabled?: boolean;
  description?: string;
  hideLabel?: boolean;
  dataPart?: string;
  onchange?: (checked: boolean) => void;
}

let {
  label,
  checked = $bindable(false),
  disabled = false,
  description,
  hideLabel = false,
  dataPart,
  onchange,
}: Props = $props();

function toggle(): void {
  if (disabled) return;
  checked = !checked;
  onchange?.(checked);
}
</script>

<button
  type="button"
  class="ui-switch"
  class:checked
  class:compact={hideLabel}
  role="switch"
  aria-checked={checked}
  aria-label={hideLabel ? label : undefined}
  data-part={dataPart}
  {disabled}
  onclick={toggle}
>
  {#if !hideLabel}
    <span class="ui-switch-text">
      <span class="ui-switch-label">{label}</span>
      {#if description}
        <span class="ui-switch-desc">{description}</span>
      {/if}
    </span>
  {/if}
  <span class="ui-switch-track" aria-hidden="true">
    <span class="ui-switch-thumb"></span>
  </span>
</button>

<style>
  .ui-switch {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    width: 100%;
    min-height: 52px;
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    background: var(--bg-surface);
    color: var(--text-primary);
    font-family: var(--font-body);
    text-align: left;
    cursor: pointer;
    transition: border-color var(--duration-fast) ease;
  }

  .ui-switch:hover:not(:disabled) {
    border-color: var(--color-primary);
  }

  .ui-switch:focus-visible {
    outline: none;
    box-shadow: var(--focus-ring);
  }

  .ui-switch:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .ui-switch.compact {
    justify-content: center;
    width: auto;
    min-width: 44px;
    min-height: 44px;
    padding: 0 var(--space-1);
    border: 0;
    border-radius: var(--radius-full);
    background: transparent;
  }

  .ui-switch.compact:hover:not(:disabled) {
    background: color-mix(in srgb, var(--bg-elevated) 55%, transparent);
  }

  .ui-switch.compact:focus-visible {
    box-shadow: var(--focus-ring);
  }

  .ui-switch-text {
    display: grid;
    gap: 2px;
    min-width: 0;
  }

  .ui-switch-label {
    font-size: var(--text-label);
    font-weight: 500;
    overflow-wrap: anywhere;
  }

  .ui-switch-desc {
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: 1.4;
    overflow-wrap: anywhere;
  }

  .ui-switch-track {
    position: relative;
    flex: 0 0 auto;
    width: 38px;
    height: 22px;
    border-radius: var(--radius-full);
    background: var(--bg-elevated);
    border: 1px solid var(--border-subtle);
    transition: background var(--duration-fast) ease, border-color var(--duration-fast) ease;
  }

  .ui-switch.checked .ui-switch-track {
    background: var(--color-primary);
    border-color: var(--color-primary);
  }

  .ui-switch-thumb {
    position: absolute;
    top: 2px;
    left: 2px;
    width: 16px;
    height: 16px;
    border-radius: var(--radius-full);
    background: var(--text-primary);
    transition: transform var(--duration-fast) ease;
  }

  .ui-switch.checked .ui-switch-thumb {
    transform: translateX(16px);
    background: var(--bg-canvas);
  }

  @media (prefers-reduced-motion: reduce) {
    .ui-switch,
    .ui-switch-track,
    .ui-switch-thumb {
      transition: none;
    }
  }
</style>

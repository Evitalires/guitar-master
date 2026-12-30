<script lang="ts">
interface Props {
  label: string;
  checked?: boolean;
  disabled?: boolean;
  description?: string;
  dataPart?: string;
  onchange?: (checked: boolean) => void;
}

let {
  label,
  checked = $bindable(false),
  disabled = false,
  description,
  dataPart,
  onchange,
}: Props = $props();

function handleChange(
  event: Event & { currentTarget: HTMLInputElement },
): void {
  checked = event.currentTarget.checked;
  onchange?.(checked);
}
</script>

<label class="ui-checkbox" class:disabled data-part={dataPart}>
  <input
    class="ui-checkbox-input"
    type="checkbox"
    checked={checked}
    disabled={disabled}
    onchange={handleChange}
  />
  <span class="ui-checkbox-box" aria-hidden="true">
    {#if checked}
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
      </svg>
    {/if}
  </span>
  <span class="ui-checkbox-text">
    <span class="ui-checkbox-label">{label}</span>
    {#if description}
      <span class="ui-checkbox-desc">{description}</span>
    {/if}
  </span>
</label>

<style>
  .ui-checkbox {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 40px;
    padding-block: var(--space-1);
    color: var(--text-primary);
    font-size: var(--text-label);
    cursor: pointer;
    user-select: none;
  }

  .ui-checkbox-text {
    display: grid;
    gap: 2px;
    min-width: 0;
  }

  .ui-checkbox-desc {
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: 1.4;
    overflow-wrap: anywhere;
  }

  .ui-checkbox.disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .ui-checkbox-input {
    position: absolute;
    opacity: 0;
    width: 1px;
    height: 1px;
  }

  .ui-checkbox-box {
    display: grid;
    place-items: center;
    flex: none;
    width: 18px;
    height: 18px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--border-subtle);
    background: var(--bg-surface);
    color: var(--bg-canvas);
    transition: background var(--duration-fast) ease, border-color var(--duration-fast) ease;
  }

  .ui-checkbox-box svg {
    width: 12px;
    height: 12px;
  }

  .ui-checkbox-input:checked + .ui-checkbox-box {
    background: var(--color-primary);
    border-color: var(--color-primary);
  }

  .ui-checkbox-input:focus-visible + .ui-checkbox-box {
    box-shadow: var(--focus-ring);
  }

  @media (prefers-reduced-motion: reduce) {
    .ui-checkbox-box {
      transition: none;
    }
  }
</style>

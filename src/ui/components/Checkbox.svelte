<script lang="ts">
interface Props {
  label: string;
  checked?: boolean;
  disabled?: boolean;
}

let { label, checked = $bindable(false), disabled = false }: Props = $props();
</script>

<label class="ui-checkbox" class:disabled>
  <input
    class="ui-checkbox-input"
    type="checkbox"
    bind:checked
    {disabled}
  />
  <span class="ui-checkbox-box" aria-hidden="true">
    {#if checked}
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
      </svg>
    {/if}
  </span>
  <span class="ui-checkbox-label">{label}</span>
</label>

<style>
  .ui-checkbox {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    color: var(--text-primary);
    font-size: var(--text-label);
    cursor: pointer;
    user-select: none;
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
</style>

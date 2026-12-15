<script lang="ts">
interface SelectOption {
  readonly value: string;
  readonly label: string;
}

interface Props {
  label: string;
  options: readonly SelectOption[];
  value?: string;
  disabled?: boolean;
  id?: string;
}

let {
  label,
  options,
  value = $bindable(""),
  disabled = false,
  id = "ui-select",
}: Props = $props();
</script>

<div class="ui-select">
  <label class="ui-select-label" for={id}>{label}</label>
  <select {id} class="ui-select-control" bind:value {disabled}>
    {#each options as option (option.value)}
      <option value={option.value}>{option.label}</option>
    {/each}
  </select>
</div>

<style>
  .ui-select {
    display: grid;
    gap: var(--space-1);
  }

  .ui-select-label {
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: var(--text-caption);
  }

  .ui-select-control {
    min-height: 36px;
    padding: 0 var(--space-3);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    background: var(--bg-surface);
    color: var(--text-primary);
    font-family: var(--font-body);
    font-size: var(--text-label);
    cursor: pointer;
  }

  .ui-select-control:focus-visible {
    outline: none;
    box-shadow: var(--focus-ring);
  }

  .ui-select-control:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
</style>

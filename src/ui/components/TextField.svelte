<script lang="ts">
interface Props {
  label: string;
  value?: string;
  placeholder?: string;
  hint?: string;
  disabled?: boolean;
  id?: string;
}

let {
  label,
  value = $bindable(""),
  placeholder = "",
  hint,
  disabled = false,
  id = "ui-textfield",
}: Props = $props();
</script>

<div class="ui-field">
  <label class="ui-field-label" for={id}>{label}</label>
  <input
    {id}
    class="ui-field-input"
    type="text"
    {placeholder}
    {disabled}
    bind:value
  />
  {#if hint}
    <span class="ui-field-hint">{hint}</span>
  {/if}
</div>

<style>
  .ui-field {
    display: grid;
    gap: var(--space-1);
  }

  .ui-field-label {
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: var(--text-caption);
  }

  .ui-field-input {
    min-height: 36px;
    padding: 0 var(--space-3);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    background: var(--bg-surface);
    color: var(--text-primary);
    font-family: var(--font-body);
    font-size: var(--text-label);
  }

  .ui-field-input::placeholder {
    color: var(--text-muted);
  }

  .ui-field-input:focus-visible {
    outline: none;
    box-shadow: var(--focus-ring);
    border-color: var(--color-primary);
  }

  .ui-field-input:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .ui-field-hint {
    color: var(--text-muted);
    font-size: var(--text-caption);
  }
</style>

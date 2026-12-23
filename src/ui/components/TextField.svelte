<script lang="ts">
interface Props {
  label: string;
  value?: string;
  placeholder?: string;
  hint?: string;
  disabled?: boolean;
  id?: string;
  hideLabel?: boolean;
  dataPart?: string;
  oninput?: (value: string) => void;
}

const uid = $props.id();

let {
  label,
  value = $bindable(""),
  placeholder = "",
  hint,
  disabled = false,
  id = uid,
  hideLabel = false,
  dataPart,
  oninput,
}: Props = $props();

function handleInput(event: Event & { currentTarget: HTMLInputElement }): void {
  value = event.currentTarget.value;
  oninput?.(value);
}
</script>

<div class="ui-field" data-part={dataPart}>
  {#if !hideLabel}
    <label class="ui-field-label" for={id}>{label}</label>
  {/if}
  <input
    {id}
    class="ui-field-input"
    type="text"
    aria-label={hideLabel ? label : undefined}
    {placeholder}
    {disabled}
    value={value}
    oninput={handleInput}
  />
  {#if hint}
    <span class="ui-field-hint">{hint}</span>
  {/if}
</div>

<style>
  .ui-field {
    display: grid;
    gap: var(--space-1);
    min-width: 0;
  }

  .ui-field-label {
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: var(--text-caption);
  }

  .ui-field-input {
    width: 100%;
    min-height: 40px;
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
    line-height: 1.45;
    overflow-wrap: anywhere;
  }
</style>

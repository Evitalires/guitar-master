<script lang="ts">
interface Props {
  label: string;
  value?: string;
  placeholder?: string;
  hint?: string;
  variant?: "surface" | "quiet";
  error?: string;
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
  variant = "surface",
  error,
  disabled = false,
  id = uid,
  hideLabel = false,
  dataPart,
  oninput,
}: Props = $props();

const hintId = $derived(hint ? `${id}-hint` : undefined);
const errorId = $derived(error ? `${id}-error` : undefined);
const describedBy = $derived(
  [errorId, hintId]
    .filter((value): value is string => Boolean(value))
    .join(" ") || undefined,
);

function handleInput(event: Event & { currentTarget: HTMLInputElement }): void {
  value = event.currentTarget.value;
  oninput?.(value);
}
</script>

<div class="ui-field {variant}" class:error data-part={dataPart}>
  {#if !hideLabel}
    <label class="ui-field-label" for={id}>{label}</label>
  {/if}
  <input
    {id}
    class="ui-field-input"
    type="text"
    aria-label={hideLabel ? label : undefined}
    aria-invalid={error ? "true" : undefined}
    aria-describedby={describedBy}
    {placeholder}
    {disabled}
    value={value}
    oninput={handleInput}
  />
  {#if error}
    <span id={errorId} class="ui-field-error">{error}</span>
  {/if}
  {#if hint}
    <span id={hintId} class="ui-field-hint">{hint}</span>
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
    border: 1px solid var(--control-boundary, var(--border-subtle));
    border-radius: var(--radius-md);
    background: var(--bg-surface);
    color: var(--text-primary);
    font-family: var(--font-body);
    font-size: var(--text-label);
    transition:
      border-color 140ms ease,
      background-color 140ms ease,
      box-shadow 140ms ease;
  }

  .ui-field-input:hover:not(:disabled) {
    border-color: var(--control-boundary, color-mix(in srgb, var(--color-primary) 45%, var(--border-subtle)));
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

  .ui-field.quiet .ui-field-input {
    border-color: transparent;
    border-bottom-color: var(--control-boundary, transparent);
    background: transparent;
  }

  .ui-field.quiet .ui-field-input:hover:not(:disabled) {
    border-color: var(--control-boundary, var(--border-subtle));
    background: var(--bg-interactive);
  }

  .ui-field.quiet .ui-field-input:focus-visible {
    border-color: var(--color-primary);
    background: var(--bg-elevated);
  }

  .ui-field.error .ui-field-input {
    border-color: var(--color-danger);
  }

  .ui-field.error .ui-field-input:focus-visible {
    border-color: var(--color-danger);
    box-shadow: 0 0 0 2px var(--color-danger);
  }

  .ui-field-hint {
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: 1.45;
    overflow-wrap: anywhere;
  }

  .ui-field-error {
    color: var(--control-danger-text, var(--color-danger));
    font-size: var(--text-caption);
    line-height: 1.45;
    overflow-wrap: anywhere;
  }
</style>

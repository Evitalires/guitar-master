<script lang="ts">
interface SelectOption {
  readonly value: string;
  readonly label: string;
}

interface Props {
  label: string;
  options: readonly SelectOption[];
  value?: string;
  variant?: "surface" | "quiet";
  error?: string;
  disabled?: boolean;
  id?: string;
  hideLabel?: boolean;
  dataPart?: string;
  onchange?: (value: string) => void;
}

const uid = $props.id();

let {
  label,
  options,
  value = $bindable(""),
  variant = "surface",
  error,
  disabled = false,
  id = uid,
  hideLabel = false,
  dataPart,
  onchange,
}: Props = $props();

const errorId = $derived(error ? `${id}-error` : undefined);

function handleChange(
  event: Event & { currentTarget: HTMLSelectElement },
): void {
  value = event.currentTarget.value;
  onchange?.(value);
}
</script>

<div class="ui-select {variant}" class:error data-part={dataPart}>
  {#if !hideLabel}
    <label class="ui-select-label" for={id}>{label}</label>
  {/if}
  <select
    {id}
    class="ui-select-control"
    aria-label={hideLabel ? label : undefined}
    aria-invalid={error ? "true" : undefined}
    aria-describedby={errorId}
    value={value}
    {disabled}
    onchange={handleChange}
  >
    {#each options as option (option.value)}
      <option value={option.value}>{option.label}</option>
    {/each}
  </select>
  {#if error}
    <span id={errorId} class="ui-select-error">{error}</span>
  {/if}
</div>

<style>
  .ui-select {
    display: grid;
    gap: var(--space-1);
    min-width: 0;
  }

  .ui-select-label {
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: var(--text-caption);
  }

  .ui-select-control {
    width: 100%;
    min-height: 40px;
    padding: 0 var(--space-3);
    border: 1px solid var(--control-boundary, var(--border-subtle));
    border-radius: var(--radius-md);
    background: var(--bg-surface);
    color: var(--text-primary);
    font-family: var(--font-body);
    font-size: var(--text-label);
    cursor: pointer;
    transition:
      border-color 140ms ease,
      background-color 140ms ease,
      box-shadow 140ms ease;
  }

  .ui-select-control:hover:not(:disabled) {
    border-color: var(--control-boundary, color-mix(in srgb, var(--color-primary) 45%, var(--border-subtle)));
  }

  .ui-select-control:focus-visible {
    border-color: var(--color-primary);
    outline: none;
    box-shadow: var(--focus-ring);
  }

  .ui-select-control:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .ui-select-control option {
    background: var(--bg-elevated);
    color: var(--text-primary);
  }

  .ui-select.quiet .ui-select-control {
    border-color: transparent;
    background: transparent;
  }

  .ui-select.quiet .ui-select-control:hover:not(:disabled) {
    border-color: var(--border-subtle);
    background: var(--bg-interactive);
  }

  .ui-select.quiet .ui-select-control:focus-visible {
    border-color: var(--color-primary);
    background: var(--bg-elevated);
  }

  .ui-select.error .ui-select-control {
    border-color: var(--color-danger);
  }

  .ui-select.error .ui-select-control:focus-visible {
    border-color: var(--color-danger);
    box-shadow: 0 0 0 2px var(--color-danger);
  }

  .ui-select-error {
    color: var(--control-danger-text, var(--color-danger));
    font-size: var(--text-caption);
    line-height: 1.45;
    overflow-wrap: anywhere;
  }
</style>

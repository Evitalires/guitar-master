<script lang="ts">
interface Props {
  label: string;
  value?: number;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  variant?: "surface" | "quiet";
  disabled?: boolean;
  id?: string;
  hideLabel?: boolean;
  dataPart?: string;
  oninput?: (value: number) => void;
}

const uid = $props.id();

let {
  label,
  value = $bindable(0),
  min = 0,
  max = 100,
  step = 1,
  unit = "",
  variant = "surface",
  disabled = false,
  id = uid,
  hideLabel = false,
  dataPart,
  oninput,
}: Props = $props();

function handleInput(event: Event & { currentTarget: HTMLInputElement }): void {
  value = event.currentTarget.valueAsNumber;
  oninput?.(value);
}
</script>

<div class="ui-slider {variant}" class:disabled class:compact={hideLabel} data-part={dataPart}>
  <div class="ui-slider-head">
    {#if !hideLabel}
      <label class="ui-slider-label" for={id}>{label}</label>
    {/if}
    <span class="ui-slider-value">{value}{unit}</span>
  </div>
  <input
    {id}
    class="ui-slider-input"
    type="range"
    aria-label={hideLabel ? label : undefined}
    {min}
    {max}
    {step}
    {disabled}
    value={value}
    oninput={handleInput}
  />
</div>

<style>
  .ui-slider {
    display: grid;
    gap: var(--space-1);
    min-width: 0;
  }

  .ui-slider.disabled {
    opacity: 0.45;
  }

  .ui-slider-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-2);
  }

  .ui-slider.compact .ui-slider-head {
    justify-content: flex-end;
  }

  .ui-slider-label {
    color: var(--text-primary);
    font-size: var(--text-caption);
    font-weight: 500;
  }

  .ui-slider-value {
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: var(--text-caption);
    font-variant-numeric: tabular-nums;
  }

  .ui-slider-input {
    width: 100%;
    min-height: 28px;
    accent-color: var(--color-primary);
    cursor: pointer;
  }

  .ui-slider.quiet .ui-slider-input {
    accent-color: var(--text-muted);
  }

  .ui-slider.quiet:hover .ui-slider-input,
  .ui-slider.quiet .ui-slider-input:focus-visible {
    accent-color: var(--color-primary);
  }

  .ui-slider-input:focus-visible {
    outline: none;
    box-shadow: var(--focus-ring);
    border-radius: var(--radius-sm);
  }

  .ui-slider-input:disabled {
    cursor: not-allowed;
  }
</style>

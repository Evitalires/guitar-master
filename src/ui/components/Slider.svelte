<script lang="ts">
interface Props {
  label: string;
  value?: number;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  disabled?: boolean;
  id?: string;
}

let {
  label,
  value = $bindable(0),
  min = 0,
  max = 100,
  step = 1,
  unit = "",
  disabled = false,
  id = "ui-slider",
}: Props = $props();
</script>

<div class="ui-slider" class:disabled>
  <div class="ui-slider-head">
    <label class="ui-slider-label" for={id}>{label}</label>
    <span class="ui-slider-value">{value}{unit}</span>
  </div>
  <input
    {id}
    class="ui-slider-input"
    type="range"
    {min}
    {max}
    {step}
    {disabled}
    bind:value
  />
</div>

<style>
  .ui-slider {
    display: grid;
    gap: var(--space-1);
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
    accent-color: var(--color-primary);
    cursor: pointer;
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

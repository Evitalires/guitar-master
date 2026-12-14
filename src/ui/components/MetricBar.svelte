<script lang="ts">
import { type MetricTone, clampPercent } from "./metric-bar";

interface Props {
  value: number;
  tone?: MetricTone;
  max?: number;
  label?: string;
  showValue?: boolean;
}

let {
  value,
  tone = "primary",
  max = 100,
  label = "Progress",
  showValue = false,
}: Props = $props();

const percentage = $derived(clampPercent(value, max));
</script>

<div class="metric-bar">
  <div
    class="track"
    role="progressbar"
    aria-label={label}
    aria-valuemin={0}
    aria-valuemax={100}
    aria-valuenow={Math.round(percentage)}
  >
    <div class="fill {tone}" style={`width:${percentage}%`}></div>
  </div>
  {#if showValue}<span class="value">{Math.round(percentage)}%</span>{/if}
</div>

<style>
  .metric-bar {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
  }

  .track {
    position: relative;
    flex: 1;
    height: 8px;
    overflow: hidden;
    border: 1px solid var(--border-subtle);
    border-radius: 999px;
    background: var(--bg-elevated);
  }

  .fill {
    height: 100%;
    border-radius: inherit;
    transition: width 180ms ease;
  }

  .primary {
    background: var(--color-primary);
  }

  .secondary {
    background: var(--color-secondary);
  }

  .tertiary {
    background: var(--color-tertiary);
  }

  .value {
    min-width: 34px;
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 11px;
    text-align: right;
  }

  @media (prefers-reduced-motion: reduce) {
    .fill {
      transition: none;
    }
  }
</style>

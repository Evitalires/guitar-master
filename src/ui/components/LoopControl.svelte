<script lang="ts">
interface Props {
  enabled: boolean;
  playing?: boolean;
  paused?: boolean;
  progress?: number;
  count: number;
  disabled?: boolean;
  title?: string;
  onclick?: () => void;
}

let {
  enabled,
  playing = false,
  paused,
  progress = 0,
  count,
  disabled = false,
  title,
  onclick,
}: Props = $props();

const TRACK_PATH =
  "m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4m14-1v2a3 3 0 0 1-3 3H3";
// Every arrow segment fills in step with the same loop progress: bodies run
// from tail to tip, arrowheads from the upper wing through the tip. The
// bottom arrowhead reverses its path direction so both wings fill in the same
// top-to-bottom order without changing the rendered geometry.
const SEGMENTS = [
  "M3 11V9a3 3 0 0 1 3-3h15",
  "M17 2l4 4-4 4",
  "M21 13v2a3 3 0 0 1-3 3H3",
  "M7 14l-4 4 4 4",
] as const;

const clampedProgress = $derived(Math.max(0, Math.min(1, progress)));
const frozen = $derived(
  paused ?? (enabled && !playing && clampedProgress > 0 && clampedProgress < 1),
);
const visibleProgress = $derived(
  enabled ? (playing || frozen ? clampedProgress : 1) : 0,
);
const overlays = $derived(
  SEGMENTS.map((d) => ({ d, offset: 100 * (1 - visibleProgress) })),
);

let pulseKey = $state(0);
let pulsing = $state(false);
let previousCount: number | undefined;
let pulseTimer: ReturnType<typeof setTimeout> | null = null;

$effect(() => {
  const next = count;
  if (previousCount !== undefined && next > previousCount && enabled) {
    pulsing = true;
    pulseKey += 1;
    if (pulseTimer) clearTimeout(pulseTimer);
    pulseTimer = setTimeout(() => {
      pulsing = false;
      pulseTimer = null;
    }, 230);
  } else if (previousCount !== undefined && next < previousCount) {
    pulsing = false;
    if (pulseTimer) {
      clearTimeout(pulseTimer);
      pulseTimer = null;
    }
  }
  previousCount = next;
});

$effect(() => {
  return () => {
    if (pulseTimer) clearTimeout(pulseTimer);
    pulseTimer = null;
  };
});
</script>

<button
  type="button"
  class="loop-control"
  class:option-active={enabled}
  data-part="Transport.Loop"
  aria-pressed={enabled}
  {disabled}
  {title}
  {onclick}
>
  <svg
    class="ui-icon loop-icon"
    viewBox="0 0 24 24"
    fill="none"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path class="loop-track" d={TRACK_PATH} stroke="var(--text-muted)" />
    {#if enabled}
      {#each overlays as overlay (overlay.d)}
        <path
          class="loop-progress"
          d={overlay.d}
          stroke="var(--color-secondary)"
          pathLength="100"
          stroke-dasharray="100"
          stroke-dashoffset={overlay.offset}
          stroke-opacity={visibleProgress > 0 ? 1 : 0}
        />
      {/each}
    {/if}
  </svg>
  {#key pulseKey}
    <span
      class="loop-count"
      class:loop-pulse={pulsing}
      data-part="Transport.LoopCount"
      aria-label={`${count} loops passed`}
    >{count}</span>
  {/key}
</button>

<style>
  .loop-control {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: 0 0 auto;
    gap: var(--space-1);
    height: 44px;
    min-width: max-content;
    padding-inline: var(--space-2);
    border: 0;
    background: transparent;
    color: var(--text-muted);
    cursor: pointer;
  }
  .loop-control:disabled {
    opacity: 0.62;
    cursor: default;
  }
  .loop-icon {
    display: block;
    width: 32px;
    height: 32px;
    min-width: 32px;
    min-height: 32px;
    flex: none;
  }
  .loop-count {
    display: inline-block;
    min-width: 2ch;
    font-family: var(--font-body);
    font-size: calc(var(--text-body) * 1.5);
    font-weight: 600;
    line-height: 1;
    font-variant-numeric: tabular-nums;
    text-align: center;
    color: var(--text-muted);
    transform-origin: center;
  }
  .loop-control.option-active .loop-count {
    color: var(--color-secondary);
  }
  .loop-pulse {
    animation: loop-counter-pulse 220ms ease-out;
    color: var(--color-secondary);
  }
  @keyframes loop-counter-pulse {
    0% {
      transform: scale(1);
    }
    45% {
      transform: scale(1.15);
    }
    100% {
      transform: scale(1);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .loop-pulse {
      animation: none;
    }
  }
</style>

<script lang="ts">
import MetricBar from "./MetricBar.svelte";
import StatusBadge from "./StatusBadge.svelte";
import { type MetricTone, clampPercent } from "./metric-bar";
import type { CurriculumActionIcon, StatusKind } from "./types";

interface Props {
  status: StatusKind;
  statusLabel: string;
  title: string;
  description: string;
  actionLabel: string;
  progress: number;
  durationLabel?: string;
  progressLabel?: string;
  tone?: MetricTone;
  actionIcon?: CurriculumActionIcon;
  locked?: boolean;
  onAction?: () => void;
}

let {
  status,
  statusLabel,
  title,
  description,
  actionLabel,
  progress,
  durationLabel,
  progressLabel,
  tone = "primary",
  actionIcon = "continue",
  locked = false,
  onAction,
}: Props = $props();

const displayProgress = $derived(
  progressLabel ?? `${Math.round(clampPercent(progress))}%`,
);
</script>

<article class="curriculum-card" class:locked>
  <header class="card-top">
    <StatusBadge {status} label={statusLabel} />
    {#if durationLabel}<span class="duration">{durationLabel}</span>{/if}
  </header>

  <div class="copy">
    <h3>{title}</h3>
    <p>{description}</p>
  </div>

  <MetricBar value={progress} {tone} label={title} />

  <footer class="card-bottom">
    <span class="progress-label">{displayProgress}</span>
    <button
      type="button"
      class="action"
      class:locked
      disabled={locked}
      onclick={onAction}
    >
      <span>{actionLabel}</span>
      {#if locked}
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <rect x="5" y="10" width="14" height="10" rx="2" />
          <path d="M8 10V7a4 4 0 0 1 8 0v3" />
        </svg>
      {:else if actionIcon === "review"}
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M4 5v5h5" />
          <path d="M5.5 14a7 7 0 1 0 1.2-7.5L4 10" />
        </svg>
      {:else if actionIcon === "start" || actionIcon === "begin"}
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="m8 5 11 7-11 7z" />
        </svg>
      {:else if actionIcon === "explore"}
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M5 12h13m-5-5 5 5-5 5" />
        </svg>
      {:else}
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="m9 5 7 7-7 7" />
        </svg>
      {/if}
    </button>
  </footer>
</article>

<style>
  .curriculum-card {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 0;
    padding: 16px;
    border: 1px solid var(--border-subtle);
    border-radius: 14px;
    background: var(--bg-surface);
  }

  .curriculum-card.locked {
    opacity: 0.72;
  }

  .card-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .duration {
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 10px;
    letter-spacing: 0.02em;
  }

  .copy {
    display: grid;
    gap: 5px;
    flex: 1;
  }

  h3 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 15px;
    font-weight: 600;
    letter-spacing: -0.01em;
  }

  p {
    margin: 0;
    color: var(--text-muted);
    font-size: 12px;
    line-height: 1.5;
  }

  .card-bottom {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .progress-label {
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 10px;
  }

  .action {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 4px 2px;
    border: 0;
    background: transparent;
    color: var(--text-primary);
    font-family: var(--font-body);
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
  }

  .action svg {
    width: 13px;
    height: 13px;
    color: var(--color-primary);
  }

  .action:hover:not(:disabled) {
    color: var(--color-primary);
  }

  .action:focus-visible {
    outline: 2px solid var(--color-primary);
    outline-offset: 2px;
    border-radius: 4px;
  }

  .action.locked {
    color: var(--text-muted);
    cursor: not-allowed;
  }

  .action.locked svg {
    color: var(--text-muted);
  }
</style>

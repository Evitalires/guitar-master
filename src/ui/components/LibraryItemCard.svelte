<script lang="ts">
import type { Snippet } from "svelte";
import Button from "./Button.svelte";
import type { LibraryBadgeTone } from "./types";

interface Props {
  title: string;
  practiceLabel: string;
  formula?: string;
  badgeLabel?: string;
  badgeTone?: LibraryBadgeTone;
  listenLabel?: string;
  onPractice?: () => void;
  onListen?: () => void;
  children: Snippet;
}

let {
  title,
  practiceLabel,
  formula,
  badgeLabel,
  badgeTone = "neutral",
  listenLabel,
  onPractice,
  onListen,
  children,
}: Props = $props();
</script>

<article class="library-card">
  <header class="card-head">
    <div class="title-block">
      <h3>{title}</h3>
      {#if formula}<span class="formula">{formula}</span>{/if}
    </div>
    {#if badgeLabel}
      <span class="badge {badgeTone}">{badgeLabel}</span>
    {/if}
  </header>

  <div class="diagram">{@render children()}</div>

  <footer class="card-actions">
    <div class="practice">
      <Button onclick={onPractice} ariaLabel={practiceLabel}>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="m8 5 11 7-11 7z" fill="currentColor" stroke="none" />
        </svg>
        {practiceLabel}
      </Button>
    </div>

    {#if listenLabel}
      <div class="listen">
        <Button
          variant="secondary"
          onclick={onListen}
          ariaLabel={listenLabel}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M11 5 6 9H3v6h3l5 4z" />
            <path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" />
          </svg>
          {listenLabel}
        </Button>
      </div>
    {/if}
  </footer>
</article>

<style>
  .library-card {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 0;
    padding: 16px;
    border: 1px solid var(--border-subtle);
    border-radius: 14px;
    background: var(--bg-surface);
  }

  .card-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
  }

  .title-block {
    display: grid;
    gap: 3px;
    min-width: 0;
  }

  h3 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 16px;
    font-weight: 600;
    letter-spacing: -0.01em;
  }

  .formula {
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 10px;
    letter-spacing: 0.01em;
  }

  .badge {
    --badge-tone: var(--text-muted);
    flex: none;
    padding: 3px 8px;
    border: 1px solid
      color-mix(in srgb, var(--badge-tone) 40%, transparent);
    border-radius: 6px;
    background: color-mix(in srgb, var(--badge-tone) 10%, transparent);
    color: var(--badge-tone);
    font-family: var(--font-mono);
    font-size: 9px;
    font-weight: 600;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    white-space: nowrap;
  }

  .badge.primary {
    --badge-tone: var(--color-primary);
  }

  .badge.secondary {
    --badge-tone: var(--color-secondary);
  }

  .badge.tertiary {
    --badge-tone: var(--color-tertiary);
  }

  .diagram {
    display: grid;
    min-width: 0;
  }

  .card-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: auto;
  }

  .practice {
    flex: 1;
  }

  .practice :global(button) {
    width: 100%;
  }

  .listen {
    flex: none;
  }

  .card-actions :global(svg) {
    width: 15px;
    height: 15px;
    flex: none;
  }
</style>

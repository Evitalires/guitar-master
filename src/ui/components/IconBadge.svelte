<script lang="ts">
import type { Snippet } from "svelte";

type BadgeTone = "primary" | "secondary" | "tertiary" | "danger" | "neutral";
type BadgeAppearance = "surface" | "ghost";

interface Props {
  tone?: BadgeTone;
  appearance?: BadgeAppearance;
  label: string;
  active?: boolean;
  disabled?: boolean;
  onclick?: (event: MouseEvent) => void;
  children: Snippet;
}

let {
  tone = "primary",
  appearance = "surface",
  label,
  active = false,
  disabled = false,
  onclick,
  children,
}: Props = $props();
</script>

<button
  type="button"
  class="badge {tone} {appearance}"
  class:active
  {disabled}
  aria-label={label}
  aria-pressed={active}
  title={label}
  {onclick}
>
  {@render children()}
</button>

<style>
  .badge {
    --badge-tone: var(--color-primary);
    display: inline-grid;
    place-items: center;
    width: 44px;
    height: 44px;
    padding: 0;
    border: 1px solid var(--border-subtle);
    border-radius: 12px;
    background: var(--bg-elevated);
    color: var(--badge-tone);
    cursor: pointer;
    transition:
      background-color 140ms ease,
      border-color 140ms ease,
      color 140ms ease,
      transform 80ms ease;
  }

  .badge:hover:not(:disabled) {
    border-color: var(--badge-tone);
  }

  .badge:active:not(:disabled) {
    transform: translateY(1px);
  }

  .badge:focus-visible {
    outline: 2px solid var(--badge-tone);
    outline-offset: 2px;
  }

  .badge:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .badge.active {
    border-color: var(--badge-tone);
    background: var(--badge-tone);
    color: var(--bg-canvas);
  }

  .badge.ghost {
    border-color: transparent;
    background: transparent;
  }

  .badge.ghost:hover:not(:disabled) {
    border-color: var(--badge-tone);
    background: color-mix(in srgb, var(--badge-tone) 12%, transparent);
  }

  .badge.ghost.active {
    border-color: var(--badge-tone);
    background: color-mix(in srgb, var(--badge-tone) 16%, transparent);
    color: var(--badge-tone);
  }

  .primary {
    --badge-tone: var(--color-primary);
  }

  .secondary {
    --badge-tone: var(--color-secondary);
  }

  .tertiary {
    --badge-tone: var(--color-tertiary);
  }

  .danger {
    --badge-tone: var(--color-danger);
  }

  .neutral {
    --badge-tone: var(--text-muted);
  }

  .badge :global(svg) {
    display: block;
    width: 20px;
    height: 20px;
  }
</style>

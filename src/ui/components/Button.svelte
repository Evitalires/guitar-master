<script lang="ts">
import type { Snippet } from "svelte";

type ButtonVariant = "primary" | "secondary" | "inverted" | "outlined";

interface Props {
  variant?: ButtonVariant;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  ariaLabel?: string;
  onclick?: (event: MouseEvent) => void;
  children: Snippet;
}

let {
  variant = "primary",
  type = "button",
  disabled = false,
  ariaLabel,
  onclick,
  children,
}: Props = $props();
</script>

<button
  {type}
  {disabled}
  class="button {variant}"
  aria-label={ariaLabel}
  {onclick}
>
  {@render children()}
</button>

<style>
  .button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 38px;
    padding: 0 16px;
    border: 1px solid transparent;
    border-radius: 10px;
    font-family: var(--font-body);
    font-size: 13px;
    font-weight: 600;
    line-height: 1;
    cursor: pointer;
    transition:
      background-color 140ms ease,
      border-color 140ms ease,
      color 140ms ease,
      transform 80ms ease;
  }

  .button:active:not(:disabled) {
    transform: translateY(1px);
  }

  .button:focus-visible {
    outline: 2px solid var(--color-primary);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    .button {
      transition: none;
    }

    .button:active:not(:disabled) {
      transform: none;
    }
  }

  .button:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .primary {
    background: var(--color-primary);
    color: var(--bg-canvas);
  }

  .primary:hover:not(:disabled) {
    filter: brightness(1.08);
  }

  .secondary {
    border-color: var(--border-subtle);
    background: var(--bg-elevated);
    color: var(--text-primary);
  }

  .secondary:hover:not(:disabled) {
    border-color: var(--color-primary);
  }

  .inverted {
    background: var(--text-primary);
    color: var(--bg-canvas);
  }

  .inverted:hover:not(:disabled) {
    filter: brightness(0.92);
  }

  .outlined {
    border-color: var(--color-primary);
    background: transparent;
    color: var(--color-primary);
  }

  .outlined:hover:not(:disabled) {
    background: var(--bg-elevated);
  }
</style>

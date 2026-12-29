<script lang="ts">
import type { Snippet } from "svelte";

type ButtonVariant =
  | "primary"
  | "secondary"
  | "ghost"
  | "inverted"
  | "outlined"
  | "danger";

interface Props {
  variant?: ButtonVariant;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  ariaLabel?: string;
  dataPart?: string;
  onclick?: (event: MouseEvent) => void;
  children: Snippet;
}

let {
  variant = "primary",
  type = "button",
  disabled = false,
  ariaLabel,
  dataPart,
  onclick,
  children,
}: Props = $props();
</script>

<button
  {type}
  {disabled}
  class="button {variant}"
  aria-label={ariaLabel}
  data-part={dataPart}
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
    outline: 2px solid var(--control-primary, var(--color-primary));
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
    background: var(--control-primary, var(--color-primary));
    color: var(--bg-canvas);
  }

  .primary:hover:not(:disabled) {
    filter: brightness(1.08);
  }

  .primary:active:not(:disabled) {
    background: color-mix(in srgb, var(--control-primary, var(--color-primary)) 86%, var(--bg-canvas));
  }

  .secondary {
    border-color: var(--border-subtle);
    background: var(--bg-elevated);
    color: var(--text-primary);
  }

  .secondary:hover:not(:disabled) {
    border-color: var(--control-primary, var(--color-primary));
  }

  .secondary:active:not(:disabled) {
    background: var(--bg-interactive);
  }

  .ghost {
    border-color: transparent;
    background: transparent;
    color: var(--text-muted);
  }

  .ghost:hover:not(:disabled) {
    background: var(--bg-interactive);
    color: var(--text-primary);
  }

  .ghost:active:not(:disabled) {
    background: var(--bg-elevated);
    color: var(--text-primary);
  }

  .inverted {
    background: var(--text-primary);
    color: var(--bg-canvas);
  }

  .inverted:hover:not(:disabled) {
    filter: brightness(0.92);
  }

  .inverted:active:not(:disabled) {
    filter: brightness(0.84);
  }

  .outlined {
    border-color: var(--control-primary, var(--color-primary));
    background: transparent;
    color: var(--control-primary, var(--color-primary));
  }

  .outlined:hover:not(:disabled) {
    background: var(--bg-elevated);
  }

  .outlined:active:not(:disabled) {
    background: color-mix(in srgb, var(--control-primary, var(--color-primary)) 14%, transparent);
  }

  .danger {
    border-color: var(--color-danger);
    background: transparent;
    color: var(--control-danger-text, var(--color-danger));
  }

  .danger:hover:not(:disabled) {
    background: color-mix(in srgb, var(--color-danger) 12%, transparent);
  }

  .danger:active:not(:disabled) {
    background: color-mix(in srgb, var(--color-danger) 20%, transparent);
  }
</style>

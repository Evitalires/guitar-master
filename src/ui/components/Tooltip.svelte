<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  text: string;
  children: Snippet;
}

let { text, children }: Props = $props();
</script>

<span class="ui-tooltip-wrap">
  {@render children()}
  <span class="ui-tooltip" role="tooltip">{text}</span>
</span>

<style>
  .ui-tooltip-wrap {
    position: relative;
    display: inline-flex;
    align-items: center;
  }

  .ui-tooltip {
    position: absolute;
    bottom: calc(100% + 6px);
    left: 50%;
    transform: translateX(-50%);
    padding: 5px 9px;
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-sm);
    background: var(--bg-elevated);
    color: var(--text-primary);
    font-size: var(--text-caption);
    white-space: nowrap;
    box-shadow: var(--shadow-surface);
    opacity: 0;
    pointer-events: none;
    transition: opacity var(--duration-fast) ease;
    z-index: 20;
  }

  .ui-tooltip-wrap:hover .ui-tooltip,
  .ui-tooltip-wrap:focus-within .ui-tooltip {
    opacity: 1;
  }
</style>

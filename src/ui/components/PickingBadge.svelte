<script lang="ts">
import type { PickDirection } from "../../engine/types";

interface Props {
  direction: PickDirection;
  label?: string;
}

let { direction, label }: Props = $props();
</script>

<span class="pick {direction}" title={direction === "down" ? "Downstroke" : "Upstroke"}>
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 4v14m-5-5 5 5 5-5" />
  </svg>
  <span class="glyph">{label ?? (direction === "down" ? "D" : "U")}</span>
</span>

<style>
  .pick {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 4px 7px;
    border: 1px solid var(--border-subtle);
    border-radius: 999px;
    background: var(--bg-canvas);
    font-family: var(--font-mono);
    font-size: 10px;
    font-weight: 600;
    line-height: 1;
  }

  .pick svg {
    width: 12px;
    height: 12px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.4;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .pick.down svg {
    transform: rotate(180deg);
  }

  .pick.down {
    color: var(--color-primary);
    border-color: color-mix(in srgb, var(--color-primary) 45%, transparent);
  }

  .pick.up {
    color: var(--color-secondary);
    border-color: color-mix(in srgb, var(--color-secondary) 45%, transparent);
  }

  .glyph {
    color: inherit;
  }
</style>

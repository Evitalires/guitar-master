<script lang="ts">
import type { PlaylistIconName } from "../playlist-meta";

interface Props {
  name: PlaylistIconName;
  size?: number;
  color?: string;
}

let { name, size = 16, color }: Props = $props();
</script>

<svg
  viewBox="0 0 24 24"
  width={size}
  height={size}
  fill="none"
  stroke="currentColor"
  stroke-width="1.7"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
  style:color={color}
  class="pl-icon"
>
  {#if name === "music"}
    <path d="M9 18V5l12-2v13M9 9l12-2" />
    <ellipse cx="6" cy="18" rx="3" ry="2" />
    <ellipse cx="18" cy="16" rx="3" ry="2" />
  {:else if name === "scale"}
    <path d="M5 20v-5m5 5V11m5 9V7m5 13V3" />
  {:else if name === "guitar"}
    <path
      d="m13 11 7-7 2 2-7 7M13 11c-2-3-5-2-5 1-4-1-7 3-4 6s7 1 7-3c3 0 5-2 2-4Z"
    />
    <circle cx="9" cy="15" r="1" />
  {:else if name === "hand"}
    <path
      d="M8 13V5a2 2 0 0 1 4 0v6-7a2 2 0 0 1 4 0v7-4a2 2 0 0 1 4 0v9a6 6 0 0 1-6 6h-2c-3 0-4-2-6-5l-3-4a2 2 0 0 1 3-2l2 2Z"
    />
  {:else if name === "drum"}
    <ellipse cx="12" cy="8" rx="9" ry="4" />
    <path d="M3 8v9c0 5 18 5 18 0V8M5 12l5 7 5-7 4 6M5 2l7 6M19 2l-7 6" />
  {:else if name === "disc"}
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="2" />
    <path d="M6 12a6 6 0 0 1 6-6" />
  {:else if name === "ear"}
    <path
      d="M6 9a6 6 0 0 1 12 0c0 4-4 5-4 9a3 3 0 0 1-6 0M9 9a3 3 0 0 1 6 0c0 2-3 3-3 5"
    />
  {:else if name === "activity"}
    <path d="M2 12h5l3-8 4 16 3-8h5" />
  {:else if name === "grid"}
    <rect x="3" y="3" width="7" height="7" rx="1" />
    <rect x="14" y="3" width="7" height="7" rx="1" />
    <rect x="3" y="14" width="7" height="7" rx="1" />
    <rect x="14" y="14" width="7" height="7" rx="1" />
  {:else if name === "search"}
    <circle cx="10" cy="10" r="6" />
    <path d="m15 15 6 6" />
  {:else if name === "x"}
    <path d="m6 6 12 12M18 6 6 18" />
  {:else if name === "plus"}
    <path d="M12 5v14M5 12h14" />
  {:else if name === "trash"}
    <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7" />
  {:else if name === "play"}
    <path d="m8 5 12 7-12 7Z" />
  {:else if name === "up"}
    <path d="m6 15 6-6 6 6" />
  {:else if name === "down"}
    <path d="m6 9 6 6 6-6" />
  {:else if name === "grip"}
    <path stroke-width="3" d="M9 5h.1M15 5h.1M9 12h.1M15 12h.1M9 19h.1M15 19h.1" />
  {/if}
</svg>

<style>
  .pl-icon {
    display: block;
    flex: none;
  }
</style>

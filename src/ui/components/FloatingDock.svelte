<script lang="ts">
type DockIcon = "practice" | "routine" | "electives" | "settings";

interface DockItem {
  readonly id: string;
  readonly label: string;
  readonly icon: DockIcon;
}

interface Props {
  items: readonly DockItem[];
  activeId: string;
  label?: string;
  onSelect?: (id: string) => void;
}

let {
  items,
  activeId,
  label = "Primary navigation",
  onSelect,
}: Props = $props();
</script>

<nav class="floating-dock" aria-label={label}>
  {#each items as item (item.id)}
    <button
      type="button"
      class="dock-item"
      class:active={item.id === activeId}
      aria-label={item.label}
      aria-current={item.id === activeId ? "page" : undefined}
      title={item.label}
      onclick={() => onSelect?.(item.id)}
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
        {#if item.icon === "practice"}
          <path d="m8 5 11 7-11 7z" fill="currentColor" stroke="none" />
        {:else if item.icon === "routine"}
          <path d="M4 6h16M4 12h16M4 18h10" />
        {:else if item.icon === "electives"}
          <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v18H6.5A2.5 2.5 0 0 1 4 18.5z" />
          <path d="M8 7h8M8 11h8" />
        {:else}
          <circle cx="12" cy="12" r="3" />
          <path
            d="M12 2v3m0 14v3M4.2 4.2l2.1 2.1m11.4 11.4 2.1 2.1M2 12h3m14 0h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"
          />
        {/if}
      </svg>
    </button>
  {/each}
</nav>

<style>
  .floating-dock {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 8px;
    border: 1px solid var(--border-subtle);
    border-radius: 18px;
    background: var(--bg-surface);
    background: color-mix(in srgb, var(--bg-elevated) 92%, transparent);
    box-shadow: 0 18px 40px
      color-mix(in srgb, var(--bg-canvas) 85%, transparent);
    backdrop-filter: blur(14px);
  }

  .dock-item {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    padding: 0;
    border: 1px solid transparent;
    border-radius: 12px;
    background: transparent;
    color: var(--text-muted);
    cursor: pointer;
    transition:
      background-color 140ms ease,
      border-color 140ms ease,
      color 140ms ease,
      transform 80ms ease;
  }

  .dock-item:hover {
    background: var(--bg-elevated);
    color: var(--text-primary);
  }

  .dock-item:active {
    transform: translateY(1px);
  }

  .dock-item:focus-visible {
    outline: 2px solid var(--color-primary);
    outline-offset: 2px;
  }

  .dock-item.active {
    border-color: var(--color-primary);
    background: var(--color-primary);
    color: var(--bg-canvas);
  }

  .dock-item :global(svg) {
    display: block;
    width: 20px;
    height: 20px;
  }
</style>

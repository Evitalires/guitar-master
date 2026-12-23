<script lang="ts">
import type { SettingsIcon, SettingsNavItem } from "./types";

interface Props {
  items: readonly SettingsNavItem[];
  active: string;
  idPrefix?: string;
  ariaLabel?: string;
  /** Must match the rendered tablist axis so horizontal tabs reveal the active item. */
  orientation?: "vertical" | "horizontal";
  visible?: boolean;
  disabled?: boolean;
  onSelect?: (id: string) => void;
}

const uid = $props.id();

let {
  items,
  active,
  idPrefix = uid,
  ariaLabel = "Settings categories",
  orientation = "vertical",
  visible = true,
  disabled = false,
  onSelect,
}: Props = $props();

let tablistEl = $state<HTMLDivElement>();

$effect(() => {
  const axis = orientation;
  const list = tablistEl;
  if (!visible || axis !== "horizontal" || !list) return;
  const tab = document.getElementById(`${idPrefix}-tab-${active}`);
  if (!(tab instanceof HTMLElement) || !list.contains(tab)) return;
  if (list.scrollWidth <= list.clientWidth + 1) return;
  const listRect = list.getBoundingClientRect();
  const tabRect = tab.getBoundingClientRect();
  const inset = 8;
  if (tabRect.left < listRect.left) {
    list.scrollLeft -= listRect.left - tabRect.left + inset;
  } else if (tabRect.right > listRect.right) {
    list.scrollLeft += tabRect.right - listRect.right + inset;
  }
});

const KEYS = new Set([
  "ArrowDown",
  "ArrowUp",
  "ArrowRight",
  "ArrowLeft",
  "Home",
  "End",
]);

function isDisabled(item: SettingsNavItem): boolean {
  return disabled || !!item.disabled;
}

function selectItem(item: SettingsNavItem, focus = false): void {
  if (isDisabled(item)) return;
  onSelect?.(item.id);
  if (focus) {
    document.getElementById(`${idPrefix}-tab-${item.id}`)?.focus();
  }
}

function enabledIndexes(): number[] {
  return items
    .map((item, index) => (isDisabled(item) ? -1 : index))
    .filter((index) => index >= 0);
}

function handleKeydown(event: KeyboardEvent, item: SettingsNavItem): void {
  if (!KEYS.has(event.key)) return;
  const available = enabledIndexes();
  if (available.length === 0) return;
  event.preventDefault();
  const current = items.indexOf(item);
  const position = available.indexOf(current);
  let nextPosition = position;
  if (event.key === "Home") nextPosition = 0;
  else if (event.key === "End") nextPosition = available.length - 1;
  else if (event.key === "ArrowDown" || event.key === "ArrowRight")
    nextPosition = (position + 1) % available.length;
  else nextPosition = (position - 1 + available.length) % available.length;
  const next = items[available[nextPosition] ?? available[0] ?? 0];
  if (next) selectItem(next, true);
}
</script>

<nav class="ui-settings-nav" aria-label={ariaLabel}>
  <div class="ui-settings-tablist" role="tablist" aria-orientation={orientation} bind:this={tablistEl}>
    {#each items as item (item.id)}
      <button
        type="button"
        role="tab"
        id={`${idPrefix}-tab-${item.id}`}
        aria-controls={`${idPrefix}-panel-${item.id}`}
        aria-selected={item.id === active}
        tabindex={item.id === active ? 0 : -1}
        class="ui-settings-tab"
        class:active={item.id === active}
        disabled={isDisabled(item)}
        onclick={() => selectItem(item)}
        onkeydown={(event) => handleKeydown(event, item)}
      >
        <span class="ui-settings-tab-icon" aria-hidden="true">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.7"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            {#if item.icon === "practice"}
              <circle cx="12" cy="12" r="8.5" />
              <circle cx="12" cy="12" r="4.5" />
              <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
            {:else if item.icon === "playback"}
              <path d="m8 5 11 7-11 7z" />
            {:else if item.icon === "notation"}
              <path d="M4 7h16M4 12h16M4 17h16" />
              <circle cx="8" cy="15" r="2.2" fill="currentColor" stroke="none" />
              <path d="M10.2 15V5.5l5-1.5v9" />
            {:else if item.icon === "visualization"}
              <rect x="3" y="5" width="18" height="12" rx="2" />
              <path d="M8 21h8m-4-4v4" />
              <circle cx="12" cy="11" r="2.4" />
            {:else if item.icon === "input"}
              <rect x="9" y="3" width="6" height="11" rx="3" />
              <path d="M5 11a7 7 0 0 0 14 0M12 18v3m-4 0h8" />
            {:else if item.icon === "appearance"}
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
            {:else if item.icon === "diagnostics"}
              <path d="M3 12h4l2.5-6 4 12 2.5-6h5" />
            {:else if item.icon === "developer"}
              <path d="m8 7-5 5 5 5m8-10 5 5-5 5m-2.5-13-3 16" />
            {/if}
          </svg>
        </span>
        <span class="ui-settings-tab-label">{item.label}</span>
        {#if item.id === active}
          <span class="ui-settings-tab-marker" aria-hidden="true"></span>
        {/if}
      </button>
    {/each}
  </div>
</nav>

<style>
  .ui-settings-nav {
    min-width: 0;
  }

  .ui-settings-tablist {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    min-width: 0;
  }

  .ui-settings-tab {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--space-2);
    width: 100%;
    min-height: 44px;
    padding: var(--space-2) var(--space-3);
    border: 1px solid transparent;
    border-radius: var(--radius-md);
    background: transparent;
    color: var(--text-muted);
    font-family: var(--font-body);
    font-size: var(--text-label);
    font-weight: 500;
    line-height: 1.25;
    text-align: left;
    cursor: pointer;
    transition:
      background-color var(--duration-fast) ease,
      border-color var(--duration-fast) ease,
      color var(--duration-fast) ease;
  }

  .ui-settings-tab:hover:not(:disabled) {
    background: color-mix(in srgb, var(--bg-elevated) 72%, transparent);
    color: var(--text-primary);
  }

  .ui-settings-tab:focus-visible {
    outline: none;
    box-shadow: var(--focus-ring);
  }

  .ui-settings-tab.active {
    background: color-mix(in srgb, var(--color-primary) 14%, transparent);
    color: var(--color-primary);
    font-weight: 600;
  }

  .ui-settings-tab:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .ui-settings-tab-icon {
    display: grid;
    place-items: center;
    flex: none;
    width: 24px;
    height: 24px;
    color: currentColor;
  }

  .ui-settings-tab-icon svg {
    width: 18px;
    height: 18px;
  }

  .ui-settings-tab-label {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .ui-settings-tab-marker {
    position: absolute;
    top: 50%;
    left: 0;
    width: 3px;
    height: 22px;
    border-radius: var(--radius-full);
    background: var(--color-primary);
    transform: translate(-50%, -50%);
  }

  @media (max-width: 720px) {
    .ui-settings-tablist {
      flex-direction: row;
      overflow-x: auto;
      overscroll-behavior-x: contain;
      padding: var(--space-1) var(--space-1) var(--space-2);
      scrollbar-width: thin;
    }

    .ui-settings-tab {
      flex: 0 0 auto;
      width: auto;
      padding-inline: var(--space-3);
      white-space: nowrap;
    }

    .ui-settings-tab-marker {
      top: auto;
      bottom: 0;
      left: 50%;
      width: 26px;
      height: 3px;
      transform: translate(-50%, 50%);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .ui-settings-tab {
      transition: none;
    }
  }
</style>

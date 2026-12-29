<script lang="ts">
interface TabItem {
  readonly id: string;
  readonly label: string;
  readonly disabled?: boolean;
}

type TabsVariant = "filled" | "underline";

interface Props {
  items: readonly TabItem[];
  activeId?: string;
  ariaLabel?: string;
  variant?: TabsVariant;
  onSelect?: (id: string) => void;
}

let {
  items,
  activeId = $bindable(""),
  ariaLabel = "Tabs",
  variant = "filled",
  onSelect,
}: Props = $props();
</script>

<div class="ui-tabs {variant}" role="tablist" aria-label={ariaLabel}>
  {#each items as item (item.id)}
    {@const active = activeId === item.id}
    <button
      type="button"
      class="ui-tab"
      class:active
      role="tab"
      aria-selected={active}
      disabled={item.disabled}
      onclick={() => {
        if (item.disabled) return;
        activeId = item.id;
        onSelect?.(item.id);
      }}
    >
      {item.label}
    </button>
  {/each}
</div>

<style>
  .ui-tabs {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 2px;
    padding: 3px;
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    background: var(--bg-surface);
  }

  .ui-tabs.underline {
    gap: 4px;
    padding: 0;
    border: 0;
    border-bottom: 1px solid var(--border-subtle);
    border-radius: 0;
    background: transparent;
  }

  .ui-tab {
    padding: 6px 12px;
    border: 0;
    border-radius: var(--radius-sm);
    background: transparent;
    color: var(--text-muted);
    font-family: var(--font-body);
    font-size: var(--text-caption);
    font-weight: 500;
    cursor: pointer;
    transition: background var(--duration-fast) ease, color var(--duration-fast) ease;
  }

  .ui-tab:hover:not(:disabled) {
    color: var(--text-primary);
  }

  .ui-tab:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .ui-tab.active,
  .ui-tab.active:hover:not(:disabled) {
    background: var(--control-primary, var(--color-primary));
    color: var(--bg-canvas);
    font-weight: 600;
  }

  .ui-tabs.underline .ui-tab {
    position: relative;
    padding: 8px 4px;
    border-radius: 0;
  }

  .ui-tabs.underline .ui-tab.active {
    background: transparent;
    color: var(--control-primary, var(--color-primary));
  }

  .ui-tabs.underline .ui-tab.active::after {
    content: "";
    position: absolute;
    right: 0;
    bottom: -1px;
    left: 0;
    height: 2px;
    border-radius: var(--radius-full);
    background: var(--control-primary, var(--color-primary));
  }

  .ui-tab:focus-visible {
    outline: none;
    box-shadow: var(--focus-ring);
  }
</style>

<script lang="ts">
interface TabItem {
  readonly id: string;
  readonly label: string;
}

interface Props {
  items: readonly TabItem[];
  activeId?: string;
  ariaLabel?: string;
  onSelect?: (id: string) => void;
}

let {
  items,
  activeId = $bindable(""),
  ariaLabel = "Tabs",
  onSelect,
}: Props = $props();
</script>

<div class="ui-tabs" role="tablist" aria-label={ariaLabel}>
  {#each items as item (item.id)}
    {@const active = activeId === item.id}
    <button
      type="button"
      class="ui-tab"
      class:active
      role="tab"
      aria-selected={active}
      onclick={() => {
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

  .ui-tab:hover {
    color: var(--text-primary);
  }

  .ui-tab.active {
    background: var(--color-primary);
    color: var(--bg-canvas);
    font-weight: 600;
  }

  .ui-tab:focus-visible {
    outline: none;
    box-shadow: var(--focus-ring);
  }
</style>

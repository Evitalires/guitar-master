<script lang="ts">
interface DropdownItem {
  readonly id: string;
  readonly label: string;
}

interface Props {
  label: string;
  items: readonly DropdownItem[];
  selectedId?: string;
  onSelect?: (id: string) => void;
}

let { label, items, selectedId = $bindable(""), onSelect }: Props = $props();

let open = $state(false);
</script>

<div class="ui-dropdown">
  <button
    type="button"
    class="ui-dropdown-trigger"
    aria-haspopup="menu"
    aria-expanded={open}
    onclick={() => (open = !open)}
  >
    <span>{label}</span>
    <span aria-hidden="true">{open ? "▴" : "▾"}</span>
  </button>
  {#if open}
    <div class="ui-dropdown-menu" role="menu">
      {#each items as item (item.id)}
        <button
          type="button"
          class="ui-dropdown-item"
          class:active={selectedId === item.id}
          role="menuitem"
          onclick={() => {
            selectedId = item.id;
            open = false;
            onSelect?.(item.id);
          }}
        >
          {item.label}
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .ui-dropdown {
    position: relative;
    display: inline-block;
  }

  .ui-dropdown-trigger {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 36px;
    padding: 0 var(--space-3);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    background: var(--bg-surface);
    color: var(--text-primary);
    font-family: var(--font-body);
    font-size: var(--text-label);
    cursor: pointer;
  }

  .ui-dropdown-trigger:focus-visible {
    outline: none;
    box-shadow: var(--focus-ring);
  }

  .ui-dropdown-menu {
    position: absolute;
    top: calc(100% + 4px);
    left: 0;
    min-width: 180px;
    display: grid;
    gap: 2px;
    padding: 4px;
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    background: var(--bg-elevated);
    box-shadow: var(--shadow-elevated);
    z-index: 30;
  }

  .ui-dropdown-item {
    padding: 7px 10px;
    border: 0;
    border-radius: var(--radius-sm);
    background: transparent;
    color: var(--text-primary);
    font-family: var(--font-body);
    font-size: var(--text-caption);
    text-align: left;
    cursor: pointer;
  }

  .ui-dropdown-item:hover,
  .ui-dropdown-item.active {
    background: var(--bg-surface);
    color: var(--color-primary);
  }
</style>

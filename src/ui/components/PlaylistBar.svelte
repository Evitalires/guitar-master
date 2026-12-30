<script lang="ts">
import {
  type PlaylistCategory,
  type PlaylistEntry,
  playlistEntryTitle,
} from "../../engine/playlist";
import {
  PLAYLIST_CATEGORY_META,
  playlistCategoryColor,
} from "../playlist-meta";
import PlaylistIcon from "./PlaylistIcon.svelte";

interface Props {
  entries: readonly PlaylistEntry[];
  activeEntryId?: string | null;
  nowOverride?: {
    readonly category: PlaylistCategory;
    readonly title: string;
  } | null;
  open?: boolean;
  showOpenButton?: boolean;
  openDisabled?: boolean;
  showUpcoming?: boolean;
  upcomingDisabled?: boolean;
  clearDisabled?: boolean;
  onOpen?: () => void;
  onSelectEntry?: (entryId: string) => void;
  onReorder?: (fromIndex: number, toIndex: number) => void;
  onClear?: () => void;
}

let {
  entries,
  activeEntryId = null,
  nowOverride = null,
  open = false,
  showOpenButton = true,
  openDisabled = false,
  showUpcoming = true,
  upcomingDisabled = false,
  clearDisabled = false,
  onOpen,
  onSelectEntry,
  onReorder,
  onClear,
}: Props = $props();

let draggingIndex = $state<number | null>(null);
let dropTargetIndex = $state<number | null>(null);

const activeIndex = $derived.by(() => {
  if (entries.length === 0) return -1;
  if (!activeEntryId) return 0;
  const idx = entries.findIndex((entry) => entry.id === activeEntryId);
  return idx >= 0 ? idx : 0;
});

const activeEntry = $derived(
  activeIndex >= 0 ? entries[activeIndex] : undefined,
);

const nowDisplay = $derived.by(() => {
  if (nowOverride) {
    return {
      category: nowOverride.category,
      label: PLAYLIST_CATEGORY_META[nowOverride.category].label,
      color: playlistCategoryColor(nowOverride.category),
      title: nowOverride.title,
    };
  }
  if (!activeEntry) return null;
  const category = activeEntry.artifact.category;
  return {
    category,
    label: PLAYLIST_CATEGORY_META[category].label,
    color: playlistCategoryColor(category),
    title: playlistEntryTitle(activeEntry),
  };
});

const upcoming = $derived.by(() => {
  if (activeIndex < 0) return [] as { entry: PlaylistEntry; index: number }[];
  return entries.slice(activeIndex + 1).map((entry, offset) => ({
    entry,
    index: activeIndex + 1 + offset,
  }));
});

function handleDragStart(event: DragEvent, index: number): void {
  if (upcomingDisabled || !onReorder) {
    event.preventDefault();
    return;
  }
  draggingIndex = index;
  dropTargetIndex = index;
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", String(index));
  }
}

function handleDragOver(event: DragEvent, index: number): void {
  if (draggingIndex === null || upcomingDisabled || !onReorder) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
  dropTargetIndex = index;
}

function handleDrop(event: DragEvent, targetIndex: number): void {
  if (upcomingDisabled || !onReorder) return;
  event.preventDefault();
  const from = draggingIndex;
  draggingIndex = null;
  dropTargetIndex = null;
  if (from === null || from === targetIndex) return;
  onReorder(from, targetIndex);
}

function handleDragEnd(): void {
  draggingIndex = null;
  dropTargetIndex = null;
}
</script>

<div class="pl-bar" data-part="Session.Queue" role="group" aria-label="Playlist">
  {#if showOpenButton}
    <button
      type="button"
      class="pl-primary"
      data-part="Routine.Open"
      disabled={openDisabled}
      aria-haspopup="dialog"
      aria-expanded={open}
      title="Open your playlist queue and library"
      onclick={() => onOpen?.()}
    >
      Playlist
    </button>
  {/if}

  <div
    class="pl-now"
    class:is-empty={!nowDisplay}
    data-part="Session.Current"
    aria-label="Currently selected exercise"
  >
    {#if nowDisplay}
      <span class="pl-dot" aria-hidden="true"></span>
      <span class="pl-kicker pl-green">NOW</span>
      <span class="pl-sep" aria-hidden="true"></span>
      <span class="pl-type" style:color={nowDisplay.color}>
        {nowDisplay.label}
      </span>
      <strong class="pl-now-title" title={nowDisplay.title}>
        {nowDisplay.title}
      </strong>
    {:else}
      <span class="pl-kicker">NOW · Empty</span>
    {/if}
  </div>

  {#if showUpcoming}
    <div
      class="pl-next"
      inert={upcomingDisabled}
      data-part="Routine.Upcoming"
      role="group"
      aria-label="Upcoming playlist exercises"
    >
      <span class="pl-kicker pl-next-label">UP NEXT</span>
      <div class="pl-chips">
        {#each upcoming as item (item.entry.id)}
          {@const meta = PLAYLIST_CATEGORY_META[item.entry.artifact.category]}
          {@const title = playlistEntryTitle(item.entry)}
          <button
            type="button"
            class="pl-chip"
            class:is-dragging={draggingIndex === item.index}
            class:is-drop-target={dropTargetIndex === item.index && draggingIndex !== null && draggingIndex !== item.index}
            draggable={!upcomingDisabled && !!onReorder}
            title={`Load ${title}`}
            aria-label={`Load ${title} (${meta.label})`}
            onclick={() => onSelectEntry?.(item.entry.id)}
            ondragstart={(event) => handleDragStart(event, item.index)}
            ondragover={(event) => handleDragOver(event, item.index)}
            ondrop={(event) => handleDrop(event, item.index)}
            ondragend={handleDragEnd}
          >
            <PlaylistIcon
              name={meta.icon}
              size={14}
              color={`var(${meta.colorVar})`}
            />
            <span class="pl-chip-title">{title}</span>
          </button>
        {:else}
          <span class="pl-empty">No upcoming exercises</span>
        {/each}
      </div>
      <button
        type="button"
        class="pl-trash"
        data-part="Playlist.Clear"
        aria-label="Clear playlist"
        title="Clear playlist"
        disabled={entries.length === 0 || clearDisabled || upcomingDisabled}
        onclick={() => onClear?.()}
      >
        <PlaylistIcon name="trash" size={16} />
      </button>
    </div>
  {/if}
</div>

<style>
  .pl-bar {
    grid-column: 1 / -1;
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    padding: 6px;
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    background: var(--bg-surface);
  }

  .pl-bar button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    border: 0;
    background: none;
    color: inherit;
    font-family: var(--font-body);
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    transition:
      filter var(--duration-fast) ease,
      transform 80ms ease,
      border-color var(--duration-fast) ease;
  }

  .pl-bar button:hover:not(:disabled) {
    filter: brightness(1.12);
  }

  .pl-bar button:active:not(:disabled) {
    transform: translateY(1px);
  }

  .pl-bar button:focus-visible {
    outline: 2px solid var(--color-primary);
    outline-offset: 2px;
  }

  .pl-bar button:disabled {
    opacity: 0.45;
    cursor: default;
  }

  .pl-primary {
    height: 38px;
    padding: 0 16px;
    border-radius: 10px;
    background: var(--color-primary);
    color: var(--bg-canvas);
  }

  .pl-now {
    display: flex;
    align-items: center;
    gap: 8px;
    height: 38px;
    min-width: 0;
    max-width: min(360px, 44%);
    flex-shrink: 1;
    padding: 0 10px;
    border: 1px solid color-mix(in srgb, var(--color-secondary) 35%, transparent);
    border-radius: var(--radius-md);
    background: color-mix(in srgb, var(--color-secondary) 7%, transparent);
    white-space: nowrap;
  }

  .pl-now.is-empty {
    border-color: var(--border-subtle);
    background: transparent;
  }

  .pl-dot {
    width: 6px;
    height: 6px;
    flex: none;
    border-radius: var(--radius-full);
    background: var(--color-secondary);
  }

  .pl-kicker {
    flex: none;
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.05em;
  }

  .pl-green {
    color: var(--color-secondary);
  }

  .pl-sep {
    width: 1px;
    height: 16px;
    flex: none;
    background: var(--border-subtle);
  }

  .pl-type {
    flex: none;
    font-size: 12px;
    font-weight: 600;
  }

  .pl-now-title {
    min-width: 0;
    overflow: hidden;
    color: var(--text-primary);
    font-size: 13px;
    font-weight: 600;
    text-overflow: ellipsis;
  }

  .pl-next {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 8px;
    height: 38px;
    min-width: 0;
    padding: 0 4px 0 8px;
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    background: var(--bg-canvas);
    white-space: nowrap;
  }

  .pl-chips {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 4px;
    min-width: 0;
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
  }

  .pl-chips::-webkit-scrollbar {
    display: none;
  }

  .pl-bar .pl-chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    flex: none;
    height: 28px;
    max-width: 220px;
    padding: 0 8px;
    border: 1px solid transparent;
    border-radius: var(--radius-sm);
    background: var(--bg-interactive);
    color: var(--text-primary);
    font-size: 12px;
    font-weight: 500;
    cursor: grab;
  }

  .pl-bar .pl-chip:hover:not(:disabled) { background: var(--bg-elevated); border-color: var(--border-control); }

  .pl-bar .pl-chip:active {
    cursor: grabbing;
  }

  .pl-bar .pl-chip.is-dragging {
    opacity: 0.45;
  }

  .pl-bar .pl-chip.is-drop-target {
    border-color: var(--color-primary);
  }

  .pl-chip-title {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .pl-empty {
    color: var(--text-muted);
    font-size: 12px;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .pl-bar .pl-trash {
    width: 28px;
    height: 28px;
    flex: none;
    border-radius: 6px;
    background: var(--color-danger);
    color: var(--bg-canvas);
  }

  @media (max-width: 600px) {
    .pl-bar {
      gap: 4px;
      padding: 4px;
    }

    .pl-primary {
      padding: 0 10px;
    }

    .pl-now {
      max-width: 40%;
      gap: 4px;
      padding: 0 6px;
    }

    .pl-next {
      padding-left: 4px;
      gap: 4px;
    }

    .pl-next-label {
      display: none;
    }
  }

  @media (max-height: 540px) and (orientation: landscape) {
    .pl-bar {
      gap: 4px;
      padding: 3px 4px;
    }

    .pl-primary,
    .pl-now,
    .pl-next {
      height: 32px;
    }

    .pl-primary {
      padding: 0 10px;
      font-size: 12px;
    }

    .pl-now {
      max-width: 34%;
      padding: 0 6px;
      gap: 5px;
    }

    .pl-next-label {
      display: none;
    }

    .pl-bar .pl-chip {
      height: 24px;
      padding: 0 6px;
      font-size: 11px;
    }

    .pl-bar .pl-trash {
      width: 24px;
      height: 24px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .pl-bar button {
      transition: none;
    }

    .pl-bar button:active:not(:disabled) {
      transform: none;
    }
  }
</style>

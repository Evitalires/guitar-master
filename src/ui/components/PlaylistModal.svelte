<script lang="ts">
import type { Snippet } from "svelte";
import { type PlaylistEntry, playlistEntryTitle } from "../../engine/playlist";
import { PLAYLIST_CATEGORY_META } from "../playlist-meta";
import PlaylistIcon from "./PlaylistIcon.svelte";

interface Props {
  entries: readonly PlaylistEntry[];
  activeEntryId?: string | null;
  tab?: "queue" | "library";
  query?: string;
  library?: Snippet;
  actions?: Snippet;
  onSelect?: (entryId: string) => void;
  onReorder?: (from: number, to: number) => void;
  onRemove?: (index: number) => void;
  onClear?: () => void;
  onClose?: () => void;
}

let {
  entries,
  activeEntryId = null,
  tab = $bindable("queue"),
  query = $bindable(""),
  library,
  actions,
  onSelect,
  onReorder,
  onRemove,
  onClear,
  onClose,
}: Props = $props();

let dialog = $state<HTMLDialogElement>();
let searching = $state(false);
let dragging = $state<number | null>(null);
let returnFocus: HTMLElement | null = null;

export function open(): void {
  if (dialog?.open) return;
  returnFocus = document.activeElement as HTMLElement | null;
  dialog?.showModal();
}
export function close(): void {
  dialog?.close();
}
function closed() {
  searching = false;
  dragging = null;
  onClose?.();
  if (returnFocus?.isConnected) returnFocus.focus();
}
function toggleSearch() {
  searching = !searching;
  if (searching) tab = "library";
  else query = "";
}
function drop(event: DragEvent, to: number) {
  event.preventDefault();
  if (dragging !== null && dragging !== to) onReorder?.(dragging, to);
  dragging = null;
}
const focusInput = (node: HTMLInputElement) => node.focus();
</script>

<dialog bind:this={dialog} class="pm" data-part="Routine" id="routine-dialog" aria-label="Playlist" onclose={closed}>
  <div class="pm-head" data-part="Routine.Title">
    <div class="pm-tabs" role="tablist" aria-label="Playlist views">
      <button type="button" role="tab" aria-selected={tab === "queue"} data-part="Routine.Queue" onclick={() => (tab = "queue")}>Queue</button>
      <button type="button" role="tab" aria-selected={tab === "library"} data-part="Routine.Browse" onclick={() => (tab = "library")}>Library</button>
    </div>
    <button type="button" class="pm-icon" aria-label="Search the library" aria-pressed={searching} onclick={toggleSearch}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6" /><path d="m16 16 4 4" /></svg>
    </button>
    <button type="button" class="pm-icon" aria-label="Close playlist" data-part="Routine.Close" onclick={close}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
    </button>
  </div>
  {#if searching}
    <input class="pm-search" type="search" data-part="Routine.Search" aria-label="Search the library" placeholder="Search" bind:value={query} use:focusInput />
  {/if}
  <div class="pm-body" role="tabpanel">
    {#if tab === "queue"}
      {#each entries as entry, index (entry.id)}
        {@const title = playlistEntryTitle(entry)}
        {@const meta = PLAYLIST_CATEGORY_META[entry.artifact.category]}
        {@const now = entry.id === activeEntryId}
        <div class="pm-row" class:now class:dragging={dragging === index} role="listitem" data-part={"Routine.Item." + entry.id}
          draggable={!!onReorder}
          ondragstart={(e) => { dragging = index; e.dataTransfer?.setData("text/plain", String(index)); }}
          ondragover={(e) => { if (dragging !== null) e.preventDefault(); }}
          ondrop={(e) => drop(e, index)}
          ondragend={() => (dragging = null)}>
          <button type="button" class="pm-load" aria-current={now ? "true" : undefined} onclick={() => onSelect?.(entry.id)}>
            <PlaylistIcon name={meta.icon} size={16} color={`var(${meta.colorVar})`} />
            <span>{title}</span>
            {#if now}<small>NOW</small>{/if}
          </button>
          <button type="button" aria-label={`Move ${title} up`} disabled={index === 0} onclick={() => onReorder?.(index, index - 1)}>↑</button>
          <button type="button" aria-label={`Move ${title} down`} disabled={index === entries.length - 1} onclick={() => onReorder?.(index, index + 1)}>↓</button>
          <button type="button" aria-label={`Remove ${title}`} onclick={() => onRemove?.(index)}>×</button>
        </div>
      {:else}
        <p class="pm-empty">Your playlist is empty. Add exercises from the Library.</p>
      {/each}
    {:else}
      {@render library?.()}
    {/if}
  </div>
  {#if actions}<div class="pm-actions">{@render actions()}</div>{/if}
  <div class="pm-foot">
    <button type="button" class="pm-clear" data-part="Playlist.Clear" disabled={!entries.length} onclick={() => onClear?.()}>Clear</button>
    <button type="button" onclick={() => (tab = "library")}>Add exercises</button>
    <button type="button" class="pm-done" onclick={close}>Done</button>
  </div>
</dialog>

<style>
  .pm { width: min(640px, calc(100vw - 24px)); max-height: min(84dvh, 700px); padding: var(--space-4); overflow: hidden; border: 1px solid var(--border-subtle); border-radius: var(--radius-lg); background: var(--bg-surface); color: var(--text-primary); }
  .pm[open] { display: flex; flex-direction: column; gap: var(--space-2); }
  .pm::backdrop { background: color-mix(in srgb, var(--bg-canvas) 75%, transparent); }
  .pm :global(button) { min-height: 36px; padding: 0 var(--space-3); border: 1px solid var(--border-subtle); border-radius: var(--radius-md); background: var(--bg-elevated); color: var(--text-primary); font: 600 var(--text-label) var(--font-body); cursor: pointer; }
  .pm :global(button:disabled) { opacity: 0.45; cursor: default; }
  .pm :global(button:focus-visible), .pm-search:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 1px; }
  .pm-head, .pm-tabs, .pm-row, .pm-foot, .pm-actions { display: flex; align-items: center; gap: var(--space-2); }
  .pm-tabs { flex: 1; }
  .pm .pm-tabs button[aria-selected="true"], .pm .pm-done { border-color: var(--color-primary); background: var(--color-primary); color: var(--bg-canvas); }
  .pm .pm-icon { padding: 0 var(--space-1); border: 0; background: none; }
  .pm-icon svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }
  .pm-search { padding: var(--space-2) var(--space-3); border: 1px solid var(--border-subtle); border-radius: var(--radius-md); background: var(--bg-canvas); color: var(--text-primary); font: inherit; }
  .pm-body { display: grid; align-content: start; gap: var(--space-1); flex: 1; min-height: 80px; overflow: auto; }
  .pm-row.now { border-left: 3px solid var(--color-secondary); padding-left: var(--space-1); }
  .pm-row.dragging { opacity: 0.5; }
  .pm .pm-load { display: flex; flex: 1; min-width: 0; align-items: center; gap: var(--space-2); text-align: left; }
  .pm-load span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pm-load small { margin-left: auto; color: var(--color-secondary); font: 700 var(--text-caption) var(--font-mono); }
  .pm-actions { flex-wrap: wrap; }
  .pm-foot { justify-content: flex-end; }
  .pm .pm-clear { margin-right: auto; color: var(--color-danger); }
  .pm-empty { color: var(--text-muted); text-align: center; }
  .pm :global(.pm-filters) { display: flex; flex-wrap: wrap; gap: var(--space-1); }
  .pm :global(.pm-filters button[aria-pressed="true"]) { border-color: var(--color-primary); color: var(--color-primary); }
  .pm :global(.pm-grid) { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: var(--space-2); }
  .pm :global(.pm-grid button) { display: grid; gap: var(--space-1); padding: var(--space-2); text-align: left; }
  .pm :global(.pm-grid small) { color: var(--text-muted); font-weight: 400; }
  @media (max-height: 540px) {
    .pm { max-height: calc(100dvh - 8px); padding: var(--space-2); }
    .pm :global(button) { min-height: 30px; }
  }
</style>

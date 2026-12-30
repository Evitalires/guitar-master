<script lang="ts">
import { type Snippet, tick } from "svelte";
import { type PlaylistEntry, playlistEntryTitle } from "../../engine/playlist";
import {
  type CatalogItem,
  PLAYLIST_CATEGORY_LIST,
  PLAYLIST_CATEGORY_META,
} from "../playlist-meta";
import PlaylistIcon from "./PlaylistIcon.svelte";

interface Props {
  entries: readonly PlaylistEntry[];
  activeEntryId?: string | null;
  tab?: "queue" | "library";
  query?: string;
  catalog?: readonly CatalogItem[];
  builders?: Snippet<["progression" | "chord", string]>;
  songRhythm?: Snippet<[string]>;
  actions?: Snippet;
  rhythm?: Snippet;
  pickingRhythm?: boolean;
  rhythmSelection?: string[];
  metaFor?: (entry: PlaylistEntry) => string;
  onAdd?: (id: string) => void;
  onSelect?: (entryId: string) => void;
  onReorder?: (from: number, to: number) => void;
  onRemove?: (index: number) => void;
  onClose?: () => void;
}

let {
  entries,
  activeEntryId = null,
  tab = $bindable("queue"),
  query = $bindable(""),
  catalog = [],
  builders,
  songRhythm,
  actions,
  rhythm,
  pickingRhythm = false,
  rhythmSelection = $bindable([]),
  metaFor,
  onAdd,
  onSelect,
  onReorder,
  onRemove,
  onClose,
}: Props = $props();

let announcement = $state("");
async function mutate(index: number, to?: number) {
  const entry = entries[index];
  if (!entry) return;
  const title = playlistEntryTitle(entry);
  const target =
    to === undefined ? (entries[index + 1] ?? entries[index - 1]) : entry;
  if (to === undefined) onRemove?.(index);
  else onReorder?.(index, to);
  await tick();
  if (!dialog?.open || tab !== "queue") return;
  const row = Array.from(
    dialog.querySelectorAll<HTMLElement>("[data-entry]"),
  ).find((el) => el.dataset.entry === target?.id);
  const direction = to !== undefined && to < index ? ".move-up" : ".move-down";
  const next =
    (to === undefined
      ? undefined
      : row?.querySelector<HTMLButtonElement>(`${direction}:enabled`)) ??
    row?.querySelector<HTMLButtonElement>(".pm-load") ??
    dialog.querySelector<HTMLButtonElement>(".pm-full");
  next?.focus();
  announcement =
    to === undefined
      ? `${title} removed. ${count} remaining.`
      : `${title} moved to position ${to + 1} of ${entries.length}.`;
}
let expanded = $state("");
let showing = $state(false);
let category = $state<CatalogItem["category"] | "all" | "progression">("all");
const results = $derived(
  catalog.filter(
    (item) =>
      (!builders || item.category !== "chord") &&
      (category === "all" || item.category === category) &&
      `${item.title} ${item.meta} ${PLAYLIST_CATEGORY_META[item.category].label}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  ),
);
const current = $derived(
  entries.findIndex((entry) => entry.id === activeEntryId),
);
const sections = $derived.by(() => {
  const all = entries.map((entry, index) => ({ entry, index }));
  if (!all.length) return [];
  if (current < 0) return [{ label: "EXERCISES", rows: all }];
  return [
    { label: "CURRENT EXERCISE", rows: all.slice(current, current + 1) },
    { label: "UPCOMING EXERCISES", rows: all.slice(current + 1) },
    { label: "EARLIER", rows: all.slice(0, current) },
  ].filter((section) => section.rows.length);
});
const count = $derived(
  `${entries.length} ${entries.length === 1 ? "exercise" : "exercises"}`,
);

let dialog = $state<HTMLDialogElement>();
let dragging = $state<number | null>(null);
let returnFocus: HTMLElement | null = null;

export function open(): void {
  if (dialog?.open) return;
  returnFocus = document.activeElement as HTMLElement | null;
  showing = true;
  dialog?.showModal();
  dialog
    ?.querySelector<HTMLButtonElement>("[role=tab][aria-selected=true]")
    ?.focus();
}
export function close(): void {
  dialog?.close();
}
function closed() {
  announcement = "";
  showing = false;
  expanded = "";
  dragging = null;
  onClose?.();
  if (returnFocus?.isConnected) returnFocus.focus();
}
let search = $state<HTMLInputElement>();
function navigateViews(event: KeyboardEvent) {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  switch (event.key) {
    case "Home":
      tab = "queue";
      break;
    case "End":
      tab = "library";
      break;
    case "ArrowLeft":
    case "ArrowRight":
      tab = tab === "queue" ? "library" : "queue";
      break;
    default:
      return;
  }
  event.preventDefault();
  dialog?.querySelector<HTMLButtonElement>(`#routine-${tab}`)?.focus();
}
function showSearch() {
  if (category === "chord" && builders) category = "all";
  tab = "library";
  requestAnimationFrame(() => search?.focus());
}
function drop(event: DragEvent, to: number) {
  event.preventDefault();
  if (dragging !== null && dragging !== to) onReorder?.(dragging, to);
  dragging = null;
}
</script>

{#snippet tile(name: CatalogItem["category"])}
  {@const meta = PLAYLIST_CATEGORY_META[name]}
  <span class="pm-tile"><PlaylistIcon name={meta.icon} size={18} color={`var(${meta.colorVar})`} /></span>
{/snippet}
{#snippet info(title: string, name: CatalogItem["category"], sub: string)}
  <span class="pm-info">
    <strong>{title}</strong>
    <small><b style:color={`color-mix(in srgb, var(${PLAYLIST_CATEGORY_META[name].colorVar}) 45%, var(--text-primary))`}>{PLAYLIST_CATEGORY_META[name].label}</b>{sub ? ` · ${sub}` : ""}</small>
  </span>
{/snippet}

<dialog bind:this={dialog} class="pm" data-part="Routine" id="routine-dialog" aria-label="Playlist" onclose={closed}>
  <span role="status" class="pm-announcement">{announcement}</span>
  <div class="pm-head" data-part="Routine.Title">
    <div class="pm-heading"><h3>Your playlist</h3><small aria-live="polite">{count}</small></div>
    <div class="pm-tabs" role="tablist" aria-label="Playlist views">
      <button type="button" role="tab" id="routine-queue" aria-controls="routine-panel" tabindex={tab === "queue" ? 0 : -1} onkeydown={navigateViews} aria-selected={tab === "queue"} data-part="Routine.Queue" onclick={() => (tab = "queue")}>Queue</button>
      <button type="button" role="tab" id="routine-library" aria-controls="routine-panel" tabindex={tab === "library" ? 0 : -1} onkeydown={navigateViews} aria-selected={tab === "library"} data-part="Routine.Browse" onclick={() => (tab = "library")}>Library</button>
    </div>
    <button type="button" class="pm-bare" aria-label="Search library" onclick={showSearch}><PlaylistIcon name="search" size={18} /></button>
    <button type="button" class="pm-bare" aria-label="Close playlist" data-part="Routine.Close" onclick={close}><PlaylistIcon name="x" size={18} /></button>
  </div>
  <div class="pm-body" role="tabpanel" id="routine-panel" aria-labelledby={`routine-${tab}`}>
    {#if tab === "queue"}
      {#if rhythm && entries.length}
        <div class="pm-rhythm" data-part="Routine.Rhythm">{@render rhythm()}</div>
      {/if}
      {#each sections as section (section.label)}
        <p class="pm-label">{section.label}</p>
        <div role="list" aria-label={section.label}>
        {#each section.rows as { entry, index } (entry.id)}
          {@const title = playlistEntryTitle(entry)}
          {@const now = index === current}
          <div class="pm-row" class:now class:dragging={dragging === index} role="listitem" data-entry={entry.id} data-part={"Routine.Item." + entry.id}
            draggable={!!onReorder}
            ondragstart={(e) => { dragging = index; e.dataTransfer?.setData("text/plain", String(index)); }}
            ondragover={(e) => { if (dragging !== null) e.preventDefault(); }}
            ondrop={(e) => drop(e, index)}
            ondragend={() => (dragging = null)}>
            {#if pickingRhythm}
              <input type="checkbox" aria-label={`Select ${index+1} · ${title} for rhythm`} value={entry.id} bind:group={rhythmSelection}/>
            {/if}
            {#if !now}<span class="pm-grip"><PlaylistIcon name="grip" size={16} /></span>{/if}
            <button type="button" class="pm-load" aria-current={now ? "true" : undefined} onclick={() => onSelect?.(entry.id)}>
              {#if now}<span class="pm-tile"><PlaylistIcon name="play" size={18} /></span>{:else}{@render tile(entry.artifact.category)}{/if}
              {@render info(title, entry.artifact.category, metaFor?.(entry) ?? "")}
            </button>
            {#if now}
              <small class="pm-now">● NOW</small>
            {:else}
              <button type="button" class="pm-utility move-up" aria-label={`Move ${title} up`} disabled={index === 0} onclick={() => mutate(index,index-1)}><PlaylistIcon name="up" size={16} /></button>
              <button type="button" class="pm-utility move-down" aria-label={`Move ${title} down`} disabled={index === entries.length - 1} onclick={() => mutate(index,index+1)}><PlaylistIcon name="down" size={16} /></button>
              <button type="button" class="pm-utility pm-remove" aria-label={`Remove ${title}`} onclick={() => mutate(index)}><PlaylistIcon name="x" size={16} /></button>
            {/if}
          </div>
        {/each}
        </div>
      {:else}
        <p class="pm-empty">Your playlist is empty.</p>
      {/each}
      <button type="button" class="pm-outline pm-full" onclick={showSearch}><PlaylistIcon name="plus" size={16} />Add exercises</button>
      {#if actions}<div class="pm-actions">{@render actions()}</div>{/if}
    {:else}
      {#if !builders||category!=="chord"}<label class="pm-search">
        <PlaylistIcon name="search" size={18} />
        <input bind:this={search} type="search" data-part="Routine.Search" aria-label="Search library" placeholder="Search songs, scales, techniques..." bind:value={query} />
      </label>{/if}
      <p class="pm-label">QUICK ACCESS</p>
      <div class="pm-categories">
        <button type="button" data-part="Routine.Filter.All" aria-pressed={category === "all"} onclick={() => (category = "all")}><PlaylistIcon name="grid" size={16} color="var(--color-secondary)" />All</button>
        {#if builders}<button type="button" data-part="Routine.Filter.progression" aria-pressed={category==="progression"} onclick={()=>{category="progression";query=""}}><PlaylistIcon name="music" size={16} color="var(--color-secondary)"/>Progressions</button>{/if}
        {#each PLAYLIST_CATEGORY_LIST as meta (meta.category)}
          <button type="button" data-part={"Routine.Filter." + meta.category} aria-pressed={category === meta.category} onclick={() => {category = meta.category;if(category==="chord")query=""}}><PlaylistIcon name={meta.icon} size={16} color={`var(${meta.colorVar})`} />{meta.pluralLabel}</button>
        {/each}
      </div>
      {#if category==="progression" || (category==="chord"&&builders)}
        {#if showing && builders}{@render builders(category,query)}{/if}
      {:else}
      <div class="pm-results">
        <strong>{category === "all" ? "All exercises" : PLAYLIST_CATEGORY_META[category].pluralLabel}</strong>
        <small role="status">{results.length} results</small>
      </div>
      {#each results as item (item.id)}
        <div class="pm-row">
          {@render tile(item.category)}
          {@render info(item.title, item.category, item.meta)}
          {#if item.category==="song"&&songRhythm}<button type="button" class="pm-outline" aria-expanded={expanded===item.id} aria-label={"Rhythm for "+item.title} onclick={()=>expanded=expanded===item.id?"":item.id}>Rhythm</button>{/if}
          <button type="button" class="pm-outline pm-add" data-part={"Routine.Elective." + item.id} aria-label={`Add ${item.title}`} onclick={() => onAdd?.(item.id)}><PlaylistIcon name="plus" size={14} />Add</button>
        </div>
        {#if expanded===item.id && songRhythm && showing}{@render songRhythm(item.id)}{/if}
      {:else}
        <p class="pm-empty">No matching exercises.</p>
      {/each}
      {/if}

    {/if}
  </div>
  <div class="pm-foot">
    <small>{count} in playlist</small>
    <button type="button" class="pm-done" onclick={close}>Done</button>
  </div>
</dialog>

<style>
  .pm-announcement{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
  .pm { box-sizing:border-box; width: min(680px, calc(100vw - 16px)); max-height: min(92dvh, 860px); padding: var(--space-4); overflow: hidden; border: 1px solid var(--border-subtle); border-radius: 12px; background: var(--bg-surface); color: var(--text-primary); font: 13px var(--font-body); }
  .pm[open] { display: flex; flex-direction: column; }
  .pm::backdrop { background: color-mix(in srgb, var(--bg-canvas) 75%, transparent); }
  .pm h3, .pm p { margin: 0; }
  .pm h3 { font-size: 18px; }
  .pm small { color: var(--text-muted); font-size: 12px; }
  .pm :global(button:where(:not(.picker button))) { display: inline-flex; flex-shrink: 0; align-items: center; justify-content: center; gap: 8px; min-height: 0; border: 0; background: none; color: inherit; font: 600 13px var(--font-body); cursor: pointer; }
  .pm :global(button:disabled) { opacity: 0.45; cursor: default; }
  .pm :global(button:focus-visible), .pm input:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px; }
  .pm-head, .pm-foot, .pm-row, .pm-actions { display: flex; align-items: center; gap: 8px; }
  .pm-head { padding-bottom: 14px; border-bottom: 1px solid var(--border-subtle); }
  .pm-heading { flex: 1; min-width: 0; }
  .pm-tabs { display: flex; }
  .pm .pm-tabs button { height: 38px; padding: 0 12px; border-bottom: 2px solid transparent; color: var(--text-muted); }
  .pm .pm-tabs button[aria-selected="true"] { border-color: var(--color-control-primary); color: var(--color-control-primary); }
  .pm .pm-bare { width: 38px; height: 38px; color: var(--text-muted); }
  .pm-body { flex: 1; min-height: 0; padding: 14px 1px; overflow: auto; }
  .pm-label { margin: 14px 0 8px !important; color: var(--text-muted); font-size: 11px; letter-spacing: 0.07em; }
  .pm-label:first-child, .pm-search + .pm-label { margin-top: 0 !important; }
  .pm-search + .pm-label { margin-top: 14px !important; }
  .pm-row { height: 56px; margin-bottom: 8px; padding: 0 12px; gap: 10px; border: 1px solid var(--border-subtle); border-radius: 8px; }
  .pm-row { background:var(--bg-interactive); }
  .pm-row:hover, .pm-row:focus-within { background:var(--bg-elevated); border-color:var(--border-control); }
  .pm-row.now { border-color: color-mix(in srgb, var(--color-secondary) 40%, transparent); background: color-mix(in srgb, var(--color-secondary) 6%, transparent); }
  .pm-row.dragging { opacity: 0.5; }
  .pm-grip { color: var(--text-muted); cursor: grab; }
  .pm .pm-load { flex: 1; min-width: 0; justify-content: flex-start; gap: 10px; text-align: left; }
  .pm-tile { display: grid; width: 32px; height: 32px; flex: none; place-items: center; border-radius: 7px; background: var(--bg-elevated); }
  .now .pm-tile { background: color-mix(in srgb, var(--color-secondary) 13%, transparent); color: var(--color-secondary); }
  .pm-info { flex: 1; min-width: 0; }
  .pm-info strong, .pm-info small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; }
  .pm-info small { margin-top: 3px; font-weight: 400; }
  .pm-info b { font-weight: 400; }
  .pm .pm-now { color: var(--color-secondary); }
  .pm .pm-utility { width: 28px; height: 28px; color: var(--text-muted); }
  .pm .pm-remove:hover { color: var(--color-danger); }
  .pm .pm-outline { height: 38px; padding: 0 16px; border: 1px solid var(--color-control-primary); border-radius: 10px; color: var(--color-control-primary); }
  .pm .pm-full { width: 100%; margin-top: 4px; }
  .pm .pm-add { height: 30px; padding: 0 10px; border-radius: 7px; font-size: 12px; }
  .pm-rhythm { display:grid; grid-template-columns: repeat(auto-fit,minmax(min(100%,170px),1fr)); gap: 10px; align-items:center; color:var(--text-muted); font-size:13px; }
  .pm .pm-rhythm :global(button) { padding: 10px; border:1px solid var(--border-subtle); color:var(--color-control-primary); }
  .pm-actions { flex-wrap: wrap; margin-top: 8px; }
  .pm .pm-actions :global(button) { height: 30px; padding: 0 10px; color: var(--text-muted); }
  .pm-search { display: flex; height: 38px; align-items: center; gap: 8px; padding: 0 12px; border: 1px solid var(--border-subtle); border-radius: 8px; background: var(--bg-canvas); color: var(--text-muted); }
  .pm-search:focus-within { border-color:var(--color-control-primary); }
  .pm-search input { width: 100%; min-width: 0; border: 0; background: transparent; color: var(--text-primary); font: inherit; }
  .pm-categories { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
  .pm .pm-categories button { height: 36px; justify-content: flex-start; padding: 0 10px; border: 1px solid var(--border-subtle); border-radius: 7px; background: var(--bg-interactive); font-size: 12px; }
  .pm .pm-categories button:hover { background:var(--bg-elevated); border-color:var(--border-control); }
  .pm .pm-categories button[aria-pressed="true"] { border-color: var(--color-secondary); background: color-mix(in srgb, var(--color-secondary) 8%, transparent); color: var(--color-secondary); }
  .pm-results { display: flex; justify-content: space-between; margin: 16px 0 8px; }
  .pm-foot { padding-top: 14px; border-top: 1px solid var(--border-subtle); }
  .pm-foot small { flex: 1; }
  .pm .pm-done { height: 38px; padding: 0 16px; border: 1px solid var(--border-subtle); border-radius: 10px; background: var(--bg-elevated); }
  .pm-empty { padding: 20px; color: var(--text-muted); text-align: center; }
  @media (max-width: 600px) {
    .pm { padding: 10px; }
    .pm-head { gap: 2px; }
    .pm h3 { font-size: 15px; }
    .pm .pm-tabs button { padding: 0 7px; }
    .pm .pm-bare { width: 32px; }
    .pm-categories { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .pm-row { gap: 5px; padding: 0 6px; }
    .pm .pm-utility { width: 24px; }
  }
  @media (pointer:coarse) {
    .pm .pm-utility{width:36px;height:40px}
    .pm .pm-add,.pm .pm-categories button{min-height:40px}
    .pm-grip{display:none}
  }
  @media (max-height: 540px) {
    .pm { max-height: calc(100dvh - 8px); padding: 8px; }
    .pm-head, .pm-foot { padding-block: 4px; }
  }
</style>

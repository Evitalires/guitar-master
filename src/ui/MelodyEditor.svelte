<script lang="ts">
import type { HighwaySong } from "../renderer/highway-songs";
import { type Entry, newMelody, readMelody, songsKey } from "./melodies";
let {
  entries,
  current,
  commit,
  locked,
  neckLimit,
}: {
  entries: Entry[];
  current: HighwaySong;
  commit: (items: Entry[], pick?: HighwaySong) => void;
  locked: boolean;
  neckLimit: number;
} = $props();
let dialog: HTMLDialogElement;
let draft = $state(newMelody());
let edit = $state("");
let error = $state("");
let preferred = $state(false);
function load(entry?: Entry) {
  edit = entry?.song.id ?? "";
  draft = entry ? structuredClone(entry.data) : newMelody();
  if (!entry) draft.neck.frets = neckLimit;
  preferred = draft.neck.preferred !== null;
  error = "";
}
function validated() {
  return readMelody(
    {
      ...draft,
      neck: {
        frets: draft.neck.frets,
        preferred: preferred ? (draft.neck.preferred ?? 0) : null,
      },
    },
    edit || `local-${crypto.randomUUID()}`,
  );
}
function persist(items: Entry[], pick?: HighwaySong) {
  if (locked) throw Error("Library unavailable. Export your draft instead.");
  if (items.length > 50) throw Error("Library full (50 songs)");
  localStorage.setItem(
    songsKey,
    JSON.stringify(items.map(({ data, song }) => ({ id: song.id, data }))),
  );
  commit(items, pick);
  dialog.close();
}
function save() {
  try {
    const item = validated();
    persist(
      edit
        ? entries.map((e) => (e.song.id === edit ? item : e))
        : [...entries, item],
      item.song,
    );
  } catch (e) {
    error = String(e);
  }
}
function remove() {
  if (!confirm("Delete this saved song from this device?")) return;
  try {
    persist(
      entries.filter((e) => e.song.id !== edit),
      current.id === edit ? undefined : current,
    );
  } catch (e) {
    error = String(e);
  }
}
async function importFile(input: HTMLInputElement) {
  const file = input.files?.[0];
  if (!file) return;
  input.value = "";
  try {
    if (file.size > 65536) throw Error("Choose a melody JSON under 64 KiB");
    const item = readMelody(JSON.parse(await file.text()), "local-preview");
    load(item);
    edit = "";
  } catch (e) {
    error = String(e);
  }
}
function download() {
  try {
    const item = validated();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(item.data, null, 2)], {
        type: "application/json",
      }),
    );
    a.download = "guitar-master-melody.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  } catch (e) {
    error = String(e);
  }
}
</script>

<button class="open-library" onclick={()=>{load(entries.find(e=>e.song.id===current.id));dialog.showModal()}}>My songs</button>
<dialog bind:this={dialog} aria-label="My songs">
<div class="editor">
<header><strong>My songs</strong><button onclick={()=>dialog.close()}>Close</button></header>
<label>Local library<select value={edit} onchange={e=>load(entries.find(x=>x.song.id===e.currentTarget.value))}>
<option value="">New melody</option>
{#each entries as entry (entry.song.id)}<option value={entry.song.id}>{entry.song.title}</option>{/each}
</select></label>
<label>Import melody JSON<input type="file" accept=".json" onchange={e=>importFile(e.currentTarget)}/></label>
<label>Title<input maxlength="80" bind:value={draft.title}/></label>
<section>
<label>BPM<input type="number" min="40" max="200" bind:value={draft.bpm}/></label>
<label>Meter<select bind:value={draft.meter}>{#each ["2/4","3/4","4/4","6/8"] as m (m)}<option>{m}</option>{/each}</select></label>
<label>Pickup (beats)<input type="number" min="0" step="0.25" bind:value={draft.pickup}/></label>
</section>
<label>Chords · one per bar, last repeats<input bind:value={draft.chords}/></label>
<label>Melody · separate notes with spaces<textarea rows="4" bind:value={draft.notes}></textarea></label>
<small>E4 is one beat. E4@2/0.5 plays half a beat on string 2, fret 5. String 1 is high E.</small>
<section>
<label>Standard tuning · frets<input type="number" min="1" max="24" bind:value={draft.neck.frets}/></label>
<label><input type="checkbox" bind:checked={preferred}/> Prefer position</label>
{#if preferred}<label>Fret<input type="number" min="0" max={draft.neck.frets} value={draft.neck.preferred??0} oninput={e=>draft.neck.preferred=e.currentTarget.valueAsNumber}/></label>{/if}
</section>
{#if locked}<small>Local library unavailable. Export a copy to keep your work.</small>{/if}
{#if error}<span role="alert">{error}</span>{/if}
<section><button disabled={locked} onclick={save}>Save and practice</button><button onclick={download}>Export JSON</button>
{#if edit}<button disabled={locked} onclick={remove}>Delete song</button>{/if}</section>
</div>
</dialog>

<style>
dialog{width:min(92vw,34rem);max-height:90dvh;overflow:auto;background:var(--bg-surface);color:var(--text-primary);border:1px solid var(--border-subtle);border-radius:var(--radius-md)}
.editor,label{display:grid;gap:var(--space-2);min-width:0}
.editor{gap:var(--space-3);font: 1rem var(--font-body)}
section,header{display:flex;align-items:center;flex-wrap:wrap;gap:var(--space-2)}
header{justify-content:space-between}
section label{flex:1 1 7rem}
input,select,textarea,button{min-width:0;max-width:100%;box-sizing:border-box;color:var(--text-primary);background:var(--bg-elevated);padding:var(--space-2);border:1px solid var(--border-subtle);border-radius:var(--radius-md)}
button{cursor:pointer}
.open-library{flex-shrink:0;white-space:nowrap}
textarea{font-family:var(--font-mono)}
[role=alert]{color:var(--color-primary)}
</style>

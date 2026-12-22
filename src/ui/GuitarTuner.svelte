<script lang="ts">
import type {
  MicControllerCallbacks,
  MicSignalSnapshot,
} from "../audio/mic-controller";
import { pitchLabel } from "../engine/practice-input";
import {
  OPEN_STRINGS,
  type StringResponse,
  TAKES,
  TuningPlucks,
  emptyLevels,
  learnLevel,
  medianResponse,
  stringFloor,
  tune,
} from "../engine/tuner";
import {
  blankTuning,
  guitars,
  loadTuning,
  saveTuning,
} from "../storage/tuning";
import type { DspAnalysisMessage } from "../workers/capture";
import Button from "./components/Button.svelte";
import LiveTunerMeter from "./components/LiveTunerMeter.svelte";

let {
  status,
  message,
  connect,
  finish,
}: {
  status: Parameters<MicControllerCallbacks["onStatus"]>[0];
  message: string;
  connect: () => void;
  finish: () => void;
} = $props();

let dialog: HTMLDialogElement;
let tuning = $state(blankTuning());
let profile = $derived(tuning.profiles[tuning.active]);
let levels = $derived(profile?.levels ?? emptyLevels());
let kind = $state("Mixed strings");
let frets = $state(24);
let lastFrets = $state(24);
export function chordProfiles() {
  return profile?.chords;
}
export function chordStatus() {
  return loading
    ? "Loading guitar…"
    : temporary
      ? "Session only"
      : (profile?.name ?? "My guitar");
}
export function canLearn() {
  return !loading;
}
export function storeChord(key: string, samples: number[][]) {
  if (loading) return;
  if (!profile) addProfile("My guitar");
  const current = tuning.profiles[tuning.active];
  if (!current) return;
  current.chords ??= {};
  if (samples.length === 3) current.chords[key] = samples;
  else delete current.chords[key];
  save();
}
export function neckLimit() {
  return device ? (profile?.frets ?? 24) : lastFrets;
}
let editing = $state(false);
let draft = $state("");
let plucks = new TuningPlucks();
let target = $derived(OPEN_STRINGS.find((s) => s.row === selected));
function resetProgress() {
  samples = [];
  responses = [];
  plucks = new TuningPlucks();
  editing = false;
}
function choose(value: string) {
  resetProgress();
  if (guitars.includes(value)) {
    kind = value;
    tuning.active = -1;
  } else {
    tuning.active = Number(value);
    save();
  }
}
function addProfile(name: string) {
  tuning.active = tuning.profiles.length;
  tuning.profiles.push({
    name,
    type: kind,
    frets: editing ? frets : 24,
    levels: emptyLevels(),
  });
}
function startEdit() {
  draft =
    profile?.name ??
    (tuning.profiles.length
      ? `My guitar ${tuning.profiles.length + 1}`
      : "My guitar");
  kind = profile?.type ?? kind;
  frets = neckLimit();
  editing = true;
}
function applyEdit() {
  if (!draft.trim()) return;
  if (profile) {
    profile.name = draft.trim();
    profile.type = kind;
    profile.frets = frets;
  } else addProfile(draft.trim());
  editing = false;
  save();
}
let selected = $state<number | null>(null);
let reading = $state<MicSignalSnapshot["reading"]>(null);
let clipping = $state(false);
let activity = $state(0);
let pitch = $derived(
  status === "listening" && !clipping && reading
    ? tune(reading, selected)
    : null,
);
let idleMessage = $derived(
  status === "calibrating"
    ? "Preparing"
    : status !== "listening"
      ? "Mic off"
      : clipping
        ? "Too loud"
        : reading
          ? `Heard ${pitchLabel(reading.nearestMidi)}`
          : activity > 0.04
            ? "Signal"
            : "Listening",
);
let learn = $state(true);
let responses: StringResponse[][] = [];
export function acousticProfile() {
  return profile?.response;
}
let samples = $state<number[][]>([]);
let device: string | null = null;
let loading = $state(false);
let temporary = $state(false);
let connection = 0;
let writes = Promise.resolve();

export function open() {
  selected = null;
  reading = null;
  activity = 0;
  clipping = false;
  resetProgress();
  dialog.showModal();
}

export async function inputChanged(id: string | null) {
  const token = ++connection;
  if (device) lastFrets = neckLimit();
  device = id;
  reading = null;
  activity = 0;
  clipping = false;
  resetProgress();
  tuning = blankTuning();
  loading = !!id;
  temporary = !id;
  if (!id) return;
  try {
    await writes;
    const stored = await loadTuning(id);
    if (connection === token) tuning = stored;
  } catch {
    if (connection === token) temporary = true;
  } finally {
    if (connection === token) loading = false;
  }
}

function save() {
  const id = device;
  if (!id) return;
  const data = $state.snapshot(tuning);
  const token = connection;
  writes = writes
    .then(() => saveTuning(id, data))
    .catch(() => {
      if (connection === token) temporary = true;
    });
}

export function hasLevels() {
  return levels.some(Boolean);
}
export function calibrated(row: number) {
  return !!levels[row];
}

export function floor(row: number) {
  return stringFloor(levels[row]);
}

export function signal(data: MicSignalSnapshot) {
  if (!dialog.open) return;
  activity = data.activity ?? data.level / 10;
  reading = data.reading;
  clipping = data.clipping;
}

export function observe(data: DspAnalysisMessage, ms: number) {
  if (!dialog.open || !learn || loading || editing) return;
  const hit = plucks.push(data, ms, selected);
  if (!hit) return;
  const row = hit.target.row;
  const result = learnLevel(samples[row] ?? [], hit.cents, hit.rms);
  if (!result) return;
  samples[row] = result.samples;
  if (data.tuning) {
    responses[row] ??= [];
    responses[row].push({ ...data.tuning, cents: hit.cents });
  }
  if (result.level !== undefined) {
    if (!profile)
      addProfile(
        tuning.profiles.length
          ? `My guitar ${tuning.profiles.length + 1}`
          : "My guitar",
      );
    const active = tuning.profiles[tuning.active];
    if (active) {
      active.levels[row] = result.level;
      active.response ??= Array.from({ length: 6 }, () => null);
      active.response[row] = medianResponse(responses[row] ?? []);
    }
    save();
  }
}
</script>

<dialog bind:this={dialog} aria-labelledby="tuner-title" data-part="Audio.Tuner" onclose={finish}>
  <header>
    <div><small>Standard tuning · A4 = 440 Hz</small><h2 id="tuner-title">Guitar tuner</h2></div>
    <Button variant="outlined" onclick={()=>dialog.close()}>Done</Button>
  </header>
  <div class="columns">
    <section aria-label="Live pitch">
      <div class="meter" class:idle={!pitch} style:--needle-reach={pitch?1:0.64+0.36*(status==="listening"?activity:0)}>
        <LiveTunerMeter note={pitch?.target.name??target?.name??"—"} cents={pitch?.cents??0}
          detectedHz={pitch?.hz} targetHz={pitch?.target.hz}
          ariaLabel={pitch?undefined:idleMessage+" · "+(target?.name??"Auto")}/>
        {#if !pitch}
          <span class="listening">{idleMessage}</span>
          <span class="reference">{target?target.hz.toFixed(1)+" Hz":"Auto"}</span>
        {/if}
      </div>
      {#if status!=="listening"}
        {#if status==="calibrating"||status==="error"}<small role="status">{message}</small>{/if}
        {#if status!=="calibrating"}<Button onclick={connect}>{status==="error"?"Retry microphone":"Start microphone"}</Button>{/if}
      {/if}
    </section>
    <section aria-label="String calibration">
      {#if editing}
        <form onsubmit={(e)=>{e.preventDefault();applyEdit()}}>
          <input aria-label="Guitar name" maxlength="36" bind:value={draft} required/>
          <select aria-label="Guitar type" bind:value={kind}>
            {#each guitars as type}<option>{type}</option>{/each}
          </select>
          <label>Frets <input type="number" min="1" max="24" required bind:value={frets}/></label>
          <button type="submit" disabled={!draft.trim()}>Save</button>
          <button type="button" onclick={()=>editing=false}>Cancel</button>
        </form>
      {:else}
        <div class="tools">
          <select aria-label="Instrument profile" title={profile?`${profile.name} · ${profile.type}`:kind} disabled={status!=="listening"||loading} value={profile?String(tuning.active):kind}
            onchange={(e)=>choose(e.currentTarget.value)}>
            {#if tuning.profiles.length}
              <optgroup label="My guitars">
                {#each tuning.profiles as guitar,i}<option value={String(i)}>{guitar.name} · {guitar.type}</option>{/each}
              </optgroup>
            {/if}
            <optgroup label="New guitar by type">
              {#each guitars as type}<option>{type}</option>{/each}
            </optgroup>
          </select>
          <button type="button" disabled={status!=="listening"||loading} onclick={startEdit}>{profile?"Edit":"Add"}</button>
          <button type="button" aria-pressed={selected===null} onclick={()=>selected=null}>Auto</button>
        </div>
      {/if}
      <div class="strings">
        {#each OPEN_STRINGS as string}
          <button type="button" aria-pressed={selected===string.row} class:heard={status==="listening"&&pitch?.target.row===string.row}
            onclick={()=>selected=string.row}>
            <small>{string.row+1}</small><strong>{string.name}</strong>
            <small>{#if levels[string.row] && !samples[string.row]}{profile?.response?.[string.row]?"Saved":"Level only"}{:else}{samples[string.row]?.length??0}/{TAKES}{/if}</small>
          </button>
        {/each}
      </div>
      <label><input type="checkbox" bind:checked={learn}/> Learn string response while tuning</label>
      <p>{learn?"Three in-tune plucks per string (±3¢). Only levels and acoustic measurements are saved locally.":"Tuning only. Your saved levels stay unchanged."}</p>
      <div class="tools">
        <small role="status">{loading?"Loading…":status!=="listening"?"No audio stored":temporary?"Session only":`${levels.filter(Boolean).length}/6 saved on this input`}</small>
        <button type="button" disabled={loading||(!levels.some(Boolean)&&!samples.length)} onclick={()=>{if(profile){profile.levels=emptyLevels();delete profile.response;}resetProgress();if(profile)save()}}>Reset strings</button>
      </div>
    </section>
  </div>
</dialog>

<style>
  dialog{width:min(660px,94vw);max-height:94dvh;box-sizing:border-box;padding:var(--space-4);border:1px solid var(--border-subtle);border-radius:var(--radius-xl);background:var(--bg-surface);color:var(--text-primary);font:500 var(--text-label)/1.4 var(--font-body)}
  dialog::backdrop{background:var(--bg-canvas);opacity:.82}
  header,.tools,label{display:flex;align-items:center;justify-content:space-between;gap:var(--space-2)}
  header{margin-bottom:var(--space-3)}
  h2,p{margin:0}
  h2{font:600 var(--text-heading)/1.2 var(--font-display)}
  .columns{display:grid;grid-template-columns:1fr 1.12fr;gap:var(--space-4);align-items:center}
  section{display:grid;gap:var(--space-2);min-width:0}
  .meter{position:relative}
  .idle :global(:is(.state,.hint,.arc-lock,.cents)){visibility:hidden}
  .idle :global(.tuner){--tuner-tone:var(--text-muted)}
  .idle :global(.tick.center){stroke:var(--text-muted)}
  .idle :global(.halo){animation:none}
  .idle :global(.note){fill:var(--text-muted)}
  .listening,.reference{position:absolute;right:13px;font:500 var(--text-caption) var(--font-mono);color:var(--text-muted)}
  .listening{top:11px}
  .reference{bottom:11px}
  form{display:grid;grid-template-columns:1fr 1fr;gap:var(--space-1)}
  form input,select{min-width:0;width:100%;box-sizing:border-box}
  form input{background:var(--bg-canvas);color:var(--text-primary);border:1px solid var(--border-subtle);border-radius:var(--radius-md);padding:var(--space-1)}
  button,select{border-radius:var(--radius-md);border:1px solid var(--border-subtle);background:var(--bg-elevated);color:var(--text-primary);min-height:36px;padding:var(--space-1) var(--space-2);cursor:pointer;font:inherit}
  button:disabled{opacity:.55;cursor:default}
  label{justify-content:start}
  input{accent-color:var(--color-primary)}
  small,p{font-size:var(--text-caption);color:var(--text-muted)}
  .strings{display:grid;grid-template-columns:repeat(3,1fr);gap:var(--space-1)}
  .strings button{display:grid;grid-template-columns:auto 1fr;align-items:center;font-family:var(--font-mono)}
  .strings small:last-child{grid-column:1/-1;white-space:nowrap}
  button[aria-pressed=true]{border-color:var(--color-primary);color:var(--color-primary)}
  button.heard{box-shadow:inset 0 -3px var(--feedback-hit)}
  @media(max-width:560px){.columns{grid-template-columns:1fr}section:first-child{width:min(100%,240px);margin:auto}}
</style>

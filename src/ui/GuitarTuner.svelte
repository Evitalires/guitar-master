<script lang="ts">
import { onDestroy, tick } from "svelte";
import type {
  MicControllerCallbacks,
  MicSignalSnapshot,
} from "../audio/mic-controller";
import {
  IN_TUNE,
  PitchLock,
  type Preset,
  type StringResponse,
  TAKES,
  TuningPlucks,
  emptyLevels,
  learnLevel,
  medianResponse,
  presets,
  stringFloor,
  tune,
  tuningStrings,
  validResponse,
} from "../engine/tuner";
import {
  blankTuning,
  guitars,
  loadTuning,
  saveTuning,
} from "../storage/tuning";
import type { DspAnalysisMessage } from "../workers/capture";
import LiveTunerMeter from "./components/LiveTunerMeter.svelte";

let {
  status,
  message,
  connect,
  finish,
  input,
  changeInput,
  reference,
}: {
  status: Parameters<MicControllerCallbacks["onStatus"]>[0];
  message: string;
  connect: () => void;
  input: string;
  changeInput: (id: string) => void;
  reference: (hz: number | null) => Promise<false | undefined>;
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
let adding = $state(false);
let learning = $state<number | null>(null);
let samples = $state<number[]>([]);
let responses: StringResponse[] = [];
let waiting = false;
let preset = $state<Preset>("Standard");
let a4 = $state(440);
let strings = $derived(tuningStrings(preset, a4));
let mode = $state("Auto");
let selected = $state<number | null>(null);
let pitch = $state<ReturnType<typeof tune>>(null);
let referenceTarget = $state<NonNullable<ReturnType<typeof tune>>["target"]>();
let target = $derived(
  strings.find((s) => s.row === (learning ?? selected)) ??
    pitch?.target ??
    referenceTarget ??
    strings[0],
);
let devices = $state<MediaDeviceInfo[]>([]);
let locked = $state(false);
let lock = new PitchLock();
let db = $state(Number.NEGATIVE_INFINITY);
let clipping = $state(false);
let heard = $state("");
let last = 0;
let toneError = $state(false);
let connected = $derived(status === "listening");
let busy = $derived(status === "calibrating");
let fixedTarget = $derived(
  learning !== null || selected !== null ? target : null,
);
let idleTitle = $derived(
  busy
    ? "Preparing input…"
    : status === "error"
      ? "Input unavailable"
      : !connected
        ? "Microphone off"
        : (fixedTarget?.name ?? "Listening…"),
);
let prompt = $derived(
  busy
    ? "Waiting for microphone access"
    : status === "error"
      ? message
      : !connected
        ? "Start mic to tune"
        : fixedTarget
          ? `Pluck string ${fixedTarget.row + 1} · ${fixedTarget.hz.toFixed(1)} Hz`
          : mode === "Chromatic"
            ? "Play any note"
            : "Pluck a string",
);
let hint = $derived(
  toneError
    ? "Tone unavailable"
    : status === "error"
      ? message
      : busy
        ? "Preparing input…"
        : !connected
          ? "Mic off"
          : clipping
            ? "Too loud"
            : pitch
              ? "Tracking"
              : heard || (db < -60 && db > -90 ? "Weak signal" : "Listening"),
);
function clearPitch() {
  last = 0;
  referenceTarget = undefined;
  lock = new PitchLock();
  locked = false;
  pitch = null;
  heard = "";
  db = Number.NEGATIVE_INFINITY;
  clipping = false;
  toneError = false;
}
function resetTarget() {
  resetProgress();
  clearPitch();
  void reference(null);
}
async function refresh() {
  try {
    const inputs = await navigator.mediaDevices?.enumerateDevices();
    devices =
      inputs?.filter(
        (d) =>
          d.kind === "audioinput" && d.deviceId && d.deviceId !== "default",
      ) ?? [];
  } catch {
    devices = [];
  }
}
function cleanup() {
  navigator.mediaDevices?.removeEventListener("devicechange", refresh);
}
onDestroy(cleanup);
function cancel() {
  if (editing || learning !== null) resetTarget();
  else dialog.close();
}
function relearn(row: number) {
  const cancel = learning === row;
  resetTarget();
  if (!cancel) {
    learning = row;
    waiting = true;
  }
}
async function playTone() {
  const current = target;
  if (!current) return;
  clearPitch();
  referenceTarget = current;
  waiting = true;
  if ((await reference(current.hz)) === false) toneError = true;
}
function resetProgress() {
  learning = null;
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
async function startEdit(add: boolean) {
  resetTarget();
  adding = add;
  draft =
    (!add ? profile?.name : null) ??
    (tuning.profiles.length
      ? `My guitar ${tuning.profiles.length + 1}`
      : "My guitar");
  kind = profile?.type ?? kind;
  frets = neckLimit();
  editing = true;
  await tick();
  dialog.querySelector("input")?.focus();
}
function applyEdit() {
  if (!draft.trim()) return;
  if (profile && !adding) {
    profile.name = draft.trim();
    profile.type = kind;
    profile.frets = frets;
  } else addProfile(draft.trim());
  editing = false;
  save();
}
export function acousticProfile() {
  return profile?.response;
}

let device: string | null = null;
let loading = $state(false);
let temporary = $state(false);
let connection = 0;
let writes = Promise.resolve();

export function open() {
  selected = null;
  clearPitch();
  resetProgress();
  mode = "Auto";
  dialog.showModal();
  void refresh();
  navigator.mediaDevices?.addEventListener("devicechange", refresh);
}

export async function inputChanged(id: string | null) {
  const token = ++connection;
  if (device) lastFrets = neckLimit();
  device = id;
  if (dialog.open) void refresh();
  clearPitch();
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
  db = 20 * Math.log10(data.rms ?? 0);
  clipping = data.clipping;
  const now = performance.now();
  const reading = clipping ? null : data.reading;
  const next = reading
    ? tune(
        reading,
        learning ?? selected,
        strings,
        a4,
        mode === "Chromatic" && learning === null,
      )
    : null;
  if (next) {
    // Ignore a brief octave flip without mapping a genuine new note
    // to the old string. Invalid frames never count towards a lock.
    if (
      pitch &&
      Math.abs(next.target.midi - pitch.target.midi) === 12 &&
      now - last < 150
    ) {
      if (!locked) lock = new PitchLock();
      return;
    }
    if (now - last > 180) lock = new PitchLock();
    last = now;
    pitch = next;
    referenceTarget = next.target;
    heard = "";
    toneError = false;
    locked = lock.update(next.target.midi, next.cents, now);
  } else if (clipping || now - last > 180 || !pitch) {
    pitch = null;
    locked = false;
    lock = new PitchLock();
    const chromatic = reading && tune(reading, null, strings, a4, true);
    heard = chromatic ? `Heard ${chromatic.target.name}` : "";
  } else if (!locked) {
    lock = new PitchLock();
  }
}
export function observe(data: DspAnalysisMessage, ms: number) {
  if (!dialog.open || learning === null || loading || !connected) return;
  if (waiting) {
    if (data.threshold !== null && data.rms < data.threshold) waiting = false;
    return;
  }
  const hit = plucks.push(data, ms, learning, strings, a4);
  if (!hit || !data.tuning) return;
  const response = { ...data.tuning, cents: hit.cents };
  if (!validResponse(response)) return;
  const result = learnLevel(samples, hit.cents, hit.rms);
  if (!result) return;
  samples = result.samples;
  responses.push(response);
  if (result.level === undefined) return;
  if (!profile)
    addProfile(
      tuning.profiles.length
        ? `My guitar ${tuning.profiles.length + 1}`
        : "My guitar",
    );
  const active = tuning.profiles[tuning.active];
  if (active) {
    active.levels[learning] = result.level;
    active.response ??= emptyLevels().map(() => null);
    active.response[learning] = medianResponse(responses);
    save();
  }
  resetProgress();
  clearPitch();
}
function resetAll() {
  if (
    !profile ||
    !confirm("Clear all six string calibrations for this guitar and input?")
  )
    return;
  resetTarget();
  profile.levels = emptyLevels();
  profile.response = undefined;
  save();
}
</script>

<dialog bind:this={dialog} aria-labelledby="tuner-title" data-part="Audio.Tuner"
 oncancel={e=>{e.preventDefault();cancel()}} onclose={()=>{cleanup();resetProgress();finish()}}>
 <header>
  <h2 id="tuner-title">Guitar tuner</h2>
  <div class="settings">
   <select aria-label="Tuning preset" bind:value={preset} onchange={resetTarget}>
    {#each Object.keys(presets) as name}<option>{name}</option>{/each}
   </select>
   <span>A4</span>
   <button type="button" aria-label="Lower A4" disabled={a4<=432} onclick={()=>{resetTarget();a4--}}>−</button>
   <b>{a4} Hz</b>
   <button type="button" aria-label="Raise A4" disabled={a4>=445} onclick={()=>{resetTarget();a4++}}>+</button>
  </div>
  <button class="done" type="button" onclick={()=>dialog.close()}>Done</button>
 </header>
 <div class="columns">
  <section aria-label="Live pitch" class="meter" class:idle={!pitch} class:locked>
   <LiveTunerMeter note={pitch?.target.name??""} cents={pitch?.cents??0}
     state={locked?"in-tune":(pitch?.cents??0)<0?"flat":"sharp"} ariaLabel={pitch ? `${pitch.target.name}, ${pitch.cents} cents, ${locked ? "in tune" : Math.abs(pitch.cents)<=IN_TUNE ? "hold" : pitch.cents<0 ? "flat, tune up" : "sharp, tune down"}` : idleTitle}/>
   {#if pitch || toneError || (connected && hint!=="Listening")}
    <span class="hint" role="status">{hint}</span>
   {/if}
   {#if pitch}
   <div class="readout">
    <strong>{pitch.cents>0?"+":""}{pitch.cents} ¢</strong>
    <b>{locked?"✓ IN TUNE":Math.abs(pitch.cents)<=IN_TUNE?"HOLD":pitch.cents<0?"↑ TUNE UP":"↓ TUNE DOWN"}</b>
   </div>
   {:else}
    <div class="waiting" role="status"><strong>{idleTitle}</strong><span>{prompt}</span></div>
   {/if}
   <div class="base">
    {#if pitch}<span>{pitch.hz.toFixed(1)} / {pitch.target.hz.toFixed(1)} Hz</span>
    {:else if connected}
     <span class="pulse" aria-hidden="true">{#each [5,10,16,9,6] as height,i}<i style:height={height+"px"} style:animation-delay={-i*170+"ms"}></i>{/each}</span>
    {/if}
    <button type="button" onclick={playTone}>▶ Reference · {target?.name}</button>
   </div>
  </section>
  <section class="panel" aria-label="String calibration">
   {#if editing}
    <form onsubmit={e=>{e.preventDefault();applyEdit()}}>
     <b>{adding?"Add":"Edit"} profile</b>
     <input aria-label="Guitar name" maxlength="36" bind:value={draft} required/>
     <select aria-label="Guitar type" bind:value={kind}>{#each guitars as type}<option>{type}</option>{/each}</select>
     <label>Frets <input type="number" min="1" max="24" required bind:value={frets}/></label>
     <div><button type="submit" disabled={!draft.trim()}>Save</button> <button type="button" onclick={cancel}>Cancel</button></div>
    </form>
   {:else}
    <div class="tools">
     <select aria-label="Instrument profile" disabled={!connected||loading} value={profile?String(tuning.active):kind} onchange={e=>choose(e.currentTarget.value)}>
      {#each tuning.profiles as guitar,i}<option value={String(i)}>{guitar.name} · {guitar.type}</option>{/each}
      <optgroup label="New guitar by type">{#each guitars as type}<option>{type}</option>{/each}</optgroup>
     </select>
     <button type="button" disabled={!connected||loading} onclick={()=>startEdit(true)}>+ Add</button>
     <button type="button" disabled={!connected||loading||!profile} onclick={()=>startEdit(false)}>Edit</button>
    </div>
    <div class="modes">
     {#each ["Auto","Manual","Chromatic"] as name}
      <button type="button" aria-pressed={mode===name} onclick={()=>{const row=selected??pitch?.target.row;resetTarget();mode=name;selected=name==="Manual"?(row!=null&&row>=0?row:5):null}}>{name}</button>
     {/each}
    </div>
    <div class="strings">
     {#each strings as string}
      {@const row=string.row}
      {@const active=learning===row}
      <div class="tile" class:active class:detected={pitch?.target.row===row} class:manual={selected===row}>
       <button type="button" class="pick" aria-pressed={selected===row} onclick={()=>{resetTarget();mode="Manual";selected=row}}>
        <span>{row+1} <strong>{string.name}</strong></span>
        <small class:saved={!!levels[row]&&!active}>{active?samples.length+"/"+TAKES:levels[row]?profile?.response?.[row]?"✓ Saved":"Level only":"—"}</small>
       </button>
       <button type="button" class="again" disabled={!connected||loading} aria-label={(active?"Cancel learning ":"Relearn ")+string.name} onclick={()=>relearn(row)}>{active?"×":"↻"}</button>
      </div>
     {/each}
    </div>
    <div class="summary">
     <div><b>STRING CALIBRATION</b>
      <span role="status">{loading?"Loading…":!connected?"Start mic to load profiles":learning!==null?"Learning "+target?.name+" · "+samples.length+"/3":temporary?"Session only":levels.filter(Boolean).length+"/6 saved"+(hasLevels()?" · Protected":"")}</span>
     </div>
     <button type="button" disabled={!hasLevels()||loading} onclick={resetAll}>Reset all</button>
     <span>Relearn with 3 in-tune plucks (±3¢).</span>
    </div>
   {/if}
  </section>
 </div>
 <footer>
  <select aria-label="Audio input" value={input} disabled={busy} onchange={e=>{resetTarget();changeInput(e.currentTarget.value)}}>
   <option value="">Default microphone</option>
   {#if input&&!devices.some(d=>d.deviceId===input)}<option value={input}>Selected input unavailable</option>{/if}
   {#each devices as d,i}<option value={d.deviceId}>{d.label||"Input "+(i+1)}</option>{/each}
  </select>
  <div class="level" class:clipping><div class="track"><div style:width={Math.max(0,Math.min(100,(db+60)*100/60))+"%"}></div></div>
   <span>{Number.isFinite(db)?Math.round(db)+" dBFS":""}</span>
  </div>
  <button type="button" class="mic" onclick={()=>{resetTarget();connect()}}>{connected||busy?"Stop mic":status==="error"?"Retry mic":"Start mic"}</button>
 </footer>
</dialog>

<style>
 dialog{width:min(920px,calc(100vw - 16px));max-width:none;max-height:96dvh;box-sizing:border-box;padding:16px;border:1px solid var(--border-subtle);border-radius:var(--radius-xl);background:var(--bg-surface);color:var(--text-primary);font:500 14px/1.25 var(--font-body);font-variant-numeric:tabular-nums}
 dialog::backdrop{background:var(--bg-canvas);opacity:.82}
 header,.tools,.settings,.base,.modes,.level,footer,.readout,.summary>div{display:flex;align-items:center;gap:6px}
 header,footer{height:40px;gap:12px}
 h2{margin:0 auto 0 0;font:600 20px var(--font-display);white-space:nowrap}
 input,select,button{min-width:0;border:1px solid var(--border-subtle);border-radius:var(--radius-md);background:var(--bg-elevated);color:inherit;padding:0 10px;height:34px;font:inherit}
 select,button{cursor:pointer}
 button:hover:enabled,select:hover:enabled,.manual{border-color:var(--color-primary)}
 button:disabled,select:disabled{opacity:.55;cursor:default}
 .settings button{width:36px;font-size:18px}
 .settings select{margin-right:6px}
 .done,.mic,button[aria-pressed=true]:not(.pick){background:var(--color-primary);color:var(--bg-canvas);font-weight:700}
 .columns{display:grid;grid-template-columns: .9fr 1.1fr;gap:12px;margin:12px 0}
 section{height:298px;min-width:0}
 .meter{position:relative;font:12px var(--font-mono)}
 .meter :global(.tuner){height:100%;box-sizing:border-box;grid-template-rows:16px 176px 1fr;gap:0}
 .meter :global(.dial){height:100%}
 .meter :global(:is(.state,.foot,.cents)){display:none}
 .meter :global(.tick:not(.center)){stroke:var(--text-muted)}
 .meter :global(.needle){transition:transform 110ms ease-out}
 @media(prefers-reduced-motion:reduce){.meter :global(.needle){transition:none}}
 .idle :global(.tuner){--tuner-tone:var(--text-muted)}
 .idle :global(.halo){animation:none}
 .hint{position:absolute;right:12px;top:10px;text-align:right;max-width:60%}
 .readout{position:absolute;inset:190px 0 auto;justify-content:center;gap:14px;color:var(--color-primary)}
 .readout strong{font-size:22px}
 .locked .readout,.saved,.detected strong{color:var(--color-secondary)}
 .waiting,.base,.summary,.level{color:var(--text-muted)}
 .waiting{position:absolute;inset:160px 12px auto;text-align:center;font:500 14px/1.35 var(--font-body)}
 .waiting strong{display:block;font-size:22px;margin-bottom:4px}
 .pulse{display:flex;align-items:center;gap:3px}
 .pulse i{background:var(--color-secondary);width:3px;border-radius:3px}
 @media(prefers-reduced-motion:no-preference){.pulse i{animation:listening 950ms ease-in-out infinite alternate}}
 @keyframes listening{from{transform:scaleY(.4);opacity:.5}to{transform:scaleY(1);opacity:1}}
 .base{position:absolute;inset:auto 12px 12px;justify-content:space-between}
 .base button{margin-left:auto}
 .base button,.summary button{color:var(--text-primary);font:600 12px var(--font-body)}
 .panel{display:grid;grid-template-rows:34px 32px 174px 40px;gap:6px}
 select,.modes button,.level,.track{flex:1}
 .modes button{height:32px}
 .strings{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
 .tile{display:flex;align-items:center;border:1px solid var(--border-subtle);border-radius:var(--radius-md);background:var(--bg-canvas);padding-right:4px}
 .tile.manual{border-color:var(--color-primary)}
 .tile.detected{box-shadow:inset 3px 0 var(--color-secondary)}
 .tile.active{border-style:dashed;border-color:var(--color-primary)}
 .pick{flex:1;display:flex;justify-content:space-between;align-items:center;height:100%;background:none;border:0;color:var(--text-muted)}
 strong{color:var(--text-primary);font-size:18px}
 .again{width:36px;padding:0;font-size:19px}
 .summary{display:grid;grid-template-columns:1fr auto;gap:2px 8px;align-items:center;font-size:12px}
 .summary>div{justify-content:space-between}
 .summary b{font:11px var(--font-mono);color:var(--text-primary)}
 .summary button{grid-column:2;grid-row:1/3}
 form{grid-row:1/-1;display:grid;gap:10px;align-content:center}
 footer select{flex:1.6}
 .level{font:12px var(--font-mono);justify-content:end}
 .level span{min-width:9ch;min-height:16px;text-align:right}
 .track{height:6px;background:var(--border-subtle);border-radius:6px;overflow:hidden}
 .track div{height:100%;background:var(--color-secondary)}
 .clipping .track div{background:var(--color-danger)}
 @media(max-width:780px) and (min-height:501px), (max-width:699px){
  header{display:grid;height:auto;grid-template-columns:1fr auto;gap:6px}
  .settings{grid-row:2;grid-column:1/-1}
  .settings select{width:0}
  .columns{grid-template-columns:1fr}
  .strings{grid-template-columns:repeat(3,minmax(0,1fr))}
  .panel{grid-template-rows:34px 32px 118px 48px}
  .panel,section.panel{height:250px}
  .pick{flex-direction:column;justify-content:center;padding:0;font-size:11px}
  .pick strong{font-size:14px}
  .pick small{font-size:10px}
  .again{width:44px;height:44px;flex-shrink:0}
  .tile{padding:0}
  .summary>div{flex-wrap:wrap;gap:1px 6px}
  .summary{font-size:11px}
  footer{display:grid;grid-template-columns:1fr auto;height:auto;gap:6px}
  .level{grid-column:1/-1;grid-row:1}
  .base{font-size:11px}
  .settings{font-size:12px}
  .settings button{padding:0;width:32px}
 }
 @media(pointer:coarse){.again{width:44px;height:44px}}
 @media(min-width:700px) and (max-height:500px){
  dialog{padding:8px;max-height:calc(100dvh - 8px)}
  header,footer{height:34px;gap:6px}
  .columns{margin:6px 0;grid-template-columns:minmax(0,4fr) minmax(0,5fr);gap:8px}
  section{height:clamp(248px,calc(100dvh - 112px),298px)}
  .panel{grid-template-rows:34px 32px minmax(0,1fr) 40px;gap:4px}
  .strings{gap:4px}
  .tile{min-height:0;padding:0}
  .again{height:100%;max-height:44px}
  .pick{padding:0 5px}
  .pick strong{font-size:15px}
  .summary{font-size:11px}
  .summary b{font-size:10px}
  .meter :global(.tuner){grid-template-rows:16px minmax(0,1fr) 72px}
  .readout{top:auto;bottom:52px}
  .waiting{top:auto;bottom:52px}
  .base{inset:auto 8px 8px;font-size:11px}
 }
</style>

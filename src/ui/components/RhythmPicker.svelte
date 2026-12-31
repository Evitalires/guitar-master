<script lang="ts">
import { onDestroy, untrack } from "svelte";
import { deadRake } from "../../audio/clean-guitar";
import {
  type PlaybackMode,
  guitarPerformance,
} from "../../audio/guitar-performance";
import {
  type InstrumentId,
  InstrumentLibrary,
} from "../../audio/instrument-library";
import { playGuitarAttack } from "../../audio/lab-backing";
import {
  harmony,
  meterLabel,
  progressions,
  strokes,
  styles,
} from "../../engine/accompaniment";
import { CHORD_TYPES, ROOT_NAMES, createChordEvent } from "../../engine/theory";
import { arrangement } from "../../renderer/accompaniment";
import type { HighwaySong } from "../../renderer/highway-songs";
import Select from "./Select.svelte";

let {
  mode = "progression",
  instrument = "nylon",
  playback = "natural",
  tempo = 80,
  onadd,
  playing = false,
  query = "",
  songPreview,
}: {
  mode?: "progression" | "chord";
  instrument?: InstrumentId;
  playback?: PlaybackMode;
  tempo?: number;
  playing?: boolean;
  query?: string;
  songPreview?: HighwaySong;
  onadd?: (key: string, pattern: string, title: string) => void;
} = $props();
let key = $state("pop");
let root = $state("0");
let quality = $state("M");
let genre = $state<string>(
  untrack(() => (mode === "chord" ? "Reggae" : "Brazilian")),
);
let name = $state<string>(
  untrack(() => (mode === "chord" ? "Skank" : "Bossa")),
);
let variation = $state("1");
let bpm = $state(80);
let open = $state(true);
let preview = $state(false);
let error = $state("");
let message = $state("");
let ctx: AudioContext | undefined;
const library = new InstrumentLibrary();
let epoch = 0;
let sources: AudioScheduledSourceNode[] = [];
let timer: number | undefined;
const previewCells = $derived.by(() => {
  const result = new Map<number, string>();
  if (!songPreview) return [];
  const bar = songPreview.beatsPerBar;
  const start = Math.floor((songPreview.notes[0]?.beat ?? 0) / bar) * bar;
  for (const n of songPreview.notes) {
    if (n.beat < start || n.beat >= start + bar) continue;
    const symbol = n.strum
      ? n.strum.direction === "down"
        ? "↑"
        : "↓"
      : n.chordId
        ? "T"
        : String(6 - n.string);
    result.set(n.beat, (n.accent ? ">" : "") + symbol);
  }
  for (const n of [
    ...(songPreview.rests ?? []),
    ...(songPreview.rakes ?? []),
  ]) {
    if (n.beat >= start && n.beat < start + bar && !result.has(n.beat))
      result.set(n.beat, "strum" in n ? "×" : "·");
  }
  return Array.from(result, ([beat, symbol]) => ({
    count:
      Math.round(
        (1 + ((beat - start) * songPreview.timeSignature[1]) / 4) * 100,
      ) / 100,
    symbol,
  })).sort((a, b) => a.count - b.count);
});
const progression = $derived(mode === "progression");
const options = $derived(
  Object.entries(progressions)
    .filter(([, row]) =>
      row.join(" ").toLowerCase().includes(query.trim().toLowerCase()),
    )
    .map(([value, [label, chords]]) => ({
      value,
      label: `${label} · ${chords}`,
    })),
);
const selected = $derived(
  progression
    ? ((options.find((o) => o.value === key) ?? options[0])?.value ?? "")
    : `${root}_${quality}`,
);
const chord = $derived(harmony(selected)[0]);
const style = $derived(
  styles.find(
    (s) =>
      s.genre === genre && s.name === name && String(s.variation) === variation,
  ),
);
const cells = $derived(style && chord ? strokes(style, chord) : []);
const title = $derived(
  progression
    ? (options.find((o) => o.value === selected)?.label ?? "")
    : chord
      ? createChordEvent(...chord, 0).name
      : "",
);
const choices = (values: string[]) =>
  Array.from(new Set(values), (value) => ({ value, label: value }));
$effect(() => {
  bpm = Math.round(tempo);
});
$effect(() => {
  void songPreview;
  void selected;
  void style;
  void bpm;
  void instrument;
  void playback;
  void playing;
  stop();
  message = "";
  error = "";
});
function stop() {
  epoch++;
  clearTimeout(timer);
  for (const s of sources) s.stop();
  sources = [];
  preview = false;
}
onDestroy(() => {
  stop();
  void ctx?.close();
});
async function hear() {
  if (preview) {
    stop();
    return;
  }
  if (!style || !chord || playing) return;
  const token = ++epoch;
  preview = true;
  try {
    ctx ??= new AudioContext();
    const audio = ctx;
    await audio.resume();
    const bank = await library.load(audio, instrument);
    if (token !== epoch) return;
    const score = songPreview ?? arrangement(`rhythm-${selected}`, style.id);
    if (!score) throw Error();
    const sec = 60 / bpm;
    const start = audio.currentTime + 0.05;
    const first = score.notes[0]?.beat ?? 0;
    const from = songPreview
      ? Math.floor(first / score.beatsPerBar) * score.beatsPerBar
      : 0;
    for (const r of score.rakes ?? []) {
      if (r.beat >= from && r.beat < from + score.beatsPerBar)
        sources.push(
          deadRake(
            audio,
            start + (r.beat - from) * sec,
            r.strum.direction,
            r.duration * sec,
            audio.destination,
            r.strum.percussion,
            bank.bank,
          ),
        );
    }
    for (const n of guitarPerformance(score, playback)) {
      if (n.beat < from || n.beat >= from + score.beatsPerBar) continue;
      sources.push(
        playGuitarAttack(
          audio,
          {
            ...n,
            elapsedMs: 0,
            durationMs:
              Math.min(n.duration, from + score.beatsPerBar - n.beat) *
              sec *
              1000,
            carry: false,
          },
          start + (n.beat - from) * sec,
          bank,
        ),
      );
    }
    timer = window.setTimeout(stop, score.beatsPerBar * sec * 1000 + 100);
  } catch {
    if (token === epoch) {
      stop();
      error = "Preview unavailable";
    }
  }
}
function add(pattern: string) {
  stop();
  onadd?.(selected, pattern, title);
  message = onadd ? `${title} added` : "Styleguide preview only";
}
</script>
{#if songPreview}
<section class="picker" aria-label="Song preview">
<div class="grid" aria-label="First measure attacks">{#each previewCells as c}<span><small>{c.count}</small><b>{c.symbol}</b></span>{/each}</div>
<footer><button type="button" disabled={playing} onclick={hear}>{preview?"■ Stop":"▶ Preview"}</button><small>{playing?"Pause playback to preview":songPreview.timeSignature.join("/")+" · "+bpm+" BPM · First measure"}</small></footer>
{#if error}<span role="status">{error}</span>{/if}
</section>
{:else}
<section aria-label={progression?"Progressions":"Chord builder"} class="picker">
<div class="toolbar">
{#if progression}
<Select label="Progression" value={selected} onchange={v=>key=v} options={options}/>
{:else}
<Select label="Chord" bind:value={root} options={ROOT_NAMES.map((label,i)=>({label,value:String(i)}))}/>
<Select label="Type" bind:value={quality} options={Object.values(CHORD_TYPES).map(c=>({value:c.id,label:c.name}))}/>
{/if}
<button type="button" aria-expanded={open} onclick={()=>open=!open}>{style?.name}　☷</button>
<button type="button" class="primary" disabled={!chord||!style} onclick={()=>add(style?.id??"")}>+ Add</button>
</div>
{#if !chord}<p>No matching progressions</p>
{:else if style && open}
<div class="panel">
<header><strong>Rhythm preview</strong><small>{meterLabel(style)} · {style.level}</small><button type="button" aria-label="Close rhythm preview" onclick={()=>{stop();open=false}}>×</button></header>
<div class="fields">
<Select label="Genre" value={genre} options={choices(styles.map(s=>s.genre))} onchange={v=>{genre=v;name=styles.find(s=>s.genre===v)?.name??"";variation="1"}}/>
<Select label="Rhythm" bind:value={name} options={choices(styles.filter(s=>s.genre===genre).map(s=>s.name))}/>
<Select label="Pattern" bind:value={variation} options={["1","2"].map(value=>({value,label:"Variation "+value}))}/>
</div>
<div class="line">
<div class="grid">
{#each cells as c}
{@const per=style.cells.length/style.meter}
<span><small>{c.i%per===0?1+c.i/per:per===2?"&":["","e","&","a"][c.i%per]}</small><b class:rest={c.cell==="."}>{c.symbol}</b></span>
{/each}
</div>
<label>♩ BPM<input type="number" min="30" max="240" bind:value={bpm}/></label>
</div>
<footer><button type="button" disabled={playing||!bpm||bpm<30||bpm>240} onclick={hear}>{preview?"■ Stop":"▶ Preview"}</button><small>{playing?"Pause playback to preview":createChordEvent(...chord,0).name+" · "+(cells.some(c=>/[BTb1-4]/.test(c.cell))?"Numbers = strings · T = treble":"↑ Downstroke · ↓ Upstroke")+" · Dot = rest"}</small></footer>
</div>
{/if}
{#if !progression}<button type="button" onclick={()=>add("")}>+ Add plain chord exercise</button>{/if}
<span role="status">{error||message}</span>
</section>
{/if}
<style>
.picker{display:grid;grid-template-columns:minmax(0,1fr);width:min(100%,calc(100vw - 54px));gap:14px;max-width:760px;min-width:0;margin:12px auto;color:var(--text-primary);font:var(--text-label) var(--font-body)}
.toolbar,.fields,header,footer,.line{display:flex;gap:12px;align-items:center;flex-wrap:wrap}
.toolbar{align-items:end;background:var(--bg-surface);padding:14px;border:1px solid var(--border-subtle);border-radius:14px}
.picker :global(.ui-select){flex:1 1 120px}
.panel{grid-template-columns:minmax(0,1fr);background:var(--bg-interactive);border:1px solid var(--border-subtle);border-radius:16px;padding:18px;display:grid;gap:16px;min-width:0}
strong{font-size:var(--text-emphasis);margin-right:auto}
button,input{background:var(--bg-surface);color:var(--text-primary);border:1px solid var(--border-subtle);padding:10px 14px;border-radius:10px;font:inherit;min-height:40px}
button{cursor:pointer}button:disabled{opacity:.6;cursor:default}
button:hover,button[aria-expanded=true]{color:var(--color-secondary);border-color:currentColor}
button.primary{background:var(--color-primary);color:var(--bg-canvas);font-weight:700}
.line{border-top:1px solid var(--border-subtle);padding-top:14px}
.grid{display:flex;flex:1 1 260px;justify-content:space-around;overflow:auto}
.grid span{flex:none;padding-inline:3px}.grid span,label{display:grid;gap:6px;text-align:center;color:var(--text-muted);min-width:10px}
small,label{font-size:var(--text-caption);color:var(--text-muted)}
input{width:82px;box-sizing:border-box}
b{font-size:var(--text-emphasis);color:var(--color-primary)}b.rest{color:var(--text-muted)}
footer button{color:var(--color-secondary)}
</style>
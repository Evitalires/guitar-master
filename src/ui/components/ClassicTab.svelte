<script lang="ts">
import { glyphPath } from "../../engraving/bravura";
import {
  tabArticulations,
  tabBars,
  tabBeams,
  tabChordNames,
  tabColumns,
  tabProjection,
} from "../../renderer/classic-tab";
import {
  type HighwayMarks,
  performanceText,
} from "../../renderer/highway-primitives";
import type { HighwaySong } from "../../renderer/highway-songs";
import type { PlaybackClock } from "../../renderer/playback-clock";
import type { RhythmChart } from "../../renderer/rhythm-chart";

let {
  song,
  chart,
  clock,
  playing,
  revision,
  detail = false,
  refined = false,
  height = 266,
  chordNames = false,
  hitLine = true,
  marks,
}: {
  song: HighwaySong;
  chart: RhythmChart;
  clock: Pick<PlaybackClock, "positionAt">;
  detail?: boolean;
  refined?: boolean;
  height?: number;
  chordNames?: boolean;
  hitLine?: boolean;
  marks?: HighwayMarks;
  playing: boolean;
  revision: number;
} = $props();
const score = $derived(tabColumns(chart.events));
const origins = $derived(new Map(chart.events.map((e) => [e.id, e.beat])));
const cues = $derived(tabArticulations(song));
const px = $derived(
  cues.gestures.reduce(
    (scale, g) =>
      g.target === undefined || g.end <= g.beat
        ? scale
        : Math.max(scale, Math.min(360, 26 / (g.end - g.beat))),
    score.spacing,
  ),
);
const harmony = $derived(chordNames ? tabChordNames(song) : []);
const position = $derived(
  refined
    ? tabProjection(song, chart.events, harmony)
    : (beat: number) => beat * px,
);
const strings = ["e", "B", "G", "D", "A", "E"];
const restNames = {
  1: "restWhole",
  2: "restHalf",
  4: "restQuarter",
  8: "rest8th",
  16: "rest16th",
  32: "rest32nd",
} as const;
const rest = { 1: "𝄻", 2: "𝄼", 4: "𝄽", 8: "𝄾", 16: "𝄿", 32: "𝅀" };
let track: SVGGElement;
let width = $state(0);
const extra = $derived(
  detail
    ? score.columns.reduce((h, c) => Math.max(h, c.additional.length * 32), 0)
    : 0,
);
const rail = $derived(refined ? 54 : 0);
const zoom = $derived(
  Math.max(
    0.25,
    Math.min(width < 540 ? 1 : 1.45, height / (266 + rail + extra)),
  ),
);
const units = $derived(width / zoom);
const anchor = $derived(
  Math.max(
    harmony.reduce((min, c) => Math.max(min, 20 + c.name.length * 14), 48),
    units / 4,
  ),
);
const bars = $derived(tabBars(song));
const graceBeats = $derived(
  new Set(
    chart.events.filter((e) => e.graceFret !== undefined).map((e) => e.beat),
  ),
);
const feedback = $derived.by(() => {
  const labels = marks?.labels;
  if (!labels?.size) return [];
  const used = new Set<number>();
  const lanes = [
    Number.NEGATIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  ];
  return chart.events.flatMap((e) => {
    const label = labels.get(e.id);
    if (!label || used.has(e.beat)) return [];
    used.add(e.beat);
    const x = position(e.beat);
    const lane = lanes.findIndex((end) => x >= end);
    if (lane >= 0) lanes[lane] = x + 118;
    return [
      {
        beat: e.beat,
        lane: Math.max(0, lane),
        text: performanceText(label, marks?.heardPitches?.get(e.id)),
        label,
      },
    ];
  });
});
$effect(() => {
  void revision;
  const node = track;
  const project = position;
  const left = anchor;
  const running = playing;
  const transport = clock;
  let frame = 0;
  function draw(now: number) {
    node.setAttribute(
      "transform",
      `translate(${left - project(transport.positionAt(now))} 0)`,
    );
    if (running) frame = requestAnimationFrame(draw);
  }
  frame = requestAnimationFrame(draw);
  return () => cancelAnimationFrame(frame);
});
</script>
<div class="classic" class:refined class:detailed={detail} style:height={height+"px"} bind:clientWidth={width} data-part="ClassicTab">
<svg width="100%" height="100%" viewBox={`0 ${-rail} ${Math.max(1,units)} ${266+rail+extra}`} role="img" aria-label={song.title+" · single-row Classic TAB"}>

{#if refined && hitLine}<rect class="focus" x={anchor-16} width="32" y="47" height="166" rx="8"/>{/if}
{#each strings as name,i}
<line x1="32" x2={units} y1={60+i*28} y2={60+i*28} stroke-width={1+i*.12} class="wire"/>
{/each}
{#if hitLine}<line x1={anchor} x2={anchor} y1="41" y2="221" class="cursor"/>{/if}
<g data-part="ClassicTrack" bind:this={track}>
{#each harmony as chord}
<text class="chord-name" x={position(chord.beat)-12} y="43">{chord.name}</text>
{/each}
{#each bars as bar}
{@const x=position(bar.beat)-(refined?(detail && graceBeats.has(bar.beat)?42:20):14)}
<line x1={x} x2={x} y1="60" y2="200" class="bar"/>
<text x={x+3} y={harmony.length?18:22} class="number">{bar.number}</text>
{/each}
{#each score.columns as col,i}
{@const e=col.rhythm}
{@const next=score.columns[i+1]}
{@const prev=score.columns[i-1]}
{@const beams=tabBeams(e,next?.rhythm)}
{@const back=prev?tabBeams(prev.rhythm,e):0}
<g transform={"translate("+position(col.beat)+" 0)"}>
{#if col.label}<text x={col.notes.length>1?10:0} y="42" class="tech">{col.label}</text>{/if}
{#each col.notes as n}
{@const y=60+(5-(n.string??0))*28}
{#if refined && (n.duration>e.duration || (next && n.beat+n.duration>next.beat+1e-6))}
<line class="hold" x1="15" x2={position(n.beat+n.duration)-position(n.beat)-16} y1={y} y2={y}><title>Hold {n.duration} beats</title></line>
{/if}
{#if detail && n.graceFret!==undefined}<text x="-25" y={y} class="digit grace">{n.graceFret}</text><path d={`M-29 ${y+9}l9 -18`} class="slash"/>{/if}
<text y={y} class="digit fret" class:open={refined && n.fret===0}>{n.fret}</text>
{#if n.tieFrom&&origins.has(n.tieFrom)}
{@const left=position(origins.get(n.tieFrom)??n.beat)-position(n.beat)}
<path d={`M${left+5} ${y+7} Q${left/2} ${y+18} -5 ${y+7}`}/>
{/if}
{/each}
{#if detail}
{#each col.additional as voice,j}
<g transform={`translate(0 ${278+j*32})`} class="secondary" data-voice={voice.voice}>
<title>String {voice.stringNumber} · {voice.duration} beats</title>
<ellipse rx="5" ry="3.6" class:hollow={voice.value<=2}/>
{#if voice.value>1}<line x1="5" x2="5" y2="-17"/>{/if}
{#if voice.dotted}<circle cx="10" r="2"/>{/if}
{#each Array(Math.max(0,Math.log2(voice.value/4))) as _,k}<line x1="5" x2="13" y1={-17+k*4} y2={-14+k*4} stroke-width="2"/>{/each}
</g>
{/each}
{/if}
{#if e.kind==="mute" && e.technique==="Body tap"}<text y="130" class="digit">×</text>{:else if e.kind==="mute"}{#each strings as _,j}<text y={60+j*28} class="digit">×</text>{/each}
{:else if e.kind==="rest" && refined}<path class="rest" d={glyphPath(restNames[e.value],-6,130,9)}/>
{:else if e.kind==="rest"}<text y="130" class="digit">{rest[e.value]}</text>
{/if}
{#if e.value>1 && e.kind!=="rest" && (refined || e.kind!=="mute")}
<line y1="213" y2="243"/>
{#if e.dotted}<circle cx="6" cy="218" r="2"/> {/if}
{#each Array(Math.max(0,Math.log2(e.value/4))) as _,level}
{@const y=243-level*6}
{#if level<beams&&next}<line x2={position(next.beat)-position(col.beat)} y1={y} y2={y} stroke-width="3"/>
{:else if level>=back}<line x2={back?-9:9} y1={y} y2={y+3} stroke-width="2"/>{/if}
{/each}
{/if}
{#if e.tuplet && e.tupletIndex===0}
{@const last=score.columns[i+(e.tupletSize??3)-1]}
{#if last}<text x={(position(last.beat)-position(e.beat))/2} y="259" text-anchor="middle" class="number">{e.tupletSize??3}</text>{/if}
{/if}
</g>
{/each}
{#each cues.strokes as stroke}
<text class="stroke" x={position(stroke.beat)} y="36" data-direction={stroke.direction}><title>{stroke.direction==="down"?"Downstroke · thick to thin":"Upstroke · thin to thick"}</title>{stroke.arrow}</text>
{/each}
{#each cues.gestures as g}
{@const y=60+(5-g.string)*28}
{@const span=position(g.end)-position(g.beat)}
<g transform={`translate(${position(g.beat)} ${y})`} class="gesture" data-technique={g.kind}>
<title>{g.kind}</title>
{#if g.kind==="vibrato"}
<path d="M-6 -11 q3 -6 6 0 t6 0 t6 0 t6 0"/>
{:else if g.shapedBend && g.target!==undefined}
{@const amount=(g.target-g.fret)/2}
{@const peak=g.preBend?16:span-12}
<path d={g.preBend?"M16 2 V-14":`M10 0 Q${peak} 0 ${peak} -14`}/>
<path d={`M${peak-3} -9 l3 -5 3 5`}/>
<text class="symbol" x={peak} y="-18">{amount===0.5?"½":amount===1?"full":amount}</text>
{#if g.release!==undefined}
<path d={`M${peak+4} -12 Q${span+18} -12 ${span+18} 0 m-3 -5 l3 5 3 -5`}/>
{/if}
{:else if g.target!==undefined}
{#if g.kind==="slide"}

<path d={`M8 ${g.target>g.fret?5:-5} L${span-8} ${g.target>g.fret?-5:5}`}/>
{:else}
<path d={`M5 -7 Q${span/2} -18 ${span-5} -7`}/>
<text class="symbol" x={span/2} y="-10">{g.symbol}</text>
{/if}
{#if g.inline}<text class="digit fret" x={span}>{g.target}</text>{/if}
{:else}
<text class="symbol" x={g.symbol.length>1?32:21} y="3">{g.symbol}</text>
{/if}
{#if g.vibrato!==undefined}<path transform={`translate(${span+11} -9)`} d="M0 0 q3 -6 6 0 t6 0 t6 0 t6 0"/>{/if}
</g>
{/each}
{#each feedback as mark}
<text x={position(mark.beat)} y={refined?-39+mark.lane*21:21} textLength={refined && mark.text.length>11?108:undefined} lengthAdjust="spacingAndGlyphs" class="verdict" class:wrong={mark.label==="Wrong"} class:perfect={mark.label==="Perfect!"}>{mark.text}</text>
{/each}
<line x1={position(song.loopBeats)-(refined?20:14)} x2={position(song.loopBeats)-(refined?20:14)} y1="60" y2="200"/>
</g>
<rect width="32" y={-rail} height={266+rail+extra}/>
{#each strings as name,i}<text x="15" y={65+i*28} class="string">{name}</text>{/each}
</svg>
</div>
<style>
.classic{background:var(--bg-stage);color:var(--text-primary);overflow:hidden;border-radius:var(--radius-md)}
svg{display:block;fill:currentColor;font:14px var(--font-body)}
line,path{stroke:currentColor;fill:none}
.wire{stroke:var(--text-muted);opacity:.52}
.bar{stroke:var(--text-muted)}
.cursor{stroke:var(--color-secondary);stroke-width:2}
rect{fill:var(--bg-stage)}
.string,.digit{text-anchor:middle}
.digit{font:600 18px monospace;dominant-baseline:central;stroke:var(--bg-stage);stroke-width:5;paint-order:stroke}
.digit.fret{stroke-width:6.5}
.chord-name{text-anchor:end;font:700 18px var(--font-body);fill:var(--text-primary)}
.verdict{text-anchor:middle;font:600 15px var(--font-body);fill:var(--color-primary);stroke:var(--bg-stage);stroke-width:6;paint-order:stroke}
.wrong{fill:var(--text-danger)}
.perfect{fill:var(--color-secondary)}
.stroke,.symbol{fill:var(--color-primary);text-anchor:middle;font:700 19px var(--font-body)}
.symbol{font-size:12px;stroke:var(--bg-stage);stroke-width:3;paint-order:stroke}
.gesture path{stroke:var(--color-primary);stroke-width:1.6}
.tech{fill:var(--color-primary);font-size:12px}
.number,.string{fill:var(--text-muted);font-size:13px}
.refined .focus{fill:var(--color-secondary);opacity:.10}
.refined .rest{fill:currentColor;stroke:var(--bg-stage);stroke-width:5;paint-order:stroke}
.refined .digit{font:700 19px var(--font-mono),monospace;stroke-width:8;stroke-linejoin:round}
.refined .open{fill:var(--color-secondary)}
.refined .hold{stroke:var(--color-secondary);stroke-width:3;stroke-linecap:round}
.refined .wire{opacity:.4}
.refined .bar{opacity:.65}
.refined .number{font-weight:600}
.refined .digit.grace{font-size:12px;font-style:italic;fill:var(--color-primary)}
.slash{stroke:var(--color-primary)}
.secondary{color:var(--color-secondary);fill:currentColor}
.secondary .hollow{fill:none;stroke:currentColor;stroke-width:1.6}

</style>

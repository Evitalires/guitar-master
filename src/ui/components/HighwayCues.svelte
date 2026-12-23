<script lang="ts">
import { INTERVALS, type MockHighwayScene } from "../../renderer/highway-mock";
import type { HighwayMarks } from "../../renderer/highway-primitives";
import {
  type HighwayProjectionConfig,
  SONG_BEAT_WIDTH,
  SONG_GUTTER,
  SONG_START_X,
  diagramFrames,
  previewLaps,
  projectFretboardRow,
  songPillSize,
  songPillX,
  techniqueRoom,
} from "../../renderer/highway-projection";
import {
  HIGHWAY_TECHNIQUES,
  STRING_NAMES,
  shapeDiagram,
} from "../styleguide-data";
import FretboardDiagram from "./FretboardDiagram.svelte";
import TechniquePill from "./TechniquePill.svelte";
import { type TechniqueFeedback, techniqueSize } from "./technique-pill";

let {
  scene,
  diagrams,
  length,
  extrusion = 7,
}: {
  scene: MockHighwayScene;
  diagrams: boolean;
  length: number;
  extrusion?: number;
} = $props();
const laps = $derived(previewLaps(length));
const singleVoicing = $derived(
  scene.chords.filter((c) => c.diagram).length === 1,
);
const cards = $derived(
  diagrams
    ? laps.flatMap((lap) =>
        scene.chords.flatMap((chord) => {
          if (!chord.diagram || !chord.strum) return [];
          const { frets, fingers } = chord.strum;
          const description = frets
            .map((fret, i) =>
              fret === null
                ? "×"
                : fret === 0
                  ? "0"
                  : `${fret} (${fingers?.[i] ?? "–"})`,
            )
            .join(" · ");
          return [
            {
              id: chord.id,
              label: chord.label,
              lap,
              travel: chord.x - chord.length / 2,
              shape: shapeDiagram(chord.label, chord.strum),
              description,
            },
          ];
        }),
      )
    : [],
);
// The showcase owns the face and bevel. Degree/layer colors identify
// timed spans on the sustain, never replace the technique's own colors.
const bodies = $derived(
  (scene.techniques ?? []).map((pill) => {
    const marks = pill.marks.map((m) => m.articulation);
    const examples = marks.map((mark) => {
      const example = HIGHWAY_TECHNIQUES.find((t) => t.articulation === mark);
      if (!example) throw new RangeError(`Unknown technique ${mark}`);
      return example;
    });
    const room = techniqueRoom(scene, pill, length);
    const duration = pill.duration * SONG_BEAT_WIDTH;
    return {
      pill,
      marks,
      room,
      duration,
      sustain: Math.min(duration, room),
      size: techniqueSize(pill.positions.length),
      description: examples.map((t) => t.description).join(" "),
      positions: pill.positions.map((p, i) => ({
        id: p.id,
        label: p.label,
        above: p.above,
        // In a chain the shared fret belongs to the arriving gesture.
        tone: examples[i - 1]?.to?.tone ?? examples[i]?.from.tone ?? "slate",
        width: p.duration * SONG_BEAT_WIDTH,
        color: p.layer
          ? `var(--fret-layer-${p.layer})`
          : `var(--fret-degree-${INTERVALS.indexOf(p.interval) + 1})`,
      })),
    };
  }),
);
const gestures = $derived(
  laps.flatMap((lap) =>
    bodies.map((body) => ({
      ...body,
      lap,
      key: `${body.pill.id}-${lap}`,
    })),
  ),
);
const views: Record<string, TechniquePill | undefined> = {};
let rail = $state<HTMLDivElement>();
let lane = $state<HTMLDivElement>();
let dialog = $state<HTMLDialogElement>();
let selected = $state<(typeof cards)[number]>();

/** Called from the canvas' frame after clock quantisation. No reactive writes. */
export function paint(
  scroll: number,
  projection: HighwayProjectionConfig,
  reduced: boolean,
  playing: boolean,
  feedback?: TechniqueFeedback,
  results?: HighwayMarks["events"],
) {
  if (rail) {
    const xs = cards.map((c) =>
      songPillX(c.travel, scroll, length, c.lap, projection.songStartX),
    );
    const frames = diagramFrames(xs, projection.width, reduced, singleVoicing);
    for (let i = 0; i < rail.children.length; i++) {
      const element = rail.children[i];
      if (!(element instanceof HTMLElement)) continue;
      const frame = frames.find((f) => f.index === i);
      if (element.hidden !== !frame) element.hidden = !frame;
      if (frame) {
        element.style.transform = `translate3d(${frame.x}px,0,0)`;
        element.style.opacity = String(frame.opacity);
      }
    }
  }
  if (!lane) return;
  for (const [i, cue] of gestures.entries()) {
    const element = lane.children[i];
    if (!(element instanceof HTMLElement)) continue;
    const x = songPillX(
      cue.pill.x,
      scroll,
      length,
      cue.lap,
      projection.songStartX,
    );
    const hidden =
      x + Math.max(cue.sustain, cue.size.width) < 0 || x >= projection.width;
    if (element.hidden !== hidden) element.hidden = hidden;
    if (hidden) continue;
    // Same face and depth as a normal pill; a tight slot narrows the body only.
    const row = projectFretboardRow(cue.pill.z, projection);
    const normal = songPillSize(projection, extrusion, false);
    const face = Math.max(9, normal.height * row.scale);
    const depth = normal.extrusion * row.scale;
    const scale = face / cue.size.face;
    const height = face + depth;
    element.style.transform = `translate3d(${x}px,${row.y - height / 2}px,0)`;
    element.style.setProperty("--scale", String(scale));
    element.style.setProperty(
      "--pill-width",
      `${Math.max(cue.size.face, Math.min(cue.size.width, cue.room / scale))}px`,
    );
    element.style.height = `${height}px`;
    const elapsed = (projection.songStartX ?? SONG_START_X) - SONG_GUTTER - x;
    const current = elapsed >= -1e-6 && elapsed < cue.duration - 1e-6;
    const result =
      feedback && cue.positions.some((p) => p.id === feedback.eventId)
        ? feedback.state
        : undefined;
    let marked: TechniqueFeedback["state"] | "ghost" | undefined;
    if (results && cue.lap === 0)
      for (const position of cue.positions)
        if (position.id) marked = results.get(position.id)?.state ?? marked;
    views[cue.key]?.paintState(
      marked ??
        (current ? (result ?? (playing ? "active" : "default")) : "default"),
    );
  }
}
</script>

{#if diagrams}
  <div class="rail" bind:this={rail}>
    {#each cards as card (`${card.id}-${card.lap}`)}
      <button type="button" hidden data-event-id={card.id}
        aria-label={`Inspect ${card.label} fingering, low to high ${card.description}`}
        onclick={()=>{selected=card;dialog?.showModal();}}>
        <FretboardDiagram strings={STRING_NAMES} {...card.shape} compact frets={5} fingerMode ariaLabel={card.label}/>
        <strong>{card.label}</strong>
      </button>
    {/each}
  </div>
  <dialog bind:this={dialog} aria-label="Chord fingering">
    {#if selected}
      <h3>{selected.label} · fingering</h3>
      <FretboardDiagram strings={STRING_NAMES} {...selected.shape} fingerMode showFretNumbers ariaLabel={selected.description}/>
      <p>Low to high · fret (finger)</p>
      <p>{selected.description}</p>
    {/if}
    <form method="dialog"><button type="submit">Close</button></form>
  </dialog>
{/if}
<div class="lane" bind:this={lane}>
  {#each gestures as cue (cue.key)}
    <div hidden class="gesture" data-event-id={cue.pill.id} title={cue.description}>
      <div class="sustain" aria-hidden="true" style:width={`${cue.sustain}px`}>
        {#each cue.positions as p}
          <span style:width={`${p.width}px`} style:background={p.color}></span>
        {/each}
      </div>
      <div class="body">
        <TechniquePill bind:this={views[cue.key]} positions={cue.positions} marks={cue.marks} />
      </div>
    </div>
  {/each}
</div>

<style>
  .rail,.lane {position:absolute;left:var(--gutter);right:0;overflow:hidden;z-index:1;}
  .rail {bottom:100%;height:120px;}
  .lane {inset-block:1px;left:calc(var(--gutter) + 1px);right:1px;pointer-events:none;}
  .body {
    transform-origin: left top;
    transform: scale(var(--scale));
  }
  .sustain {
    position: absolute;
    top: 50%;
    height: 4px;
    transform: translateY(-50%);
    display: flex;
    border-radius: var(--radius-full);
    overflow: hidden;
  }
  .sustain span {flex-shrink:0;}
  .gesture,.rail button {position:absolute;top:0;left:0;}
  button,dialog {background:var(--bg-elevated);color:var(--text-primary);border:1px solid var(--border-subtle);border-radius:var(--radius-md);}
  button {cursor:pointer;font:600 var(--text-label)/1 var(--font-mono);padding:var(--space-3);}
  .rail button {top:1px;width:84px;padding:14px 0 0;overflow:hidden;}
  .rail strong {position:absolute;top:0;left:0;right:0;background:var(--bg-surface);color:var(--color-primary);font:700 var(--text-caption)/1 var(--font-mono);}
  .rail button:hover,button:focus-visible {outline:2px solid var(--ui-accent);outline-offset:-2px;}
  dialog {width:min(340px,90vw);padding:var(--space-4);text-align:center;}
  dialog::backdrop {background:color-mix(in srgb,var(--bg-canvas) 75%,transparent);}
  dialog p {font:500 var(--text-caption)/1.5 var(--font-mono);}
</style>

<script lang="ts">
import {
  composeEngraving,
  createTemporalProjection,
  previewLaps,
} from "../../engraving/engraver";
import { bindEngravingPlayback } from "../../engraving/playback";
import { renderEngravingHeader, renderEngravingSvg } from "../../engraving/svg";
import { MOCK_LOOP_PROJECTION, playheadX } from "../../engraving/temporal";
import { createBrowserTextMeasurer } from "../../engraving/text-metrics";
import type { PlaybackClock } from "../../renderer/playback-clock";
import type { RhythmChart } from "../../renderer/rhythm-chart";
import { ballAt } from "../../renderer/tempo-ball";
import RhythmNotationView from "./RhythmNotationView.svelte";
import type { StaffPitch } from "./staff";

type Props = Parameters<typeof RhythmNotationView>[1] & {
  chart: RhythmChart;
  clock: Pick<PlaybackClock, "loopAt">;
  staffPitch?: StaffPitch;
  beatWidth?: number;
};

let { visible = $bindable(), ...rest }: Props = $props();
const input = $derived({ ...rest, visible });
let root = $state<HTMLDivElement>();
let failed = $state(false);

const assistance = ["chords", "counts", "strums", "lyrics"] as const;
// Fingering marks only exist in the previous renderer.
const needsLegacy = $derived(Boolean(input.visible?.fingering));
const legacy = $derived(needsLegacy || failed);

$effect(() => {
  const host = root;
  const { chart, clock, staffPitch = "guitar" } = input;
  const height = input.chartMaxHeight ?? 240;
  const startX = input.tabStartX;
  const targets = input.targets;
  let paintBall: ((now: number) => void) | undefined;
  // Beside the TAB, the staff reads pitch and rhythm; the slabs already show
  // chord names, strokes, dead strums and accents.
  const companion = startX !== undefined;
  const aids = assistance.filter(
    (aid) =>
      (input.visible?.[aid] ?? true) &&
      !(companion && (aid === "chords" || aid === "strums")),
  );
  if (!host || needsLegacy) {
    return;
  }
  const projection =
    startX === undefined
      ? MOCK_LOOP_PROJECTION
      : createTemporalProjection({
          startX,
          beatWidth: input.beatWidth ?? MOCK_LOOP_PROJECTION.beatWidth,
          endPadding: 30,
        });
  try {
    const engraved = companion
      ? {
          ...chart,
          events: chart.events.map((event) => ({
            ...event,
            accent: false,
            // Short marks only: the TAB pills carry the fret numbers.
            technique: event.technique?.startsWith("×")
              ? undefined
              : event.gesture?.articulation === "trill"
                ? event.technique
                : event.technique?.replace(/ \d+.*$/, ""),
          })),
        }
      : chart;
    const { layout } = composeEngraving(engraved, {
      availableHeight: Math.max(1, height - 4),
      staffSpace: 14,
      // Bar numbers give their row back to the notes beside the TAB.
      measureNumbers: !companion,
      stemSpaces: companion ? 2.5 : 3,
      projection,
      pitch: staffPitch,
      policy: "full",
      requiredAssistance: aids,
      visibleAssistance: aids,
      optimizeStaffSpace: true,
      measureAnnotationText: createBrowserTextMeasurer(host),
    });
    // Markup is built from escaped chart data by the engraving serializer.
    const lines = Array.from(
      { length: 5 },
      (_, i) =>
        `<div class="staff-rule" style="top:${i * layout.staffSpace - layout.viewBox.y}px"></div>`,
    ).join("");
    host.innerHTML = `<div class="b2-sheet" style="height:${layout.viewBox.height}px">${lines}<div class="b2-track">${renderEngravingSvg(
      layout,
      {
        laps: previewLaps(chart.loopBeats, projection.beatWidth),
        fixedSize: true,
        scrolling: true,
      },
    )}</div><div class="b2-header">${renderEngravingHeader(layout)}</div></div><div class="b2-playhead" aria-hidden="true" style="left:${playheadX(projection)}px"></div>`;
    failed = false;
    if (targets?.length) {
      const sheet = host.querySelector(".b2-sheet") ?? host;
      const ball = sheet.appendChild(document.createElement("div"));
      ball.className = "tempo-ball";
      ball.style.left = `${playheadX(projection)}px`;
      // The ball lands just above the highest ink of each attack.
      const tops = new Map<number, number>();
      for (const e of layout.events)
        if (e.attack)
          tops.set(e.beat, Math.min(tops.get(e.beat) ?? e.ink.top, e.ink.top));
      const rest = layout.staffBand.top;
      const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
      paintBall = (now) => {
        const point = ballAt(
          targets,
          clock.loopAt(now).beat,
          chart.loopBeats,
          (t) =>
            Math.max(9, (tops.get(t.beat) ?? rest) - layout.viewBox.y - 10),
          reduced,
        );
        ball.hidden = !point;
        if (point) ball.style.top = `${point.y}px`;
      };
    }
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    failed = true;
    return;
  }
  const handle = bindEngravingPlayback({
    root: host,
    clock,
    projection,
    playing: false,
    reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
  });
  // Also repaints paused seeks; paint only touches the DOM when the beat changes.
  let frame = requestAnimationFrame(function tick(now) {
    handle.paint(now);
    paintBall?.(now);
    frame = requestAnimationFrame(tick);
  });
  return () => {
    cancelAnimationFrame(frame);
    handle.stop();
  };
});
</script>

{#if legacy}
 <RhythmNotationView {...rest} beatWidthOverride={input.beatWidth} bind:visible />
{/if}
<div class="engraved" class:companion={input.tabStartX !== undefined} hidden={legacy} bind:this={root} role="img" aria-label={input.ariaLabel}></div>

<style>
 .engraved{display:flex;flex-direction:column;justify-content:center;position:relative;width:100%;height:100%;overflow:hidden;background:var(--bg-canvas)}
 .engraved[hidden]{display:none}
 .engraved :global(.b2-svg){display:block;overflow:visible}
 .engraved :global(.b2-track){position:relative;width: max-content;will-change: transform}
 .engraved :global(.b2-header){position: absolute;inset: 0 auto auto 0;background: var(--bg-canvas);pointer-events: none}
 .engraved :global(.b2-fixed-header){display: block}
 .engraved :global(.b2-playhead){position:absolute;top:0;bottom:0;width:3px;margin-left:-1.5px;background:var(--feedback-hit);box-shadow:0 0 10px var(--feedback-hit);pointer-events:none}
 .engraved :global(.b2-staff-line){stroke: var(--text-muted);opacity: 0.35}
 .engraved :global(.b2-barline),.engraved :global(.b2-ledger){stroke: var(--text-primary);opacity: 0.85}
 .engraved :global(.b2-barline){opacity:0.4}
 .engraved :global(.b2-stem){stroke: var(--text-primary);stroke-linecap: round}
 .engraved :global(.b2-beam),.engraved :global(.b2-head),.engraved :global(.b2-dot),.engraved :global(.b2-accidental),.engraved :global(.b2-rest),.engraved :global(.b2-flag),.engraved :global(.b2-timesig),.engraved :global(.b2-chord),.engraved :global(.b2-strum),.engraved :global(.b2-measure){fill: var(--text-primary)}
 .engraved :global(.b2-ghost-head){fill: var(--bg-canvas);stroke: var(--text-muted)}
 .engraved :global(.b2-ghost-paren){fill: var(--text-muted)}
 .engraved :global(.b2-clef),.engraved :global(.b2-tuplet-number),.engraved :global(.b2-accent),.engraved :global(.b2-tech),.engraved :global(.b2-strum-accent){fill: var(--color-primary)}
 .engraved :global(.b2-tie),.engraved :global(.b2-tuplet-bracket){fill: none;stroke: var(--color-primary)}
 .engraved :global(.b2-technique-link),.engraved :global(.b2-technique-mute),.engraved :global(.b2-technique-internal){fill: none;stroke: var(--color-primary)}
 .engraved :global(.b2-tuplet-bracket){stroke-width: 1.1}
 .engraved :global(.b2-ann),.engraved :global(.b2-measure),.engraved :global(.b2-count),.engraved :global(.b2-lyric){font-family: var(--font-mono);font-size: 9px}
 .engraved :global(.b2-measure){letter-spacing: 0.06em}
 .engraved :global(.b2-chord){font-family: var(--font-display);font-size: 13px;font-weight: 700}
 .engraved :global(.b2-strum){font-family: var(--font-mono);font-size: 13px;font-weight: 700}
 .engraved :global(.b2-tech){font-family: var(--font-mono);font-size: 10px;font-weight: 600}
 .engraved :global(.b2-lyric){font-family: var(--font-body);font-size: 10px}
 .engraved :global(.b2-count),.engraved :global(.b2-lyric){fill: var(--text-muted)}
 .engraved :global(.b2-hit){fill: transparent;pointer-events: all}
 .engraved :global(.staff-rule){position:absolute;left:0;right:0;height:1px;background:var(--text-muted);opacity:0.35}
 /* Notes read in front of the hit line; the TAB below keeps it solid. */
 .engraved.companion :global(.b2-playhead){z-index:0;width:2px;margin-left:-1px;opacity:0.45;box-shadow:none}
 .engraved.companion :global(.b2-track){z-index:1}
 .engraved.companion :global(.b2-header){z-index:2}
 .engraved :global(.tempo-ball){position:absolute;z-index:3;width:16px;height:16px;margin:-8px 0 0 -8px;border:2.5px solid var(--ball-ring);border-radius:50%;background:var(--color-primary);pointer-events:none}
 .engraved :global(.b2-sheet){position:relative;flex:none}
</style>

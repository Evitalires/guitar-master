<script lang="ts">
interface Props {
  loopStartBeat: number;
  loopEndBeat: number;
  totalBeats: number;
  tempoRamp?: { readonly from: number; readonly to: number };
  gapTraining?: { readonly playBars: number; readonly silentBars: number };
  handsFree?: { readonly countInBeats: number; readonly restSeconds?: number };
  ariaLabel?: string;
}

let {
  loopStartBeat,
  loopEndBeat,
  totalBeats,
  tempoRamp,
  gapTraining,
  handsFree,
  ariaLabel = "A B loop range",
}: Props = $props();

const span = $derived(Math.max(1, totalBeats));
const loopStart = $derived(
  Math.max(0, Math.min(span, Math.min(loopStartBeat, loopEndBeat))),
);
const loopEnd = $derived(
  Math.max(0, Math.min(span, Math.max(loopStartBeat, loopEndBeat))),
);
const loopWidth = $derived(Math.max(0, loopEnd - loopStart));
const loopStartPercent = $derived((loopStart / span) * 100);
const loopWidthPercent = $derived((loopWidth / span) * 100);
const loopEndPercent = $derived((loopEnd / span) * 100);
const rampLabel = $derived(
  tempoRamp ? `${tempoRamp.from}% → ${tempoRamp.to}% BPM` : null,
);
</script>

<div class="loop-block" role="group" aria-label={ariaLabel}>
  <div class="head">
    <span class="kicker">A–B loop</span>
    {#if rampLabel}
      <span class="ramp">
        <svg viewBox="0 0 24 12" aria-hidden="true">
          <path d="M2 10 9 6l5 2 8-6" />
        </svg>
        {rampLabel}
      </span>
    {/if}
    {#if gapTraining}
      <span class="loop-pill">
        Gap: {gapTraining.playBars} play · {gapTraining.silentBars} silent
      </span>
    {/if}
    {#if handsFree}
      <span class="loop-pill">
        Count-in {handsFree.countInBeats}b{handsFree.restSeconds ? ` · ${handsFree.restSeconds}s rest` : ""}
      </span>
    {/if}
  </div>

  <div class="loop-track">
    <span
      class="loop-zone"
      style={`left:${loopStartPercent}%;width:${loopWidthPercent}%`}
    ></span>
    <span class="loop-handle start" style={`left:${loopStartPercent}%`}>
      <span class="handle-flag">A</span>
    </span>
    <span class="loop-handle end" style={`left:${loopEndPercent}%`}>
      <span class="handle-flag">B</span>
    </span>
  </div>

  <div class="loop-readout">
    <span>{loopStart} → {loopEnd} beats</span>
    <span>{loopWidth} beat loop</span>
  </div>
</div>

<style>
  .loop-block {
    display: grid;
    gap: 6px;
    min-width: 0;
  }

  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px 14px;
  }

  .kicker,
  .ramp,
  .loop-readout {
    font-family: var(--font-mono);
  }

  .kicker {
    color: var(--text-muted);
    font-size: 9px;
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }

  .ramp {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 8px;
    border: 1px solid
      color-mix(in srgb, var(--color-primary) 42%, var(--border-subtle));
    border-radius: 999px;
    background: color-mix(in srgb, var(--color-primary) 12%, transparent);
    color: var(--color-primary);
    font-size: 9px;
    font-weight: 600;
    letter-spacing: 0.06em;
  }

  .ramp svg {
    width: 16px;
    height: 9px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .loop-track {
    position: relative;
    height: 18px;
    border-radius: 6px;
    background: var(--bg-surface);
    box-shadow: inset 0 0 0 1px var(--border-subtle);
  }

  .loop-zone {
    position: absolute;
    top: 0;
    bottom: 0;
    border-radius: 6px;
    background: color-mix(in srgb, var(--color-secondary) 20%, transparent);
    box-shadow: inset 0 0 0 1px
      color-mix(in srgb, var(--color-secondary) 58%, transparent);
  }

  .loop-handle {
    position: absolute;
    top: -3px;
    bottom: -3px;
    width: 2px;
    background: var(--color-secondary);
    transform: translateX(-1px);
  }

  .handle-flag {
    position: absolute;
    top: 50%;
    left: 50%;
    padding: 1px 5px;
    border-radius: 4px;
    background: var(--color-secondary);
    color: var(--bg-canvas);
    font-family: var(--font-mono);
    font-size: 9px;
    font-weight: 700;
    line-height: 1.1;
    transform: translate(-50%, -50%);
  }

  .loop-readout {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    color: var(--text-muted);
    font-size: 9px;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }

  .loop-pill {
    padding: 2px 7px;
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-full);
    background: var(--bg-surface);
    color: var(--color-primary);
    font-family: var(--font-mono);
    font-size: var(--text-caption);
  }
</style>

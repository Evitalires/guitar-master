<script lang="ts">
interface Props {
  level?: number;
  threshold?: number;
  gainDb?: number;
  clipping?: boolean;
  ariaLabel?: string;
}

let {
  level = 0.42,
  threshold = 0.18,
  gainDb = 6,
  clipping,
  ariaLabel,
}: Props = $props();

const SEGMENTS = 24;

const clampedLevel = $derived(Math.max(0, Math.min(1, level)));
const clampedThreshold = $derived(Math.max(0, Math.min(1, threshold)));
const isClipping = $derived(clipping ?? clampedLevel >= 0.97);
const gated = $derived(clampedLevel < clampedThreshold);

const status = $derived(isClipping ? "CLIP" : gated ? "GATED" : "SIGNAL OK");
const statusTone = $derived(isClipping ? "clip" : gated ? "gate" : "ok");

function toDb(value: number): string {
  if (value <= 0.001) {
    return "−∞";
  }
  const db = 20 * Math.log10(value);
  return `${db > 0 ? "+" : ""}${db.toFixed(0)} dB`;
}

const levelDb = $derived(toDb(clampedLevel));
const thresholdDb = $derived(toDb(clampedThreshold));

const segments = Array.from({ length: SEGMENTS }, (_, index) => {
  const position = (index + 1) / SEGMENTS;
  return {
    index,
    active: position <= clampedLevel,
    zone: index < 6 ? "low" : index < 18 ? "mid" : "high",
  };
});
</script>

<div class="signal" role="group" aria-label={ariaLabel ?? `Input signal ${status}`}>
  <div class="head">
    <span class="kicker">Input signal</span>
    <span class="status {statusTone}">{status}</span>
  </div>

  <div
    class="meter"
    style={`--level:${clampedLevel * 100}%;--gate:${clampedThreshold * 100}%`}
    aria-hidden="true"
  >
    <div class="gate-zone"></div>
    <div class="segments">
      {#each segments as segment (segment.index)}
        <span
          class="segment {segment.zone}"
          class:active={segment.active}
        ></span>
      {/each}
    </div>
    <span class="gate-line"></span>
  </div>

  <div class="scale" aria-hidden="true">
    <span>−60</span>
    <span>−24</span>
    <span>−12</span>
    <span>−6</span>
    <span>0</span>
  </div>

  <div class="foot">
    <span class="readout">LEVEL {levelDb}</span>
    <span class="readout">GATE {thresholdDb}</span>
    <span class="readout">GAIN {gainDb > 0 ? "+" : ""}{gainDb} dB</span>
  </div>
</div>

<style>
  .signal {
    display: grid;
    gap: 8px;
    min-width: 0;
    padding: 12px;
    border: 1px solid var(--border-subtle);
    border-radius: 14px;
    background: var(--bg-canvas);
  }

  .head,
  .foot,
  .scale {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
  }

  .kicker,
  .status,
  .readout,
  .scale {
    font-family: var(--font-mono);
  }

  .kicker {
    color: var(--text-muted);
    font-size: 9px;
    letter-spacing: 0.12em;
    text-transform: uppercase;
  }

  .status {
    font-size: 9px;
    font-weight: 700;
    letter-spacing: 0.1em;
  }

  .status.ok {
    color: var(--color-secondary);
  }

  .status.gate {
    color: var(--text-muted);
  }

  .status.clip {
    color: var(--color-danger);
  }

  .meter {
    position: relative;
    height: 18px;
    overflow: hidden;
    border: 1px solid var(--border-subtle);
    border-radius: 6px;
    background: var(--bg-surface);
  }

  .gate-zone {
    position: absolute;
    inset: 0 auto 0 0;
    width: var(--gate);
    background: color-mix(in srgb, var(--color-neutral) 34%, transparent);
  }

  .segments {
    position: absolute;
    inset: 2px;
    display: grid;
    grid-template-columns: repeat(24, 1fr);
    gap: 2px;
  }

  .segment {
    border-radius: 1px;
    background: color-mix(in srgb, var(--text-muted) 16%, transparent);
  }

  .segment.active.low {
    background: var(--color-secondary);
  }

  .segment.active.mid {
    background: var(--color-primary);
  }

  .segment.active.high {
    background: var(--color-danger);
  }

  .gate-line {
    position: absolute;
    top: 0;
    bottom: 0;
    left: var(--gate);
    width: 2px;
    background: var(--text-primary);
    opacity: 0.7;
  }

  .scale {
    color: var(--text-muted);
    font-size: 7px;
    letter-spacing: 0.04em;
  }

  .foot {
    flex-wrap: wrap;
  }

  .readout {
    color: var(--text-muted);
    font-size: 9px;
    letter-spacing: 0.04em;
  }
</style>

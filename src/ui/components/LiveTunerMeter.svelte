<script lang="ts">
import { IN_TUNE } from "../../engine/tuner";
export type TunerState = "flat" | "in-tune" | "sharp";

interface Props {
  note?: string;
  cents?: number;
  state?: TunerState;
  detectedHz?: number;
  targetHz?: number;
  ariaLabel?: string;
}

let {
  note = "E2",
  cents = 0,
  state,
  detectedHz,
  targetHz,
  ariaLabel,
}: Props = $props();

const CX = 120;
const CY = 110;
const RADIUS = 88;
const NEEDLE_LENGTH = 78;

const resolvedState = $derived<TunerState>(
  state ?? (cents < -IN_TUNE ? "flat" : cents > IN_TUNE ? "sharp" : "in-tune"),
);
const clampedCents = $derived(Math.max(-50, Math.min(50, cents)));
const needleAngle = $derived((clampedCents / 50) * 60);

const COPY: Record<TunerState, { label: string; hint: string }> = {
  flat: { label: "FLAT", hint: "Tune up" },
  "in-tune": { label: "IN TUNE", hint: "Locked" },
  sharp: { label: "SHARP", hint: "Tune down" },
};
const copy = $derived(COPY[resolvedState]);
const centsLabel = $derived(`${cents > 0 ? "+" : ""}${cents}¢`);
const frequencyLabel = $derived(
  detectedHz === undefined
    ? null
    : `${detectedHz.toFixed(1)} Hz${targetHz === undefined ? "" : ` / ${targetHz.toFixed(1)} Hz`}`,
);

function polar(radius: number, angle: number): { x: number; y: number } {
  const radians = (angle * Math.PI) / 180;
  return {
    x: CX + radius * Math.cos(radians),
    y: CY + radius * Math.sin(radians),
  };
}

const arcLeft = polar(RADIUS, -150);
const arcRight = polar(RADIUS, -30);
const arcPath = `M ${arcLeft.x} ${arcLeft.y} A ${RADIUS} ${RADIUS} 0 0 1 ${arcRight.x} ${arcRight.y}`;
const inTuneLeft = polar(RADIUS, -96);
const inTuneRight = polar(RADIUS, -84);
const inTunePath = `M ${inTuneLeft.x} ${inTuneLeft.y} A ${RADIUS} ${RADIUS} 0 0 1 ${inTuneRight.x} ${inTuneRight.y}`;

const ticks = [-50, -25, 0, 25, 50].map((value) => {
  const angle = -90 + (value / 50) * 60;
  const inner = polar(RADIUS - 5, angle);
  const outer = polar(RADIUS + 5, angle);
  return { value, inner, outer };
});
</script>

<div
  class="tuner state-{resolvedState}"
  role="group"
  aria-label={ariaLabel ?? `${note} tuner, ${copy.label}, ${centsLabel}`}
>
  <div class="head">
    <span class="kicker">Pitch accuracy</span>
    <span class="state">{copy.label}</span>
  </div>

  <svg class="dial" viewBox="0 0 240 160" role="img" aria-hidden="true">
    <path class="arc" d={arcPath} />
    <path class="arc-lock" d={inTunePath} />

    {#each ticks as tick (tick.value)}
      <line
        class="tick"
        class:center={tick.value === 0}
        x1={tick.inner.x}
        y1={tick.inner.y}
        x2={tick.outer.x}
        y2={tick.outer.y}
      />
    {/each}

    <text class="scale-label" x={arcLeft.x} y={arcLeft.y + 18} text-anchor="middle">
      -50
    </text>
    <text class="scale-label" x={CX} y={CY - RADIUS - 9} text-anchor="middle">
      0
    </text>
    <text class="scale-label" x={arcRight.x} y={arcRight.y + 18} text-anchor="middle">
      +50
    </text>

    <circle class="halo" cx={CX} cy={CY} r="10" />
    <line
      class="needle"
      x1={CX}
      y1={CY}
      x2={CX}
      y2={CY - NEEDLE_LENGTH}
      style:transform-origin={`${CX}px ${CY}px`}
      style:transform={`rotate(${needleAngle}deg) scaleY(var(--needle-reach, 1))`}
    />
    <circle class="pivot" cx={CX} cy={CY} r="4" />

    <text class="note" x={CX} y={CY + 29} text-anchor="middle">{note}</text>
    <text class="cents" x={CX} y={CY + 46} text-anchor="middle">
      {centsLabel}
    </text>
  </svg>

  <div class="foot">
    <span class="hint">{copy.hint}</span>
    {#if frequencyLabel}
      <span class="hz">{frequencyLabel}</span>
    {/if}
  </div>
</div>

<style>
  .tuner {
    --tuner-tone: var(--color-primary);
    display: grid;
    gap: 8px;
    min-width: 0;
    padding: 12px;
    border: 1px solid var(--border-subtle);
    border-radius: 14px;
    background: var(--bg-canvas);
  }

  .tuner.state-in-tune {
    --tuner-tone: var(--color-secondary);
  }

  .head,
  .foot {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 10px;
  }

  .kicker,
  .state,
  .hint,
  .hz,
  .scale-label,
  .cents {
    font-family: var(--font-mono);
  }

  .kicker,
  .hint {
    color: var(--text-muted);
    font-size: 9px;
    letter-spacing: 0.12em;
    text-transform: uppercase;
  }

  .state {
    color: var(--tuner-tone);
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.12em;
  }

  .hz {
    color: var(--text-muted);
    font-size: 9px;
  }

  .dial {
    display: block;
    width: 100%;
    height: auto;
  }

  .arc {
    fill: none;
    stroke: var(--border-subtle);
    stroke-width: 8;
    stroke-linecap: round;
  }

  .arc-lock {
    fill: none;
    stroke: var(--border-subtle);
    stroke-width: 8;
    stroke-linecap: round;
    opacity: 0.75;
    transition: stroke 160ms ease;
  }

  .tuner.state-in-tune .arc-lock {
    stroke: var(--color-secondary);
    opacity: 0.95;
    filter: drop-shadow(
      0 0 6px color-mix(in srgb, var(--color-secondary) 60%, transparent)
    );
  }

  .tick {
    stroke: var(--text-muted);
    stroke-width: 1;
    opacity: 0.5;
  }

  .tick.center {
    stroke: var(--color-secondary);
    opacity: 0.9;
  }

  .scale-label {
    fill: var(--text-muted);
    font-size: 8px;
  }

  .halo {
    fill: var(--tuner-tone);
    opacity: 0.1;
  }

  .tuner.state-in-tune .halo {
    animation: lock-glow 1.6s ease-in-out infinite;
  }

  .needle {
    stroke: var(--tuner-tone);
    stroke-width: 3;
    transition: transform 95ms linear, stroke 100ms linear;
    stroke-linecap: round;
  }

  .pivot {
    fill: var(--tuner-tone);
  }

  .note {
    fill: var(--text-primary);
    font-family: var(--font-display);
    font-size: 22px;
    font-weight: 700;
  }

  .cents {
    fill: var(--tuner-tone);
    font-size: 12px;
    font-weight: 700;
  }

  @keyframes lock-glow {
    0%,
    100% {
      opacity: 0.1;
    }
    50% {
      opacity: 0.24;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .needle {transition:none}
    .tuner.state-in-tune .halo {
      animation: none;
      opacity: 0.16;
    }
  }
</style>

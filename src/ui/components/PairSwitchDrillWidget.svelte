<script lang="ts">
import type { PairSide } from "../../engine/drill";
import { pairProgress, pairSequence } from "../../engine/drill";
import Button from "./Button.svelte";
import FretboardDiagram from "./FretboardDiagram.svelte";
import MetricBar from "./MetricBar.svelte";
import type { FretNote, StringMarker } from "./types";

export interface PairPreview {
  readonly strings: readonly string[];
  readonly notes: readonly FretNote[];
  readonly markers?: readonly StringMarker[];
  readonly frets?: number;
  readonly startFret?: number;
}

interface Props {
  leftChord: string;
  rightChord: string;
  leftPreview?: PairPreview | null;
  rightPreview?: PairPreview | null;
  targetReps?: number;
  ariaLabel?: string;
  onSwitch?: (info: {
    readonly chord: string;
    readonly side: PairSide;
    readonly reps: number;
  }) => void;
}

let {
  leftChord,
  rightChord,
  leftPreview = null,
  rightPreview = null,
  targetReps = 8,
  ariaLabel = "Pair switch drill",
  onSwitch,
}: Props = $props();

const goal = $derived(Math.max(1, Math.floor(targetReps)));
const sequence = $derived(pairSequence(leftChord, rightChord, goal + 1));
let reps = $state(0);
let beat = $state(1);

const current = $derived(
  sequence[Math.min(reps, sequence.length - 1)] ?? {
    index: 0,
    side: "left" as PairSide,
    chord: leftChord,
  },
);
const done = $derived(reps >= goal);
const progress = $derived(pairProgress(reps, goal));
const nextChord = $derived(current.side === "left" ? rightChord : leftChord);
const beatSteps = [1, 2, 3, 4] as const;

$effect(() => {
  if (done) {
    beat = 1;
    return;
  }
  if (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    return;
  }
  const timer = setInterval(() => {
    beat = (beat % 4) + 1;
  }, 520);
  return () => clearInterval(timer);
});

function advance(): void {
  if (done) {
    return;
  }
  reps += 1;
  beat = 1;
  const step = sequence[Math.min(reps, sequence.length - 1)];
  if (step) {
    onSwitch?.({ chord: step.chord, side: step.side, reps });
  }
}

function reset(): void {
  reps = 0;
  beat = 1;
}
</script>

<div class="pair-drill" role="group" aria-label={ariaLabel}>
  <div class="head">
    <span class="kicker">Pair switch</span>
    <span class="count">{reps} / {goal}</span>
  </div>

  <div class="stage">
    <div class="chord-card" class:active={current.side === "left"}>
      {#if leftPreview}
        <div class="mini">
          <FretboardDiagram
            strings={leftPreview.strings}
            ariaLabel={`${leftChord} chord shape`}
            notes={leftPreview.notes}
            markers={leftPreview.markers}
            frets={leftPreview.frets}
            startFret={leftPreview.startFret}
          />
        </div>
      {/if}
      <span class="chord">{leftChord}</span>
    </div>
    <span class="arrow" aria-hidden="true">↔</span>
    <div class="chord-card" class:active={current.side === "right"}>
      {#if rightPreview}
        <div class="mini">
          <FretboardDiagram
            strings={rightPreview.strings}
            ariaLabel={`${rightChord} chord shape`}
            notes={rightPreview.notes}
            markers={rightPreview.markers}
            frets={rightPreview.frets}
            startFret={rightPreview.startFret}
          />
        </div>
      {/if}
      <span class="chord">{rightChord}</span>
    </div>
  </div>

  <div class="pulse" aria-label="Four beat pulse">
    {#each beatSteps as step (step)}
      <span class="pulse-beat" class:on={beat === step}>{step}</span>
    {/each}
  </div>

  <MetricBar
    value={progress}
    tone="secondary"
    label="Pair drill progress"
  />

  <div class="actions">
    <Button variant="secondary" disabled={done} onclick={advance}>
      {done ? "Target reached" : `Switch to ${nextChord}`}
    </Button>
    <Button variant="outlined" onclick={reset}>Reset</Button>
  </div>
</div>

<style>
  .pair-drill {
    display: grid;
    gap: 12px;
    padding: 14px;
    border: 1px solid var(--border-subtle);
    border-radius: 14px;
    background: var(--bg-canvas);
  }

  .head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 10px;
  }

  .kicker,
  .count {
    font-family: var(--font-mono);
    font-size: 9px;
    letter-spacing: 0.12em;
    text-transform: uppercase;
  }

  .kicker {
    color: var(--text-muted);
  }

  .count {
    color: var(--color-secondary);
  }

  .stage {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 14px;
    padding: 10px 0;
  }

  .chord-card {
    display: grid;
    justify-items: center;
    gap: 6px;
    width: 124px;
    padding: 8px 8px 10px;
    border: 1px solid var(--border-subtle);
    border-radius: 12px;
    background: var(--bg-surface);
    color: var(--text-muted);
    transition:
      border-color 140ms ease,
      color 140ms ease,
      background-color 140ms ease;
  }

  .chord-card.active {
    border-color: var(--color-primary);
    background: var(--bg-elevated);
    color: var(--color-primary);
    box-shadow: 0 0 0 1px var(--color-primary);
  }

  .mini {
    width: 100%;
    max-width: 104px;
  }

  .chord {
    font-family: var(--font-display);
    font-size: 20px;
    line-height: 1;
  }

  .arrow {
    color: var(--text-muted);
    font-size: 18px;
  }

  .pulse {
    display: flex;
    justify-content: center;
    gap: 6px;
  }

  .pulse-beat {
    display: grid;
    place-items: center;
    width: 22px;
    height: 22px;
    border: 1px solid var(--border-subtle);
    border-radius: 50%;
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 9px;
    transition:
      border-color 120ms ease,
      background-color 120ms ease,
      color 120ms ease,
      transform 120ms ease;
  }

  .pulse-beat.on {
    border-color: var(--color-secondary);
    background: var(--color-secondary);
    color: var(--bg-canvas);
    transform: scale(1.08);
  }

  @media (prefers-reduced-motion: reduce) {
    .pulse-beat {
      transition: none;
    }
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
</style>

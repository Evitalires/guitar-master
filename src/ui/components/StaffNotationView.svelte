<script lang="ts">
import type {
  AccidentalPreference,
  Clef,
  NotationEvent,
} from "../../engine/notation";
import { guitarString } from "../../engine/technique";
import {
  STAFF_LINE_GAP,
  type StaffPitch,
  layoutStaff,
  staffMetrics,
} from "./staff";

interface Props {
  events: readonly NotationEvent[];
  ariaLabel: string;
  clef?: Clef;
  staffPitch?: StaffPitch;
  showTab?: boolean;
  timeSignature?: string;
  prefer?: AccidentalPreference;
  /** Space events by duration and draw measure barlines. */
  rhythmic?: boolean;
  /** Pickup length in beats; the first barline lands after it. */
  pickup?: number;
}

let {
  events,
  ariaLabel,
  clef = "treble",
  staffPitch = "concert",
  showTab = false,
  timeSignature = "4/4",
  prefer = "sharp",
  rhythmic = false,
  pickup = 0,
}: Props = $props();

const timeParts = $derived(timeSignature.split("/"));
const beatsPerMeasure = $derived(
  Math.max(
    1,
    ((Number(timeParts[0] ?? 4) || 4) * 4) / (Number(timeParts[1] ?? 4) || 4),
  ),
);
const layout = $derived(
  layoutStaff(events, {
    clef,
    staffPitch,
    prefer,
    rhythmic,
    beatsPerMeasure,
    pickupBeats: pickup,
    showTab,
  }),
);
const metrics = staffMetrics(STAFF_LINE_GAP);
const minY = $derived(
  Math.min(
    0,
    ...layout.events
      .filter((e) => e.event.kind === "note")
      .map((e) => e.y - 10),
  ),
);
const tabLines = $derived(showTab ? layout.tabLineYs : []);
const clefGlyph = $derived(clef === "bass" ? "𝄢" : "𝄞");

function isFilled(value: number): boolean {
  return value >= 4;
}

function stemDown(y: number): boolean {
  return y < 36;
}

interface BeamGroup {
  readonly indexes: readonly number[];
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
  readonly down: boolean;
  readonly level: 1 | 2;
}

function crossesBarline(a: number, b: number): boolean {
  const low = Math.min(a, b);
  const high = Math.max(a, b);
  return layout.barlines.some((x) => x > low && x < high);
}

/**
 * Consecutive eighth/sixteenth notes share one beam. Runs break on rests,
 * direction changes, and barlines so the beam never spans a measure.
 */
const beamGroups = $derived.by(() => {
  const groups: BeamGroup[] = [];
  let run: {
    index: number;
    x: number;
    y: number;
    down: boolean;
    value: number;
  }[] = [];

  const flush = () => {
    if (run.length >= 2) {
      const first = run[0];
      const last = run[run.length - 1];
      if (first && last) {
        const down = first.down;
        const offset = down ? -5 : 5;
        groups.push({
          indexes: run.map((entry) => entry.index),
          x1: first.x + offset,
          y1: down
            ? first.y + metrics.stemLength
            : first.y - metrics.stemLength,
          x2: last.x + offset,
          y2: down ? last.y + metrics.stemLength : last.y - metrics.stemLength,
          down,
          level: run.some((entry) => entry.value >= 16) ? 2 : 1,
        });
      }
    }
    run = [];
  };

  layout.events.forEach((entry, index) => {
    if (entry.event.kind === "note" && entry.event.value >= 8) {
      const down = stemDown(entry.y);
      const previous = run[run.length - 1];
      if (
        previous &&
        (previous.down !== down || crossesBarline(previous.x, entry.x))
      ) {
        flush();
      }
      run.push({
        index,
        x: entry.x,
        y: entry.y,
        down,
        value: entry.event.value,
      });
    } else {
      flush();
    }
  });
  flush();
  return groups;
});

const beamedIndexes = $derived(
  new Set(beamGroups.flatMap((group) => group.indexes)),
);
</script>

<svg
  class="staff-notation"
  viewBox={`0 ${minY} ${layout.width} ${layout.height-minY}`}
  role="img"
  aria-label={ariaLabel}
>
  <desc>{staffPitch==="guitar"?"Guitar notation, sounding one octave lower":"Concert pitch"}</desc>
  {#each layout.lineYs as line (line)}
    <line class="staff-line" x1="8" y1={line} x2={layout.width - 8} y2={line} />
  {/each}

  <text class="clef" x="12" y={clef === "bass" ? 44 : 50}>{clefGlyph}</text>
  {#if staffPitch==="guitar"}<text class="time-signature" x="20" y="65">8</text>{/if}

  {#if timeParts.length === 2}
    <text class="time-signature" x="42" y="32">{timeParts[0]}</text>
    <text class="time-signature" x="42" y="50">{timeParts[1]}</text>
  {/if}

  {#each tabLines as line (line)}
    <line
      class="tab-line"
      x1="8"
      y1={line}
      x2={layout.width - 8}
      y2={line}
    />
  {/each}

  {#each layout.barlines as x (x)}
    <line
      class="barline"
      x1={x}
      y1={layout.lineYs[0] ?? 0}
      x2={x}
      y2={layout.lineYs[layout.lineYs.length - 1] ?? 0}
    />
    {#if showTab}
      <line
        class="barline tab"
        x1={x}
        y1={layout.tabLineYs[0] ?? 0}
        x2={x}
        y2={layout.tabLineYs[layout.tabLineYs.length - 1] ?? 0}
      />
    {/if}
  {/each}

  {#each layout.events as entry, index (entry.x)}
    {@const { event, x } = entry}
    {#if event.kind === "note"}
      {#each entry.ledgers as ledger (ledger)}
        <line class="ledger" x1={x - metrics.ledgerRadius} y1={ledger} x2={x + metrics.ledgerRadius} y2={ledger} />
      {/each}

      {#if entry.accidental}
        <text class="accidental" x={x - metrics.accidentalOffset} y={entry.y + 3.5}>
          {entry.accidental}
        </text>
      {/if}

      <ellipse
        class="note-head"
        class:filled={isFilled(event.value)}
        cx={x}
        cy={entry.y}
        rx="5.4"
        ry="3.9"
        transform={`rotate(-20 ${x} ${entry.y})`}
      />

      {#if event.value !== 1}
        {@const down = stemDown(entry.y)}
        <line
          class="stem"
          x1={down ? x - 5 : x + 5}
          y1={entry.y}
          x2={down ? x - 5 : x + 5}
          y2={down ? entry.y + metrics.stemLength : entry.y - metrics.stemLength}
        />
        {#if event.value >= 8 && !beamedIndexes.has(index)}
          {@const tipY = down ? entry.y + metrics.stemLength : entry.y - metrics.stemLength}
          {@const dir = down ? 1 : -1}
          <path
            class="flag"
            d={`M ${x + (down ? -5 : 5)} ${tipY} q 8 ${6 * dir} 1 ${14 * dir}`}
          />
          {#if event.value >= 16}
            <path
              class="flag"
              d={`M ${x + (down ? -5 : 5)} ${tipY + 5 * dir} q 8 ${6 * dir} 1 ${14 * dir}`}
            />
          {/if}
        {/if}
      {/if}

      {#if event.dotted}
        <circle class="dot" cx={x + metrics.dotOffset} cy={entry.y - (entry.step%2===0?metrics.step:0)} r="1.6" />
      {/if}

      {#if showTab && event.string !== undefined && event.fret !== undefined}
        {@const tabY = layout.tabLineYs[guitarString({ string: event.string }).row] ?? 0}
        <circle class="tab-chip" cx={x} cy={tabY} r="6" />
        <text class="tab-fret" x={x} y={tabY + 3.5}>{event.fret}</text>
      {/if}
    {:else}
      <g class="rest" transform={`translate(${x} 0)`}>
        {#if event.value === 1}
          <rect x="-6" y="27" width="12" height="4" rx="1" />
        {:else if event.value === 2}
          <rect x="-6" y="31" width="12" height="4" rx="1" />
        {:else if event.value === 4}
          <path
            class="rest-stroke"
            d="M 2 28 q 6 4 0 8 t 0 8"
            fill="none"
            stroke-width="2.2"
          />
        {:else}
          <circle cx="4" cy="38" r="2.4" />
          <line class="rest-stroke" x1="5.5" y1="30" x2="5.5" y2="38" />
          <path
            class="rest-stroke"
            d="M 5.5 30 q 7 4 1 9"
            fill="none"
            stroke-width="2.2"
          />
          {#if event.value >= 16}
            <path
              class="rest-stroke"
              d="M 5.5 33 q 7 4 1 9"
              fill="none"
              stroke-width="2.2"
            />
          {/if}
        {/if}
        {#if event.dotted}
          <circle class="dot" cx="11" cy="35" r="1.6" />
        {/if}
      </g>
    {/if}
  {/each}

  {#each beamGroups as beam, groupIndex (groupIndex)}
    <line
      class="beam"
      x1={beam.x1}
      y1={beam.y1}
      x2={beam.x2}
      y2={beam.y2}
    />
    {#if beam.level >= 2}
      <line
        class="beam"
        x1={beam.x1}
        y1={beam.y1 + (beam.down ? 5 : -5)}
        x2={beam.x2}
        y2={beam.y2 + (beam.down ? 5 : -5)}
      />
    {/if}
  {/each}
</svg>

<style>
  .staff-notation {
    display: block;
    width: 100%;
    min-width: 280px;
    height: auto;
    padding: 10px 12px;
    border: 1px solid var(--border-subtle);
    border-radius: 12px;
    background: var(--bg-canvas);
    color: var(--text-primary);
    overflow: visible;
  }

  .staff-line,
  .ledger,
  .tab-line,
  .stem {
    stroke: var(--text-muted);
    stroke-width: 1;
    stroke-linecap: round;
  }

  .barline {
    stroke: var(--text-muted);
    stroke-width: 1.2;
    opacity: 0.9;
  }

  .barline.tab {
    opacity: 0.55;
  }

  .staff-line {
    opacity: 0.55;
  }

  .ledger {
    stroke-width: 1.4;
  }

  .tab-line {
    opacity: 0.3;
  }

  .stem,
  .flag,
  .rest-stroke {
    stroke: var(--text-primary);
    fill: none;
    stroke-width: 1.5;
    stroke-linecap: round;
  }

  .beam {
    stroke: var(--text-primary);
    stroke-width: 3.2;
    stroke-linecap: butt;
  }

  .note-head {
    fill: var(--bg-canvas);
    stroke: var(--text-primary);
    stroke-width: 1.6;
  }

  .note-head.filled {
    fill: var(--text-primary);
  }

  .dot,
  .rest rect,
  .rest circle {
    fill: var(--text-primary);
  }

  .flag {
    fill: var(--text-primary);
    stroke: none;
  }

  .accidental {
    fill: var(--text-primary);
    font-family: var(--font-body);
    font-size: 11px;
  }

  .clef {
    fill: var(--color-primary);
    font-family: var(--font-display);
    font-size: 36px;
  }

  .time-signature {
    fill: var(--text-primary);
    font-family: var(--font-mono);
    font-size: 12px;
    font-weight: 600;
    text-anchor: middle;
  }

  .tab-chip {
    fill: var(--bg-surface);
    stroke: var(--border-subtle);
    stroke-width: 1;
  }

  .tab-fret {
    fill: var(--color-secondary);
    font-family: var(--font-mono);
    font-size: 8px;
    font-weight: 600;
    text-anchor: middle;
  }
</style>

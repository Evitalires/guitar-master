<script lang="ts">
import { parseScale } from "../../engine/theory";
import type { ScaleName } from "../../engine/types";

interface Props {
  scaleName: ScaleName;
  ariaLabel?: string;
}

let { scaleName, ariaLabel }: Props = $props();

const tokens = $derived.by(() => {
  const degrees = parseScale(scaleName);
  return degrees.map((degree, index) => {
    const previous = degrees[index - 1];
    const step = previous
      ? (degree.semitones - previous.semitones + 12) % 12
      : null;
    const tone =
      degree.degree === 1
        ? "root"
        : degree.degree === 3 || degree.degree === 5
          ? "third-fifth"
          : degree.degree === 7
            ? "seventh-extension"
            : "neutral";
    return {
      ...degree,
      step,
      stepLabel:
        step === 1 ? "H" : step === 2 ? "W" : step === null ? "" : `${step}`,
      tone,
    };
  });
});
</script>

<div class="formula" role="list" aria-label={ariaLabel ?? `${scaleName} formula`}>
  {#each tokens as token (token.degree)}
    {#if token.step !== null}
      <span class="step" title={`${token.step} semitone${token.step === 1 ? "" : "s"}`} aria-hidden="true">
        {token.stepLabel}
      </span>
    {/if}
    <span class="degree {token.tone}" role="listitem">
      <span class="label">{token.intervalLabel}</span>
      <span class="semitones">{token.semitones}</span>
    </span>
  {/each}
</div>

<style>
  .formula {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }

  .degree {
    display: inline-flex;
    align-items: baseline;
    gap: 4px;
    padding: 6px 9px;
    border: 1px solid var(--border-subtle);
    border-radius: 9px;
    background: var(--bg-canvas);
  }

  .degree .label {
    font-family: var(--font-mono);
    font-size: 13px;
    font-weight: 600;
  }

  .degree .semitones {
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 8px;
  }

  .degree.root {
    border-color: var(--color-primary);
  }

  .degree.root .label {
    color: var(--color-primary);
  }

  .degree.third-fifth .label {
    color: var(--color-secondary);
  }

  .degree.seventh-extension .label {
    color: var(--color-tertiary);
  }

  .degree.neutral .label {
    color: var(--text-muted);
  }

  .step {
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 9px;
    font-weight: 600;
    letter-spacing: 0.04em;
  }
</style>

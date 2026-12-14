<script lang="ts">
interface Subdivision {
  readonly id: string;
  readonly title: string;
  readonly syllables: string;
  readonly hint: string;
  /** Flag count drawn on the stem. */
  readonly flags: 0 | 1 | 2;
  readonly triplet?: boolean;
}

const SUBDIVISIONS: readonly Subdivision[] = [
  {
    id: "quarter",
    title: "Quarter",
    syllables: "1 2 3 4",
    hint: "1 per beat",
    flags: 0,
  },
  {
    id: "eighth",
    title: "Eighth",
    syllables: "1 & 2 &",
    hint: "2 per beat",
    flags: 1,
  },
  {
    id: "sixteenth",
    title: "Sixteenth",
    syllables: "1 e & a",
    hint: "4 per beat",
    flags: 2,
  },
  {
    id: "triplet",
    title: "Triplet",
    syllables: "1 trip-let",
    hint: "3 per beat",
    flags: 1,
    triplet: true,
  },
];

interface Props {
  ariaLabel?: string;
}

let { ariaLabel = "Rhythmic subdivisions and tie tokens" }: Props = $props();
</script>

<div class="rhythm-tokens" role="group" aria-label={ariaLabel}>
  <div class="token-grid">
    {#each SUBDIVISIONS as token (token.id)}
      <article class="token" aria-label={`${token.title}: ${token.syllables}`}>
        <header>
          <span class="title">{token.title}</span>
          <span class="hint">{token.hint}</span>
        </header>

        <svg class="glyph" viewBox="0 0 100 64" aria-hidden="true">
          {#if token.triplet}
            {#each [22, 50, 78] as x (x)}
              <ellipse class="head" cx={x} cy="48" rx="6" ry="4.2" />
              <line class="stem" x1={x + 5} y1="48" x2={x + 5} y2="18" />
              <path class="flag" d={`M${x + 5} 18 q10 4 8 12`} />
            {/each}
            <line class="bracket" x1="16" y1="8" x2="84" y2="8" />
            <text class="three" x="50" y="6" text-anchor="middle">3</text>
          {:else}
            {#each [16, 38, 60, 82] as x (x)}
              <ellipse class="head" cx={x} cy="48" rx="6" ry="4.2" />
              <line class="stem" x1={x + 5} y1="48" x2={x + 5} y2="18" />
              {#if token.flags >= 1}
                <path class="flag" d={`M${x + 5} 18 q10 4 8 12`} />
              {/if}
              {#if token.flags >= 2}
                <path class="flag" d={`M${x + 5} 26 q10 4 8 12`} />
              {/if}
            {/each}
          {/if}
        </svg>

        <span class="syllables">{token.syllables}</span>
      </article>
    {/each}
  </div>

  <div class="tie" aria-label="Tie across beats">
    <span class="tie-label">Tie across beats</span>
    <svg class="tie-glyph" viewBox="0 0 220 64" aria-hidden="true">
      <line class="staff" x1="12" y1="30" x2="208" y2="30" />
      <ellipse class="head" cx="52" cy="30" rx="7" ry="5" />
      <line class="stem" x1="58" y1="30" x2="58" y2="8" />
      <ellipse class="head" cx="132" cy="30" rx="7" ry="5" />
      <line class="stem" x1="138" y1="30" x2="138" y2="8" />
      <path class="tie-curve" d="M52 38 q40 16 80 0" />
      <text class="beat-label" x="52" y="58" text-anchor="middle">1</text>
      <text class="beat-label" x="132" y="58" text-anchor="middle">3</text>
    </svg>
    <span class="tie-hint">One sound · two beats · hold through the barline</span>
  </div>
</div>

<style>
  .rhythm-tokens {
    display: grid;
    gap: 12px;
    min-width: 0;
    padding: 14px;
    border: 1px solid var(--border-subtle);
    border-radius: 14px;
    background: var(--bg-canvas);
  }

  .token-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 8px;
  }

  .token {
    display: grid;
    gap: 8px;
    padding: 10px 12px 12px;
    border: 1px solid var(--border-subtle);
    border-radius: 10px;
    background: var(--bg-surface);
  }

  .token header {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
  }

  .title {
    color: var(--text-primary);
    font-family: var(--font-display);
    font-size: 13px;
    letter-spacing: 0.01em;
  }

  .hint,
  .syllables,
  .tie-label,
  .beat-label {
    font-family: var(--font-mono);
  }

  .hint {
    color: var(--text-muted);
    font-size: 8px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  .glyph {
    display: block;
    width: 100%;
    height: 58px;
    color: var(--text-primary);
  }

  .head {
    fill: currentColor;
  }

  .stem,
  .bracket {
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
  }

  .flag {
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
  }

  .three {
    fill: var(--color-secondary);
    font-family: var(--font-mono);
    font-size: 10px;
    font-weight: 700;
  }

  .syllables {
    color: var(--color-primary);
    font-size: 11px;
    letter-spacing: 0.04em;
  }

  .tie {
    display: grid;
    gap: 4px;
    padding: 10px 12px;
    border: 1px dashed var(--border-subtle);
    border-radius: 10px;
    background: var(--bg-surface);
  }

  .tie-label {
    color: var(--color-secondary);
    font-size: 9px;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }

  .tie-glyph {
    display: block;
    width: min(100%, 320px);
    height: 60px;
    color: var(--text-primary);
  }

  .staff {
    stroke: var(--text-muted);
    stroke-width: 1;
  }

  .tie-curve {
    fill: none;
    stroke: var(--color-secondary);
    stroke-width: 2.4;
    stroke-linecap: round;
  }

  .beat-label {
    fill: var(--text-muted);
    font-size: 9px;
  }

  .tie-hint {
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 9px;
    letter-spacing: 0.04em;
  }
</style>

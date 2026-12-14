<script lang="ts">
interface Props {
  ariaLabel?: string;
}

let {
  ariaLabel = "Atomic music symbols lexicon: note values, rests, slash heads, clefs, meters, accidentals, barlines, navigation and dynamics",
}: Props = $props();

const TIME_SIGNATURES = [
  {
    id: "common",
    top: "4",
    bottom: "4",
    label: "Common",
    hint: "4/4 · four quarter-note beats",
  },
  {
    id: "waltz",
    top: "3",
    bottom: "4",
    label: "Waltz",
    hint: "3/4 · three quarter-note beats",
  },
  {
    id: "compound",
    top: "6",
    bottom: "8",
    label: "Compound duple",
    hint: "6/8 · two dotted beats",
  },
  {
    id: "irregular",
    top: "5",
    bottom: "8",
    label: "Irregular",
    hint: "5/8 · uneven eighth-note grouping",
  },
] as const;

const ACCIDENTALS = [
  { id: "sharp", glyph: "♯", label: "Sharp", hint: "raises a semitone" },
  { id: "flat", glyph: "♭", label: "Flat", hint: "lowers a semitone" },
  {
    id: "natural",
    glyph: "♮",
    label: "Natural",
    hint: "cancels an accidental",
  },
] as const;

const BARLINES = [
  { id: "single", label: "Simple", hint: "single barline" },
  { id: "double", label: "Double", hint: "section break" },
  { id: "final", label: "Final", hint: "thin + thick end" },
  { id: "repeat-start", label: "Repeat start", hint: "go back to here" },
  { id: "repeat-end", label: "Repeat end", hint: "repeat the section" },
] as const;

const ENDINGS = [
  {
    id: "first",
    label: "1.",
    caption: "1st ending · first time, then repeat",
  },
  {
    id: "second",
    label: "2.",
    caption: "2nd ending · second time, then continue",
  },
] as const;

const JUMPS = [
  { id: "segno", glyph: "𝄋", label: "Segno", hint: "sign · jump target" },
  { id: "coda", glyph: "𝄌", label: "Coda", hint: "closing section" },
  {
    id: "ds",
    glyph: "D.S. al Coda",
    label: "D.S. al Coda",
    hint: "jump, then take the coda",
  },
  { id: "fine", glyph: "Fine", label: "Fine", hint: "end · stop here" },
] as const;

const DYNAMICS = [
  { id: "piano", glyph: "p", label: "Piano", hint: "soft" },
  { id: "mezzo", glyph: "mf", label: "Mezzo-forte", hint: "medium" },
  { id: "forte", glyph: "f", label: "Forte", hint: "loud" },
] as const;
</script>

{#snippet staffBackdrop()}
  <svg
    class="lex-backdrop"
    viewBox="0 0 160 110"
    preserveAspectRatio="none"
    aria-hidden="true"
  >
    {#each [35, 45, 55, 65, 75] as lineY (lineY)}
      <line class="staff-line" x1="0" y1={lineY} x2="160" y2={lineY} />
    {/each}
  </svg>
{/snippet}

{#snippet rhythmBackdrop()}
  <svg
    class="lex-backdrop"
    viewBox="0 0 160 110"
    preserveAspectRatio="none"
    aria-hidden="true"
  >
    <line class="rhythm-line" x1="0" y1="60" x2="160" y2="60" />
  </svg>
{/snippet}

{#snippet slashGlyph(x: number, ghost = false)}
  <line
    class="slash-head"
    class:ghost
    x1={x - 7}
    y1="67"
    x2={x + 7}
    y2="53"
  />
  <line
    class="slash-stem"
    class:ghost
    x1={x + 7}
    y1="53"
    x2={x + 7}
    y2="30"
  />
{/snippet}

{#snippet wholePair()}
  <ellipse class="note-head hollow" cx="45" cy="55" rx="6" ry="4.5" />
  <rect class="rest-fill" x="127" y="65" width="26" height="6.5" rx="1" />
{/snippet}

{#snippet halfPair()}
  <ellipse class="note-head hollow" cx="45" cy="55" rx="6" ry="4.5" />
  <line class="note-stem" x1="50.4" y1="55" x2="50.4" y2="27" />
  <rect class="rest-fill" x="127" y="48.5" width="26" height="6.5" rx="1" />
{/snippet}

{#snippet quarterPair()}
  <ellipse class="note-head" cx="45" cy="55" rx="6" ry="4.5" />
  <line class="note-stem" x1="50.4" y1="55" x2="50.4" y2="27" />
  <path
    class="rest-line"
    d="M 137 38 q 12 7 2 14 q -8 5 2 10 q 12 6 -2 14"
  />
{/snippet}

{#snippet eighthPair()}
  <ellipse class="note-head" cx="30" cy="55" rx="6" ry="4.5" />
  <line class="note-stem" x1="35.4" y1="55" x2="35.4" y2="27" />
  <path class="note-flag" d="M 35.4 27 q 12 5 8 15" />
  {#each [64, 90] as headX (headX)}
    <ellipse class="note-head" cx={headX} cy="55" rx="6" ry="4.5" />
    <line class="note-stem" x1={headX + 5.4} y1="55" x2={headX + 5.4} y2="27" />
  {/each}
  <line class="beam-line" x1="69.4" y1="27" x2="95.4" y2="27" />
  <circle class="rest-dot" cx="137" cy="65" r="2.8" />
  <path class="rest-line" d="M 137 65 q 13 -6 4 -20" />
{/snippet}

{#snippet sixteenthPair()}
  <ellipse class="note-head" cx="24" cy="55" rx="6" ry="4.5" />
  <line class="note-stem" x1="29.4" y1="55" x2="29.4" y2="27" />
  <path class="note-flag" d="M 29.4 27 q 12 5 8 15" />
  <path class="note-flag" d="M 29.4 34 q 12 5 8 15" />
  {#each [56, 74, 92, 110] as headX (headX)}
    <ellipse class="note-head" cx={headX} cy="55" rx="6" ry="4.5" />
    <line class="note-stem" x1={headX + 5.4} y1="55" x2={headX + 5.4} y2="27" />
  {/each}
  <line class="beam-line" x1="61.4" y1="27" x2="115.4" y2="27" />
  <line class="beam-line" x1="61.4" y1="34" x2="115.4" y2="34" />
  <circle class="rest-dot" cx="137" cy="66" r="2.8" />
  <path class="rest-line" d="M 137 66 q 13 -6 4 -20" />
  <path class="rest-line" d="M 140 57 q 13 -6 4 -20" />
{/snippet}

{#snippet dottedGlyph()}
  <ellipse class="note-head" cx="82" cy="55" rx="6" ry="4.5" />
  <line class="note-stem" x1="87.4" y1="55" x2="87.4" y2="27" />
  <circle class="augmentation-dot" cx="100" cy="55" r="2.8" />
{/snippet}

{#snippet tripletGlyph()}
  {#each [60, 95, 130] as headX (headX)}
    <ellipse class="note-head" cx={headX} cy="55" rx="6" ry="4.5" />
    <line class="note-stem" x1={headX + 5.4} y1="55" x2={headX + 5.4} y2="27" />
  {/each}
  <line class="beam-line" x1="65.4" y1="27" x2="135.4" y2="27" />
  <path class="triplet-bracket" d="M 48 24 L 48 18 L 142 18 L 142 24" />
  <text class="triplet-number" x="95" y="14" text-anchor="middle">3</text>
{/snippet}

{#snippet tieGlyph()}
  {@render slashGlyph(55)}
  {@render slashGlyph(135)}
  <line class="tie-barline" x1="95" y1="40" x2="95" y2="76" />
  <path class="tie-curve" d="M 62 70 Q 95 81 128 70" />
{/snippet}

{#snippet tabClefGlyph()}
  {#each [32, 42, 52, 62, 72, 82] as lineY (lineY)}
    <line class="tab-string-line" x1="20" y1={lineY} x2="170" y2={lineY} />
  {/each}
  <text class="tab-clef-glyph" x="48" y="48" text-anchor="middle">T</text>
  <text class="tab-clef-glyph" x="48" y="64" text-anchor="middle">A</text>
  <text class="tab-clef-glyph" x="48" y="80" text-anchor="middle">B</text>
  <line class="tab-clef-rule" x1="66" y1="28" x2="66" y2="86" />
{/snippet}

<div class="lexicon" role="group" aria-label={ariaLabel}>
  <section class="lex-group" aria-labelledby="lex-a-title">
    <header class="lex-group-head">
      <span class="lex-kicker">Group A</span>
      <h4 class="lex-group-title" id="lex-a-title">Note values &amp; rests</h4>
      <p class="lex-group-copy">
        Each card pairs a figure with its rest on one continuous staff, plus
        its duration in 4/4.
      </p>
    </header>

    <div class="lex-grid">
      <article class="lex-card">
        <div class="lex-stage">
          {@render staffBackdrop()}
          <svg class="lex-glyph" viewBox="0 0 190 110" aria-hidden="true">
            {@render wholePair()}
          </svg>
        </div>
        <span class="lex-caption">Whole · 4 beats · rest below 4th line</span>
      </article>

      <article class="lex-card">
        <div class="lex-stage">
          {@render staffBackdrop()}
          <svg class="lex-glyph" viewBox="0 0 190 110" aria-hidden="true">
            {@render halfPair()}
          </svg>
        </div>
        <span class="lex-caption">Half · 2 beats · rest above 3rd line</span>
      </article>

      <article class="lex-card">
        <div class="lex-stage">
          {@render staffBackdrop()}
          <svg class="lex-glyph" viewBox="0 0 190 110" aria-hidden="true">
            {@render quarterPair()}
          </svg>
        </div>
        <span class="lex-caption">Quarter · 1 beat · 𝄽 quarter rest</span>
      </article>

      <article class="lex-card">
        <div class="lex-stage">
          {@render staffBackdrop()}
          <svg class="lex-glyph" viewBox="0 0 190 110" aria-hidden="true">
            {@render eighthPair()}
          </svg>
        </div>
        <span class="lex-caption">Eighth · ½ beat · 𝄾 eighth rest</span>
      </article>

      <article class="lex-card">
        <div class="lex-stage">
          {@render staffBackdrop()}
          <svg class="lex-glyph" viewBox="0 0 190 110" aria-hidden="true">
            {@render sixteenthPair()}
          </svg>
        </div>
        <span class="lex-caption">Sixteenth · ¼ beat · sixteenth rest</span>
      </article>

      <article class="lex-card">
        <div class="lex-stage">
          {@render staffBackdrop()}
          <svg class="lex-glyph" viewBox="0 0 190 110" aria-hidden="true">
            {@render dottedGlyph()}
          </svg>
        </div>
        <span class="lex-caption">Dotted note · +50% duration</span>
      </article>

      <article class="lex-card">
        <div class="lex-stage">
          {@render staffBackdrop()}
          <svg class="lex-glyph" viewBox="0 0 190 110" aria-hidden="true">
            {@render tripletGlyph()}
          </svg>
        </div>
        <span class="lex-caption">Triplet · 3 eighths in the time of 2</span>
      </article>
    </div>
  </section>

  <section class="lex-group" aria-labelledby="lex-b-title">
    <header class="lex-group-head">
      <span class="lex-kicker">Group B</span>
      <h4 class="lex-group-title" id="lex-b-title">Rhythm &amp; slash heads</h4>
      <p class="lex-group-copy">
        Strumming heads on a single-line rhythm staff, with articulation kept
        clear of the notehead.
      </p>
    </header>

    <div class="lex-grid lex-grid-three">
      <article class="lex-card">
        <div class="lex-stage">
          {@render rhythmBackdrop()}
          <svg class="lex-glyph" viewBox="0 0 190 110" aria-hidden="true">
            {@render slashGlyph(95)}
          </svg>
        </div>
        <span class="lex-caption">Standard slash · down or up strum</span>
      </article>

      <article class="lex-card">
        <div class="lex-stage">
          {@render rhythmBackdrop()}
          <svg class="lex-glyph" viewBox="0 0 190 110" aria-hidden="true">
            {@render slashGlyph(95, true)}
            <text class="ghost-paren" x="71" y="67" text-anchor="middle">(</text>
            <text class="ghost-paren" x="119" y="67" text-anchor="middle">)</text>
          </svg>
        </div>
        <span class="lex-caption">Ghost air · muted attack in ( )</span>
      </article>

      <article class="lex-card">
        <div class="lex-stage">
          {@render rhythmBackdrop()}
          <svg class="lex-glyph" viewBox="0 0 190 110" aria-hidden="true">
            <line class="chuck-stem" x1="101" y1="60" x2="101" y2="30" />
            <line class="chuck-head" x1="90" y1="55" x2="100" y2="65" />
            <line class="chuck-head" x1="100" y1="55" x2="90" y2="65" />
          </svg>
        </div>
        <span class="lex-caption">Muted chuck · percussive mute X</span>
      </article>

      <article class="lex-card">
        <div class="lex-stage">
          {@render rhythmBackdrop()}
          <svg class="lex-glyph" viewBox="0 0 190 110" aria-hidden="true">
            {@render tieGlyph()}
          </svg>
        </div>
        <span class="lex-caption">Tie · hold the strum across a barline</span>
      </article>

      <article class="lex-card">
        <div class="lex-stage">
          {@render rhythmBackdrop()}
          <svg class="lex-glyph" viewBox="0 0 190 110" aria-hidden="true">
            {@render slashGlyph(95)}
            <text class="accent-glyph" x="95" y="22" text-anchor="middle">></text>
          </svg>
        </div>
        <span class="lex-caption">Accent · attacked harder, clear of head</span>
      </article>

      <article class="lex-card">
        <div class="lex-stage">
          {@render rhythmBackdrop()}
          <svg class="lex-glyph" viewBox="0 0 190 110" aria-hidden="true">
            {@render slashGlyph(95)}
            <circle class="staccato-dot" cx="95" cy="76" r="2.6" />
          </svg>
        </div>
        <span class="lex-caption">Staccato · short and detached</span>
      </article>
    </div>
  </section>

  <section class="lex-group" aria-labelledby="lex-c-title">
    <header class="lex-group-head">
      <span class="lex-kicker">Group C</span>
      <h4 class="lex-group-title" id="lex-c-title">
        Staff, clefs, meters &amp; barlines
      </h4>
      <p class="lex-group-copy">
        The structural vocabulary that frames every phrase.
      </p>
    </header>

    <div class="lex-row">
      <span class="lex-row-label">Clefs</span>
      <div class="lex-grid">
        <article class="lex-card">
          <div class="lex-stage">
            {@render staffBackdrop()}
            <svg class="lex-glyph" viewBox="0 0 190 110" aria-hidden="true">
              <text class="clef-glyph" x="95" y="86" text-anchor="middle">
                𝄞
              </text>
            </svg>
          </div>
          <span class="lex-caption">Treble clef · pitches above middle C</span>
        </article>

        <article class="lex-card">
          <div class="lex-stage">
            <svg class="lex-glyph" viewBox="0 0 190 110" aria-hidden="true">
              {@render tabClefGlyph()}
            </svg>
          </div>
          <span class="lex-caption">TAB clef · six-string grid</span>
        </article>
      </div>
    </div>

    <div class="lex-row">
      <span class="lex-row-label">Time signatures</span>
      <div class="lex-grid">
        {#each TIME_SIGNATURES as signature (signature.id)}
          <article class="lex-card">
            <div class="lex-stage">
              {@render staffBackdrop()}
              <svg class="lex-glyph" viewBox="0 0 190 110" aria-hidden="true">
                <text class="meter-digit" x="95" y="52" text-anchor="middle">
                  {signature.top}
                </text>
                <text class="meter-digit" x="95" y="75" text-anchor="middle">
                  {signature.bottom}
                </text>
              </svg>
            </div>
            <span class="lex-caption">
              {signature.label} · {signature.hint}
            </span>
          </article>
        {/each}
      </div>
    </div>

    <div class="lex-row">
      <span class="lex-row-label">Accidentals</span>
      <div class="lex-grid">
        {#each ACCIDENTALS as accidental (accidental.id)}
          <article class="lex-card">
            <div class="lex-stage">
              {@render staffBackdrop()}
              <svg class="lex-glyph" viewBox="0 0 190 110" aria-hidden="true">
                <text
                  class="accidental-glyph"
                  x="95"
                  y="70"
                  text-anchor="middle"
                >
                  {accidental.glyph}
                </text>
              </svg>
            </div>
            <span class="lex-caption">
              {accidental.label} · {accidental.hint}
            </span>
          </article>
        {/each}
      </div>
    </div>

    <div class="lex-row">
      <span class="lex-row-label">Barlines</span>
      <div class="lex-grid">
        {#each BARLINES as barline (barline.id)}
          <article class="lex-card">
            <div class="lex-stage">
              {@render staffBackdrop()}
              <svg class="lex-glyph" viewBox="0 0 190 110" aria-hidden="true">
                {#if barline.id === "single"}
                  <line class="barline-mark" x1="95" y1="30" x2="95" y2="80" />
                {:else if barline.id === "double"}
                  <line class="barline-mark" x1="90" y1="30" x2="90" y2="80" />
                  <line class="barline-mark" x1="100" y1="30" x2="100" y2="80" />
                {:else if barline.id === "final"}
                  <line class="barline-mark" x1="88" y1="30" x2="88" y2="80" />
                  <rect class="barline-thick" x="96" y="30" width="4" height="50" />
                {:else if barline.id === "repeat-start"}
                  <rect class="barline-thick" x="86" y="30" width="4" height="50" />
                  <line class="barline-mark" x1="94" y1="30" x2="94" y2="80" />
                  <circle class="barline-dot" cx="102" cy="46" r="2.2" />
                  <circle class="barline-dot" cx="102" cy="64" r="2.2" />
                {:else}
                  <circle class="barline-dot" cx="88" cy="46" r="2.2" />
                  <circle class="barline-dot" cx="88" cy="64" r="2.2" />
                  <line class="barline-mark" x1="96" y1="30" x2="96" y2="80" />
                  <rect class="barline-thick" x="102" y="30" width="4" height="50" />
                {/if}
              </svg>
            </div>
            <span class="lex-caption">{barline.label} · {barline.hint}</span>
          </article>
        {/each}
      </div>
    </div>
  </section>

  <section class="lex-group" aria-labelledby="lex-d-title">
    <header class="lex-group-head">
      <span class="lex-kicker">Group D</span>
      <h4 class="lex-group-title" id="lex-d-title">
        Chart navigation &amp; dynamics
      </h4>
      <p class="lex-group-copy">
        Repeat endings, jump marks and the dynamic marks that shape a chart.
      </p>
    </header>

    <div class="lex-row">
      <span class="lex-row-label">Repeat endings</span>
      <div class="lex-grid">
        {#each ENDINGS as ending (ending.id)}
          <article class="lex-card">
            <div class="lex-stage">
              {@render rhythmBackdrop()}
              <svg class="lex-glyph" viewBox="0 0 190 110" aria-hidden="true">
                <path class="ending-bracket" d="M 32 32 L 32 22 L 158 22 L 158 32" />
                <text class="ending-label" x="40" y="29">{ending.label}</text>
                <line class="barline-mark" x1="128" y1="42" x2="128" y2="78" />
              </svg>
            </div>
            <span class="lex-caption">{ending.caption}</span>
          </article>
        {/each}
      </div>
    </div>

    <div class="lex-row">
      <span class="lex-row-label">Structure jumps</span>
      <div class="lex-grid">
        {#each JUMPS as jump (jump.id)}
          <article class="lex-card">
            <div class="lex-stage">
              <svg class="lex-glyph" viewBox="0 0 190 110" aria-hidden="true">
                <text
                  class="jump-glyph"
                  class:long={jump.glyph.length > 3}
                  x="95"
                  y="66"
                  text-anchor="middle"
                >
                  {jump.glyph}
                </text>
              </svg>
            </div>
            <span class="lex-caption">{jump.label} · {jump.hint}</span>
          </article>
        {/each}
      </div>
    </div>

    <div class="lex-row">
      <span class="lex-row-label">Dynamics</span>
      <div class="lex-grid">
        {#each DYNAMICS as dynamic (dynamic.id)}
          <article class="lex-card">
            <div class="lex-stage">
              <svg class="lex-glyph" viewBox="0 0 190 110" aria-hidden="true">
                <text
                  class="dynamic-glyph"
                  x="95"
                  y="82"
                  text-anchor="middle"
                >
                  {dynamic.glyph}
                </text>
              </svg>
            </div>
            <span class="lex-caption">
              {dynamic.label} · {dynamic.glyph} · {dynamic.hint}
            </span>
          </article>
        {/each}

        <article class="lex-card">
          <div class="lex-stage">
            <svg class="lex-glyph" viewBox="0 0 190 110" aria-hidden="true">
              <text class="cresc-label" x="22" y="64">cresc.</text>
              <path class="hairpin" d="M 72 48 L 172 38" />
              <path class="hairpin" d="M 72 64 L 172 74" />
            </svg>
          </div>
          <span class="lex-caption">Crescendo · grow louder</span>
        </article>
      </div>
    </div>
  </section>
</div>

<style>
  .lexicon {
    --lex-accent: var(--color-primary);
    --lex-ink: var(--text-primary);
    --lex-line: var(--text-muted);
    display: grid;
    gap: 14px;
    min-width: 0;
  }

  .lex-group {
    display: grid;
    gap: 10px;
    min-width: 0;
    padding: 14px;
    border: 1px solid var(--border-subtle);
    border-radius: 14px;
    background: var(--bg-canvas);
  }

  .lex-group-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 6px 10px;
  }

  .lex-kicker {
    padding: 3px 7px;
    border: 1px solid var(--border-subtle);
    border-radius: 999px;
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 8px;
    font-weight: 700;
    letter-spacing: 0.12em;
    text-transform: uppercase;
  }

  .lex-group-title {
    margin: 0;
    color: var(--text-primary);
    font-family: var(--font-display);
    font-size: 15px;
    letter-spacing: 0.01em;
  }

  .lex-group-copy {
    flex: 1 1 320px;
    margin: 0;
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 9px;
    letter-spacing: 0.02em;
  }

  .lex-row {
    display: grid;
    gap: 6px;
  }

  .lex-row-label {
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 8px;
    font-weight: 700;
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }

  .lex-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px;
  }

  .lex-grid-three {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .lex-card {
    display: grid;
    gap: 8px;
    min-width: 0;
    padding: 10px 10px 11px;
    border: 1px solid var(--border-subtle);
    border-radius: 10px;
    background: var(--bg-surface);
  }

  .lex-stage {
    position: relative;
    height: 110px;
    overflow: hidden;
  }

  .lex-backdrop {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 110px;
  }

  .lex-glyph {
    position: absolute;
    top: 0;
    left: 50%;
    width: 190px;
    height: 110px;
    transform: translateX(-50%);
    overflow: visible;
    color: var(--lex-ink);
  }

  .lex-caption {
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 8px;
    line-height: 1.5;
    letter-spacing: 0.03em;
    text-align: center;
    text-wrap: balance;
  }

  .staff-line {
    stroke: var(--lex-line);
    stroke-width: 1;
    opacity: 0.32;
    vector-effect: non-scaling-stroke;
  }

  .rhythm-line {
    stroke: var(--lex-line);
    stroke-width: 1.2;
    opacity: 0.5;
    vector-effect: non-scaling-stroke;
  }

  .note-head {
    fill: var(--lex-ink);
    stroke: var(--lex-ink);
    stroke-width: 1.4;
  }

  .note-head.hollow {
    fill: var(--bg-surface);
    stroke: var(--lex-ink);
    stroke-width: 2;
  }

  .note-stem,
  .slash-stem,
  .chuck-stem {
    stroke: var(--lex-ink);
    stroke-width: 2;
    stroke-linecap: round;
  }

  .note-flag {
    fill: none;
    stroke: var(--lex-ink);
    stroke-width: 2;
    stroke-linecap: round;
  }

  .beam-line {
    stroke: var(--lex-ink);
    stroke-width: 2.6;
    stroke-linecap: butt;
  }

  .rest-fill,
  .rest-dot {
    fill: var(--lex-ink);
  }

  .rest-line {
    fill: none;
    stroke: var(--lex-ink);
    stroke-width: 2.8;
    stroke-linecap: round;
  }

  .augmentation-dot,
  .staccato-dot {
    fill: var(--lex-accent);
  }

  .triplet-bracket {
    fill: none;
    stroke: var(--lex-accent);
    stroke-width: 1.6;
    stroke-linecap: round;
  }

  .triplet-number {
    fill: var(--lex-accent);
    font-family: var(--font-mono);
    font-size: 10px;
    font-weight: 700;
  }

  .slash-head {
    fill: none;
    stroke: var(--lex-ink);
    stroke-width: 6;
    stroke-linecap: round;
  }

  .slash-head.ghost {
    stroke: var(--text-muted);
    opacity: 0.7;
  }

  .slash-stem.ghost {
    stroke: var(--text-muted);
    opacity: 0.7;
  }

  .ghost-paren {
    fill: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 18px;
    font-weight: 400;
  }

  .chuck-head {
    stroke: var(--lex-ink);
    stroke-width: 2.6;
    stroke-linecap: round;
  }

  .chuck-stem {
    stroke: var(--lex-ink);
  }

  .tie-barline {
    stroke: var(--lex-line);
    stroke-width: 1.2;
    opacity: 0.7;
  }

  .tie-curve {
    fill: none;
    stroke: var(--lex-accent);
    stroke-width: 2.2;
    stroke-linecap: round;
  }

  .accent-glyph {
    fill: var(--lex-accent);
    font-family: var(--font-mono);
    font-size: 18px;
    font-weight: 700;
  }

  .clef-glyph {
    fill: var(--lex-ink);
    font-family: "Segoe UI Symbol", "Noto Music", var(--font-display);
    font-size: 56px;
    font-weight: 400;
  }

  .tab-string-line {
    stroke: var(--lex-line);
    stroke-width: 1;
    opacity: 0.5;
  }

  .tab-clef-glyph {
    fill: var(--lex-ink);
    font-family: var(--font-mono);
    font-size: 12px;
    font-weight: 700;
  }

  .tab-clef-rule {
    stroke: var(--lex-ink);
    stroke-width: 1.6;
  }

  .meter-digit {
    fill: var(--lex-ink);
    font-family: var(--font-display);
    font-size: 22px;
    font-weight: 700;
  }

  .accidental-glyph {
    fill: var(--lex-ink);
    font-family: "Segoe UI Symbol", "Noto Music", var(--font-display);
    font-size: 42px;
    font-weight: 400;
  }

  .barline-mark {
    stroke: var(--lex-ink);
    stroke-width: 1.6;
  }

  .barline-thick {
    fill: var(--lex-ink);
  }

  .barline-dot {
    fill: var(--lex-ink);
  }

  .ending-bracket {
    fill: none;
    stroke: var(--lex-accent);
    stroke-width: 1.6;
    stroke-linecap: round;
  }

  .ending-label {
    fill: var(--lex-accent);
    font-family: var(--font-mono);
    font-size: 11px;
    font-weight: 700;
  }

  .jump-glyph {
    fill: var(--lex-ink);
    font-family: "Segoe UI Symbol", "Noto Music", var(--font-display);
    font-size: 42px;
    font-weight: 400;
  }

  .jump-glyph.long {
    font-family: var(--font-mono);
    font-size: 16px;
    font-weight: 700;
  }

  .dynamic-glyph {
    fill: var(--lex-ink);
    font-family: var(--font-display);
    font-size: 46px;
    font-style: italic;
    font-weight: 600;
  }

  .cresc-label {
    fill: var(--lex-ink);
    font-family: var(--font-display);
    font-size: 15px;
    font-style: italic;
    font-weight: 600;
  }

  .hairpin {
    fill: none;
    stroke: var(--lex-ink);
    stroke-width: 1.6;
    stroke-linecap: round;
  }

  @media (max-width: 900px) {
    .lex-grid,
    .lex-grid-three {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  @media (max-width: 560px) {
    .lex-grid,
    .lex-grid-three {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>

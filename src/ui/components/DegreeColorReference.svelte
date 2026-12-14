<script lang="ts">
interface ReferenceItem {
  degree: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  solfege: string;
  flat?: boolean;
}

interface ReferenceRow {
  label: string;
  items: readonly ReferenceItem[];
}

const ROWS: readonly ReferenceRow[] = [
  {
    label: "Major diatonic",
    items: [
      { degree: 1, solfege: "Do" },
      { degree: 2, solfege: "Re" },
      { degree: 3, solfege: "Mi" },
      { degree: 4, solfege: "Fa" },
      { degree: 5, solfege: "So" },
      { degree: 6, solfege: "La" },
      { degree: 7, solfege: "Ti" },
    ],
  },
  {
    label: "Natural minor",
    items: [
      { degree: 1, solfege: "Do" },
      { degree: 2, solfege: "Re" },
      { degree: 3, solfege: "Mi", flat: true },
      { degree: 4, solfege: "Fa" },
      { degree: 5, solfege: "So" },
      { degree: 6, solfege: "La", flat: true },
      { degree: 7, solfege: "Ti", flat: true },
    ],
  },
  {
    label: "Triads · primary colors",
    items: [
      { degree: 1, solfege: "root" },
      { degree: 3, solfege: "third" },
      { degree: 5, solfege: "fifth" },
    ],
  },
];

function degreeLabel(item: ReferenceItem): string {
  return `${item.flat ? "flat " : ""}${item.degree} ${item.solfege}`;
}
</script>

<div class="degree-reference" role="group" aria-label="Scale degree color reference">
  {#each ROWS as row (row.label)}
    <div class="ref-row">
      <span class="ref-label">{row.label}</span>
      <ol class="ref-list">
        {#each row.items as item (`${row.label}-${item.degree}-${item.solfege}`)}
          <li class="ref-item">
            <span
              class="swatch degree-{item.degree}"
              aria-label={degreeLabel(item)}
            >
              {item.degree}
              {#if item.flat}
                <span class="flat" aria-hidden="true">b</span>
              {/if}
            </span>
            <span class="ref-name" aria-hidden="true">{item.solfege}</span>
          </li>
        {/each}
      </ol>
    </div>
  {/each}
</div>

<style>
  .degree-reference {
    display: grid;
    gap: 12px;
    padding: 14px 16px;
    border: 1px solid var(--border-subtle);
    border-radius: 12px;
    background: var(--bg-surface);
  }

  .ref-row {
    display: grid;
    grid-template-columns: 150px minmax(0, 1fr);
    align-items: center;
    gap: 12px;
  }

  .ref-label {
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 9px;
    letter-spacing: 0.12em;
    text-transform: uppercase;
  }

  .ref-list {
    display: flex;
    flex-wrap: wrap;
    gap: 14px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .ref-item {
    display: grid;
    justify-items: center;
    gap: 5px;
  }

  .swatch {
    --swatch-tone: var(--color-neutral);
    position: relative;
    display: grid;
    place-items: center;
    width: 38px;
    height: 38px;
    border: 2px solid var(--bg-canvas);
    border-radius: 6px;
    background: var(--swatch-tone);
    color: var(--bg-canvas);
    font-family: var(--font-mono);
    font-size: 13px;
    font-weight: 700;
    line-height: 1;
  }

  .flat {
    position: absolute;
    top: -6px;
    right: -6px;
    display: grid;
    place-items: center;
    width: 15px;
    height: 15px;
    border-radius: 50%;
    background: var(--bg-canvas);
    color: var(--text-primary);
    font-size: 9px;
    font-weight: 700;
  }

  .ref-name {
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 9px;
  }

  .degree-1 {
    --swatch-tone: var(--fret-degree-1);
  }

  .degree-2 {
    --swatch-tone: var(--fret-degree-2);
  }

  .degree-3 {
    --swatch-tone: var(--fret-degree-3);
  }

  .degree-4 {
    --swatch-tone: var(--fret-degree-4);
  }

  .degree-5 {
    --swatch-tone: var(--fret-degree-5);
  }

  .degree-6 {
    --swatch-tone: var(--fret-degree-6);
  }

  .degree-7 {
    --swatch-tone: var(--fret-degree-7);
  }

  @media (max-width: 640px) {
    .ref-row {
      grid-template-columns: minmax(0, 1fr);
      gap: 8px;
    }
  }
</style>

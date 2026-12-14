<script lang="ts">
import type { Snippet } from "svelte";
import SearchInput from "./SearchInput.svelte";
import type { KpiItem } from "./types";

interface Props {
  title: string;
  subtitle?: string;
  kicker?: string;
  kickerMeta?: string;
  searchValue?: string;
  searchPlaceholder?: string;
  searchLabel?: string;
  showSearch?: boolean;
  kpis?: readonly KpiItem[];
  actions?: Snippet;
}

let {
  title,
  subtitle,
  kicker,
  kickerMeta,
  searchValue = $bindable(""),
  searchPlaceholder,
  searchLabel,
  showSearch = false,
  kpis = [],
  actions,
}: Props = $props();
</script>

<header class="page-header">
  <div class="heading">
    {#if kicker}
      <div class="kicker-row">
        <span class="kicker">{kicker}</span>
        {#if kickerMeta}<span class="kicker-meta">{kickerMeta}</span>{/if}
      </div>
    {/if}
    <h1>{title}</h1>
    {#if subtitle}<p class="subtitle">{subtitle}</p>{/if}
  </div>

  <div class="tools">
    {#if showSearch}
      <div class="search">
        <SearchInput
          bind:value={searchValue}
          placeholder={searchPlaceholder ?? ""}
          label={searchLabel ?? title}
        />
      </div>
    {/if}

    {#if kpis.length > 0}
      <div class="kpis">
        {#each kpis as kpi (kpi.label)}
          <div class="kpi {kpi.tone ?? 'primary'}">
            <span class="kpi-value">{kpi.value}</span>
            <span class="kpi-label">{kpi.label}</span>
          </div>
        {/each}
      </div>
    {/if}

    {#if actions}
      <div class="actions">{@render actions()}</div>
    {/if}
  </div>
</header>

<style>
  .page-header {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 18px 24px;
    padding: 6px 2px 2px;
  }

  .heading {
    min-width: min(100%, 320px);
  }

  .kicker-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    margin-bottom: 8px;
  }

  .kicker,
  .kicker-meta {
    font-family: var(--font-mono);
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }

  .kicker {
    padding: 4px 8px;
    border: 1px solid
      color-mix(in srgb, var(--color-primary) 55%, transparent);
    border-radius: 5px;
    background: color-mix(in srgb, var(--color-primary) 12%, transparent);
    color: var(--color-primary);
  }

  .kicker-meta {
    color: var(--text-muted);
  }

  h1 {
    margin: 0;
    font-family: var(--font-display);
    font-size: clamp(28px, 4vw, 40px);
    font-weight: 700;
    letter-spacing: -0.025em;
    line-height: 1.05;
  }

  .subtitle {
    margin: 8px 0 0;
    max-width: 62ch;
    color: var(--text-muted);
    font-size: 14px;
    line-height: 1.5;
  }

  .tools {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
    margin-left: auto;
  }

  .search {
    width: clamp(220px, 28vw, 340px);
  }

  .kpis {
    display: flex;
    align-items: center;
    gap: 18px;
  }

  .kpi {
    display: grid;
    gap: 1px;
  }

  .kpi-value {
    color: var(--color-primary);
    font-family: var(--font-mono);
    font-size: 22px;
    font-weight: 600;
    line-height: 1;
  }

  .kpi.secondary .kpi-value {
    color: var(--color-secondary);
  }

  .kpi.tertiary .kpi-value {
    color: var(--color-tertiary);
  }

  .kpi-label {
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 9px;
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }

  .actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  @media (max-width: 720px) {
    .tools {
      width: 100%;
      margin-left: 0;
    }

    .search {
      width: 100%;
    }
  }
</style>

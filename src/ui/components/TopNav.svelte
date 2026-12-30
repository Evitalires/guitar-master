<script lang="ts">
import type { NavItem } from "./types";

interface Props {
  brandName: string;
  items: readonly NavItem[];
  activeId: string;
  streak: string;
  tunerLabel: string;
  profileLabel: string;
  streakLabel?: string;
  navLabel?: string;
  pinned?: boolean;
  compact?: boolean;
  navModeLabel?: string;
  onNavigate?: (id: string) => void;
  onToggleNavMode?: () => void;
  onTuner?: () => void;
  onProfile?: () => void;
}

let {
  brandName,
  items,
  activeId,
  streak,
  tunerLabel,
  profileLabel,
  streakLabel,
  navLabel = "Primary navigation",
  pinned = true,
  compact = false,
  navModeLabel,
  onNavigate,
  onToggleNavMode,
  onTuner,
  onProfile,
}: Props = $props();
</script>

<header class="top-nav" class:pinned class:compact>
  <a class="brand" href="#top" aria-label={brandName}>
    <span class="brand-mark" aria-hidden="true">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.9"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M9 18V5l10-2v13" />
        <circle cx="6" cy="18" r="3" />
        <circle cx="16" cy="16" r="3" />
      </svg>
    </span>
    <span class="brand-name">{brandName}</span>
  </a>

  <nav class="section-tabs" aria-label={navLabel}>
    {#each items as item (item.id)}
      <button
        type="button"
        class="tab"
        class:active={item.id === activeId}
        aria-current={item.id === activeId ? "page" : undefined}
        onclick={() => onNavigate?.(item.id)}
      >
        <span>{item.label}</span>
        <svg
          class="tab-wave"
          viewBox="0 0 64 14"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M2 6 C12 -2 22 -2 32 6 S52 14 62 6"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
          />
        </svg>
      </button>
    {/each}
  </nav>

  <div class="nav-actions">
    {#if navModeLabel && onToggleNavMode}
      <button type="button" class="nav-mode-btn" onclick={onToggleNavMode}>
        {navModeLabel}
      </button>
    {/if}
    <span class="streak" aria-label={streakLabel ?? streak}>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path
          d="M12 3c1.8 3.2 4.6 4.6 4.6 8.2a4.6 4.6 0 0 1-9.2 0c0-1.4.5-2.4 1.3-3.4.2 1 .8 1.8 1.6 2.1C10 7.3 10.8 4.8 12 3z"
        />
      </svg>
      <span>{streak}</span>
    </span>

    <button type="button" class="nav-button" onclick={onTuner}>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M4 14v-4m4 7V7m4 10V7m4 7v-4m4 3V9" />
      </svg>
      <span>{tunerLabel}</span>
    </button>

    <button
      type="button"
      class="nav-button profile"
      aria-label={profileLabel}
      title={profileLabel}
      onclick={onProfile}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="8" r="3.4" />
        <path d="M4.8 20a7.2 7.2 0 0 1 14.4 0" />
      </svg>
      <span class="profile-text">{profileLabel}</span>
    </button>
  </div>
</header>

<style>
  .top-nav {
    position: relative;
    z-index: 20;
    display: flex;
    align-items: center;
    gap: 18px;
    min-height: 64px;
    padding: 10px 18px;
    border-bottom: 1px solid var(--border-subtle);
    background: color-mix(in srgb, var(--bg-canvas) 94%, transparent);
    backdrop-filter: blur(16px);
  }

  .top-nav.pinned {
    position: sticky;
    top: 0;
  }

  .brand {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    color: var(--text-primary);
    text-decoration: none;
    white-space: nowrap;
  }

  .brand-mark {
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    border-radius: 10px;
    background: var(--color-primary);
    color: var(--bg-canvas);
  }

  .brand-mark svg {
    width: 21px;
    height: 21px;
  }

  .brand-name {
    font-family: var(--font-display);
    font-size: 17px;
    font-weight: 700;
    letter-spacing: -0.01em;
  }

  .section-tabs {
    display: flex;
    flex: 1;
    align-items: center;
    gap: 4px;
    min-width: 0;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .section-tabs::-webkit-scrollbar {
    display: none;
  }

  .tab {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    padding: 8px 12px 10px;
    border: 0;
    background: transparent;
    color: var(--text-muted);
    font-family: var(--font-body);
    font-size: 13px;
    font-weight: 500;
    white-space: nowrap;
    cursor: pointer;
    transition: color 140ms ease;
  }

  .tab:hover {
    color: var(--text-primary);
  }

  .tab:focus-visible {
    outline: 2px solid var(--color-primary);
    outline-offset: 2px;
    border-radius: var(--radius-sm);
  }

  .tab.active {
    color: var(--color-primary);
    font-weight: 600;
  }

  .tab-wave {
    position: absolute;
    right: 6px;
    bottom: 0;
    left: 6px;
    width: calc(100% - 12px);
    height: 9px;
    opacity: 0;
    pointer-events: none;
    transition: opacity 140ms ease;
  }

  .tab.active .tab-wave {
    opacity: 1;
  }

  .nav-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-left: auto;
  }

  .streak {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    min-height: 34px;
    padding: 0 8px;
    background: transparent;
    color: var(--color-primary);
    font-family: var(--font-mono);
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
  }

  .streak svg {
    width: 15px;
    height: 15px;
  }

  .nav-button {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    min-height: 34px;
    padding: 0 10px;
    border: 0;
    border-radius: var(--radius-sm);
    background: transparent;
    color: var(--text-muted);
    font-family: var(--font-body);
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
    transition:
      background-color 140ms ease,
      color 140ms ease;
  }

  .nav-button:hover {
    background: var(--bg-interactive);
    color: var(--text-primary);
  }

  .nav-button:focus-visible {
    outline: 2px solid var(--color-primary);
    outline-offset: 2px;
  }

  .nav-button svg {
    width: 16px;
    height: 16px;
    color: var(--color-secondary);
  }

  .nav-button.profile svg {
    color: var(--text-muted);
  }

  @media (max-width: 1080px) {
    .brand-name,
    .nav-button span {
      display: none;
    }
  }

  @media (max-width: 700px) {
    .top-nav {
      flex-wrap: wrap;
      gap: 10px;
      padding: 8px 10px;
    }

    .section-tabs {
      order: 3;
      flex-basis: 100%;
    }
  }

  .top-nav.compact {
    min-height: 36px;
    padding: 4px 12px;
  }

  .top-nav.compact .brand-name,
  .top-nav.compact .streak {
    display: none;
  }

  .nav-mode-btn {
    padding: 4px 9px;
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-full);
    background: var(--bg-surface);
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: var(--text-caption);
    cursor: pointer;
  }

  .nav-mode-btn:hover {
    border-color: var(--color-primary);
    color: var(--color-primary);
  }
</style>

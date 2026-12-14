---
name: ui-design-system
description: >-
  Use when creating or modifying Svelte 5 components, CSS tokens, or the styleguide
  in src/ui/. Replaces full-directory reading with targeted token/contract checks
  and enforces the primitive-first styleguide approval flow.
---

# UI & Design System Workflow

Follow this targeted procedure instead of reading every component file in `src/ui/components/`:

## 1. Targeted Context Load (Minimum Reads)
1. Read `src/ui/styles/theme.css` for available `--token` custom properties.
2. Read `src/ui/components/types.ts` and list filenames in `src/ui/components/` to locate existing primitives.
3. Read **only** the specific component(s) you will compose or edit, plus the relevant section of `src/ui/StyleguideView.svelte`.

## 2. Implementation Rules
- Use Svelte 5 Runes (`$state`, `$derived`, `$props`, `$effect`); never Svelte 4 syntax (`export let`, `$:`).
- Keep `<script lang="ts">` body at **column 0** (no leading 2-space indent) so Biome passes without formatting drift.
- Never write raw hex literals (`#RGB`, `#RRGGBB`, `#RRGGBBAA`) in `.svelte` files; consume `var(--token)`.
- Scope any `html`/`body` CSS rules with `:has(.practice-app)` so `/uistyleguide` and `?ui=preview` remain scrollable.

## 3. Styleguide Sync & Verification
1. Any new primitive, prop, variant, or tone in `src/ui/components/` must be demonstrated in `src/ui/StyleguideView.svelte` in the same task and visually approved before wiring into `src/App.svelte`.
2. Run:
   - `bun test tests/ui-components.test.ts tests/palette.test.ts`
   - `bun run check`

<script lang="ts">
import type { Articulation } from "../../engine/types";
import TechniquePill from "./TechniquePill.svelte";
import type { TechniqueState } from "./technique-pill";
import type { TechniqueNote } from "./types";

let {
  articulation,
  from,
  to,
  state,
}: {
  articulation: Articulation;
  from: TechniqueNote;
  to?: TechniqueNote;
  state?: TechniqueState;
} = $props();
</script>

<div class="transition">
  <span class="string" aria-hidden="true"></span>
  <TechniquePill positions={to ? [from, to] : [from]} marks={[articulation]} {state} />
</div>

<style>
  .transition {
    position: relative;
    display: grid;
    min-height: 96px;
    place-items: center;
  }

  .string {
    position: absolute;
    right: 0;
    left: 0;
    top: 50%;
    height: 2px;
    border-radius: var(--radius-full);
    background: var(--highway-fret-wire);
  }
</style>

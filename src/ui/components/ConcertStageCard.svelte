<script lang="ts">
import CurriculumCard from "./CurriculumCard.svelte";
import type { MetricTone } from "./metric-bar";
import type { CurriculumActionIcon, StatusKind } from "./types";

interface Props {
  stage: number;
  status: StatusKind;
  statusLabel: string;
  title: string;
  description: string;
  actionLabel: string;
  progress: number;
  durationLabel?: string;
  progressLabel?: string;
  tone?: MetricTone;
  actionIcon?: CurriculumActionIcon;
  locked?: boolean;
  onAction?: () => void;
}

let {
  stage,
  status,
  statusLabel,
  title,
  description,
  actionLabel,
  progress,
  durationLabel,
  progressLabel,
  tone = "primary",
  actionIcon = "continue",
  locked = false,
  onAction,
}: Props = $props();

const stageLabel = $derived(`Stage ${String(stage).padStart(2, "0")}`);
</script>

<article class="stage-card" aria-label={`${stageLabel} · ${title}`}>
  <div class="stage-head">
    <span class="stage-index">{stageLabel}</span>
    <span class="stage-rule" aria-hidden="true"></span>
  </div>
  <CurriculumCard
    {status}
    {statusLabel}
    {title}
    {description}
    {actionLabel}
    {progress}
    {durationLabel}
    {progressLabel}
    {tone}
    {actionIcon}
    {locked}
    {onAction}
  />
</article>

<style>
  .stage-card {
    display: grid;
    gap: 8px;
    min-width: 0;
  }

  .stage-head {
    display: flex;
    align-items: center;
    gap: 10px;
    padding-left: 2px;
  }

  .stage-index {
    color: var(--color-primary);
    font-family: var(--font-mono);
    font-size: 9px;
    font-weight: 700;
    letter-spacing: 0.16em;
    text-transform: uppercase;
  }

  .stage-rule {
    flex: 1;
    height: 1px;
    background: linear-gradient(
      to right,
      color-mix(in srgb, var(--color-primary) 55%, transparent),
      transparent
    );
  }
</style>

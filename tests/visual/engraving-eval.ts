/**
 * Isolated evaluation page for ADR-011 engraving investigation and B2 candidate.
 *
 * Query parameters:
 *   proto=A|B|C|Astage|B2
 *   fixture=figures|phrase|voices|em|collision|unsupported
 *   view=sheet|stage (B2; stage renders the clocked compact Mock Loop composition)
 *   variant=240|120 (Astage and B2 stage height allocation)
 *   policy=full|compact|minimal (B2 optional starting annotation policy)
 *   staff=10|6 (optional fixed staff space; stage otherwise optimizes 6–10)
 *   assist=chords,counts,strums,lyrics (required aids in stage)
 *   pitch=guitar|concert (B2 staff pitch preference)
 *   autoplay=1 (B2 stage starts the shared PlaybackClock)
 *
 * Evaluation-only. Do not link from the production Styleguide until approved.
 */
import { mount } from "svelte";
import {
  type AnnotationPolicyId,
  type AssistanceLayer,
  buildEngraving,
  composeEngraving,
} from "../../src/engraving/engraver";
import {
  type EngravingPlaybackHandle,
  type PlaybackFrame,
  bindEngravingPlayback,
} from "../../src/engraving/playback";
import {
  renderEngravingHeader,
  renderEngravingSvg,
} from "../../src/engraving/svg";
import {
  EVALUATION_PROJECTION,
  MOCK_LOOP_PROJECTION,
  playheadX,
} from "../../src/engraving/temporal";
import { createBrowserTextMeasurer } from "../../src/engraving/text-metrics";
import { previewLaps } from "../../src/renderer/highway-projection";
import { EM_STUDY, VOICE_STUDY } from "../../src/renderer/highway-songs";
import { PlaybackClock } from "../../src/renderer/playback-clock";
import { loopSection } from "../../src/renderer/player-lab";
import {
  type RhythmChart,
  type RhythmChartEvent,
  songRhythmChart,
} from "../../src/renderer/rhythm-chart";
import RhythmNotationView from "../../src/ui/components/RhythmNotationView.svelte";
import type { StaffPitch } from "../../src/ui/components/staff";
import { FIGURES, PHRASE } from "../../src/ui/styleguide-writing";
import "./engraving-eval.css";
import "../../src/ui/styles/theme.css";
import { renderBravuraPrototype } from "./engraving-b";
import { renderVexPrototype } from "./engraving-c";

type FixtureId =
  | "figures"
  | "phrase"
  | "voices"
  | "em"
  | "collision"
  | "unsupported"
  | "unsupported-tuplet";
type ProtoId = "A" | "B" | "C" | "Astage" | "B2";

const query = new URLSearchParams(location.search);
const fixtureId = (query.get("fixture") ?? "figures") as FixtureId;
const protoId = (query.get("proto") ?? "A") as ProtoId;
const variant = query.get("variant") ?? "240";
const view = query.get("view") ?? "sheet";

function collisionChart(): RhythmChart {
  const extra: RhythmChartEvent[] = [
    {
      id: "collision-low-0",
      beat: 0,
      duration: 1,
      value: 4,
      kind: "note",
      voice: "chord-low",
      attack: true,
      chordId: "collision-chord-0",
      midi: 60,
      step: 28,
      spelling: "C",
      accidental: 0,
      staccato: true,
      accent: true,
      finger: 1,
      string: 2,
      fret: 3,
      syllable: "Hold",
      strum: "down",
    },
    {
      id: "collision-low-1",
      beat: 0.5,
      duration: 0.5,
      value: 8,
      kind: "note",
      voice: "chord-low",
      attack: true,
      midi: 62,
      step: 29,
      spelling: "D",
      accidental: 0,
      staccato: true,
      accent: true,
      syllable: "on",
      strum: "up",
    },
    {
      id: "collision-high-0",
      beat: 0,
      duration: 1,
      value: 4,
      kind: "note",
      voice: "chord-high",
      attack: true,
      chordId: "collision-chord-0",
      midi: 67,
      step: 32,
      spelling: "G",
      accidental: 0,
      accent: true,
      finger: 4,
      string: 5,
      fret: 3,
    },
    {
      id: "collision-mid-0",
      beat: 0.5,
      duration: 0.5,
      value: 8,
      kind: "note",
      voice: "chord-mid",
      attack: true,
      midi: 64,
      step: 30,
      spelling: "E",
      accidental: 0,
      staccato: true,
      accent: true,
      syllable: "through",
      strum: "down",
    },
    {
      id: "collision-pm-0",
      beat: 4,
      duration: 0.5,
      value: 8,
      kind: "note",
      voice: "tech",
      attack: true,
      midi: 52,
      step: 24,
      spelling: "E",
      accidental: 0,
      technique: "PM",
      accent: true,
    },
    {
      id: "collision-pm-1",
      beat: 4.5,
      duration: 0.5,
      value: 8,
      kind: "note",
      voice: "tech",
      attack: true,
      midi: 53,
      step: 25,
      spelling: "F",
      accidental: 0,
      technique: "PM",
      accent: true,
    },
    {
      id: "collision-link-0",
      beat: 5,
      duration: 1,
      value: 4,
      kind: "note",
      voice: "tech",
      attack: true,
      midi: 55,
      step: 26,
      spelling: "G",
      accidental: 0,
      technique: "H",
      gestureFrom: "collision-pm-1",
    },
  ];
  return {
    ...PHRASE,
    title: "Collision stress · dense voices and annotations",
    events: [...PHRASE.events, ...extra],
    chords: [
      ...PHRASE.chords,
      { bar: 0, name: "Cmaj7" },
      { bar: 1, name: "G7" },
    ],
    counts: [
      ...PHRASE.counts,
      { beat: 0.5, text: "&" },
      { beat: 1.5, text: "&" },
    ],
  };
}

function unsupportedChart(): RhythmChart {
  const first = FIGURES.events[0];
  if (!first) throw new Error("FIGURES fixture has no events");
  return {
    ...FIGURES,
    title: "Unsupported duplicate event id",
    events: [first, { ...first, beat: 2 }],
  };
}

const FIXTURES: Record<FixtureId, RhythmChart> = {
  figures: FIGURES,
  phrase: PHRASE,
  voices: songRhythmChart(VOICE_STUDY),
  em: songRhythmChart(loopSection(EM_STUDY, 0, 8)),
  collision: collisionChart(),
  unsupported: unsupportedChart(),
  "unsupported-tuplet": {
    ...FIGURES,
    title: "Unsupported quintuplet (structurally valid events)",
    events: Array.from(
      { length: 5 },
      (_, i): RhythmChartEvent => ({
        id: `quint-${i}`,
        kind: "note",
        voice: "solo",
        beat: i / 5,
        duration: 1 / 5,
        value: 16,
        attack: true,
        step: 28,
        midi: 60,
        spelling: "C",
        tuplet: "quintuplet",
      }),
    ),
  },
};

const PROTO_LABELS: Record<ProtoId, string> = {
  A: "A · existing production SVG",
  B: "B · Bravura/SMuFL outline engraver",
  C: "C · VexFlow 4.2.3 reference",
  Astage: "A-stage · Mock Loop stageOnly/clock",
  B2: "B2 · isolated Bravura/SMuFL engraving candidate",
};

const host =
  document.getElementById("fixture") ??
  (() => {
    throw new Error("Missing #fixture");
  })();

function showError(error: unknown): void {
  const text =
    error instanceof Error
      ? `${error.message}\n${error.stack ?? ""}`
      : String(error);
  const box = document.createElement("pre");
  box.className = "eval-error";
  box.textContent = text;
  host.prepend(box);
  const state =
    (
      window as unknown as {
        __evalState?: Record<string, unknown>;
      }
    ).__evalState ?? {};
  state.error = text;
  (window as unknown as { __evalState?: Record<string, unknown> }).__evalState =
    state;
  document.documentElement.dataset.evalReady = "error";
}

window.addEventListener("error", (event) =>
  showError(event.error ?? event.message),
);
window.addEventListener("unhandledrejection", (event) =>
  showError(event.reason),
);

function loadVexFlow(): Promise<void> {
  if ((window as unknown as { Vex?: unknown }).Vex) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "/tests/visual/engraving-assets/vexflow-bravura.js";
    script.onload = () => resolve();
    script.onerror = () =>
      reject(new Error("Failed to load vendored VexFlow bundle"));
    document.head.appendChild(script);
  });
}

function parsePolicy(value: string | null): AnnotationPolicyId | undefined {
  return value === "full" || value === "compact" || value === "minimal"
    ? value
    : undefined;
}

function parseStaff(value: string | null, fallback: number): number {
  if (value === null) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

interface B2StageState {
  readonly beat: number;
  readonly absoluteBeat: number;
  readonly lap: number;
  readonly traversal: number;
  readonly transform: string;
  readonly playheadX: number;
  readonly activeEventId: string;
  readonly playing: boolean;
  readonly reducedMotion: boolean;
  readonly policy: AnnotationPolicyId;
  readonly staffSpace: number;
  readonly fits: boolean;
  readonly overflowPx: number;
  readonly designWidth: number;
  readonly designHeight: number;
  readonly layoutWidth: number;
  readonly layoutHeight: number;
  readonly renderMs: number;
  readonly svgNodeCount: number;
  readonly laps: number;
}

interface B2StageController {
  play(): void;
  pause(): void;
  seek(beat: number): void;
  setTempo(bpm: number): void;
  setReducedMotion(value: boolean): void;
  state(): B2StageState;
}

function mountB2Stage(
  mountHost: HTMLElement,
  chart: RhythmChart,
  availableHeight: number,
): {
  readonly element: HTMLElement;
  readonly metrics: Record<string, number | string>;
  readonly controller: B2StageController;
} {
  const staffSpace = parseStaff(
    query.get("staff"),
    availableHeight >= 240 ? 10 : 8,
  );
  const requiredAssistance = (query.get("assist") ?? "")
    .split(",")
    .filter((aid): aid is AssistanceLayer =>
      ["chords", "counts", "strums", "lyrics"].includes(aid),
    );
  const pitch: StaffPitch =
    query.get("pitch") === "concert" ? "concert" : "guitar";
  const requestedPolicy = parsePolicy(query.get("policy"));
  const composition = composeEngraving(chart, {
    availableHeight,
    projection: MOCK_LOOP_PROJECTION,
    staffSpace,
    pitch,
    policy: requestedPolicy,
    requiredAssistance,
    measureAnnotationText: createBrowserTextMeasurer(mountHost),
    optimizeStaffSpace: query.get("staff") === null,
  });
  const layout = composition.layout;
  const laps = previewLaps(chart.loopBeats);

  const stage = document.createElement("div");
  stage.className = "b2-stage";
  stage.dataset.variant = String(availableHeight);
  stage.dataset.policy = layout.policy;
  stage.dataset.fits = String(composition.fits);
  stage.style.setProperty("--b2-stage-height", `${availableHeight}px`);

  const viewport = document.createElement("div");
  viewport.className = "b2-viewport";
  const track = document.createElement("div");
  track.className = "b2-track";
  track.innerHTML = renderEngravingSvg(layout, {
    laps,
    className: "b2-stage-svg",
    fixedSize: true,
    scrolling: true,
  });
  const playhead = document.createElement("div");
  playhead.className = "b2-playhead";
  playhead.setAttribute("aria-hidden", "true");
  playhead.style.left = `${playheadX(MOCK_LOOP_PROJECTION)}px`;
  playhead.style.top = "0px";
  playhead.style.height = `${layout.viewBox.height.toFixed(2)}px`;
  const header = document.createElement("div");
  header.className = "b2-header";
  header.innerHTML = renderEngravingHeader(layout);
  viewport.append(track, header, playhead);

  const meta = document.createElement("div");
  meta.className = "b2-stage-meta";
  meta.textContent = `stage ${availableHeight}px · ${layout.policy} · staff ${layout.staffSpace}px · design ${layout.width.toFixed(0)}×${layout.height.toFixed(1)}px · ${composition.fits ? "fits" : `overflow ${composition.overflowPx}px`} · ${laps.length} laps${composition.alternative ? ` · ${composition.alternative}` : ""}`;
  stage.append(viewport, meta);
  mountHost.appendChild(stage);

  const clock = new PlaybackClock(
    {
      loopBeats: chart.loopBeats,
      bpm: chart.bpm,
      playing: false,
    },
    performance.now(),
  );
  let reducedMotion = query.get("reduced") === "1";
  let handle: EngravingPlaybackHandle;
  let rafHandle = 0;

  const paint = (nowMs?: number): PlaybackFrame | null =>
    handle.paint(nowMs ?? performance.now());

  const bind = (): void => {
    handle = bindEngravingPlayback({
      root: stage,
      clock,
      projection: MOCK_LOOP_PROJECTION,
      playing: false,
      reducedMotion,
    });
  };
  bind();

  const tick = (nowMs: number): void => {
    paint(nowMs);
    if (clock.isPlaying()) rafHandle = requestAnimationFrame(tick);
  };
  const startLoop = (): void => {
    if (rafHandle) return;
    rafHandle = requestAnimationFrame(tick);
  };
  const stopLoop = (): void => {
    if (!rafHandle) return;
    cancelAnimationFrame(rafHandle);
    rafHandle = 0;
  };

  const controller: B2StageController = {
    play(): void {
      const now = performance.now();
      clock.setPlaying(true, now);
      startLoop();
    },
    pause(): void {
      const now = performance.now();
      clock.setPlaying(false, now);
      stopLoop();
      paint(now);
    },
    seek(beat: number): void {
      clock.seek(beat, performance.now());
      paint(performance.now());
    },
    setTempo(bpm: number): void {
      clock.configure(chart.loopBeats, bpm, performance.now());
      paint(performance.now());
    },
    setReducedMotion(value: boolean): void {
      reducedMotion = value;
      const wasPlaying = clock.isPlaying();
      stopLoop();
      bind();
      paint(performance.now());
      if (wasPlaying) startLoop();
    },
    state(): B2StageState {
      const frame = paint(performance.now());
      const source = frame ?? {
        absoluteBeat: 0,
        beat: 0,
        lap: 0,
        traversal: 0,
        transform: "",
        playheadX: playheadX(MOCK_LOOP_PROJECTION),
        activeEventId: "",
      };
      return {
        beat: source.beat,
        absoluteBeat: source.absoluteBeat,
        lap: source.lap,
        traversal: source.traversal,
        transform: source.transform,
        playheadX: source.playheadX,
        activeEventId: source.activeEventId,
        playing: clock.isPlaying(),
        reducedMotion,
        policy: layout.policy,
        staffSpace: layout.staffSpace,
        fits: composition.fits,
        overflowPx: composition.overflowPx,
        designWidth: layout.width,
        designHeight: layout.height,
        layoutWidth: layout.viewBox.width,
        layoutHeight: layout.viewBox.height,
        renderMs: layout.metrics.renderMs,
        svgNodeCount: layout.metrics.svgNodeCount,
        laps: laps.length,
      };
    },
  };

  (window as unknown as { __b2?: B2StageController }).__b2 = controller;
  paint(performance.now());
  if (query.get("autoplay") === "1") {
    controller.play();
  }

  return {
    element: stage,
    metrics: {
      stageHeight: availableHeight,
      designWidth: layout.width,
      designHeight: layout.height,
      renderMs: layout.metrics.renderMs,
      svgNodeCount: layout.metrics.svgNodeCount,
      policy: layout.policy,
      staffSpace: layout.staffSpace,
      fits: composition.fits ? 1 : 0,
      overflowPx: composition.overflowPx,
      laps: laps.length,
    },
    controller,
  };
}

async function main(): Promise<void> {
  await document.fonts.ready;
  const chart = FIXTURES[fixtureId];
  if (!chart) throw new Error(`Unknown fixture: ${fixtureId}`);

  const page = document.createElement("main");
  page.className = "eval-page";
  const bar = document.createElement("header");
  bar.className = "eval-bar";
  const label = document.createElement("strong");
  label.textContent = PROTO_LABELS[protoId] ?? protoId;
  const detail = document.createElement("span");
  detail.textContent = `${chart.title} · ${chart.timeSignature[0]}/${chart.timeSignature[1]} · ${innerWidth}×${innerHeight}`;
  bar.append(label, detail);
  const mountHost = document.createElement("div");
  page.append(bar, mountHost);
  host.replaceChildren(page);

  let metrics: Record<string, number | string> = {};
  if (protoId === "A" || protoId === "Astage") {
    if (protoId === "A") {
      const target = document.createElement("div");
      mountHost.appendChild(target);
      const mountStart = performance.now();
      mount(RhythmNotationView, {
        target,
        props: {
          chart,
          playing: false,
          showFingeringControl: false,
          staffPitch: "guitar",
        },
      });
      const mountMs = Number((performance.now() - mountStart).toFixed(2));
      metrics = {
        designWidth: "component",
        designHeight: "component",
        renderMs: mountMs,
      };
    } else {
      const target = document.createElement("div");
      mountHost.appendChild(target);
      const clock = new PlaybackClock({
        loopBeats: chart.loopBeats,
        bpm: chart.bpm,
        playing: false,
      });
      const mountStart = performance.now();
      mount(RhythmNotationView, {
        target,
        props: {
          chart,
          playing: false,
          compact: true,
          stageOnly: true,
          showFingeringControl: true,
          chartMaxHeight: variant === "120" ? 120 : 240,
          clock,
          staffPitch: "guitar",
        },
      });
      const mountMs = Number((performance.now() - mountStart).toFixed(2));
      metrics = {
        chartMaxHeight: variant === "120" ? 120 : 240,
        renderMs: mountMs,
      };
    }
  } else if (protoId === "B2") {
    if (view === "stage") {
      const availableHeight = variant === "120" ? 120 : 240;
      const result = mountB2Stage(mountHost, chart, availableHeight);
      metrics = result.metrics;
    } else {
      const staffSpace = parseStaff(query.get("staff"), 10);
      const pitch: StaffPitch =
        query.get("pitch") === "concert" ? "concert" : "guitar";
      const layout = buildEngraving(chart, {
        projection: EVALUATION_PROJECTION,
        staffSpace,
        policy: parsePolicy(query.get("policy")) ?? "full",
        pitch,
        measureAnnotationText: createBrowserTextMeasurer(mountHost),
      });
      const wrapper = document.createElement("div");
      wrapper.className = "eval-sheet b2-sheet";
      wrapper.innerHTML = renderEngravingSvg(layout, { minStaffGap: 6 });
      mountHost.appendChild(wrapper);
      if (layout.headerClearance < 0) {
        const warning = document.createElement("p");
        warning.className = "b2-stage-meta";
        warning.textContent = layout.warnings.join(" ");
        mountHost.appendChild(warning);
      }
      metrics = {
        designWidth: layout.width,
        designHeight: layout.height,
        renderMs: layout.metrics.renderMs,
        svgNodeCount: layout.metrics.svgNodeCount,
        policy: layout.policy,
        staffSpace: layout.staffSpace,
      };
    }
  } else if (protoId === "B") {
    const result = renderBravuraPrototype(chart);
    mountHost.appendChild(result.element);
    metrics = result.metrics;
  } else if (protoId === "C") {
    await loadVexFlow();
    const result = renderVexPrototype(chart);
    mountHost.appendChild(result.element);
    metrics = result.metrics;
  } else {
    throw new Error(`Unknown prototype: ${protoId}`);
  }

  // Headless CDP tabs may suspend rAF while backgrounded; setTimeout keeps
  // readiness deterministic for both interactive and scripted viewing.
  await new Promise<void>((resolve) => setTimeout(resolve, 50));
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  const state = {
    proto: protoId,
    fixture: fixtureId,
    variant: variant,
    view,
    title: chart.title,
    metrics,
  };
  (window as unknown as { __evalState?: typeof state }).__evalState = state;
  document.documentElement.dataset.evalReady = "true";
}

main().catch(showError);

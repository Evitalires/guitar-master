import { guitarPerformance } from "../../src/audio/guitar-performance";
import { practiceStartX } from "../../src/renderer/highway-projection";
import {
  EM_STUDY,
  GESTURE_STUDY,
  VOICE_STUDY,
} from "../../src/renderer/highway-songs";
import { PALETTE } from "../../src/renderer/palette";
import { compileSessionTimeline } from "../../src/renderer/session-timeline";
import { parseImportedPlaylistJson } from "../../src/storage/db";
import matrix from "./p3-transition-matrix.json";

function check(value: unknown, message: string): asserts value {
  if (!value) throw new Error(message);
}

function one<T extends Element>(parent: ParentNode, selector: string): T {
  const element = parent.querySelector<T>(selector);
  check(element, `Missing ${selector}`);
  return element;
}

const report = one<HTMLElement>(document, "#report");
const iframe = one<HTMLIFrameElement>(document, "iframe");
const parameters = new URLSearchParams(location.search);
const viewport = parameters.get("viewport");
if (viewport === "landscape") {
  iframe.width = "844";
  iframe.height = "390";
} else if (viewport === "portrait") {
  iframe.width = "390";
  iframe.height = "844";
}
const playSelector = '[data-part="Transport.PlayPause"]';
const paired = parameters.get("view") === "staff-tab";
const stageSelector = `[data-part="Stage"][data-view="${paired ? "staff-tab" : "tab"}"]`;
const fixture = JSON.stringify(matrix);
const practiceRate = parameters.get("rate") === "practice";
const bpm = practiceRate ? 160 : 240;
const speed = practiceRate ? 1.5 : 2;
const secondsPerBeat = 60 / bpm / speed;
const frame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

async function until(
  predicate: () => unknown,
  message: string,
  timeout = 8000,
) {
  const deadline = performance.now() + timeout;
  while (!predicate()) {
    if (performance.now() >= deadline) throw new Error(message);
    await frame();
  }
}

function geometry(stage: HTMLElement, canvas: HTMLCanvasElement) {
  const box = stage.getBoundingClientRect();
  const plot = canvas.getBoundingClientRect();
  return [
    box.width,
    box.height,
    plot.x - box.x,
    plot.y - box.y,
    plot.width,
    plot.height,
    ...Array.from(stage.querySelectorAll(".string-letter"), (label) => {
      const rect = label.getBoundingClientRect();
      return rect.y - box.y + rect.height / 2;
    }),
  ];
}

function checkHitLine(stage: HTMLElement, canvas: HTMLCanvasElement) {
  const playhead = stage.querySelector<HTMLElement>(".unified-playhead");
  if (playhead) {
    const bounds = stage.getBoundingClientRect();
    const line = playhead.getBoundingClientRect();
    const center = line.left + line.width / 2 - bounds.left;
    check(
      Math.abs(center - practiceStartX(stage.clientWidth)) < 1 &&
        line.width > 0 &&
        line.top <= bounds.top + 1 &&
        line.bottom >= bounds.bottom - 1 &&
        getComputedStyle(playhead).visibility === "visible",
      "Unified playhead misaligned",
    );
    return;
  }
  const overlay = one<HTMLCanvasElement>(stage, "canvas.highway-foreground");
  const context = overlay.getContext("2d");
  check(context, "Missing Highway foreground context");
  const plot = canvas.getBoundingClientRect();
  const contentLeft = plot.x + canvas.clientLeft;
  const expected =
    stage.getBoundingClientRect().x +
    practiceStartX(stage.clientWidth) -
    contentLeft;
  const scale = overlay.width / overlay.clientWidth;
  const x = Math.round(expected * scale);
  const green = Number.parseInt(PALETTE.colorSecondary.slice(1), 16);
  for (const y of [2, overlay.height - 3]) {
    const pixels = context.getImageData(x - 2, y, 5, 1).data;
    const aligned = [0, 4, 8, 12, 16].some(
      (i) =>
        (pixels[i + 3] ?? 0) > 180 &&
        Math.abs((pixels[i] ?? 0) - (green >> 16)) <= 3 &&
        Math.abs((pixels[i + 1] ?? 0) - ((green >> 8) & 255)) <= 3 &&
        Math.abs((pixels[i + 2] ?? 0) - (green & 255)) <= 3,
    );
    check(aligned, `Hit-line pixel missing near projected x=${x}, y=${y}`);
  }
}

async function run() {
  const playlist = parseImportedPlaylistJson(fixture);
  check(playlist, "Invalid fixture");
  const songs = [EM_STUDY, GESTURE_STUDY, VOICE_STUDY];
  const timeline = compileSessionTimeline(playlist, {
    resolveSong: (id) => songs.find((song) => song.id === id),
  });
  check(
    timeline.segments.length === 10 && timeline.playableSegmentCount === 10,
    "Expected ten playable entries",
  );
  check(
    new Set(
      timeline.segments
        .slice(1)
        .map((segment, i) => `${timeline.segments[i]?.kind}→${segment.kind}`),
    ).size === 9,
    "Fixture must cover all nine ordered transitions",
  );

  const loaded = new Promise<void>((resolve) =>
    iframe.addEventListener("load", () => resolve(), { once: true }),
  );
  iframe.src = "/practice-lab";
  await loaded;
  const app = iframe.contentDocument;
  const win = iframe.contentWindow as (Window & typeof globalThis) | null;
  check(app && win, "Practice Lab must be available at the same origin");
  const errors: string[] = [];
  win.addEventListener("error", (event) => errors.push(event.message));
  win.addEventListener("unhandledrejection", (event) =>
    errors.push(String(event.reason)),
  );
  await until(
    () => app.querySelector(playSelector),
    "Practice Lab did not mount",
  );

  report.textContent = "Import the test playlist in Practice Lab below.";
  report.dataset.result = "import";
  await until(
    () =>
      app.querySelector('[data-part="Stage"][data-view]') &&
      app.querySelector("h1")?.textContent === "C Major (Ionian)" &&
      app.querySelector('[aria-label="Load F Major (Ionian) (Scale)"]'),
    "Imported Stage did not mount",
    120_000,
  );

  const play = one<HTMLButtonElement>(app, playSelector);
  if (paired) {
    const view = one<HTMLSelectElement>(app, '[aria-label="Musical view"]');
    view.value = "staff-tab";
    view.dispatchEvent(new win.Event("change", { bubbles: true }));
  }
  const tempo = one<HTMLInputElement>(app, '[aria-label="Tempo"]');
  tempo.value = String(bpm);
  tempo.dispatchEvent(new Event("change", { bubbles: true }));
  const speedButton = Array.from(app.querySelectorAll("button")).find(
    (button) => button.title === `Set playback speed to ${speed}×`,
  );
  check(speedButton, `Missing ${speed}× speed preset`);
  speedButton.click();
  const loop = one<HTMLButtonElement>(app, '[data-part="Transport.Loop"]');
  if (loop.classList.contains("option-active")) loop.click();
  const click = one<HTMLButtonElement>(
    app,
    '[data-part="Transport.Metronome"]',
  );
  if (click.classList.contains("option-active")) click.click();
  const guitar = one<HTMLButtonElement>(app, '[data-part="Audio.guitar"]');
  if (guitar.getAttribute("aria-label") === "Guitar sound off") guitar.click();

  const starts: { at: number; context: BaseAudioContext }[] = [];
  const signal: { start: number; rate: number; samples: Float32Array }[] = [];
  const probes = new Map<BaseAudioContext, AnalyserNode>();
  const windowSamples = 8192;
  const prototype = win.AudioContext.prototype;
  const connect = win.AudioNode.prototype.connect;
  win.AudioNode.prototype.connect = function (
    this: AudioNode,
    ...args: [
      destination: AudioNode | AudioParam,
      output?: number,
      input?: number,
    ]
  ) {
    if (args[0] === this.context.destination) {
      let probe = probes.get(this.context);
      if (!probe) {
        probe = this.context.createAnalyser();
        probe.fftSize = windowSamples;
        probes.set(this.context, probe);
      }
      Reflect.apply(connect, this, [probe, args[1] ?? 0, 0]);
    }
    return Reflect.apply(connect, this, args);
  } as typeof connect;
  function observeSignal() {
    for (const [context, probe] of probes) {
      const rate = context.sampleRate;
      const start = context.currentTime - windowSamples / rate;
      if (start - (signal.at(-1)?.start ?? Number.NEGATIVE_INFINITY) < 0.06)
        continue;
      const waveform = new Float32Array(windowSamples);
      probe.getFloatTimeDomainData(waveform);
      signal.push({ start, rate, samples: waveform });
    }
  }
  const createBufferSource = prototype.createBufferSource;
  const createOscillator = prototype.createOscillator;
  prototype.createBufferSource = function () {
    const source = createBufferSource.call(this);
    const start = source.start.bind(source);
    source.start = (at = 0, offset?: number, duration?: number) => {
      starts.push({ at, context: this });
      if (duration === undefined) start(at, offset);
      else start(at, offset, duration);
    };
    return source;
  };
  prototype.createOscillator = function () {
    const source = createOscillator.call(this);
    const start = source.start.bind(source);
    source.start = (at = 0) => {
      starts.push({ at, context: this });
      start(at);
    };
    return source;
  };

  try {
    report.textContent =
      "Ready. Click Play inside Practice Lab to start the test.";
    report.dataset.result = "ready";
    await until(
      () => play.getAttribute("aria-label") === "Pause",
      "Play was not started",
      60_000,
    );
    const stage = one<HTMLElement>(app, stageSelector);
    const canvas = one<HTMLCanvasElement>(stage, "canvas.highway-canvas");
    const seek = one<HTMLElement>(app, '[data-part="Timeline.Seek"]');
    await until(() => {
      observeSignal();
      return Number(seek.getAttribute("aria-valuenow")) >= 1;
    }, "Playback did not advance through the first beat");
    const initial = geometry(stage, canvas);
    check(
      initial.length === 12 && (initial[0] ?? 0) > 0 && (initial[1] ?? 0) > 0,
      "Expected positive Stage dimensions and six string labels",
    );
    const observed: string[] = [];
    const staffObserved: string[] = [];
    const canvasWrites = new Set<string>();
    const stageHeadings = new Set<string>();
    let previousFrame = performance.now();
    let longestFrame = 0;
    const traversals = new Set<string>();
    let stageRemoved = false;
    const observer = new MutationObserver((records) => {
      const canvasEvent = canvas.dataset.eventId?.split(":")[0];
      if (canvasEvent) canvasWrites.add(canvasEvent);
      for (const record of records) {
        if (
          record.target !== canvas ||
          record.attributeName !== "data-event-id"
        )
          continue;
        const previous = record.oldValue?.split(":")[0];
        if (previous) canvasWrites.add(previous);
      }
      stageRemoved ||= records.some((record) =>
        Array.from(record.removedNodes).some(
          (node) =>
            node === stage ||
            node === canvas ||
            node.contains(stage) ||
            node.contains(canvas),
        ),
      );
    });
    observer.observe(app, { childList: true, subtree: true });
    observer.observe(canvas, {
      attributes: true,
      attributeFilter: ["data-event-id"],
      attributeOldValue: true,
    });
    try {
      await until(
        () => {
          const at = performance.now();
          longestFrame = Math.max(longestFrame, at - previousFrame);
          previousFrame = at;
          const heading = app.querySelector("h1")?.textContent;
          if (heading) stageHeadings.add(heading);
          observeSignal();
          check(
            !stageRemoved &&
              app.querySelector(stageSelector) === stage &&
              stage.querySelector("canvas.highway-canvas") === canvas,
            "Stage or canvas remounted",
          );
          const id = canvas.dataset.eventId?.split(":")[0];
          if (id && observed.at(-1) !== id) {
            observed.push(id);
            const current = geometry(stage, canvas);
            checkHitLine(stage, canvas);
            check(
              current.length === initial.length &&
                current.every(
                  (value, i) => Math.abs(value - (initial[i] ?? 0)) < 0.25,
                ),
              `Highway or string geometry changed at ${id}: ${initial.join(", ")} → ${current.join(", ")}`,
            );
          }
          if (canvas.dataset.traversal)
            traversals.add(canvas.dataset.traversal);
          if (paired) {
            const staff = one<HTMLElement>(stage, ".b2-track");
            const staffId = staff.dataset.eventId?.split(":")[0];
            if (staffId && staffObserved.at(-1) !== staffId) {
              staffObserved.push(staffId);
              const line = (
                stage.querySelector<HTMLElement>(".unified-playhead") ??
                one<HTMLElement>(stage, ".b2-playhead")
              ).getBoundingClientRect();
              const expected =
                stage.getBoundingClientRect().x +
                practiceStartX(stage.clientWidth);
              check(
                Math.abs(line.x + line.width / 2 - expected) < 1,
                "Staff and Highway playheads diverged",
              );
            }
          }
          return play.getAttribute("aria-label") === "Play";
        },
        "Playlist did not finish",
        timeline.totalBeats * secondsPerBeat * 1000 + 5000,
      );
    } finally {
      observer.disconnect();
    }
    check(
      observed.join("|") ===
        timeline.segments.map(({ segmentId }) => segmentId).join("|"),
      `Unexpected projected segments: ${observed.join(", ")}. Canvas writes: ${[...canvasWrites].join(", ")}. Stage: ${[...stageHeadings].join(", ")}. Longest sample interval: ${longestFrame.toFixed(1)} ms.`,
    );
    if (paired)
      check(
        staffObserved.join("|") === observed.join("|"),
        `Unexpected staff segments: ${staffObserved.join(", ")}`,
      );
    check(
      traversals.size === 1,
      `Expected one traversal, saw ${traversals.size}`,
    );
    check(errors.length === 0, errors.join("\n"));

    const expected = timeline.segments
      .flatMap(({ score, startBeat }) => {
        check(score, "Expected a score for every fixture entry");
        return [
          ...guitarPerformance(score).map(
            (note) =>
              startBeat * secondsPerBeat +
              note.beat * secondsPerBeat +
              Math.min(
                (note.duration * secondsPerBeat) / 3,
                (note.strumMs ?? 0) / 1000,
              ),
          ),
          ...(score.rakes ?? []).map(
            ({ beat }) => (startBeat + beat) * secondsPerBeat,
          ),
        ];
      })
      .sort((a, b) => a - b);
    // A fresh diagnostic session starts one bar before the written music.
    // Assert each lead-in pulse at its signed time, never discard extra starts.
    if (parameters.get("countIn") === "1") {
      const meter = timeline.segments[0]?.meter;
      check(meter, "Missing first meter");
      const lead = meter.beatsPerBar - (meter.pickupBeats ?? 0);
      expected.unshift(
        ...Array.from(
          { length: lead },
          (_, index) => (index - lead) * secondsPerBeat,
        ),
      );
    }
    const actual = starts.map(({ at }) => at).sort((a, b) => a - b);
    check(
      new Set(starts.map(({ context }) => context)).size === 1,
      "Sources used more than one audio context",
    );
    check(
      actual.length === expected.length,
      `Expected ${expected.length} scheduled attacks, saw ${actual.length}`,
    );
    const offset = (actual[0] ?? 0) - (expected[0] ?? 0);
    const maxError =
      Math.max(
        ...actual.map((at, i) => Math.abs(at - offset - (expected[i] ?? 0))),
      ) * 1000;
    check(
      maxError <= 25,
      `Scheduled onset deviation ${maxError.toFixed(2)} ms`,
    );
    const firstAttacks = timeline.segments.map(({ score, startBeat }) => {
      check(score, "Missing segment score");
      return (
        offset +
        (startBeat +
          Math.min(
            ...score.notes.map(({ beat }) => beat),
            ...(score.rakes ?? []).map(({ beat }) => beat),
          )) *
          secondsPerBeat
      );
    });
    const maxSignalWait = Math.max(
      ...firstAttacks.map((at) => {
        let first = Number.POSITIVE_INFINITY;
        for (const { start, rate, samples } of signal) {
          const from = Math.max(0, Math.ceil((at - start) * rate));
          const until = Math.min(
            samples.length,
            Math.ceil((at + 0.025 - start) * rate),
          );
          for (let i = from; i < until; i++) {
            if (Math.abs(samples[i] ?? 0) < 0.0001) continue;
            first = Math.min(first, start + i / rate);
            break;
          }
        }
        return (first - at) * 1000;
      }),
    );
    check(
      maxSignalWait <= 25,
      `Missing or late app output: ${maxSignalWait.toFixed(2)} ms`,
    );
    report.textContent = `PASS · 9 transitions · 0 remounts · 6 stable strings · aligned hit-line · ${actual.length} scheduled attacks · ${maxError.toFixed(2)} ms maximum scheduling deviation · ${maxSignalWait.toFixed(2)} ms maximum wait for browser audio signal`;
    report.dataset.result = "pass";
  } finally {
    win.AudioNode.prototype.connect = connect;
    for (const probe of probes.values()) probe.disconnect();
    prototype.createBufferSource = createBufferSource;
    prototype.createOscillator = createOscillator;
  }
}

void run().catch((error) => {
  report.textContent = `FAIL · ${String(error)}`;
  report.dataset.result = "fail";
  throw error;
});

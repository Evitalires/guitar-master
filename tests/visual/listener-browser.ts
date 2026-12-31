import { pitchLabel } from "../../src/engine/practice-input";
import {
  EM_STUDY,
  GESTURE_STUDY,
  VOICE_STUDY,
  songAttacks,
} from "../../src/renderer/highway-songs";
import {
  compileSessionTimeline,
  composeSessionScore,
} from "../../src/renderer/session-timeline";
import { parseImportedPlaylistJson } from "../../src/storage/db";
import guitar from "./listener-guitar.json";
import matrix from "./p3-transition-matrix.json";

const report = (body: string) =>
  fetch("/listener-result", {
    method: "POST",
    body,
    headers: { "x-listener-test": location.hash.slice(1) },
  });
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(test: () => unknown, label: string, timeout = 12000) {
  const deadline = performance.now() + timeout;
  while (!test()) {
    if (performance.now() > deadline) throw Error(label);
    await sleep(30);
  }
}
function click(doc: Document, selector: string) {
  const el = doc.querySelector<HTMLElement>(selector);
  if (!el) throw Error(selector);
  el.click();
}
function action(doc: Document, text: string) {
  return Array.from(doc.querySelectorAll("button")).find(
    (b) => b.textContent?.trim() === text,
  );
}
function playBassFixture(
  source: AudioContext,
  stream: AudioNode,
  delay: number,
) {
  // One continuous pluck, initially dominated by the upper octave.
  const bassStart = source.currentTime + 0.04;
  const buffer = source.createBuffer(
    1,
    Math.floor(source.sampleRate * (delay + 0.3)),
    source.sampleRate,
  );
  const samples = buffer.getChannelData(0);
  let seed = 17;
  for (let i = 0; i < samples.length; i++) {
    const t = i / source.sampleRate;
    const phase = 2 * Math.PI * 440 * 2 ** ((40 - 69) / 12) * t;
    if (delay === 0.2) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const noise = Math.min(1, Math.max(0, (delay - t) / 0.04));
      samples[i] =
        0.08 * Math.sin(phase) + noise * 0.16 * (seed / 2 ** 32 - 0.5);
      continue;
    }
    if (delay === 0) {
      samples[i] =
        0.1 *
        (0.12 * Math.sin(phase) +
          0.61 * Math.sin(2 * phase) +
          Math.sin(4 * phase) +
          0.14 * Math.sin(7 * phase) +
          0.11 * Math.sin(9 * phase));
      continue;
    }
    const mix = Math.min(1, Math.max(0, (t - delay) / 0.03));
    samples[i] =
      0.1 * ((1 - mix) * Math.sin(phase * 2) + mix * Math.sin(phase));
  }
  const bass = source.createBufferSource();
  bass.buffer = buffer;
  bass.connect(stream);
  bass.start(bassStart);
}

async function checkMockLoop(host: HTMLIFrameElement) {
  host.src = "/uistyleguide#sg-mock-loop";
  await until(
    () => host.contentDocument?.querySelector('[aria-label="Play mock loop"]'),
    "Mock Loop",
  );
  const guide = host.contentDocument;
  if (!guide) throw Error("Styleguide unavailable");
  click(guide, '[aria-label="Play mock loop"]');
  await until(
    () => guide.querySelector('[aria-label="Pause mock loop"]'),
    "Mock Loop start",
  );
  await sleep(300);
  const samples: number[] = [];
  const guideWindow = guide.defaultView;
  if (!guideWindow) throw Error("No Mock Loop window");
  for (let i = 0; i <= 120; i++) {
    samples.push(
      await new Promise<number>((resolve) =>
        guideWindow.requestAnimationFrame(resolve),
      ),
    );
  }
  const intervals = samples
    .slice(1)
    .map((v, i) => v - (samples[i] ?? v))
    .sort((a, b) => a - b);
  const fps = 120000 / intervals.reduce((a, b) => a + b, 0);
  await report(
    `Mock Loop · ${fps.toFixed(1)} rAF/s · p95 ${intervals[113]?.toFixed(1)} ms`,
  );
  click(guide, '[aria-label="Pause mock loop"]');
}

async function checkPlaybackModes(host: HTMLIFrameElement) {
  for (const route of ["/practice-lab", "/classic"]) {
    host.src = route;
    const settings = 'button[data-part="Settings"]';
    await until(() => host.contentDocument?.querySelector(settings), route);
    const app = host.contentDocument;
    if (!app) throw Error(route);
    click(app, settings);
    await until(
      () => app.querySelector("#settings-tab-playback"),
      "Playback tab",
    );
    click(app, "#settings-tab-playback");
    await until(
      () => app.querySelector("#settings-guitar-mode"),
      "Guitar mode",
    );
    const select = app.querySelector<HTMLSelectElement>(
      "#settings-guitar-mode",
    );
    if (
      !select ||
      select.disabled ||
      select.value !== (route === "/classic" ? "performance" : "natural")
    )
      throw Error("Playback mode persistence");
    for (const value of ["precise", "natural", "performance"]) {
      select.value = value;
      select.dispatchEvent(new Event("change", { bubbles: true }));
      await until(
        () => localStorage.getItem("guitar-master.playback-mode") === value,
        "Save mode",
      );
    }
  }
  await report("Playback modes saved and restored");
}

async function run() {
  if (new URLSearchParams(location.search).get("viewport") === "fidelity") {
    const probe = new AudioContext({ latencyHint: "interactive" });
    try {
      await probe.resume();
      await report(
        JSON.stringify({
          sampleRate: probe.sampleRate,
          viewport: [innerWidth, innerHeight],
          baseLatencyMs: probe.baseLatency * 1000,
          outputLatencyMs: probe.outputLatency * 1000,
        }),
      );
    } finally {
      await probe.close();
    }
    const { guitarFidelity } = await import("./guitar-fidelity");
    for (const rate of [24000, 44100, 48000]) {
      const rows = await guitarFidelity(rate);
      await report(
        `${rate} Hz - ${rows.length} cases + 3 Ballad and 3 muted sweeps`,
      );
    }
    const { comparePerformance } = await import("./guitar-fidelity");
    await report(JSON.stringify(await comparePerformance()));
    const host = document.querySelector("iframe");
    if (!host) throw Error("Missing iframe");
    await checkPlaybackModes(host);
    await checkMockLoop(host);
    await report("PASS - Offline guitar fidelity and Mock Loop");
    return;
  }
  if (!location.hash || !(await report("Checking disposable test origin")).ok)
    throw Error("Only run via listener-browser.mjs in an isolated profile");
  const { recordedRoots } = await import("./recorded-roots");
  for (const bank of ["steel", "nylon"] as const) {
    const result = await recordedRoots(bank);
    await report(JSON.stringify(result));
    if (
      result.settledMisses.length ||
      result.misses.some((m) => bank !== "steel" || m !== 74) ||
      result.total !== (bank === "steel" ? 15 : 19) ||
      result.controls !== (bank === "steel" ? 52 : 67)
    )
      throw Error("Recorded root regression");
    if (result.falsePositives.length)
      throw Error("Recorded pitch false acceptance");
  }
  const host = document.querySelector("iframe");
  if (!host) throw Error("Missing iframe");
  const viewport = new URLSearchParams(location.search).get("viewport");
  const layout =
    viewport === "landscape" || viewport === "portrait"
      ? `viewport=${viewport}`
      : "view=staff-tab";
  host.src = `/tests/visual/p3-playlist.html?countIn=1&${layout}`;
  const status = () =>
    host.contentDocument?.querySelector<HTMLElement>("#report");
  await until(
    () => status()?.dataset.result === "import",
    "Waiting for matrix",
  );
  const frame = host.contentDocument?.querySelector("iframe");
  const app = frame?.contentDocument;
  const win = frame?.contentWindow as (Window & typeof globalThis) | null;
  if (!app || !win) throw Error("Practice Lab unavailable");
  const transportPanel = app.querySelector<HTMLElement>(
    '[data-part="Transport"]',
  );
  const presets = app.querySelectorAll(
    '[data-part="Transport.Presets"] button',
  );
  const loopControl = app.querySelector<HTMLElement>(
    '[data-part="Transport.Loop"]',
  );
  if (
    !transportPanel ||
    transportPanel.scrollWidth > transportPanel.clientWidth + 1 ||
    presets.length !== 5 ||
    [...presets].some((button) => !button.getBoundingClientRect().width) ||
    !loopControl?.querySelector('[data-part="Transport.LoopCount"]')
      ?.textContent ||
    !loopControl.querySelector("svg")?.getBoundingClientRect().width ||
    !app.querySelector('[data-part="Transport.Speed"] input[type="range"]')
  )
    throw Error("Clipped or missing transport controls");
  // In this isolated document only, feed the worklet from a synthetic
  // stream. Never request the device or a real microphone permission.
  const source = new AudioContext();
  await source.resume();
  const stream = source.createMediaStreamDestination();
  let opens = 0;
  Object.defineProperty(win.navigator.mediaDevices, "getUserMedia", {
    value: async () => {
      opens++;
      return stream.stream;
    },
  });
  click(app, '[data-part="Audio.Connect"]');
  await until(
    () => app.querySelector('[data-part="Audio.Detection"]'),
    "Synthetic input calibration",
  );
  const file = app.querySelector<HTMLInputElement>(
    'input[type="file"][accept*="json"]',
  );
  if (!file) throw Error("Missing import");
  const transfer = new win.DataTransfer();
  transfer.items.add(
    new win.File([JSON.stringify(matrix)], "matrix.json", {
      type: "application/json",
    }),
  );
  file.files = transfer.files;
  file.dispatchEvent(new win.Event("change", { bubbles: true }));
  await until(() => status()?.dataset.result === "ready", "Import matrix");
  async function diagnostics() {
    click(app as Document, 'button[data-part="Settings"]');
    await until(
      () => app?.querySelector("#settings-tab-diagnostics"),
      "Diagnostics tab",
    );
    click(app as Document, "#settings-tab-diagnostics");
    await sleep(80);
  }
  await diagnostics();
  const start = action(app, "Start diagnostic pass");
  if (!start || start.disabled) throw Error("Missing diagnostic start");
  start.click();
  await report("Started diagnostic playlist");
  await until(
    () => ["pass", "fail"].includes(status()?.dataset.result ?? ""),
    "Playback",
    65000,
  );
  const matrixResult = status()?.textContent ?? "";
  if (!matrixResult.startsWith("PASS")) throw Error(matrixResult);
  await report(`Playback ${matrixResult}`);
  await diagnostics();
  let exported: Blob | undefined;
  win.URL.createObjectURL = (blob) => {
    if (blob instanceof win.Blob) exported = blob;
    return "blob:unused";
  };
  win.HTMLAnchorElement.prototype.click = () => {};
  const download = action(app, "Download JSON");
  if (!download) throw Error("No report");
  download.click();
  if (!exported) throw Error("Empty export");
  const data = JSON.parse(await exported.text());
  const segments = data.listener.segments;
  const fixture = parseImportedPlaylistJson(JSON.stringify(matrix));
  if (!fixture) throw Error("Invalid matrix");
  const score = composeSessionScore(
    compileSessionTimeline(fixture, {
      resolveSong: (id) =>
        [EM_STUDY, GESTURE_STUDY, VOICE_STUDY].find((s) => s.id === id),
    }),
  );
  if (!score) throw Error("Missing score");
  const expected = new Set(songAttacks(score).map((n) => n.id));
  let targets = 0;
  if (segments.length !== matrix.playlist.entries.length)
    throw Error(`Recorded ${segments.length} segments`);
  const expectedRoutes = [
    "note",
    "note",
    "study",
    "note",
    "study",
    "study",
    "study",
    "study",
    "study",
    "note",
  ];
  for (const [i, segment] of segments.entries()) {
    if (segment.inputRoute !== expectedRoutes[i])
      throw Error(`Wrong route for ${segment.entryId}: ${segment.inputRoute}`);
    if (
      !segment.targets.some(
        (n: { signal?: { frames: number } }) => n.signal?.frames,
      )
    )
      throw Error(`No input frames for segment ${i}`);
    if (
      segment.entryId !== matrix.playlist.entries[i]?.id ||
      !segment.targets.length ||
      segment.dropped
    )
      throw Error(`Segment ${i} lost identity or targets`);
    for (const n of segment.targets) {
      if (!expected.delete(n.id) || !n.result || !n.eventId)
        throw Error(`Unaccounted target ${n.id}`);
      if (n.muted && (n.midi !== null || n.expectedString !== null))
        throw Error("Fabricated pitch");
      targets++;
    }
  }
  if (expected.size) throw Error(`Missing ${expected.size} targets`);
  await report(
    `Exported ${segments.length} segments, ${targets} written targets`,
  );
  if (
    stream.stream.getAudioTracks()[0]?.readyState !== "live" ||
    opens !== 1 ||
    !app.querySelector('[data-part="Audio.Detection"]')
  )
    throw Error("Microphone continuity");
  click(app, "#settings-tab-playback");
  await sleep(50);
  const lead = app.querySelector(
    '[aria-label="Count-in"][aria-checked="true"]',
  );
  if (lead) click(app, '[aria-label="Count-in"]');
  click(app, '[data-part="Settings.Close"]');
  await sleep(100);
  const again = new win.DataTransfer();
  again.items.add(
    new win.File([JSON.stringify(matrix)], "replay.json", {
      type: "application/json",
    }),
  );
  file.files = again.files;
  file.dispatchEvent(new win.Event("change", { bubbles: true }));
  await until(
    () => app.querySelector("h1")?.textContent === "C Major (Ionian)",
    "Return to first entry",
  );
  if (app.querySelector('button[aria-label="Guitar sound on"]'))
    click(app, 'button[aria-label="Guitar sound on"]');
  const tempo = app.querySelector<HTMLInputElement>('[aria-label="Tempo"]');
  if (!tempo) throw Error("Tempo control");
  tempo.value = "40";
  tempo.dispatchEvent(new win.Event("change", { bubbles: true }));
  click(app, 'button[title="Set playback speed to 0.5×"]');
  await diagnostics();
  const restart =
    action(app, "Replace with new session") ??
    action(app, "Start diagnostic pass");
  if (!restart) throw Error("No new pass");
  restart.click();
  await until(
    () =>
      app.querySelector(
        '[data-part="Transport.PlayPause"][aria-label="Pause"]',
      ),
    "Diagnostic playback",
  );
  await sleep(150);
  const first = score.notes[0];
  if (!first) throw Error("Missing first note");
  const tone = (midi: number) => {
    const osc = source.createOscillator();
    const gain = source.createGain();
    gain.gain.value = 0.12;
    osc.frequency.value = 440 * 2 ** ((midi - 69) / 12);
    osc.connect(gain).connect(stream);
    osc.start();
    osc.stop(source.currentTime + 0.19);
  };
  const cue = () =>
    app.querySelector('[data-part="Stage.InputFeedback"]')?.textContent;
  const canvasLabels = new Set<string>();
  const proto = win.CanvasRenderingContext2D.prototype;
  const drawText = proto.fillText;
  proto.fillText = function (text, ...args) {
    if (/^(Heard|Wrong|Perfect!|Early|Late)( · |$)/.test(text))
      canvasLabels.add(text);
    drawText.call(this, text, ...args);
  };
  tone(first.midi + 1);
  await until(() => cue() === "Incorrect", "Wrong-note cue", 1200);
  await until(
    () => canvasLabels.has(`Wrong · ${pitchLabel(first.midi + 1)}`),
    "Wrong label on highway",
    1000,
  );
  await sleep(300);
  tone(first.midi);
  await until(() => cue() === "Correct", "Corrected pitch-only cue", 1200);
  await until(
    () => canvasLabels.has(`Perfect! · ${pitchLabel(first.midi)}`),
    "Corrected highway label",
    1000,
  );
  proto.fillText = drawText;
  if ([...canvasLabels].some((label) => /^(Early|Late)/.test(label)))
    throw Error("Untimed input got timing feedback");
  click(app, '[data-part="Transport.PlayPause"]');
  await diagnostics();
  const second = action(app, "Download JSON");
  if (!second) throw Error("Paused report unavailable");
  second.click();
  const replay = JSON.parse(await exported.text());
  if (
    !replay.loops[0].attempts.some(
      (a: { decision: string }) => a.decision === "wrong pitch",
    ) ||
    replay.loops[0].notes[0]?.outcome !== "pitch only"
  )
    throw Error("Report disagrees with visible correction");
  await report("Synthetic microphone · Incorrect → Correct · export confirmed");
  click(app, '[data-part="Settings.Close"]');
  await sleep(80);
  const play = '[data-part="Transport.PlayPause"]';
  const pause = `${play}[aria-label="Pause"]`;
  click(app, play);
  await until(() => app.querySelector(pause), "Resume after report");
  const selector = app.querySelector<HTMLSelectElement>(
    '[aria-label="Musical view"]',
  );
  if (!selector || Array.from(selector.options).some((o) => o.value === "lane"))
    throw Error("Unexpected Practice Lab view list");
  const prior = selector.value;
  selector.value = "classic";
  selector.dispatchEvent(new win.Event("change", { bubbles: true }));
  await until(
    () => app.querySelector('[data-part="ClassicTab"] .fret'),
    "Classic TAB positions",
  );
  const row = app.querySelector(
    '[data-part="ClassicTab"].refined [data-part="ClassicTrack"]',
  );
  if (!row || !row.querySelector(".fret") || !row.closest(".detailed"))
    throw Error("Missing refined Classic TAB track");
  const initialX = row?.getAttribute("transform");
  await until(
    () => row?.getAttribute("transform") !== initialX,
    "Scrolling Classic TAB",
  );
  if (
    !app.querySelector(pause) ||
    app.querySelector('[data-part="Stage.Lane"]')
  )
    throw Error("Classic TAB lost playback");
  selector.value = prior;
  selector.dispatchEvent(new win.Event("change", { bubbles: true }));
  await until(
    () => !app.querySelector('[data-part="ClassicTab"]'),
    "Return from Classic TAB",
  );
  await report("Classic TAB · scrolling and live view change");
  const seek = app.querySelector('[data-part="Timeline.Seek"]');
  if (!seek) throw Error("Missing seek");
  seek.dispatchEvent(
    new win.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
  );
  await until(
    () => Number(seek.getAttribute("aria-valuenow")) >= 1,
    "Keyboard seek",
  );
  click(app, '[data-part="Transport.Next"]');
  await until(
    () => app.querySelector("h1")?.textContent !== "C Major (Ionian)",
    "Manual transition",
  );
  if (!app.querySelector(pause))
    throw Error("Manual transition paused playback");
  click(app, play);
  await diagnostics();
  const moved = action(app, "Download JSON");
  if (!moved) throw Error("Missing seek report");
  moved.click();
  const resumed = JSON.parse(await exported.text()).listener.segments;
  if (
    resumed.length !== 3 ||
    resumed[0].traversal === resumed[1].traversal ||
    resumed[1].targets[0]?.result !== "outside range" ||
    resumed[2].entryId !== matrix.playlist.entries[1]?.id
  )
    throw Error("Seek lost or mixed diagnostic traversals");
  click(app, '[data-part="Settings.Close"]');
  await sleep(80);
  click(app, '[data-part="Transport.Restart"]');
  await until(
    () =>
      !app.querySelector(pause) &&
      Number(seek.getAttribute("aria-valuenow")) === 0,
    "Stop and reset",
  );
  const short = new win.DataTransfer();
  const entries = matrix.playlist.entries.slice(5, 7);
  short.items.add(
    new win.File(
      [
        JSON.stringify({
          playlist: { entries, activeEntryId: entries[0]?.id },
        }),
      ],
      "loops.json",
      { type: "application/json" },
    ),
  );
  file.files = short.files;
  file.dispatchEvent(new win.Event("change", { bubbles: true }));
  await until(
    () => Number(seek.getAttribute("aria-valuemax")) === 8,
    "Two-chord loop fixture",
  );
  tempo.value = "240";
  tempo.dispatchEvent(new win.Event("change", { bubbles: true }));
  click(app, 'button[title="Set playback speed to 2×"]');
  const loopCount = () =>
    Number(app.querySelector('[data-part="Transport.LoopCount"]')?.textContent);
  const stop = '[data-part="Transport.Restart"]';
  for (const mode of ["entry", "session"]) {
    await diagnostics();
    click(app, "#settings-tab-playback");
    await sleep(80);
    const scope = app.querySelector<HTMLSelectElement>(
      'select:has(option[value="remaining"])',
    );
    if (!scope) throw Error("Loop scope");
    scope.value = mode;
    scope.dispatchEvent(new win.Event("change", { bubbles: true }));
    click(app, '[data-part="Settings.Close"]');
    await sleep(80);
    const title = app.querySelector("h1")?.textContent;
    let changed = false;
    click(app, play);
    await until(
      () => {
        changed ||= title !== app.querySelector("h1")?.textContent;
        return loopCount() > 0;
      },
      `Loop ${mode}`,
      5000,
    );
    if (changed !== (mode === "session"))
      throw Error(`Wrong range for ${mode}`);
    click(app, stop);
    await sleep(100);
  }
  click(app, '[data-part="Timeline.Start"]');
  click(app, play);
  await until(
    () => Number(seek.getAttribute("aria-valuenow")) >= 1,
    "Advance to B",
  );
  click(app, '[data-part="Timeline.End"]');
  await until(() => loopCount() > 0, "A/B wrap", 5000);
  click(app, stop);
  await sleep(80);
  click(app, '[data-part="Transport.Loop"]');
  await sleep(80);
  tempo.value = "80";
  tempo.dispatchEvent(new win.Event("change", { bubbles: true }));
  click(app, play);
  await until(() => app.querySelector(pause), "Start before mutation");
  win.confirm = () => true;
  click(app, '[data-part="Playlist.Clear"]');
  await sleep(150);
  if (
    !app.querySelector(pause) ||
    !app.querySelector<HTMLButtonElement>('[data-part="Playlist.Clear"]')
      ?.disabled
  )
    throw Error("Clearing did not preserve the detached active entry");
  await until(
    () => !app.querySelector(pause),
    "Detached entry did not finish",
    6000,
  );
  await report(
    "Entry, session and A/B loops · clear while playing · detached completion",
  );
  const mixedEntries = [8, 0, 4, 1, 7].map((i) => matrix.playlist.entries[i]);
  const mixed = new win.DataTransfer();
  mixed.items.add(
    new win.File(
      [
        JSON.stringify({
          playlist: {
            entries: mixedEntries,
            activeEntryId: mixedEntries[0]?.id,
          },
        }),
      ],
      "mixed.json",
      { type: "application/json" },
    ),
  );
  file.files = mixed.files;
  file.dispatchEvent(new win.Event("change", { bubbles: true }));
  await until(
    () => app.querySelector("h1")?.textContent?.includes("Seconds"),
    "Initial mixed study",
  );
  tempo.value = "240";
  tempo.dispatchEvent(new win.Event("change", { bubbles: true }));
  click(app, 'button[title="Set playback speed to 2×"]');
  if (app.querySelector('[data-part="Transport.Loop"].option-active'))
    click(app, '[data-part="Transport.Loop"]');
  await diagnostics();
  const record =
    action(app, "Replace with new session") ??
    action(app, "Start diagnostic pass");
  if (!record) throw Error("No mixed pass");
  record.click();
  await until(() => app.querySelector(pause), "Mixed start");
  await until(() => !app.querySelector(pause), "Mixed finish", 35000);
  await diagnostics();
  const endStudy = action(app, "Download JSON");
  if (!endStudy) throw Error("Missing final mixed export");
  endStudy.click();
  const ending = JSON.parse(await exported.text());
  if (
    ending.listener.segments.length !== mixedEntries.length ||
    ending.practice?.loops.length !== 2 ||
    mixedEntries.some(
      (e, i) =>
        ending.listener.segments[i]?.entryId !== e?.id ||
        ending.listener.segments[i]?.dropped,
    )
  )
    throw Error("Lost mixed segments");
  await report(
    "Verified mixed start and finish with scale → Ember Steps → scale",
  );
  click(app, '[data-part="Settings.Close"]');
  await sleep(80);
  const handover = new win.DataTransfer();
  handover.items.add(
    new win.File([JSON.stringify(guitar)], "listener-guitar.json", {
      type: "application/json",
    }),
  );
  file.files = handover.files;
  file.dispatchEvent(new win.Event("change", { bubbles: true }));
  await until(
    () =>
      Number(
        app
          .querySelector('[data-part="Timeline.Seek"]')
          ?.getAttribute("aria-valuemax"),
      ) === 292,
    "Guitar handover playlist import",
  );
  await report("Guitar playlist imported · 292 beats");
  click(app, '[data-part="Playlist.Clear"]');
  await sleep(100);
  click(app, '[data-part="Routine.Open"]');
  await sleep(100);
  click(app, '[data-part="Routine.Queue"]');
  await sleep(40);
  const queueTab = app.querySelector<HTMLButtonElement>(
    '[data-part="Routine.Queue"]',
  );
  queueTab?.focus();
  for (const [key, view] of [
    ["ArrowRight", "library"],
    ["Home", "queue"],
    ["End", "library"],
    ["ArrowLeft", "queue"],
    ["ArrowRight", "library"],
  ] as const) {
    app.activeElement?.dispatchEvent(
      new win.KeyboardEvent("keydown", {
        key,
        bubbles: true,
        cancelable: true,
      }),
    );
    await sleep(35);
    const focused = app.activeElement;
    if (
      focused?.id !== `routine-${view}` ||
      focused.getAttribute("aria-selected") !== "true" ||
      focused.getAttribute("tabindex") !== "0" ||
      app.querySelector("#routine-panel")?.getAttribute("aria-labelledby") !==
        focused.id
    )
      throw Error(`Playlist keyboard navigation ${key}`);
  }
  await report("Queue and Library keyboard focus and selection verified");
  await until(
    () => app.querySelector('[data-part="Routine.Filter.warmup"]'),
    "Warm-ups",
  );
  click(app, '[data-part="Routine.Filter.warmup"]');
  await until(
    () => app.querySelector('[aria-label="Add Guitar Validation"]'),
    "Guitar Validation",
  );
  click(app, '[aria-label="Add Guitar Validation"]');
  await until(
    () =>
      app
        .querySelector('[data-part="Timeline.Seek"]')
        ?.getAttribute("aria-valuemax") === "292",
    "Guitar warm-up timeline",
  );
  await report("Guitar Validation added from Warm-ups · 292 beats");
  click(app, '[data-part="Routine.Close"]');
  await sleep(100);
  click(app, '[data-part="Playlist.Clear"]');
  await sleep(100);
  click(app, '[data-part="Routine.Open"]');
  await sleep(100);
  click(app, '[data-part="Routine.Browse"]');
  await until(
    () => app.querySelector('[data-part="Routine.Filter.warmup"]'),
    "Fret check library",
  );
  click(app, '[data-part="Routine.Filter.warmup"]');
  await until(
    () => app.querySelector('[aria-label="Add 12-Bar Blues in A"]'),
    "Blues preset",
  );
  click(app, '[aria-label="Add 12-Bar Blues in A"]');
  await until(
    () =>
      app
        .querySelector('[data-part="Timeline.Seek"]')
        ?.getAttribute("aria-valuemax") === "48" &&
      app.querySelector<HTMLInputElement>('[aria-label="Tempo"]')?.value ===
        "90",
    "Blues preset timeline and tempo",
  );
  await report("12-Bar Blues in A · 48 beats at 90 BPM");
  click(app, '[data-part="Routine.Close"]');
  await sleep(100);
  click(app, '[data-part="Playlist.Clear"]');
  await sleep(100);
  click(app, '[data-part="Routine.Open"]');
  await sleep(100);
  click(app, '[data-part="Routine.Browse"]');
  await until(
    () => app.querySelector('[data-part="Routine.Filter.warmup"]'),
    "Reopen warm-ups",
  );
  click(app, '[data-part="Routine.Filter.warmup"]');
  await until(
    () => app.querySelector('[aria-label="Add Fret & Chord Check"]'),
    "Fret check warm-up",
  );
  click(app, '[aria-label="Add Fret & Chord Check"]');
  await until(
    () =>
      app
        .querySelector('[data-part="Timeline.Seek"]')
        ?.getAttribute("aria-valuemax") === "108",
    "Fret check duration",
  );
  if (
    app.querySelector<HTMLInputElement>('[aria-label="Tempo"]')?.value !== "60"
  )
    throw Error("Fret check tempo");
  await report("Fret & Chord Check · 108 beats at 60 BPM");
  click(app, '[data-part="Routine.Close"]');
  await sleep(100);
  click(app, 'button[title="Set playback speed to 1×"]');
  await diagnostics();
  for (const delay of ["detuned", 0.3, 0.7, 0, 0.2] as const) {
    // Pausing the transport does not stop the previous synthetic microphone pluck.
    await sleep(500);
    const bassPass =
      action(app, "Replace with new session") ??
      action(app, "Start diagnostic pass");
    if (!bassPass) throw Error("Missing bass diagnostic pass");
    bassPass.click();
    await until(() => app.querySelector(pause), "Bass diagnostic playback");
    await sleep(200);
    if (delay === "detuned") {
      canvasLabels.clear();
      const intercept = proto.fillText;
      proto.fillText = function (text, ...args) {
        canvasLabels.add(text);
        intercept.call(this, text, ...args);
      };
      try {
        tone(40.43);
        await until(
          () => canvasLabels.has("Heard · E2"),
          "Neutral pitch label",
          1100,
        ).catch(async (error: unknown) => {
          const observed = [...canvasLabels].filter((t) =>
            /Heard|Wrong|Perfect|Late|Early/.test(t),
          );
          const input = {
            observed,
            cue: cue(),
            state: source.state,
            rate: source.sampleRate,
            track: stream.stream.getAudioTracks()[0]?.readyState,
            view: app
              .querySelector('[data-part="Stage"]')
              ?.getAttribute("data-view"),
          };
          click(app, play);
          await diagnostics();
          action(app, "Download JSON")?.click();
          if (!exported) throw error;
          const loop = JSON.parse(await exported.text()).loops[0];
          await report(
            JSON.stringify({
              ...input,
              attempts: loop?.attempts,
              target: loop?.notes?.[0],
            }),
          );
          throw error;
        });
        if (canvasLabels.has("Wrong · E2") || canvasLabels.has("Perfect! · E2"))
          throw Error("Detuned note received a verdict");
        await sleep(300);
        tone(40);
        await until(
          () => canvasLabels.has("Perfect! · E2"),
          "Neutral pitch correction",
          1000,
        );
      } finally {
        proto.fillText = intercept;
      }
    } else playBassFixture(source, stream, delay);
    if (delay !== "detuned" && delay > 0.52)
      await until(
        () => cue() === "Incorrect",
        "Provisional octave rejection",
        1200,
      );
    const failure = await until(
      () => cue() === "Correct",
      `Bass correction (${delay})`,
      1500,
    ).catch((error: unknown) => ({ error, cue: cue() }));
    click(app, play);
    await diagnostics();
    const bassExport = action(app, "Download JSON");
    if (!bassExport) throw Error("Missing bass report");
    bassExport.click();
    const bassReport = JSON.parse(await exported.text()).loops[0];
    if (failure) {
      await report(
        JSON.stringify({
          cue: failure.cue,
          rate: source.sampleRate,
          attempts: bassReport.attempts,
          target: bassReport.notes[0],
        }),
      );
      throw failure.error;
    }
    if (delay === "detuned") {
      const [unclear, correct] = bassReport.attempts;
      if (
        bassReport.attempts.length !== 2 ||
        unclear?.decision !== "unclear" ||
        unclear.heard !== "E2" ||
        correct?.decision !== "monitor" ||
        bassReport.notes[0]?.scored ||
        bassReport.notes[0]?.outcome !== "pitch only"
      )
        throw Error("Neutral event disagrees with pitch report");
      await report("Heard · E2 → Perfect! · E2, first attempt unscored");
      continue;
    }
    if (
      bassReport.notes[0]?.outcome !== "pitch only" ||
      bassReport.notes[0].fret !== 0 ||
      bassReport.attempts[0]?.heard !== "E2" ||
      (delay > 0.52 && bassReport.attempts[0].revisedFrom !== "E3") ||
      (delay === 0.2 && !("revisedFrom" in bassReport.attempts[0])) ||
      bassReport.attempts.length !== 1
    )
      throw Error("Bass report disagrees with corrected pluck");
    await report(
      delay === 0.2
        ? "Low clarity attack → stable E2 · single corrected attempt"
        : delay === 0
          ? "Fourth harmonic dominant · one confirmed E2 entry"
          : `One bass pluck · upper octave → E2 after ${delay}s · one confirmed report entry`,
    );
  }
  click(app, '[data-part="Settings.Close"]');
  await sleep(100);
  click(app, '[data-part="Playlist.Clear"]');
  await sleep(100);
  click(app, '[data-part="Session.Type.Song"]');
  await sleep(80);
  const chooseRhythm = async (selector: string, value: string) => {
    const el = app.querySelector<HTMLSelectElement>(selector);
    if (!el) throw Error(selector);
    el.value = value;
    if (el.value !== value) throw Error(`Missing rhythm option ${value}`);
    el.dispatchEvent(new win.Event("change", { bubbles: true }));
    await sleep(100);
  };
  await chooseRhythm('[data-part="Session.Song"]', "let-ring-68");
  click(app, '[data-part="Session.Rhythm"]');
  await until(
    () => app.querySelector('[aria-label="Song preview"]'),
    "Song rhythm dialog",
  );
  await chooseRhythm(
    '[data-part="Session.RhythmChoice"] select',
    "Pulse accents",
  );
  click(app, '[aria-label="Close song rhythm"]');
  await sleep(100);
  click(app, '[data-part="Session.Add"]');
  await sleep(100);
  click(app, '[data-part="Routine.Open"]');
  await sleep(100);
  click(app, '[data-part="Routine.Queue"]');
  const rowText = () =>
    app.querySelector('[data-part^="Routine.Item."]')?.textContent;
  await until(
    () => rowText()?.includes("Pulse accents"),
    "Queued song accents",
  );
  const search = app.querySelector<HTMLInputElement>(
    '[aria-label="Search rhythms"]',
  );
  if (!search) throw Error("Missing rhythm search");
  search.value = "melody";
  search.dispatchEvent(new win.Event("input", { bubbles: true }));
  await sleep(80);
  const menu = '[data-part="Routine.Rhythm"] select';
  if (app.querySelector(menu)?.textContent?.includes("Punk doubles"))
    throw Error("Rhythm filter");
  await chooseRhythm(menu, "Offbeat accents");
  click(app, '[data-part="Routine.ApplyRhythm"]');
  await until(
    () => rowText()?.includes("Offbeat accents"),
    "Change queued rhythm",
  );
  await chooseRhythm(menu, "");
  click(app, '[data-part="Routine.ApplyRhythm"]');
  await until(() => !rowText()?.includes("accents"), "Restore original rhythm");
  await report("Song rhythm · Let Ring · search, apply and restore");
  await source.close();
  await checkMockLoop(host);
  host.src = "/";
  await until(
    () =>
      host.contentDocument?.querySelector("#app > main")?.textContent ===
      "home",
    "Home placeholder",
  );
  if (host.contentDocument?.querySelector(".practice-app"))
    throw Error("Player on home");
  await report("Home · placeholder only");
  host.src = "/classic";
  await until(
    () => host.contentDocument?.querySelector(play),
    "Standalone practice",
  );
  const standalone = host.contentDocument;
  if (
    !standalone?.querySelector('[data-part="Stage.Lane"]') ||
    standalone.querySelector(".practice-app.lab")
  )
    throw Error("Missing classic standalone app");
  click(standalone, play);
  await until(() => standalone.querySelector(pause), "Standalone play");
  click(standalone, play);
  await until(() => !standalone.querySelector(pause), "Standalone pause");
  // Keep bulk offline rendering out of the timing-sensitive microphone checks.
  const { guitarFidelity } = await import("./guitar-fidelity");
  const measurements = await guitarFidelity();
  await report(
    `Offline guitar · ${measurements.length} cases · peak ${Math.max(...measurements.map((row) => row.peak)).toFixed(3)} · silent after cutoff`,
  );
  await report(
    "PASS · Playlist, continuous input, export, seek, reset, Mock Loop and standalone",
  );
}
void run().catch((e) => report(`FAIL · ${String(e)}`));

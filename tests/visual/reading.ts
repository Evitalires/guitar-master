import { mount } from "svelte";
import StyleguideView from "../../src/ui/StyleguideView.svelte";
import "../../src/ui/styles/theme.css";

const fixture = document.getElementById("fixture");
if (!fixture) throw Error("Missing fixture");
const query = new URLSearchParams(location.search);
// Emulate only the motion preference, scoped to this diagnostics page.
if (query.has("reduce")) {
  const match = window.matchMedia.bind(window);
  window.matchMedia = (q) =>
    match(q === "(prefers-reduced-motion: reduce)" ? "all" : q);
}
mount(StyleguideView, { target: fixture });

function one<T extends HTMLElement = HTMLElement>(selector: string) {
  const node = document.querySelector<T>(`#sg-mock-loop ${selector}`);
  if (!node) throw Error(`Missing Mock Loop element: ${selector}`);
  return node;
}

function occurrence(node: HTMLElement) {
  const { eventId, lap, traversal } = node.dataset;
  return [eventId, lap, traversal].join("/");
}

/** Run in the console during playback. Report missing events instead of assuming a frame rate. */
export async function observeReading(ms = 5000) {
  const start = performance.now();
  let previous = "";
  let mismatches = 0;
  let frames = 0;
  let moves = 0;
  const samples: {
    key: string;
    frame: string;
    transform: string;
    ms: number;
  }[] = [];
  while (performance.now() - start < ms) {
    const now = await new Promise<number>((resolve) =>
      requestAnimationFrame(resolve),
    );
    // A camera edit can re-register Canvas after the observer in the same frame.
    // Read the completed set of callbacks, never the gap between two of them.
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    const track = one(".rv-track");
    const other = one(":is(.neck-svg,canvas)");
    const key = occurrence(track);
    if (occurrence(other) !== key) mismatches++;
    if (one(".sg-highway-stage").dataset.transition === "moving") moves++;
    frames++;
    if (key !== previous) {
      samples.push({
        key,
        frame: one("details:last-of-type .sg-readout").textContent ?? "",
        transform: track.style.transform,
        ms: Math.round(now - start),
      });
      previous = key;
    }
  }
  return { frames, mismatches, moves, samples };
}

export function readingGeometry() {
  const rect = (selector: string) =>
    document
      .querySelector(`#sg-mock-loop ${selector}`)
      ?.getBoundingClientRect();
  const count = document.querySelector<SVGTextElement>(
    "#sg-mock-loop .subdivision-label",
  );
  const control = one(".sg-mock-toolbar button");
  const box = control.getBoundingClientRect();
  return {
    width: innerWidth,
    height: innerHeight,
    mode: one(".sg-highway-stage").dataset.view,
    lines: document.querySelectorAll("#sg-mock-loop .staff-line").length,
    strings: document.querySelectorAll("#sg-mock-loop .string-letter").length,
    staff: rect(".rhythm-svg")?.height,
    head: rect(".note-head")?.height,
    countPx: count
      ? Number.parseFloat(getComputedStyle(count).fontSize) *
        (count.getScreenCTM()?.d ?? 1)
      : undefined,
    tab: rect("canvas")?.height,
    control: box.height,
    controlVisible: box.top >= 0 && box.bottom <= innerHeight,
    controlFont: getComputedStyle(control).fontSize,
  };
}

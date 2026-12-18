import { mount, unmount } from "svelte";
import type { MockHighwayScene } from "../../src/renderer/highway-mock";
import { stringDepth } from "../../src/renderer/highway-projection";
import {
  GESTURE_STUDY,
  songHighwayScene,
} from "../../src/renderer/highway-songs";
import { PlaybackClock } from "../../src/renderer/playback-clock";
import HighwayCanvas from "../../src/ui/components/HighwayCanvas.svelte";
import "../../src/ui/styles/theme.css";

function check(value: unknown, message: string): asserts value {
  if (!value) throw new Error(message);
}
function one<T extends Element = HTMLElement>(
  parent: ParentNode,
  selector: string,
) {
  const node = parent.querySelector<T>(selector);
  check(node, `Missing ${selector}`);
  return node;
}
const report = one(document, "#report");
const frame = () =>
  new Promise<number>((resolve) => requestAnimationFrame(resolve));
async function settle() {
  await frame();
  await frame();
  await frame();
}

// Rasterize the real, styled subtree in design pixels. Strip only ancestor
// placement and scale, which are checked separately on the live elements.
async function pixels(pill: Element) {
  const copy = pill.cloneNode(true) as Element;
  const nodes = [copy, ...copy.querySelectorAll("*")];
  for (const [i, source] of [pill, ...pill.querySelectorAll("*")].entries()) {
    const style = getComputedStyle(source);
    const css = Array.from(
      style,
      (key) => `${key}:${style.getPropertyValue(key)}`,
    ).join(";");
    nodes[i]?.setAttribute("style", css);
  }
  const body = new XMLSerializer().serializeToString(copy);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="140" height="59"><foreignObject x="4" y="4" width="132" height="51" overflow="visible">${body}</foreignObject></svg>`;
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  const ctx = document.createElement("canvas").getContext("2d");
  check(ctx, "Canvas required");
  ctx.drawImage(image, 0, 0);
  const data = ctx.getImageData(0, 0, 140, 59).data;
  check(
    data.filter((v, i) => i % 4 === 3 && v > 0).length > 5000,
    "Empty raster",
  );
  return data;
}

let comparisons = 0;
async function compare(reference: Element, actual: Element) {
  const name = reference.getAttribute("aria-label");
  check(
    name && name === actual.getAttribute("aria-label"),
    `Wrong gesture for ${name}`,
  );
  const rect = actual.getBoundingClientRect();
  const scale = rect.width / 132;
  check(
    scale > 0 && Math.abs(rect.height - 51 * scale) < 0.1,
    `Distorted ${name}`,
  );
  const face = one(actual, ".pill-face").getBoundingClientRect();
  check(Math.abs(face.height - 44 * scale) < 0.1, `Wrong relief for ${name}`);
  for (const selector of [".badge", ".symbol", ".sym"]) {
    const mark = one(actual, selector).getBoundingClientRect();
    check(
      mark.width > 0 &&
        mark.height > 0 &&
        mark.left >= face.left &&
        mark.right <= face.right &&
        mark.top >= face.top &&
        mark.bottom <= face.bottom,
      `Escaped ${selector} for ${name}`,
    );
  }
  const [expected, received] = await Promise.all([
    pixels(reference),
    pixels(actual),
  ]);
  const differences = expected.reduce(
    (sum, value, i) => sum + Number(value !== received[i]),
    0,
  );
  check(!differences, `${name} differs by ${differences} RGBA channels`);
  comparisons++;
}

const visible = ".gesture:not([hidden]) .pill";
async function checkMock() {
  const viewport = one<HTMLIFrameElement>(document, "iframe");
  await new Promise<void>((resolve) => {
    viewport.onload = () => resolve();
    viewport.src = "/uistyleguide#sg-mock-loop";
  });
  const guide = viewport.contentDocument;
  check(guide, "Expected same-origin guide");
  await guide.fonts.ready;
  const mock = one(guide, "#sg-mock-loop");
  const samples = [
    ...guide.querySelectorAll<HTMLElement>(".sg-highway-techniques .pill"),
  ];
  check(samples.length === 9, "Expected nine specimens");
  const select = async (selector: string, value: string) => {
    const control = one<HTMLSelectElement>(mock, selector);
    control.value = value;
    check(control.value === value, `Missing option ${value}`);
    control.dispatchEvent(new Event("change", { bubbles: true }));
    await settle();
  };
  await select('select[aria-label="Song"]', "gestures");
  const seek = (value: number) =>
    select("select:has(option[selected][disabled])", String(value));
  const beats = [16, 18, 19, 20, 22, 24, 26, 28, 30];
  for (const [width, height, mode] of [
    [1152, 720, "tab"],
    [844, 390, "standard-tab"],
    [390, 844, "tab"],
  ] as const) {
    viewport.width = String(width);
    viewport.height = String(height);
    await select('select[aria-label="View"]', mode);
    for (const [index, q] of beats.entries()) {
      await seek(q);
      const sample = samples[index];
      check(sample, "Missing specimen");
      const lane = one(mock, ".lane").getBoundingClientRect();
      const [live, next] = [...mock.querySelectorAll(visible)].filter(
        (pill) => pill.getBoundingClientRect().left >= lane.left,
      );
      check(live, "Missing current gesture");
      await compare(sample, live);
      if (q === 18 || q === 28) {
        check(
          next &&
            next.getBoundingClientRect().left >
              live.getBoundingClientRect().right + 1,
          `No gap at q${q}`,
        );
      }
    }
    report.textContent += `\n${width} × ${height} · ${mode} · 9 match`;
  }
  await seek(16);
  const preview = one<HTMLDetailsElement>(
    mock,
    'details:has(option[value="wrong"])',
  );
  preview.open = true;
  for (const [scenario, button, state] of [
    ["on-time", "Hit / Active", "hit"],
    ["wrong", "Missed", "missed"],
  ] as const) {
    await select('select:has(option[value="wrong"])', scenario);
    const choice = [
      ...guide.querySelectorAll<HTMLButtonElement>(
        ".sg-technique-state-panel button",
      ),
    ].find((b) => b.textContent.trim() === button);
    check(choice, `Missing ${button}`);
    choice.click();
    await new Promise((resolve) => setTimeout(resolve, 240));
    const live = one(mock, visible);
    check(
      live.dataset.state === state,
      `Expected ${state}, received ${live.dataset.state}`,
    );
    await compare(one(guide, ".sg-technique-preview .pill"), live);
  }
  report.textContent +=
    "\nSimulated hit and miss match the interactive showcase";
  return samples;
}

async function checkLanes(samples: HTMLElement[]) {
  const slide = songHighwayScene(GESTURE_STUDY).techniques?.[0];
  const reference = samples[0];
  check(slide && reference, "Missing slide");
  const durations = [0.25, 0.5, 1, 2, 3, 4];
  const techniques = durations.map((duration, i) => ({
    ...slide,
    id: String(i),
    x: 0,
    z: stringDepth(i),
    duration,
    positions: slide.positions.map((p) => ({ ...p, duration: duration / 2 })),
  }));
  const scene: MockHighwayScene = {
    loopBeats: 12,
    techniques,
    chords: [],
    notes: [],
  };
  const target = one(document, "#fixture");
  target.style.width = "814px";
  for (const pitch of [0, 1]) {
    const clock = new PlaybackClock({ loopBeats: 12, bpm: 60, playing: false });
    const view = mount(HighwayCanvas, {
      target,
      props: {
        ariaLabel: "Adjacent slides",
        mode: "scene",
        height: 240,
        scene,
        clock,
        pitch,
        playing: true,
        showTimingBadge: false,
        showJumpArc: false,
      },
    });
    await settle();
    const pills = [...target.querySelectorAll<HTMLElement>(visible)];
    check(pills.length === 6, "Missing simultaneous gesture");
    const lane = one(target, ".lane").getBoundingClientRect();
    let limit = lane.bottom;
    for (const pill of pills) {
      const rect = pill.getBoundingClientRect();
      check(
        rect.top >= lane.top && rect.bottom < limit,
        `Collision at pitch ${pitch}`,
      );
      check(pill.dataset.state === "active", "Active playback missing");
      limit = rect.top;
    }
    const first = pills[0];
    check(first, "Missing low E");
    const before = first.getBoundingClientRect();
    clock.seek(0.5, performance.now());
    await settle();
    const after = first.getBoundingClientRect();
    check(
      Math.abs(before.left - after.left - 40) < 0.1 &&
        Math.abs(before.width - after.width) < 0.01,
      "Half beat movement changed geometry",
    );
    await new Promise((resolve) => setTimeout(resolve, 240));
    await compare(reference, first);
    await unmount(view);
  }
  report.textContent +=
    "\nSix adjacent strings · ¼ to 4 beats · two camera limits · 40 px per half beat";
}

try {
  const specimens = await checkMock();
  await checkLanes(specimens);
  report.textContent = `PASS · ${comparisons} raster comparisons${report.textContent.slice(8)}`;
  report.dataset.result = "pass";
} catch (error) {
  report.dataset.result = "fail";
  report.textContent += `\nFAIL · ${error}`;
  throw error;
}

import { strict as assert } from "node:assert";
import { buildEngraving } from "../../src/engraving/engraver";
import { bindEngravingPlayback } from "../../src/engraving/playback";
import { renderEngravingSvg } from "../../src/engraving/svg";
import { createTemporalProjection } from "../../src/engraving/temporal";
import { PlaybackClock } from "../../src/renderer/playback-clock";
import { FIGURES, PHRASE } from "../../src/ui/styleguide-writing";

let failed = 0;
function check(name: string, run: () => void): void {
  try {
    run();
    console.log(`PASS ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`FAIL ${name}: ${String(error)}`);
  }
}

function view(svg: string): { left: number; right: number; width: number } {
  const values = svg
    .match(/viewBox="([^"]+)"/)?.[1]
    ?.split(/\s+/)
    .map(Number);
  assert.ok(values && values.length === 4 && values.every(Number.isFinite));
  const left = values[0] ?? 0;
  const width = values[2] ?? 0;
  assert.ok(width > 0);
  return { left, right: left + width, width };
}

const projection = createTemporalProjection({
  startX: 96,
  beatWidth: 32,
  endPadding: 10,
});

check("A1: long chord stays within static sheet", () => {
  const chart = {
    ...FIGURES,
    chords: [{ bar: 0, name: "F♯m7♭5(add11)/C♯" }],
  };
  const layout = buildEngraving(chart, { projection, staffSpace: 10 });
  const chord = layout.annotations.find((a) => a.kind === "chord");
  assert.ok(chord);
  assert.ok(chord.bounds.right > projection.designWidth(chart.loopBeats));
  const svg = renderEngravingSvg(layout);
  const box = view(svg);
  assert.ok(box.right >= chord.bounds.right - 0.001, "clipped chord");
  assert.equal(layout.width, projection.designWidth(chart.loopBeats));
  assert.equal(chord.x, projection.xAt(0));
  assert.ok(svg.includes('preserveAspectRatio="xMinYMin meet"'));
});

check("A2: measured negative bearing is not clipped", () => {
  const layout = buildEngraving(FIGURES, {
    projection,
    staffSpace: 8,
    measureAnnotationText: (kind) =>
      kind === "count"
        ? { left: -140.125, right: 5, top: -9, bottom: 3 }
        : undefined,
  });
  const leftmost = Math.min(...layout.annotations.map((a) => a.bounds.left));
  assert.ok(leftmost < 0);
  const svg = renderEngravingSvg(layout);
  assert.ok(view(svg).left <= leftmost + 0.001, "clipped left bearing");
  for (const event of layout.events) {
    assert.equal(event.temporalAnchorX, projection.xAt(event.beat));
  }
});

check("B1: a single selected non-zero lap is translated", () => {
  const layout = buildEngraving(PHRASE);
  const svg = renderEngravingSvg(layout, {
    scrolling: true,
    fixedSize: true,
    laps: [2],
  });
  const match = svg.match(
    /data-lap-offset="2"[^>]*transform="translate\(\s*([\d.]+)[,\s]+0(?:\.0+)?\s*\)"/,
  );
  assert.ok(match, "missing translated lap 2");
  assert.ok(
    Math.abs(
      Number(match[1]) - 2 * PHRASE.loopBeats * layout.projection.beatWidth,
    ) < 0.01,
  );
  assert.equal(view(svg).left, 0);
  assert.ok(!svg.includes('data-layer="clef"'));
});

check(
  "B2: existing lap-zero and multiple-lap coordinates remain stable",
  () => {
    const layout = buildEngraving(PHRASE);
    const expected =
      layout.viewBox.width + 2 * PHRASE.loopBeats * layout.projection.beatWidth;
    const svg = renderEngravingSvg(layout, {
      scrolling: true,
      laps: [0, 1, 2],
    });
    assert.ok(Math.abs(view(svg).width - expected) < 0.01);
    assert.equal(svg.match(/data-lap-offset="/g)?.length, 3);
    assert.equal(
      view(renderEngravingSvg(layout, { laps: [0], scrolling: true })).left,
      0,
    );
  },
);

function bindFixture() {
  const track = {
    style: { transform: "" },
    dataset: {} as Record<string, string>,
  };
  const root = {
    querySelector: (selector: string) =>
      selector === ".b2-track" ? track : null,
    querySelectorAll: () => [
      { dataset: { eventId: "one", beat: "0", attack: "true" } },
    ],
  } as unknown as HTMLElement;
  const clock = new PlaybackClock({ loopBeats: 4, bpm: 60, playing: true }, 0);
  const callbacks: ((now: number) => void)[] = [];
  const cancelled: number[] = [];
  const handle = bindEngravingPlayback({
    root,
    clock,
    playing: true,
    now: () => 0,
    requestFrame: (callback) => {
      callbacks.push(callback);
      return callbacks.length - 1;
    },
    cancelFrame: (id) => cancelled.push(id),
  });
  return { handle, track, callbacks, cancelled };
}

check("C1: stop cancels a valid frame handle of zero exactly once", () => {
  const { handle, cancelled } = bindFixture();
  handle.stop();
  handle.stop();
  assert.deepEqual(cancelled, [0]);
});

check("C2: disposed binding cannot repaint or schedule", () => {
  const { handle, track, callbacks } = bindFixture();
  const before = JSON.stringify(track);
  handle.stop();
  assert.equal(handle.paint(1000), null);
  callbacks[0]?.(2000);
  assert.equal(JSON.stringify(track), before);
  assert.equal(callbacks.length, 1);
});

console.log(`GM01 public: ${6 - failed}/6 passed`);
if (failed > 0) process.exitCode = 1;

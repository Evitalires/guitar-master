import { describe, expect, it } from "bun:test";
import {
  ANNOTATION_POLICIES,
  type AnnotationPolicyId,
  type EngravingLayout,
  buildEngraving,
  composeEngraving,
  validateChart,
} from "../src/engraving/engraver";
import {
  bindEngravingPlayback,
  playbackFrame,
} from "../src/engraving/playback";
import { planReviewStage } from "../src/engraving/stage-layout";
import {
  engravingDescription,
  renderEngravingHeader,
  renderEngravingSvg,
} from "../src/engraving/svg";
import {
  EVALUATION_PROJECTION,
  MOCK_LOOP_PROJECTION,
  createTemporalProjection,
  playheadX,
  trackTransform,
} from "../src/engraving/temporal";
import {
  SONG_BEAT_WIDTH,
  SONG_START_X,
  previewLaps,
} from "../src/renderer/highway-projection";
import {
  EM_STUDY,
  GESTURE_STUDY,
  VOICE_STUDY,
} from "../src/renderer/highway-songs";
import { PlaybackClock } from "../src/renderer/playback-clock";
import { loopSection } from "../src/renderer/player-lab";
import {
  type RhythmChart,
  type RhythmChartEvent,
  songRhythmChart,
} from "../src/renderer/rhythm-chart";
import { FIGURES, PHRASE } from "../src/ui/styleguide-writing";

const CHARTS = {
  figures: FIGURES,
  phrase: PHRASE,
  voices: songRhythmChart(VOICE_STUDY),
  em: songRhythmChart(loopSection(EM_STUDY, 0, 8)),
  gestures: songRhythmChart(GESTURE_STUDY),
} as const;

function engrave(
  chart: RhythmChart = PHRASE,
  staffSpace = 10,
  policy: AnnotationPolicyId = "full",
): EngravingLayout {
  return buildEngraving(chart, {
    projection: EVALUATION_PROJECTION,
    staffSpace,
    policy,
  });
}

function assertNoAnnotationCollisions(layout: EngravingLayout): void {
  const { annotations, staffBand } = layout;
  for (const [index, annotation] of annotations.entries()) {
    expect(
      annotation.bounds.bottom <= staffBand.top ||
        annotation.bounds.top >= staffBand.bottom,
    ).toBe(true);
    for (const other of annotations.slice(index + 1)) {
      const overlaps =
        annotation.bounds.left < other.bounds.right - 0.001 &&
        annotation.bounds.right > other.bounds.left + 0.001 &&
        annotation.bounds.top < other.bounds.bottom - 0.001 &&
        annotation.bounds.bottom > other.bounds.top + 0.001;
      expect(overlaps).toBe(false);
    }
  }
}

function firstEvent(chart: RhythmChart, id: string): RhythmChartEvent {
  const event = chart.events.find((candidate) => candidate.id === id);
  if (!event) throw new Error(`Missing fixture event ${id}`);
  return event;
}

describe("B2 chart validation", () => {
  it("accepts the canonical fixtures", () => {
    for (const chart of Object.values(CHARTS)) validateChart(chart);
    expect(ANNOTATION_POLICIES.full.measure).toBe(true);
    expect(ANNOTATION_POLICIES.compact.measure).toBe(true);
    expect(ANNOTATION_POLICIES.compact.lyrics).toBe(false);
    expect(ANNOTATION_POLICIES.minimal.measure).toBe(false);
    for (const policy of Object.values(ANNOTATION_POLICIES)) {
      expect(policy.techniques).toBe(true);
      expect(policy.tuplets).toBe(true);
      expect(policy.accents).toBe(true);
    }
  });

  it("fails loudly for unsupported musical data", () => {
    const duplicate = {
      ...PHRASE,
      events: [...PHRASE.events, firstEvent(PHRASE, "flat")],
    };
    expect(() => validateChart(duplicate)).toThrow(
      "Duplicate chart event id: flat",
    );
    expect(() => validateChart({ ...PHRASE, loopBeats: 0 })).toThrow(
      "Chart loopBeats must be finite and positive",
    );
    expect(() =>
      validateChart({
        ...PHRASE,
        events: PHRASE.events.map((event) =>
          event.id === "flat"
            ? ({ ...event, value: 32 } as unknown as RhythmChartEvent)
            : event,
        ),
      }),
    ).toThrow("Unsupported note value 32 on event flat");
    expect(() =>
      validateChart({
        ...PHRASE,
        events: PHRASE.events
          .map((event) =>
            event.id === "flat" ? { ...event, tuplet: "flat" } : event,
          )
          .filter((event) => event.id !== "natural"),
      }),
    ).toThrow("Unsupported tuplet group flat: expected a triplet");
    expect(() =>
      validateChart({
        ...PHRASE,
        events: PHRASE.events.map((event) =>
          event.id === "continue"
            ? { ...event, tieFrom: "missing-source" }
            : event,
        ),
      }),
    ).toThrow("Missing tie source missing-source for event continue");
    expect(() => validateChart({ ...PHRASE, pickup: 4 })).toThrow(
      "Chart pickup must be within one bar",
    );
    expect(() => validateChart({ ...PHRASE, timeSignature: [10, 4] })).toThrow(
      "Unsupported time signature digit: 10",
    );
  });

  it("enforces the legibility floor and ceiling for staff space", () => {
    expect(() => engrave(PHRASE, 5.9)).toThrow(
      "staffSpace must be finite and at least 6 design px",
    );
    expect(() => engrave(PHRASE, 14.1)).toThrow(
      "staffSpace above 14 design px is not part of B2",
    );
    expect(() => engrave(PHRASE, Number.NaN)).toThrow(
      "staffSpace must be finite and at least 6 design px",
    );
    expect(engrave(PHRASE, 6).staffSpace).toBe(6);
    expect(engrave(PHRASE, 14).staffSpace).toBe(14);
  });
});

describe("B2 musical correctness", () => {
  it("keeps tied continuations silent and resolves the sounding attack", () => {
    const hold = firstEvent(PHRASE, "hold");
    const continuation = firstEvent(PHRASE, "continue");
    expect(continuation.attack).toBe(false);
    expect(continuation.tieFrom).toBe(hold.id);
    const layout = engrave(PHRASE);
    const svg = renderEngravingSvg(layout);
    expect(svg.match(/class="b2-tie"/g)?.length).toBe(1);
    const events = PHRASE.events.map((event) => ({
      id: event.id,
      beat: event.beat,
      attack: event.attack,
    }));
    const atTie = playbackFrame(
      { absoluteBeat: 3, beat: 3, lap: 0, traversal: 0 },
      events,
      MOCK_LOOP_PROJECTION,
    );
    expect(atTie.activeEventId).toBe("hold");
  });

  it("groups triplets, beams and a single tuplet bracket", () => {
    const layout = engrave(PHRASE);
    const tuplets = layout.annotations.filter(
      (annotation) => annotation.kind === "tuplet",
    );
    expect(tuplets).toHaveLength(1);
    expect(tuplets[0]?.text).toBe("3");
    const members = PHRASE.events.filter((event) => event.tuplet === "flat");
    expect(members).toHaveLength(3);
    expect(layout.metrics.beamCount).toBeGreaterThan(0);
    for (const member of members) {
      expect(member.beam).toBe("flat");
    }
  });

  it("separates chord heads and close seconds from their temporal anchor", () => {
    const layout = engrave(CHARTS.voices);
    const displaced = layout.events.filter(
      (event) => Math.abs(event.glyphAnchor.x - event.temporalAnchorX) > 0.5,
    );
    expect(displaced.length).toBeGreaterThan(0);
    for (const event of layout.events) {
      expect(event.temporalAnchorX).toBeCloseTo(
        EVALUATION_PROJECTION.xAt(event.beat),
        9,
      );
    }
    const onset = layout.onsets.find(
      (candidate) => candidate.eventIds.length > 1,
    );
    expect(onset).toBeDefined();
    expect(onset?.eventIds.length).toBeGreaterThan(1);
    for (const id of onset?.eventIds ?? []) {
      const event = layout.events.find((candidate) => candidate.id === id);
      expect(event?.interactive).toEqual(onset?.interactive);
      expect(event?.temporalAnchorX).toBeCloseTo(
        onset?.temporalAnchorX ?? Number.NaN,
        9,
      );
    }
    const low = layout.events.find(
      (event) => event.lowWrittenStep !== undefined,
    );
    const high = layout.events.find(
      (event) => event.highWrittenStep !== undefined,
    );
    expect(low?.lowWrittenStep).toBeDefined();
    expect(high?.highWrittenStep).toBeDefined();
  });

  it("preserves technique ranges and labels", () => {
    const em = engrave(CHARTS.em);
    expect(em.ranges.map((range) => `${range.kind}:${range.label}`)).toEqual([
      "link:H",
      "link:P",
    ]);
    expect(
      em.annotations.filter((annotation) => annotation.kind === "technique"),
    ).toHaveLength(2);
    const gestures = engrave(CHARTS.gestures);
    expect(gestures.ranges.some((range) => range.kind === "mute")).toBe(true);
    expect(gestures.ranges.some((range) => range.kind === "internal")).toBe(
      true,
    );
    const sustainedMute = gestures.ranges.find(
      (range) => range.kind === "mute" && range.members.length === 2,
    );
    expect(sustainedMute).toBeDefined();
  });

  it("keeps guitar notation one octave above concert without moving time", () => {
    const guitar = buildEngraving(PHRASE, {
      projection: EVALUATION_PROJECTION,
      staffSpace: 10,
      pitch: "guitar",
    });
    const concert = buildEngraving(PHRASE, {
      projection: EVALUATION_PROJECTION,
      staffSpace: 10,
      pitch: "concert",
    });
    expect(guitar.events.map((event) => event.temporalAnchorX)).toEqual(
      concert.events.map((event) => event.temporalAnchorX),
    );
    for (const [index, event] of guitar.events.entries()) {
      const concertEvent = concert.events[index];
      expect(concertEvent).toBeDefined();
      if (event.lowWrittenStep === undefined) continue;
      expect((concertEvent?.lowWrittenStep ?? 0) + 7).toBe(
        event.lowWrittenStep,
      );
      expect(event.ink.top).toBeLessThan(concertEvent?.ink.top ?? 0);
    }
    expect(engravingDescription(guitar)).toContain(
      "written one octave above sounding pitch",
    );
    expect(engravingDescription(concert)).toContain("concert pitch");
  });
});

describe("B2 anchors, bounds and collision rows", () => {
  it("derives every temporal anchor from the shared projection", () => {
    for (const chart of Object.values(CHARTS)) {
      const layout = buildEngraving(chart, {
        projection: MOCK_LOOP_PROJECTION,
        staffSpace: 6,
      });
      expect(layout.width).toBe(
        MOCK_LOOP_PROJECTION.designWidth(chart.loopBeats),
      );
      for (const event of layout.events) {
        expect(event.temporalAnchorX).toBeCloseTo(
          MOCK_LOOP_PROJECTION.xAt(event.beat),
          9,
        );
        expect(event.glyphAnchor.x).toBeGreaterThanOrEqual(0);
        expect(event.ink.right).toBeGreaterThanOrEqual(event.ink.left);
        expect(event.interactive.right).toBeGreaterThan(event.interactive.left);
      }
      for (const onset of layout.onsets) {
        expect(onset.temporalAnchorX).toBeCloseTo(
          MOCK_LOOP_PROJECTION.xAt(onset.anchorBeat),
          9,
        );
      }
      expect(layout.viewBox.width).toBe(layout.width);
      expect(layout.coreBounds.right).toBeGreaterThanOrEqual(layout.width);
    }
  });

  it("stacks colliding annotation rows without touching the staff", () => {
    for (const chart of Object.values(CHARTS)) {
      for (const policy of ["full", "compact", "minimal"] as const) {
        assertNoAnnotationCollisions(engrave(chart, 10, policy));
      }
    }
    const phrase = engrave(PHRASE);
    expect(Math.max(...phrase.annotations.map((a) => a.lane))).toBeGreaterThan(
      0,
    );
    const optional = phrase.annotations.filter(
      (annotation) => annotation.optional,
    );
    expect(optional.length).toBeGreaterThan(0);
    const minimal = engrave(PHRASE, 10, "minimal");
    expect(
      minimal.annotations.filter((annotation) => annotation.optional),
    ).toHaveLength(0);
    expect(
      minimal.annotations.some((annotation) => annotation.kind === "accent"),
    ).toBe(true);
    expect(
      minimal.annotations.some((annotation) => annotation.kind === "tuplet"),
    ).toBe(true);
  });
});

describe("B2 responsive composition", () => {
  it("fits 240 px with the full annotation set", () => {
    for (const chart of Object.values(CHARTS)) {
      const result = composeEngraving(chart, {
        availableHeight: 240,
        projection: MOCK_LOOP_PROJECTION,
        staffSpace: 6,
      });
      expect(result.fits).toBe(true);
      expect(result.layout.policy).toBe("full");
      expect(result.layout.height).toBeLessThanOrEqual(240);
      expect(result.overflowPx).toBe(0);
    }
  });

  it("drops optional rows before shrinking or deforming the staff", () => {
    const compact = composeEngraving(PHRASE, {
      availableHeight: 120,
      projection: MOCK_LOOP_PROJECTION,
      staffSpace: 6,
    });
    expect(compact.fits).toBe(true);
    expect(compact.layout.policy).toBe("compact");
    expect(compact.layout.staffSpace).toBe(6);
    expect(
      compact.layout.annotations.some(
        (annotation) => annotation.kind === "measure",
      ),
    ).toBe(true);
    expect(
      compact.layout.annotations.some(
        (annotation) => annotation.kind === "lyric",
      ),
    ).toBe(false);

    const minimal = composeEngraving(PHRASE, {
      availableHeight: 80,
      projection: MOCK_LOOP_PROJECTION,
      staffSpace: 6,
    });
    expect(minimal.fits).toBe(true);
    expect(minimal.layout.policy).toBe("minimal");
    expect(minimal.layout.staffSpace).toBe(6);
    expect(minimal.layout.height).toBeLessThanOrEqual(80);
  });

  it("honors a requested starting policy and clamps the staff floor", () => {
    const requested = composeEngraving(PHRASE, {
      availableHeight: 240,
      projection: MOCK_LOOP_PROJECTION,
      staffSpace: 4,
      policy: "minimal",
    });
    expect(requested.layout.policy).toBe("minimal");
    expect(requested.layout.staffSpace).toBe(6);
    expect(
      requested.layout.annotations.some(
        (annotation) => annotation.kind === "measure",
      ),
    ).toBe(false);
  });

  it("reports an unfittable allocation instead of stretching", () => {
    const result = composeEngraving(PHRASE, {
      availableHeight: 40,
      projection: MOCK_LOOP_PROJECTION,
      staffSpace: 6,
    });
    expect(result.fits).toBe(false);
    expect(result.layout.policy).toBe("minimal");
    expect(result.overflowPx).toBeGreaterThan(0);
    expect(result.alternative).toContain("scroll");
    expect(result.alternative).toContain("Non-uniform scaling is prohibited");
    expect(() =>
      composeEngraving(PHRASE, {
        availableHeight: 0,
        projection: MOCK_LOOP_PROJECTION,
      }),
    ).toThrow("availableHeight must be finite and positive");
  });
});

describe("B2 SVG contract", () => {
  it("uses uniform scaling, tokens and accessible descriptions", () => {
    const layout = buildEngraving(PHRASE, {
      projection: MOCK_LOOP_PROJECTION,
      staffSpace: 10,
    });
    const svg = renderEngravingSvg(layout);
    expect(svg).toContain('preserveAspectRatio="xMinYMin meet"');
    expect(svg).not.toContain('preserveAspectRatio="none"');
    expect(svg).toContain("<title>");
    expect(svg).toContain("<desc>");
    expect(svg).toContain('role="img"');
    expect(svg).toContain('data-engraver="b2"');
    expect(svg).toContain(`data-staff-gap="${layout.staffSpace}"`);
    expect(svg).toContain(
      `data-beat-width="${MOCK_LOOP_PROJECTION.beatWidth}"`,
    );
    expect(svg).toContain(`data-start-x="${MOCK_LOOP_PROJECTION.startX}"`);
    expect(svg).toContain(`data-annotation-policy="${layout.policy}"`);
    expect(svg.match(/#[0-9a-fA-F]{3,8}\b/g)).toBeNull();
    expect(svg).toContain('style="max-width:');
    expect(svg).toContain("min-width:");
  });

  it("emits the uniform legibility floor and loop copies", () => {
    const layout = engrave(PHRASE, 10);
    const svg = renderEngravingSvg(layout, {
      minStaffGap: 6,
      laps: [0, 1, 2],
      interactive: true,
    });
    const renderedWidth =
      layout.viewBox.width + 2 * PHRASE.loopBeats * layout.projection.beatWidth;
    const minWidth = Math.round(renderedWidth * 0.6);
    expect(svg).toContain(`width="${renderedWidth.toFixed(2)}"`);
    expect(svg).toContain(`min-width:${minWidth}px`);
    expect(svg.match(/data-lap-offset="/g)).toHaveLength(3);
    expect(svg.match(/class="b2-hit"/g)).toHaveLength(layout.onsets.length);
    const stage = renderEngravingSvg(layout, { fixedSize: true });
    expect(stage).not.toContain("style=");
  });

  it("escapes text and keeps the staff gap in the description", () => {
    const chart: RhythmChart = { ...PHRASE, title: 'A & B <C> "D"' };
    const layout = engrave(chart, 6);
    const svg = renderEngravingSvg(layout);
    expect(svg).toContain("A &amp; B &lt;C&gt; &quot;D&quot;");
    expect(engravingDescription(layout)).toContain(
      "staff space 6px, full annotation policy",
    );
    expect(engravingDescription(layout)).toContain("uniform scale");
  });
});

describe("B2 shared temporal projection and playback", () => {
  it("reuses the Mock Loop projection constants", () => {
    expect(MOCK_LOOP_PROJECTION.startX).toBe(SONG_START_X);
    expect(MOCK_LOOP_PROJECTION.beatWidth).toBe(SONG_BEAT_WIDTH);
    expect(playheadX(MOCK_LOOP_PROJECTION)).toBe(SONG_START_X);
    expect(MOCK_LOOP_PROJECTION.designWidth(8)).toBe(
      SONG_START_X + 8 * SONG_BEAT_WIDTH + MOCK_LOOP_PROJECTION.endPadding,
    );
    expect(MOCK_LOOP_PROJECTION.xAt(2)).toBe(
      SONG_START_X + 2 * SONG_BEAT_WIDTH,
    );
    expect(trackTransform(0, MOCK_LOOP_PROJECTION)).toBe(
      "translate3d(0.000px, 0, 0)",
    );
    expect(trackTransform(1.5, MOCK_LOOP_PROJECTION)).toBe(
      "translate3d(-120.000px, 0, 0)",
    );
    const custom = createTemporalProjection({
      startX: 0,
      beatWidth: 100,
      endPadding: 0,
    });
    expect(custom.designWidth(4)).toBe(400);
    expect(custom.xAt(2)).toBe(200);
    expect(() => createTemporalProjection({ startX: -1 })).toThrow(
      "startX must be finite and nonnegative",
    );
    expect(() => createTemporalProjection({ beatWidth: 0 })).toThrow(
      "beatWidth must be finite and positive",
    );
  });

  it("maps clock positions to frames, loops, pause, seek and tempo", () => {
    const events = PHRASE.events
      .map((event) => ({
        id: event.id,
        beat: event.beat,
        attack: event.attack,
      }))
      .sort((a, b) => a.beat - b.beat);
    const atZero = playbackFrame(
      { absoluteBeat: 0, beat: 0, lap: 0, traversal: 0 },
      events,
      MOCK_LOOP_PROJECTION,
    );
    expect(atZero.activeEventId).toBe("flat");
    expect(atZero.transform).toBe("translate3d(0.000px, 0, 0)");
    expect(atZero.playheadX).toBe(SONG_START_X);
    const atTie = playbackFrame(
      { absoluteBeat: 3, beat: 3, lap: 0, traversal: 0 },
      events,
      MOCK_LOOP_PROJECTION,
    );
    expect(atTie.activeEventId).toBe("hold");
    expect(atTie.transform).toBe("translate3d(-240.000px, 0, 0)");
    const countIn = playbackFrame(
      { absoluteBeat: -2, beat: -2, lap: 0, traversal: 0 },
      events,
      MOCK_LOOP_PROJECTION,
    );
    expect(countIn.activeEventId).toBe("");
    expect(countIn.beat).toBe(-2);
    const reduced = playbackFrame(
      { absoluteBeat: 3, beat: 3, lap: 0, traversal: 0 },
      events,
      MOCK_LOOP_PROJECTION,
      true,
    );
    expect(reduced.beat).toBe(2.5);
    expect(reduced.activeEventId).toBe("hold");

    const clock = new PlaybackClock(
      { loopBeats: 4, bpm: 60, playing: true },
      0,
    );
    expect(clock.loopAt(500)).toMatchObject({
      absoluteBeat: 0.5,
      beat: 0.5,
      lap: 0,
    });
    expect(clock.loopAt(4000)).toMatchObject({
      absoluteBeat: 4,
      beat: 0,
      lap: 1,
    });
    const wrapFrame = playbackFrame(
      clock.loopAt(4100),
      events,
      MOCK_LOOP_PROJECTION,
    );
    expect(wrapFrame.lap).toBe(1);
    expect(wrapFrame.activeEventId).toBe("flat");
    expect(wrapFrame.transform).toBe("translate3d(-8.000px, 0, 0)");

    clock.setPlaying(false, 500);
    expect(clock.loopAt(2000).beat).toBe(0.5);
    clock.setPlaying(true, 2000);
    expect(clock.loopAt(2500).beat).toBe(1);
    clock.seek(2, 2500);
    expect(clock.loopAt(2500).beat).toBe(2);
    clock.configure(PHRASE.loopBeats, 120, 2500);
    expect(clock.loopAt(3000).beat).toBe(3);
  });

  it("binds the clock to one track and dedupes repeated laps", () => {
    const track = {
      style: { transform: "" },
      dataset: {} as Record<string, string>,
    };
    const playhead = { style: { left: "" } };
    const nodes = [...PHRASE.events, ...PHRASE.events].map((event) => ({
      dataset: {
        eventId: event.id,
        beat: String(event.beat),
        attack: String(event.attack),
      },
    }));
    const root = {
      querySelector(selector: string) {
        if (selector === ".b2-track") return track;
        if (selector === ".b2-playhead") return playhead;
        return null;
      },
      querySelectorAll() {
        return nodes;
      },
    } as unknown as HTMLElement;
    const clock = new PlaybackClock(
      { loopBeats: PHRASE.loopBeats, bpm: 60, playing: true },
      0,
    );
    const handle = bindEngravingPlayback({
      root,
      clock,
      projection: MOCK_LOOP_PROJECTION,
      playing: false,
      now: () => 0,
    });
    expect(playhead.style.left).toBe(`${SONG_START_X}px`);
    expect(track.style.transform).toBe("translate3d(0.000px, 0, 0)");
    expect(track.dataset.eventId).toBe("flat");
    handle.paint(500);
    expect(track.style.transform).toBe("translate3d(-40.000px, 0, 0)");
    handle.paint(3000);
    expect(track.dataset.eventId).toBe("hold");
    expect(track.style.transform).toBe("translate3d(-240.000px, 0, 0)");
    handle.stop();
  });
});

describe("B2 deterministic static benchmark", () => {
  it("rebuilds identical geometry and stays inside a static budget", () => {
    const start = performance.now();
    for (let index = 0; index < 8; index += 1) {
      engrave(CHARTS.gestures, 6);
    }
    const elapsed = performance.now() - start;
    expect(elapsed).toBeLessThan(2_000);
    const first = engrave(CHARTS.gestures, 6);
    const second = engrave(CHARTS.gestures, 6);
    expect(second.width).toBe(first.width);
    expect(second.height).toBe(first.height);
    expect(second.viewBox).toEqual(first.viewBox);
    expect(second.events.map((event) => event.glyphAnchor)).toEqual(
      first.events.map((event) => event.glyphAnchor),
    );
    expect(second.annotations.map((annotation) => annotation.bounds)).toEqual(
      first.annotations.map((annotation) => annotation.bounds),
    );
    expect(first.metrics.svgNodeCount).toBeGreaterThan(0);
    expect(first.metrics.svgNodeCount).toBeLessThan(1_200);
    expect(previewLaps(CHARTS.gestures.loopBeats).length).toBeGreaterThan(0);
  });
});

describe("External review regressions", () => {
  it("keeps the header out of the moving copies and shows the octave only for guitar", () => {
    const guitar = engrave(CHARTS.voices);
    expect(guitar.headerClearance).toBeGreaterThanOrEqual(0);
    const track = renderEngravingSvg(guitar, {
      scrolling: true,
      laps: [0, 1, 2],
      fixedSize: true,
    });
    expect(track).not.toContain('data-layer="clef"');
    expect(track.match(/data-lap-offset="/g)).toHaveLength(3);
    const header = renderEngravingHeader(guitar);
    expect(header.match(/data-layer="clef"/g)).toHaveLength(1);
    expect(header).toContain("b2-octave");
    expect(
      renderEngravingHeader(
        buildEngraving(CHARTS.voices, { pitch: "concert" }),
      ),
    ).not.toContain("b2-octave");
  });

  it("anchors chords at their bar onset and includes the technique span in its bounds", () => {
    const layout = engrave(CHARTS.em);
    for (const chord of layout.chart.chords) {
      const x = layout.projection.xAt(
        layout.chart.pickup + chord.bar * layout.chart.beatsPerBar,
      );
      expect(
        layout.annotations.some(
          (a) => a.kind === "chord" && a.text === chord.name && a.x === x,
        ),
      ).toBe(true);
    }
    for (const range of layout.ranges.filter((r) => r.kind === "link")) {
      const annotation = layout.annotations.find(
        (a) => a.kind === "technique" && a.text === range.label,
      );
      expect(annotation).toBeDefined();
      expect(
        (annotation?.bounds.right ?? 0) - (annotation?.bounds.left ?? 0),
      ).toBeGreaterThan(10);
    }
    assertNoAnnotationCollisions(layout);
  });

  it("optimizes staff space without removing explicitly required aids", () => {
    const result = composeEngraving(PHRASE, {
      availableHeight: 240,
      projection: MOCK_LOOP_PROJECTION,
      optimizeStaffSpace: true,
      requiredAssistance: ["counts"],
      visibleAssistance: ["counts"],
    });
    expect(result.fits).toBe(true);
    expect(result.layout.staffSpace).toBeGreaterThan(6);
    expect(result.layout.annotations.some((a) => a.kind === "count")).toBe(
      true,
    );
    expect(result.layout.annotations.some((a) => a.kind === "chord")).toBe(
      false,
    );
    const small = composeEngraving(PHRASE, {
      availableHeight: 40,
      projection: MOCK_LOOP_PROJECTION,
      optimizeStaffSpace: true,
      requiredAssistance: ["counts"],
    });
    expect(small.fits).toBe(false);
    expect(small.layout.annotations.some((a) => a.kind === "count")).toBe(true);
  });

  it("updates occurrence metadata when a single written event repeats", () => {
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
    const clock = new PlaybackClock(
      { loopBeats: 1, bpm: 60, playing: true },
      0,
    );
    const handle = bindEngravingPlayback({
      root,
      clock,
      playing: false,
      now: () => 0,
    });
    expect(track.dataset.eventId).toBe("one");
    expect(track.dataset.lap).toBe("0");
    handle.paint(1000);
    expect(track.dataset.eventId).toBe("one");
    expect(track.dataset.lap).toBe("1");
    clock.seek(0, 1000);
    const frame = handle.paint(1000);
    expect(track.dataset.traversal).toBe(String(frame?.traversal));
    expect(track.dataset.lap).toBe(String(frame?.lap));
    handle.stop();
  });
});

describe("Experimental height-aware stage budget", () => {
  it("preserves reference allocation and reports an impossible compact fit", () => {
    expect(planReviewStage("standard-tab", 500, false)).toMatchObject({
      staffHeight: 120,
      tabHeight: 240,
      stageHeight: 360,
      fits: true,
    });
    expect(planReviewStage("standard-tab", 263, true)).toMatchObject({
      staffHeight: 120,
      tabHeight: 143,
      stageHeight: 263,
      fits: true,
    });
    expect(planReviewStage("standard-tab", 208, true)).toMatchObject({
      staffHeight: 120,
      tabHeight: 120,
      fits: false,
      overflowPx: 32,
    });
    expect(planReviewStage("standard", 240, true)).toMatchObject({
      staffHeight: 240,
      tabHeight: 0,
      fits: true,
    });
  });
});

import { describe, expect, it } from "bun:test";
import { readdirSync } from "node:fs";
import path from "node:path";

const CORE_COMPONENTS = [
  "Button.svelte",
  "SearchInput.svelte",
  "MetricBar.svelte",
  "IconBadge.svelte",
  "FloatingDock.svelte",
  "TopNav.svelte",
  "PageHeader.svelte",
  "FilterPillGroup.svelte",
  "IntervalLegend.svelte",
  "StatusBadge.svelte",
  "FretboardDiagram.svelte",
  "HighwayCanvas.svelte",
  "StrumPatternGrid.svelte",
  "LibraryItemCard.svelte",
  "CurriculumCard.svelte",
  "TransportBar.svelte",
  "Slider.svelte",
  "Switch.svelte",
  "Checkbox.svelte",
  "Select.svelte",
  "TextField.svelte",
  "Tabs.svelte",
  "Tooltip.svelte",
  "Dialog.svelte",
  "Dropdown.svelte",
  "Toast.svelte",
  "EmptyState.svelte",
  "Spinner.svelte",
] as const;

const STATUS_CLASSES = [
  "completed",
  "in-progress",
  "practicing",
  "pending",
  "stage",
  "position",
  "level",
  "locked",
  "active",
] as const;

const INTERVAL_CLASSES = [
  "root",
  "third-fifth",
  "seventh-extension",
  "neutral",
] as const;

function readComponent(name: string): Promise<string> {
  return Bun.file(
    new URL(`../src/ui/components/${name}`, import.meta.url),
  ).text();
}

const LEGACY_HEX_FILES = new Set([
  "src/App.svelte",
  "src/renderer/highway-canvas.ts",
  "src/renderer/timeline-roll.ts",
  "src/renderer/palette.ts",
]);

function listFiles(dir: string, ext: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return listFiles(full, ext);
    return entry.name.endsWith(ext) ? [full.replaceAll("\\", "/")] : [];
  });
}

describe("core UI components", () => {
  it("render with design tokens instead of hardcoded colors", async () => {
    for (const name of CORE_COMPONENTS) {
      const source = await readComponent(name);
      expect(source, `${name} should consume CSS custom properties`).toContain(
        "var(--",
      );
    }

    const guardedFiles = [
      ...listFiles("src/ui", ".svelte"),
      ...listFiles("src/renderer", ".ts"),
    ].filter((file) => !LEGACY_HEX_FILES.has(file));

    for (const file of guardedFiles) {
      const source = await Bun.file(file).text();
      expect(source, `${file} should not contain raw hex colors`).not.toMatch(
        /#[0-9a-fA-F]{3,8}\b/,
      );
    }
  });

  it("declare every documented Button variant and MetricBar/IconBadge tone", async () => {
    const button = await readComponent("Button.svelte");
    for (const variant of ["primary", "secondary", "inverted", "outlined"]) {
      expect(button).toContain(`.${variant} {`);
    }

    const metricBar = await readComponent("MetricBar.svelte");
    for (const tone of ["primary", "secondary", "tertiary"]) {
      expect(metricBar).toContain(`.${tone} {`);
    }

    const iconBadge = await readComponent("IconBadge.svelte");
    for (const tone of ["primary", "secondary", "tertiary", "danger"]) {
      expect(iconBadge).toContain(`.${tone} {`);
    }
  });

  it("keeps the floating dock active item on the amber primary token", async () => {
    const dock = await readComponent("FloatingDock.svelte");
    expect(dock).toMatch(/\.dock-item\.active\s*{[^}]*var\(--color-primary\)/);
    expect(dock).toMatch(/\.dock-item\.active\s*{[^}]*var\(--bg-canvas\)/);
  });

  it("declares every status badge and interval tone", async () => {
    const status = await readComponent("StatusBadge.svelte");
    for (const statusClass of STATUS_CLASSES) {
      expect(status).toContain(`.${statusClass} {`);
    }

    const fretboard = await readComponent("FretboardDiagram.svelte");
    for (const intervalClass of INTERVAL_CLASSES) {
      expect(fretboard).toContain(`.${intervalClass} {`);
    }

    expect(fretboard).toContain("var(--color-primary)");
    expect(fretboard).toContain("var(--color-secondary)");
    expect(fretboard).toContain("var(--color-tertiary)");
    expect(fretboard).toContain("var(--color-neutral)");
  });

  it("keeps navigational and transport active states on the amber token", async () => {
    const topNav = await readComponent("TopNav.svelte");
    expect(topNav).toMatch(/\.tab\.active\s*{[^}]*var\(--color-primary\)/);
    expect(topNav).toContain("tab-wave");

    const transport = await readComponent("TransportBar.svelte");
    expect(transport).toContain("accent-color: var(--color-primary)");
    expect(transport).toContain("IconBadge");
  });

  it("keeps the status pills complete without embedding status copy", async () => {
    const status = await readComponent("StatusBadge.svelte");
    expect(status).toContain("{label}");
    expect(status).not.toMatch(/>\s*(COMPLETED|PENDING|IN PROGRESS)\s*</);
  });

  it("drives FretboardDiagram and CurriculumCard text from props", async () => {
    const fretboard = await readComponent("FretboardDiagram.svelte");
    expect(fretboard).toContain("{fretLabel}");
    expect(fretboard).toContain("{positionLabel}");
    expect(fretboard).toContain("{stringName}");
    expect(fretboard).toContain("{openMarker}");
    expect(fretboard).toContain("{mutedMarker}");
    expect(fretboard).not.toMatch(/>\s*(Fret|Pos|Practice|Listen)\s*</);

    const curriculum = await readComponent("CurriculumCard.svelte");
    expect(curriculum).toContain("statusLabel");
    expect(curriculum).toContain("{title}");
    expect(curriculum).toContain("{description}");
    expect(curriculum).toContain("{actionLabel}");
    expect(curriculum).not.toMatch(
      />\s*(COMPLETED|IN PROGRESS|PENDING|Review|Start|Explore|Continue)\s*</,
    );
  });

  it("keeps the FretboardDiagram hover lift token-based and previewable", async () => {
    const fretboard = await readComponent("FretboardDiagram.svelte");
    expect(fretboard).toContain("hovered?: boolean");
    expect(fretboard).toContain(".fretboard.hovered");
    expect(fretboard).toContain(".fretboard:hover");
    expect(fretboard).toContain("translateY(-4px)");
    expect(fretboard).toContain("prefers-reduced-motion: reduce");
    expect(fretboard).toContain("var(--bg-canvas)");
    expect(fretboard).toContain("var(--bg-elevated)");
    expect(fretboard).toContain("var(--color-primary)");
    expect(fretboard).toContain("board-border");
    expect(fretboard).toContain("class:top={line === 0}");
    expect(fretboard).toContain(".fretboard.hovered .fret-line.top");
    expect(fretboard).toContain("stroke-width: 5");
  });

  it("keeps LibraryItemCard actions label-driven", async () => {
    const card = await readComponent("LibraryItemCard.svelte");
    expect(card).toContain("{practiceLabel}");
    expect(card).toContain("{listenLabel}");
    expect(card).not.toMatch(/>\s*(Practice|Listen)\s*</);
  });

  it("keeps the 3D highway renderer token-based", async () => {
    for (const name of [
      "highway-projection.ts",
      "highway-primitives.ts",
      "highway-mock.ts",
    ]) {
      const source = await Bun.file(
        new URL(`../src/renderer/${name}`, import.meta.url),
      ).text();
      expect(source, `${name} should not contain raw hex colors`).not.toMatch(
        /#[0-9a-fA-F]{3,8}\b/,
      );
    }

    const primitives = await Bun.file(
      new URL("../src/renderer/highway-primitives.ts", import.meta.url),
    ).text();
    expect(primitives).toContain("PALETTE.");
    expect(primitives).toContain("drawFretboardPlane");
    expect(primitives).toContain("drawChordSlab");
    expect(primitives).toContain("drawNotePill");
    // Note pills share the full-capsule roundness of the technique visuals.
    expect(primitives).toContain("const radius = height / 2;");
    // Hit / Active presses its extrusion like a physical button.
    expect(primitives).toContain("hitPressAmount");
    // Scrolling notes press by proximity, even with the hit-line hidden.
    expect(primitives).toContain("hitLinePress");
    expect(primitives).toContain("drawHitLine");
    expect(primitives).toContain("drawJumpArc");
    expect(primitives).toContain("drawTimingFeedback");
    // The sandbox can inject a song scene without duplicating the renderer.
    expect(primitives).toContain("options.scene ?? HIGHWAY_MOCK_SCENE");
  });

  it("previews the 3D highway primitives and tuning sandbox", async () => {
    const styleguide = await Bun.file(
      new URL("../src/ui/StyleguideView.svelte", import.meta.url),
    ).text();

    expect(styleguide).toContain("3D Highway Canvas &amp; Sandbox");
    expect(styleguide).toContain("NotePill R / 3 / 5 / 7");
    expect(styleguide).toContain("NotePill States");
    expect(styleguide).toContain("ChordSlab");
    expect(styleguide).toContain("FretboardPlane");
    expect(styleguide).toContain("Playhead, Jump Arc &amp; Timing Feedback");
    expect(styleguide).toContain('id="sg-deep-dark"');
    expect(styleguide).toContain('id="sg-mock-loop"');
    expect(styleguide).toContain("bind:checked={refinedGrid}");
    expect(styleguide.indexOf('class="sg-ref-cluster"')).toBeGreaterThan(
      styleguide.indexOf('id="sg-mock-loop"'),
    );
    expect(styleguide).toContain("highwayViewMode");
    expect(styleguide).toContain("standard-fret");
    expect(styleguide).not.toContain("TAB + Notes");
    expect(styleguide).not.toContain('id: "notes", label: "Notes"');
    expect(styleguide).toContain("Fret + note above");
    expect(styleguide).toContain("Fret + note inside");
    expect(styleguide).toContain("Staff + Fret");
    expect(styleguide).toContain("songHighwayScene");
    expect(styleguide).toContain("HIGHWAY_SONGS");
    // Staff and Classic TAB consume the same written chart.
    expect(styleguide).toContain("<ClassicTab");
    expect(styleguide).toContain("songRhythmChart");
    expect(styleguide.match(/chart=\{highwayRhythmChart\}/g)?.length ?? 0).toBe(
      2,
    );
    // One shared clock feeds Classic TAB, staff, highway and static neck.
    expect(styleguide).toContain("new PlaybackClock(");
    expect(styleguide.match(/clock=\{mockClock\}/g)?.length ?? 0).toBe(4);
    expect(styleguide).toContain("<SongFretboard");
    expect(styleguide).toContain("Camera Pitch");
    expect(styleguide).toContain("Vanishing Point Y");
    expect(styleguide).toContain("Pill Extrusion");
    expect(styleguide).toContain("Loop Tempo");
    expect(styleguide).toContain("HighwayCanvas");
  });

  it("drives the highway and the static neck from the shared clock", async () => {
    const highway = await readComponent("HighwayCanvas.svelte");
    expect(highway).toContain("clock?: ProjectionClock");
    expect(highway).toContain("clock.progressAt");
    expect(highway).toContain("HIGHWAY_HIT_LATERAL");
    // A note reaches the hit line exactly on its beat.
    expect(highway).toContain("clock.progressAt(timestamp)");
    expect(highway).toContain("sceneChordFlow");
    expect(highway).toContain("chevronPhase");

    const neck = await readComponent("SongFretboard.svelte");
    expect(neck).toContain('clock: Pick<PlaybackClock, "loopAt">');
    expect(neck).toContain("data-beat");
    expect(neck).toContain("activeClock.loopAt(now)");
    expect(neck).toContain("latestAttack(attacks, beat)");
    expect(highway).not.toContain("clock.progressAt(performance.now())");
    expect(highway).toContain("draw(timestamp, true)");
    expect(neck).toContain("classList.toggle");
    expect(neck).toContain("fretLineX");
    expect(neck).toContain("INLAY_FRETS");
    expect(neck).toContain("--fret-degree-");
    // Reference geometry: nut at 70, octave at 970, 1000x270 viewBox.
    expect(neck).toContain("const NUT_X = 70");
    expect(neck).toContain("const VIEW_WIDTH = 1000");
    expect(neck).toContain("const VIEW_HEIGHT = 270");
    expect(neck).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });

  it("previews the notation and harmony primitives", async () => {
    const styleguide = await Bun.file(
      new URL("../src/ui/StyleguideView.svelte", import.meta.url),
    ).text();

    for (const component of [
      "StaffNotationView",
      "MusicalNumberTranslator",
      "DegreeFormulaStrip",
      "ChromaticWheel",
      "DiatonicHarmonyMatrix",
    ]) {
      expect(styleguide).toContain(component);
    }
    expect(styleguide).toContain("07 · staff notation &amp; harmonic theory");
  });

  it("keeps the notation primitives token-based and prop-driven", async () => {
    const staff = await readComponent("StaffNotationView.svelte");
    expect(staff).toContain("var(--text-primary)");
    expect(staff).toContain("var(--bg-canvas)");
    expect(staff).toContain("showTab");
    expect(staff).toContain("{#each layout.events");

    const translator = await readComponent("MusicalNumberTranslator.svelte");
    for (const mode of ["letter", "int", "sol", "fret", "none"]) {
      expect(translator).toContain(`id: "${mode}"`);
    }

    const formula = await readComponent("DegreeFormulaStrip.svelte");
    expect(formula).toContain("parseScale");
    expect(formula).toContain('step === 1 ? "H"');
    expect(formula).toContain('step === 2 ? "W"');

    const wheel = await readComponent("ChromaticWheel.svelte");
    expect(wheel).toContain("chromaticSteps");
    expect(wheel).toContain("naturalHalfStepAfter");
    expect(wheel).toContain("half-step");
    expect(wheel).toContain("aria-pressed");

    const matrix = await readComponent("DiatonicHarmonyMatrix.svelte");
    expect(matrix).toContain("diatonicHarmony");
    expect(matrix).toContain("function-tonic");
    expect(matrix).toContain("function-subdominant");
    expect(matrix).toContain("function-dominant");
  });

  it("previews the fretboard technique primitives", async () => {
    const styleguide = await Bun.file(
      new URL("../src/ui/StyleguideView.svelte", import.meta.url),
    ).text();

    for (const component of [
      "SingleStringIntervalRuler",
      "PickingBadge",
      "ArticulationBadge",
    ]) {
      expect(styleguide).toContain(component);
    }
    expect(styleguide).toContain("05 · technique &amp; articulation");
    expect(styleguide).toContain("Finger numbers &amp; barre");

    const fretboard = await readComponent("FretboardDiagram.svelte");
    expect(fretboard).toContain("fingerMode?: boolean");
    expect(fretboard).toContain("barre?: BarreShape | null");
    expect(fretboard).toContain(".barre rect");
    expect(fretboard).toContain("note.finger ??");
    expect(fretboard).toContain("var(--color-primary)");

    const ruler = await readComponent("SingleStringIntervalRuler.svelte");
    expect(ruler).toContain("singleStringIntervals");
    expect(ruler).toContain("var(--text-primary)");

    const picking = await readComponent("PickingBadge.svelte");
    expect(picking).toContain(".pick.down");
    expect(picking).toContain(".pick.up");

    const articulation = await readComponent("ArticulationBadge.svelte");
    expect(articulation).toContain("articulationGlyph");
    expect(articulation).toContain("articulationLabel");
  });

  it("previews the practice and ear primitives", async () => {
    const styleguide = await Bun.file(
      new URL("../src/ui/StyleguideView.svelte", import.meta.url),
    ).text();

    for (const component of [
      "PairSwitchDrillWidget",
      "FourDimensionBadge",
      "EarTrainingPromptCard",
      "SelfRecordingEvaluator",
      "DrumGrooveSelector",
    ]) {
      expect(styleguide).toContain(component);
    }
    expect(styleguide).toContain(
      "09 · practice drills, audio &amp; self-review",
    );
    expect(styleguide).toContain("SelfRecordingEvaluator");

    const pair = await readComponent("PairSwitchDrillWidget.svelte");
    expect(pair).toContain("pairSequence");
    expect(pair).toContain("MetricBar");
    expect(pair).toContain("Switch to");

    const dimensions = await readComponent("FourDimensionBadge.svelte");
    for (const id of ["think", "read", "hear", "speak"]) {
      expect(dimensions).toContain(`id: "${id}"`);
    }

    const ear = await readComponent("EarTrainingPromptCard.svelte");
    expect(ear).toContain("correctId");
    expect(ear).toContain("disabled={answered}");
    expect(ear).toContain("var(--color-secondary)");
    expect(ear).toContain("var(--color-danger)");

    const recorder = await readComponent("SelfRecordingEvaluator.svelte");
    expect(recorder).toContain("Phase 2 feature");
    expect(recorder).toContain("checklist");

    const drums = await readComponent("DrumGrooveSelector.svelte");
    expect(drums).toContain("repeat(16");
    expect(drums).toContain("Phase 2");
  });

  it("maps the SPJ degree palette into tokens and previews", async () => {
    const theme = await Bun.file(
      new URL("../src/ui/styles/theme.css", import.meta.url),
    ).text();
    for (const token of [
      "--fret-degree-1",
      "--fret-degree-2",
      "--fret-degree-3",
      "--fret-degree-4",
      "--fret-degree-5",
      "--fret-degree-6",
      "--fret-degree-7",
      "--fret-progression-tonic",
      "--fret-progression-secondary",
      "--fret-progression-context",
      "--fret-tracked",
    ]) {
      expect(theme).toContain(token);
    }

    const styleguide = await Bun.file(
      new URL("../src/ui/StyleguideView.svelte", import.meta.url),
    ).text();
    expect(styleguide).toContain("01 · tokens &amp; color semantics");
    expect(styleguide).toContain("DEGREE_SCALE_SAMPLE");
    expect(styleguide).toContain("PROGRESSION_SAMPLE");
    expect(styleguide).toContain("TRACKED_PITCH_SAMPLE");
    expect(styleguide).toContain("NOTE_LEGEND");

    const diagram = await readComponent("FretboardDiagram.svelte");
    for (const tone of [
      ".degree-1",
      ".degree-4",
      ".degree-7",
      ".progression-tonic",
      ".progression-secondary",
      ".progression-context",
      ".tracked",
    ]) {
      expect(diagram).toContain(tone);
    }

    const legend = await readComponent("IntervalLegend.svelte");
    expect(legend).toContain("--fret-degree-1");
    expect(legend).toContain("--fret-degree-7");
    expect(legend).toContain("--fret-progression-tonic");
    expect(legend).toContain("--fret-tracked");
  });

  it("places the degree reference above the fretboard and moves drums into rhythm", async () => {
    const styleguide = await Bun.file(
      new URL("../src/ui/StyleguideView.svelte", import.meta.url),
    ).text();

    expect(styleguide).toContain("1–7 degree palette");
    expect(styleguide).toContain("DegreeColorReference");
    expect(styleguide.indexOf("DegreeColorReference")).toBeLessThan(
      styleguide.indexOf('id="sg-fretboard"'),
    );

    const rhythmStart = styleguide.indexOf("06 · rhythm &amp; groove");
    const drums = styleguide.indexOf("DrumGrooveSelector · preview only");
    const composition = styleguide.indexOf(
      "08 · curriculum &amp; library cards",
    );
    expect(rhythmStart).toBeGreaterThan(-1);
    expect(drums).toBeGreaterThan(rhythmStart);
    expect(drums).toBeLessThan(composition);

    expect(styleguide).toContain("MUTE_GHOST_RHYTHMS");
    expect(styleguide).toContain("Mute &amp; ghost rhythms");

    const reference = await readComponent("DegreeColorReference.svelte");
    expect(reference).toContain("Major diatonic");
    expect(reference).toContain("Natural minor");
    expect(reference).toContain("degree-7");
    expect(reference).toContain("--fret-degree-1");

    const data = await Bun.file(
      new URL("../src/ui/styleguide-data.ts", import.meta.url),
    ).text();
    expect(data).toContain("Muted Chugs");
    expect(data).toContain("Ghost Sway");
  });

  it("shows the approved Deep Dark surface hierarchy with shared tokens", async () => {
    const styleguide = await Bun.file(
      new URL("../src/ui/StyleguideView.svelte", import.meta.url),
    ).text();

    expect(styleguide).toContain("Deep Dark surface hierarchy");
    expect(styleguide.indexOf("Deep Dark surface hierarchy")).toBeLessThan(
      styleguide.indexOf("1–7 degree palette"),
    );
    for (const [label, token] of [
      ["Canvas", "--bg-canvas"],
      ["Stage", "--bg-stage"],
      ["Panel", "--bg-surface"],
      ["Interactive", "--bg-interactive"],
      ["Elevated", "--bg-elevated"],
      ["Subtle border", "--border-subtle"],
    ] as const) {
      expect(styleguide).toContain(`<strong>${label}</strong>`);
      expect(styleguide).toContain(`<code>${token}</code>`);
      expect(styleguide).toContain(`background: var(${token})`);
    }
  });

  it("declares V2 control variants, states and accessible contracts", async () => {
    const button = await readComponent("Button.svelte");
    for (const variant of ["primary", "secondary", "ghost", "danger"]) {
      expect(button).toContain(`.${variant} {`);
    }
    expect(button).toContain(".ghost:hover:not(:disabled)");
    expect(button).toContain(".ghost:active:not(:disabled)");
    expect(button).toContain(".button:focus-visible");
    expect(button).toContain(".button:disabled");
    expect(button).toContain("ariaLabel");

    const iconBadge = await readComponent("IconBadge.svelte");
    expect(iconBadge).toContain(
      '"primary" | "secondary" | "tertiary" | "danger" | "neutral"',
    );
    expect(iconBadge).toContain('"surface" | "ghost"');
    expect(iconBadge).toContain('class="badge {tone} {appearance}"');
    expect(iconBadge).toContain(".badge.ghost");
    expect(iconBadge).toContain("aria-label={label}");
    expect(iconBadge).toContain("aria-pressed={active}");
    expect(iconBadge).toContain("title={label}");
    expect(iconBadge).toContain(".badge:focus-visible");
    expect(iconBadge).toContain(".badge:disabled");

    const tabs = await readComponent("Tabs.svelte");
    expect(tabs).toContain('"filled" | "underline"');
    expect(tabs).toContain("readonly disabled?: boolean");
    expect(tabs).toContain("disabled={item.disabled}");
    expect(tabs).toContain("aria-selected={active}");
    expect(tabs).toContain(".ui-tabs.underline");
    expect(tabs).toContain(".ui-tabs.underline .ui-tab.active::after");
    expect(tabs).toContain(".ui-tab:focus-visible");

    const status = await readComponent("StatusBadge.svelte");
    expect(status).toContain('"pill" | "dot"');
    expect(status).toContain('class="status-badge {status} {variant}"');
    expect(status).toContain(".status-badge.dot");
    expect(status).toContain(".status-badge.dot::before");
  });

  it("adds quiet surfaces and described error states to form controls", async () => {
    const select = await readComponent("Select.svelte");
    const text = await readComponent("TextField.svelte");
    const slider = await readComponent("Slider.svelte");

    for (const source of [select, text, slider]) {
      expect(source).toContain('"surface" | "quiet"');
    }
    expect(select).toContain("error?: string");
    expect(select).toContain("aria-invalid={error");
    expect(select).toContain("aria-describedby={errorId}");
    expect(select).toContain(".ui-select.quiet");
    expect(select).toContain(".ui-select.error");
    expect(select).toContain(".ui-select-control option");
    expect(select).toContain("background: var(--bg-elevated)");

    expect(text).toContain("error?: string");
    expect(text).toContain("aria-invalid={error");
    expect(text).toContain("aria-describedby={describedBy}");
    expect(text).toContain(".ui-field.quiet");
    expect(text).toContain(".ui-field.error");
    expect(text).toContain(".ui-field-input:focus-visible");
    expect(text).toContain(".ui-field-input:hover:not(:disabled)");

    expect(slider).toContain(".ui-slider.quiet");
    expect(slider).toContain("accent-color: var(--color-primary)");
  });

  it("keeps the chromatic V2 reference Styleguide-only and tokenized", async () => {
    const theme = await Bun.file(
      new URL("../src/ui/styles/theme.css", import.meta.url),
    ).text();
    const chromatic = [
      "#df7451",
      "#e69b47",
      "#e9c94b",
      "#b7d45a",
      "#72bc70",
      "#42b9a4",
      "#35b9d7",
      "#4599cf",
      "#668acb",
      "#9389c9",
      "#ae8ac7",
      "#c099d0",
    ] as const;
    for (const [index, value] of chromatic.entries()) {
      expect(theme).toContain(`--chromatic-ref-${index + 1}: ${value};`);
    }

    const styleguide = await Bun.file(
      new URL("../src/ui/StyleguideView.svelte", import.meta.url),
    ).text();
    for (const heading of [
      "Button · variants &amp; states",
      "IconBadge · icon-only contract",
      "Tabs · filled &amp; underline",
      "Form &amp; selection controls · variants &amp; states",
      "Chromatic transport reference · visual only",
    ]) {
      expect(styleguide).toContain(heading);
    }
    expect(styleguide).toContain('variant="ghost"');
    expect(styleguide).toContain('variant="underline"');
    expect(styleguide).toContain('variant="dot"');
    expect(styleguide).toContain('variant="quiet"');
    expect(styleguide).toContain('error="Add a title before saving"');
    expect(styleguide).toContain('appearance="ghost"');
    expect(styleguide).toContain("disabled: true");
    expect(styleguide).toMatch(/Not\s+wired\s+to\s+playback/);
    for (let step = 1; step <= 12; step += 1) {
      expect(styleguide).toContain(`var(--chromatic-ref-${step})`);
    }

    const clusterStart = styleguide.indexOf('class="sg-ref-cluster"');
    const clusterEnd = styleguide.indexOf(
      'class="sg-contract-note"',
      clusterStart,
    );
    expect(clusterStart).toBeGreaterThan(-1);
    expect(clusterEnd).toBeGreaterThan(clusterStart);
    const cluster = styleguide.slice(clusterStart, clusterEnd);
    expect(cluster).toContain('class="sg-ref-separator"');
    expect(cluster).toContain("<span>Loop</span>");
    expect(cluster).not.toContain("<button");
    expect(cluster).not.toContain("onclick");
    expect(cluster).not.toContain("bind:");

    const app = await Bun.file(
      new URL("../src/App.svelte", import.meta.url),
    ).text();
    expect(app).not.toContain("--chromatic-ref-");
  });

  it("matches timeline loop markers to the metronome width", async () => {
    const app = await Bun.file(
      new URL("../src/App.svelte", import.meta.url),
    ).text();
    expect(app).toContain('data-part="Timeline.Start"');
    expect(app).toContain('data-part="Timeline.End"');
    expect(app).toContain('data-part="Transport.Metronome"');
    expect(app).toContain('title="Set the loop start at the current beat"');
    expect(app).toContain('title="Set the loop end at the current beat"');
    expect(app).toMatch(
      /\.loop-markers button\[data-part="Timeline\.Start"\][\s\S]*?\.player-panel>button\[data-part="Transport\.Metronome"\][\s\S]*?width: 39px;/,
    );
    expect(app).toMatch(
      /\.lab \.player-panel>\.loop-markers\{flex:0 0 auto;width:auto\}/,
    );
    expect(app).toMatch(
      /\.lab \.player-panel>button\[data-part="Transport\.Metronome"\]\{flex:0 0 39px;width:39px;min-width:39px\}/,
    );
  });

  it("matches the Practice Lab guitar sound control to the metronome width", async () => {
    const app = await Bun.file(
      new URL("../src/App.svelte", import.meta.url),
    ).text();
    expect(app).toMatch(
      /\.player-panel>button\[data-part="Transport\.Metronome"\],\s*\.player-panel>button\[data-part="Audio\.guitar"\][\s\S]*?width: 39px;/,
    );
    expect(app).toMatch(
      /\.lab \.player-panel>button\[data-part="Audio\.guitar"\],\s*\.lab \.player-panel>button\[data-part="Transport\.Metronome"\]\{flex:0 0 39px;width:39px;min-width:39px\}/,
    );
  });

  it("places the Practice Lab view, tempo, and layers controls beside the stage status", async () => {
    const app = await Bun.file(
      new URL("../src/App.svelte", import.meta.url),
    ).text();
    const status = app.indexOf('data-part="Stage.Status"');
    const headOptions = app.indexOf('class="lane-head-options"', status);
    const view = app.indexOf('data-part="Stage.View"', headOptions);
    const tempo = app.indexOf('data-part="Transport.Tempo"', view);
    const layers = app.indexOf('data-part="Stage.Layers"', tempo);
    const feedback = app.indexOf("{@render timingFeedback()}", layers);
    const options = app.indexOf('data-part="Stage.Options"', feedback);
    expect(status).toBeGreaterThan(-1);
    expect(headOptions).toBeGreaterThan(status);
    expect(view).toBeGreaterThan(headOptions);
    expect(tempo).toBeGreaterThan(view);
    expect(layers).toBeGreaterThan(tempo);
    expect(feedback).toBeGreaterThan(layers);
    expect(options).toBeGreaterThan(feedback);
  });

  it("places the Practice Lab guitar sound control immediately before metronome", async () => {
    const app = await Bun.file(
      new URL("../src/App.svelte", import.meta.url),
    ).text();
    const loop = app.indexOf("<LoopControl");
    const guitar = app.indexOf('data-part="Audio.guitar"', loop);
    const metronome = app.indexOf('data-part="Transport.Metronome"', loop);
    expect(loop).toBeGreaterThan(-1);
    expect(guitar).toBeGreaterThan(loop);
    expect(metronome).toBeGreaterThan(guitar);
    expect(app.slice(guitar, metronome)).toContain('uiIcon("guitar")');
  });

  it("shows an accumulated passed-loop count in the animated Loop control", async () => {
    const app = await Bun.file(
      new URL("../src/App.svelte", import.meta.url),
    ).text();
    const loop = await readComponent("LoopControl.svelte");
    expect(app).toContain("<LoopControl");
    expect(app).toContain("loopsPassed += 1");
    expect(app).toContain("loopsPassed = 0");
    expect(loop).toContain('class="loop-count"');
    expect(loop).toContain('data-part="Transport.LoopCount"');
    expect(loop).toContain("aria-label={`${count} loops passed`}");
    expect(loop).toContain('pathLength="100"');
    expect(loop).toContain('stroke-dasharray="100"');
    expect(loop).toContain("stroke-dashoffset={overlay.offset}");
    expect(loop).toContain("offset: 100 * (1 - visibleProgress)");
    expect(loop).toContain('"M7 14l-4 4 4 4"');
    expect(loop).toContain("stroke-opacity={visibleProgress > 0 ? 1 : 0}");
    expect(loop).toContain("var(--color-secondary)");
    expect(loop).toContain("var(--text-muted)");
    expect(loop).toContain(".loop-control.option-active .loop-count");
    expect(loop).toMatch(
      /\.loop-pulse\s*\{[^}]*color:\s*var\(--color-secondary\)/,
    );
    expect(loop).toContain("font-variant-numeric: tabular-nums");
    expect(loop).toContain("min-width: 2ch");
    expect(loop).toContain("prefers-reduced-motion: reduce");
    expect(loop).toContain("scale(1.15)");
  });

  it("documents every Loop control state in the styleguide", async () => {
    const styleguide = await Bun.file(
      new URL("../src/ui/StyleguideView.svelte", import.meta.url),
    ).text();
    expect(styleguide).toContain("LoopControl · progressive stroke");
    expect(styleguide).toContain("Disabled · static neutral");
    expect(styleguide).toContain("Enabled · static emerald");
    expect(styleguide).toContain("Playing · 45% stroke");
    expect(styleguide).toContain("Paused · frozen at 65%");
    expect(styleguide).toContain(
      '<LoopControl enabled playing progress={0} count={loopDemoCount} title="Loop completed" />',
    );
    expect(styleguide).toContain("Loop completed · {loopDemoCount}");
    expect(styleguide).toContain("Simulate loop completion");
  });

  it("routes the R shortcut through the Restart transport action", async () => {
    const app = await Bun.file(
      new URL("../src/App.svelte", import.meta.url),
    ).text();
    expect(app).toContain(
      'window.addEventListener("keydown", handleTransportShortcut)',
    );
    expect(app).toContain('event.key.toLowerCase() !== "r"');
    expect(app).toContain(
      "event.target.closest('input, textarea, select, [role=\"textbox\"]')",
    );
    expect(app).toContain("resetPass();");
    expect(app).toContain(
      'window.removeEventListener("keydown", handleTransportShortcut)',
    );
  });

  it("previews standalone rhythm and TAB notation specimens in rhythm", async () => {
    const styleguide = await Bun.file(
      new URL("../src/ui/StyleguideView.svelte", import.meta.url),
    ).text();

    expect(styleguide).toContain(
      "RhythmNotationView · note values &amp; strum staff",
    );
    expect(styleguide).toContain("TabNotationView · 6-string TAB");
    expect(styleguide).toContain("Show Picking Marks");
    expect(styleguide.indexOf("RhythmNotationView · note")).toBeGreaterThan(
      styleguide.indexOf("DrumGrooveSelector · preview only"),
    );

    const rhythm = await readComponent("RhythmNotationView.svelte");
    expect(rhythm).toContain("[A] Verse 1");
    expect(rhythm).toContain("note-glyph");
    expect(rhythm).toContain("chart ? chart.bpm : 92");
    expect(rhythm).toContain("6/8");
    // Seven layer toggles live in the component header.
    for (const layer of [
      "Chords",
      "Fretboards",
      "Fingering",
      "Counts",
      "Strums",
      "Lyrics",
      "Dynamics & Nav",
    ]) {
      expect(rhythm, `rhythm should expose the ${layer} toggle`).toContain(
        layer,
      );
    }
    expect(rhythm).toContain("aria-pressed={visible[layer.id]}");
    // Fingering mirrors the song player: one string/fret readout per bar.
    expect(rhythm).toContain('id: "fingering"');
    expect(rhythm).toContain("fingering: false");
    expect(rhythm).toContain("FINGERING_ROWS");
    expect(rhythm).toContain("fretToken");
    expect(rhythm).toContain('class="fingering"');
    // Only flagged values beam; the dotted quarter stays unbeamed.
    expect(rhythm).not.toContain('beam: "m1-long"');
    // The staff announces a bar-by-bar description to screen readers.
    expect(rhythm).toContain("<desc>");
    // Micro-chords use the corrected voicings and never dot a muted string.
    expect(rhythm).toContain('frets: ["x", 3, 2, 0, 0, 0]');
    expect(rhythm).toContain('frets: ["x", 0, 2, 0, 1, 0]');
    expect(rhythm).toContain('frets: ["x", "x", 0, 2, 1, 1]');
    expect(rhythm).toContain("frets: [3, 2, 0, 0, 0, 1]");
    // The staff draws the Group A note values and rests, not slash heads.
    expect(rhythm).toContain('class="note-head"');
    expect(rhythm).toContain('rx="6"');
    expect(rhythm).toContain('ry="4.5"');
    // Half and whole notes keep a hollow head; the whole note drops its stem.
    expect(rhythm).toContain("class:open={event.value <= 2}");
    expect(rhythm).toContain("event.value !== 1");
    expect(rhythm).toContain(".note-head.open");
    expect(rhythm).toContain('class="note-stem"');
    expect(rhythm).toContain("stemXFor(x, down)");
    // Song charts engrave concert pitch: step -> line/space Y plus ledgers.
    expect(rhythm).toContain("chartStepY");
    expect(rhythm).toContain("chartLedgerYs");
    expect(rhythm).toContain("CHART_BOTTOM_STEP");
    expect(rhythm).toContain("𝄞");
    expect(rhythm).toContain('class="ledger"');
    expect(rhythm).toContain('class="chart-accidental"');
    expect(rhythm).toContain('class="note-flag"');
    expect(rhythm).toContain('class="rest-line"');
    expect(rhythm).toContain('class="rest-dot"');
    expect(rhythm).not.toContain("slash-head");
    // Every count token is anchored to the same beat X as its stem or rest.
    expect(rhythm).toContain("COUNT_TOKENS");
    expect(rhythm).toContain("x={beatX(token.measure, token.beat)}");
    // 6/8 beams stay in two groups of three eighths.
    expect(rhythm).toContain('beam: "68a"');
    expect(rhythm).toContain('beam: "68b"');
    expect(rhythm).toContain('"One-and-a"');
    expect(rhythm).toContain('"Two-and-a"');
    // Navigation: repeat signs, first/second endings, D.S. al Coda and Fine.
    expect(rhythm).toContain("barline-thick");
    expect(rhythm).toContain("repeat-dot");
    expect(rhythm).toContain("ending-bracket");
    expect(rhythm).toContain("ending-label");
    expect(rhythm).toContain("D.S. al Coda");
    expect(rhythm).toContain("Fine");
    expect(rhythm).toContain("triplet-bracket");
    expect(rhythm).toContain("ghost-box");
    expect(rhythm).toContain("ghost-paren");
    expect(rhythm).toContain("note-flag");
    expect(rhythm).toContain("staccato-dot");
    // Chucks are crossed noteheads and articulation stays on base ink plus amber.
    expect(rhythm).toContain("chuck-head");
    expect(rhythm).toContain("var(--color-primary)");
    expect(rhythm).not.toContain("var(--color-secondary)");
    expect(rhythm).not.toContain("var(--color-tertiary)");
    expect(rhythm).not.toContain("var(--color-danger)");
    expect(rhythm).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    // Song charts scroll horizontally at a fixed beat width and stop scrolling
    // when the local sandbox transport pauses.
    expect(rhythm).toContain('class="rv-scroll"');
    expect(rhythm).toContain("CHART_BEAT_WIDTH");
    expect(rhythm).toContain("chartWidth");
    expect(rhythm).toContain("chartX(event.beat)");
    expect(rhythm).toContain("playing?: boolean");
    // The Mock Loop path translates the chart under a shared fixed playhead.
    expect(rhythm).toContain('clock?: Pick<PlaybackClock, "loopAt">');
    expect(rhythm).toContain("rv-track");
    expect(rhythm).toContain("rv-playhead");
    expect(rhythm).toContain("translate3d");

    const tab = await readComponent("TabNotationView.svelte");
    expect(tab).toContain("showPickingMarks");
    expect(tab).toContain("P.M.");
    expect(tab).toContain("bend-arrow");
    expect(tab).toContain("harmonic-mark");
    expect(tab).toContain("degreeForPitchClass");
    expect(tab).toContain("--fret-degree-1");
    expect(tab).toContain("--fret-degree-7");
    // TAB line mapping keeps string 5 (high e) on top and string 0 (low E) at the bottom.
    expect(tab).toContain("(5 - string)");
    // P.M. rides above the high e line, clear of fret numbers.
    expect(tab).toContain("const PM_LABEL_Y = 44");
    expect(tab).toContain("const PM_LINE_Y = 40");
    // Bend labels clamp below the P.M. lane; harmonic, vibrato, slide and tie stay on-string.
    expect(tab).toContain("function bendLabelY(");
    expect(tab).toContain('class="harmonic-mark on-string"');
    expect(tab).toContain('class="vibrato-mark"');
    expect(tab).toContain('class="slide-mark"');
    expect(tab).toContain('class="tie-arc"');
  });

  it("previews the atomic music symbols lexicon before the notation viewers", async () => {
    const styleguide = await Bun.file(
      new URL("../src/ui/StyleguideView.svelte", import.meta.url),
    ).text();

    expect(styleguide).toContain("MusicSymbolsLexicon");
    expect(styleguide).toContain(
      "MusicSymbolsLexicon · atomic symbol reference",
    );
    expect(styleguide.indexOf("MusicSymbolsLexicon · atomic")).toBeGreaterThan(
      styleguide.indexOf("DrumGrooveSelector · preview only"),
    );
    expect(styleguide.indexOf("MusicSymbolsLexicon · atomic")).toBeLessThan(
      styleguide.indexOf("RhythmNotationView · note"),
    );

    const lexicon = await Bun.file(
      new URL(
        "../src/ui/components/notation/MusicSymbolsLexicon.svelte",
        import.meta.url,
      ),
    ).text();
    expect(lexicon).toContain('class="lexicon"');
    expect(lexicon).toContain("var(--");
    for (const group of [
      "Group A",
      "Group B",
      "Group C",
      "Group D",
      "Note values &amp; rests",
      "Rhythm &amp; slash heads",
      "Staff, clefs, meters &amp; barlines",
      "Chart navigation &amp; dynamics",
    ]) {
      expect(lexicon, `lexicon should document ${group}`).toContain(group);
    }
    expect(lexicon.match(/class="lex-group"/g)).toHaveLength(4);
    expect(lexicon).toContain("D.S. al Coda");
    expect(lexicon).toContain("Fine");
    expect(lexicon).toContain("cresc");

    // One fixed stage and one 4 / 2 / 1-column grid across all four groups.
    expect(
      lexicon.match(/class="lex-stage"/g)?.length ?? 0,
    ).toBeGreaterThanOrEqual(20);
    expect(lexicon).toContain("height: 110px");
    expect(lexicon).toContain(
      "grid-template-columns: repeat(4, minmax(0, 1fr))",
    );
    expect(lexicon).toContain(
      "grid-template-columns: repeat(2, minmax(0, 1fr))",
    );
    expect(lexicon).toContain("grid-template-columns: minmax(0, 1fr)");

    // Group B uses a balanced 3x2 grid and an engraved parallelogram slash head.
    expect(lexicon).toContain("lex-grid-three");
    expect(lexicon).toContain("slash-head");
    expect(lexicon).toContain("polygon");

    // Three standardized backdrops: staff, rhythm line and neutral.
    expect(lexicon).toContain("staffBackdrop");
    expect(lexicon).toContain("rhythmBackdrop");
    expect(lexicon).toContain('preserveAspectRatio="none"');
    expect(lexicon).toContain('class="tab-string-line"');

    // Base ink stays on --text-primary and only teaching modifiers use the amber accent.
    expect(lexicon).toContain("--lex-accent: var(--color-primary)");
    expect(lexicon).toContain("--lex-ink: var(--text-primary)");
    for (const accent of [
      "augmentation-dot",
      "triplet-bracket",
      "accent-glyph",
      "staccato-dot",
      "tie-curve",
      "ending-bracket",
    ]) {
      expect(lexicon).toContain(accent);
    }
    expect(
      lexicon.match(/var\(--lex-accent\)/g)?.length ?? 0,
    ).toBeLessThanOrEqual(8);
  });

  it("previews articulation specimens inside the highway section", async () => {
    const styleguide = await Bun.file(
      new URL("../src/ui/StyleguideView.svelte", import.meta.url),
    ).text();

    expect(styleguide).toContain("Articulation &amp; technique visuals");
    expect(styleguide).toContain("Technique pill 3D states");
    expect(styleguide).toContain("HighwayTechniqueSpecimen");
    expect(styleguide).toContain("HIGHWAY_TECHNIQUES");

    const specimen = await readComponent("HighwayTechniqueSpecimen.svelte");
    expect(specimen).toContain("HighwayTechniqueTransition");
    expect(specimen).toContain("from");
    expect(specimen).toContain("to");

    const sample = await readComponent("HighwayTechniqueTransition.svelte");
    expect(sample).toContain("<TechniquePill");
    const transition = await readComponent("TechniquePill.svelte");
    expect(transition).toContain("--highway-note-root-top");
    expect(transition).toContain("--highway-note-third-top");
    expect(transition).toContain("--highway-note-blue-top");
    expect(transition).toContain("--highway-note-fifth-top");
    expect(transition).toContain("--highway-note-seventh-top");
    expect(transition).toContain("--pill-depth");
    expect(transition).toContain("data-state={state}");
    expect(transition).not.toContain("linear-gradient");
    expect(transition).toContain("stroke-dasharray");
    expect(transition).toContain('"palm-mute": "M"');
    expect(transition).toContain("◇");
    expect(transition).not.toContain("--fret-degree");
    expect(transition).toContain("--pill-height");
    expect(transition).toContain("font-size: 18px");
    expect(transition).not.toMatch(/\.live|renderer\/|duration|offset/);
    expect(transition).not.toContain('class="below"');

    const cues = await readComponent("HighwayCues.svelte");
    expect(cues).toContain("<TechniquePill");
    expect(cues).toContain("songPillSize");
    expect(cues).toContain("scale(var(--scale))");
    expect(cues).not.toMatch(/\.badge|\.symbol|\.pill-face|--live-pill/);

    const technique = await readComponent("ArticulationBadge.svelte");
    for (const articulation of ["tap", "harmonic", "palm-mute", "trill"]) {
      expect(technique).toMatch(new RegExp(`"?${articulation}"?:`));
    }
    expect(technique).toContain("--highway-note-root-top");
    expect(technique).not.toContain("--fret-degree");
  });
});

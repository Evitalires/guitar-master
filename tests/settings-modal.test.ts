import { describe, expect, it } from "bun:test";
import {
  SETTINGS_CATEGORIES,
  type SettingsCategory,
} from "../src/ui/settings-categories";

async function source(path: string): Promise<string> {
  return Bun.file(new URL(`../${path}`, import.meta.url)).text();
}

const PANEL_IDS: readonly SettingsCategory[] = [
  "practice",
  "playback",
  "notation",
  "visualization",
  "input",
  "appearance",
  "diagnostics",
  "developer",
];

describe("settings modal", () => {
  it("defines all settings categories with stable ids and icons", () => {
    expect(SETTINGS_CATEGORIES.map((item) => item.id)).toEqual([...PANEL_IDS]);
    expect(SETTINGS_CATEGORIES.map((item) => item.label)).toEqual([
      "Practice",
      "Playback",
      "Musical notation",
      "Visualization",
      "Guitar input",
      "Appearance",
      "Diagnostics",
      "Developer",
    ]);
    expect(new Set(SETTINGS_CATEGORIES.map((item) => item.icon)).size).toBe(8);
  });

  it("keeps navigation separate from settings state", async () => {
    const app = await source("src/App.svelte");
    expect(app).toContain("SETTINGS_CATEGORIES");
    expect(app).toContain(
      "selectedSettingsCategory = $state<SettingsCategory | null>(null)",
    );
    expect(app).toContain(
      'selectedSettingsCategory ?? (lab ? "practice" : "appearance")',
    );
    expect(app).toContain("function selectSettingsCategory(id: string): void");
    const select = app.slice(
      app.indexOf("function selectSettingsCategory"),
      app.indexOf("let playheadBeat"),
    );
    expect(select).toContain(
      "selectedSettingsCategory = id as SettingsCategory",
    );
    expect(select).toContain("settingsContentEl.scrollTop = 0");
    expect(select).not.toContain("persist()");
    expect(select).not.toContain("cancelMeasurement");
    expect(select).not.toContain("learnChord");
    expect(select).not.toContain("scheduleCues");
    expect(select).not.toContain("showSettings");
    expect(select).not.toContain("localStorage");
  });

  it("mounts every category panel and only hides inactive ones", async () => {
    const app = await source("src/App.svelte");
    const dialogStart = app.indexOf('<dialog data-part="Settings"');
    const dialogEnd = app.indexOf("</dialog>", dialogStart);
    const dialog = app.slice(dialogStart, dialogEnd + 9);
    expect(dialog).toContain("SettingsNav");
    expect(dialog).toContain("items={SETTINGS_CATEGORIES}");
    expect(dialog).toContain('idPrefix="settings"');
    expect(dialog).toContain("onSelect={selectSettingsCategory}");

    for (const id of PANEL_IDS) {
      const panel = `id="settings-panel-${id}"`;
      expect(dialog).toContain(panel);
      expect(dialog).toContain(`aria-labelledby="settings-tab-${id}"`);
      expect(dialog).toContain(`hidden={settingsCategory !== "${id}"}`);
      expect(dialog).toContain('role="tabpanel"');
      expect(dialog.split(panel).length - 1).toBe(1);
    }

    // Every panel is a direct mounted sibling inside the scroll container.
    expect(dialog.match(/class="settings-panel"/g)?.length ?? 0).toBe(0);
    expect(dialog.match(/class="settings-pane"/g)?.length).toBe(8);
    expect(dialog).not.toMatch(/\{#if settingsCategory/);
    expect(dialog).not.toMatch(/\{(#if|\/if)[^}]*settingsCategory/);
  });

  it("uses roving tab semantics and keyboard navigation in the sidebar", async () => {
    const nav = await source("src/ui/components/SettingsNav.svelte");
    expect(nav).toContain('role="tablist"');
    expect(nav).toContain("aria-orientation={orientation}");
    expect(nav).toContain('orientation?: "vertical" | "horizontal"');
    expect(nav).toContain('orientation = "vertical"');
    expect(nav).toContain("visible?: boolean");
    expect(nav).toContain("scrollLeft");
    expect(nav).toContain("getBoundingClientRect");
    expect(nav).toContain('role="tab"');
    expect(nav).toContain("aria-controls={`${idPrefix}-panel-${item.id}`}");
    expect(nav).toContain("aria-selected={item.id === active}");
    expect(nav).toContain("tabindex={item.id === active ? 0 : -1}");
    expect(nav).toContain("ArrowDown");
    expect(nav).toContain("ArrowUp");
    expect(nav).toContain("ArrowRight");
    expect(nav).toContain("ArrowLeft");
    expect(nav).toContain("Home");
    expect(nav).toContain("End");
    expect(nav).toContain("event.preventDefault()");
    expect(nav).toContain("if (isDisabled(item)) return;");
    expect(nav).toContain("disabled={isDisabled(item)}");
    expect(nav).toContain("class:active={item.id === active}");
    expect(nav).toContain("focus");
    expect(nav).toMatch(
      /\.ui-settings-tab\.active\s*\{[^}]*var\(--color-primary\)/,
    );
    expect(nav).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(nav).toContain("var(--color-primary)");
    expect(nav).toContain("prefers-reduced-motion");
  });

  it("captures and restores focus and closes on the native dialog event", async () => {
    const app = await source("src/App.svelte");
    expect(app).toContain("onclose={handleSettingsClose}");
    expect(app).toContain("document.activeElement instanceof HTMLElement");
    expect(app).toContain("function restoreSettingsFocus(): void");
    expect(app).toContain("settingsReturnFocus = null");
    expect(app).toContain("if (target?.isConnected) target.focus();");
    expect(app).toContain("function handleSettingsClose(): void");
    expect(app).toContain("function closeSettings(): void");
    expect(app).toContain("settingsDialog?.showModal()");
    // Native modal dialogs close on Escape, firing onclose → handleSettingsClose.
    const handler = app.slice(
      app.indexOf("function handleSettingsClose"),
      app.indexOf("function selectSettingsCategory"),
    );
    expect(handler).toContain("cancelMeasurement()");
    expect(handler).toContain("learnChord()");
    expect(handler).toContain("showSettings = false");
    expect(handler).toContain("restoreSettingsFocus()");
    // Focus hints must not consume Escape while a modal dialog is open.
    const hints = await source("src/ui/practice-hints.ts");
    expect(hints).toContain('e.target.closest("dialog[open]")');
    expect(hints).toContain("if (!inDialog) e.preventDefault();");
  });

  it("preserves existing settings data-parts and handlers", async () => {
    const app = await source("src/App.svelte");
    for (const part of [
      "Settings.StudyGoal",
      "Settings.StudyDetail",
      "Settings.StudyFeedback",
      "Settings.TimingTolerance",
      "Transport.Unit",
      "Audio.countIn",
      "Audio.guitar",
      "Audio.drums",
      "Audio.gap",
      "Audio.Guitar.Instrument",
      "Audio.Guitar.Volume",
      "Stage.Fretboard.Labels",
      "Stage.Staff.Pitch",
      "Stage.DegreeRoot",
      "Stage.Layers",
      "Stage.Follow",
      "Stage.Colors",
      "Stage.Techniques",
      "Audio",
      "Audio.Status",
      "Settings.Audio.Connect",
      "Audio.Delay",
      "Audio.MeasureDelay",
      "Audio.Record",
      "Audio.Take.",
      "Settings.Theme",
      "Diagnostics.Pass",
      "Diagnostics.Scenario",
      "Diagnostics",
      "PracticeLab",
      "Settings.Styleguide",
      "Settings.Close",
    ]) {
      expect(app, `missing data-part ${part}`).toContain(part);
    }
    for (const handler of [
      "setStudyGoal",
      "setStudyDetail",
      "setPitch",
      "setGuitarInstrument",
      "setGuitarVolume",
      "toggleGuitar",
      "toggleMic",
      "measureLatency",
      "cancelMeasurement",
      "toggleRecording",
      "reviewTake",
      "startTrace",
      "clearReport",
      "auditionTechnique",
      "resetPass",
      "scheduleCues",
      "persist",
    ]) {
      expect(app, `missing handler ${handler}`).toContain(handler);
    }
  });

  it("keeps responsive rules in the modal, sidebar nav, row and theme files", async () => {
    const app = await source("src/App.svelte");
    expect(app).toMatch(/\.settings-modal\s*\{[\s\S]*?width: min\(920px/);
    expect(app).toMatch(
      /\.settings-body\s*\{[\s\S]*?grid-template-columns: 208px/,
    );
    expect(app).toMatch(/\.settings-content\s*\{[\s\S]*?overflow-y: auto/);
    expect(app).toMatch(
      /@media \(max-width: 720px\)\s*\{[\s\S]*?\.settings-body\s*\{[\s\S]*?grid-template-columns: minmax\(0, 1fr\)/,
    );
    expect(app).toContain("max-height: min(88dvh, 900px)");
    expect(app).toContain("min-height: 44px");
    expect(app).toContain("prefers-reduced-motion: reduce");
    expect(app).toContain("orientation: landscape");
    expect(app).toContain('compactSettingsNav ? "horizontal" : "vertical"');
    expect(app).toContain("visible={showSettings}");
    expect(app).toContain('window.matchMedia("(max-width: 720px)")');
    expect(app).toMatch(
      /orientation: landscape\)\s*\{[\s\S]*?\.settings-sidebar\s*\{[\s\S]*?overflow-y: auto/,
    );

    const nav = await source("src/ui/components/SettingsNav.svelte");
    expect(nav).toMatch(
      /@media \(max-width: 720px\)\s*\{[\s\S]*?overflow-x: auto/,
    );
    expect(nav).toContain("width: 26px");
    expect(nav).toContain("height: 3px");

    const row = await source("src/ui/components/SettingsRow.svelte");
    expect(row).toContain(
      "grid-template-columns: minmax(0, 1fr) minmax(120px, 230px)",
    );
    expect(row).toMatch(
      /@media \(max-width: 560px\)\s*\{[\s\S]*?grid-template-columns: minmax\(0, 1fr\)/,
    );
    expect(row).toContain("overflow-wrap: anywhere");
  });

  it("scopes light theme tokens without replacing the dark palette", async () => {
    const theme = await source("src/ui/styles/theme.css");
    const dark = theme.indexOf(":root {");
    const light = theme.indexOf(':root[data-theme="light"]');
    expect(dark).toBeGreaterThan(-1);
    expect(light).toBeGreaterThan(dark);
    const lightBlock = theme.slice(light, theme.indexOf("}", light));
    expect(lightBlock).toContain(".practice-app.light");
    expect(lightBlock).toContain(".sg-theme-light");
    expect(lightBlock).toContain("color-scheme: light");
    expect(lightBlock).toContain("--bg-surface: #ffffff");
    expect(lightBlock).toContain("--color-primary: #b45309");
    expect(lightBlock).toContain("--text-primary: #111827");
  });

  it("demonstrates shared settings components in the styleguide", async () => {
    const styleguide = await source("src/ui/StyleguideView.svelte");
    expect(styleguide).toContain(
      '{ id: "settings", num: "11", label: "Settings" }',
    );
    expect(styleguide).toContain('id="sg-settings"');
    for (const component of [
      "SettingsNav",
      "SettingsGroup",
      "SettingsRow",
      "Switch",
      "Select",
      "Slider",
      "Checkbox",
      "TextField",
      "StatusBadge",
    ]) {
      expect(styleguide).toContain(`<${component}`);
    }
    for (const state of [
      "settingsDemoCategory",
      "settingsDemoLight",
      "settingsDemoViewport",
      "settingsDemoCountIn",
      "settingsDemoVolume",
      "settingsDemoLayerChords",
      "settingsDemoScenario",
    ]) {
      expect(styleguide).toContain(state);
    }
    expect(styleguide).toContain(
      'orientation={settingsDemoViewport === "mobile"',
    );
    expect(styleguide).not.toContain("settingsDemoTheme");
    expect(styleguide).toContain("sg-viewport-mobile");
    expect(styleguide).toContain("sg-theme-light");
    expect(styleguide).toContain("Disabled item");
    expect(styleguide).toContain("Responsive layout");
    expect(styleguide).toContain("Settings");
  });
});

import { describe, expect, it } from "bun:test";
import { PLAYLIST_CATEGORIES } from "../src/engine/playlist";
import { PLAYLIST_CATEGORY_META } from "../src/ui/playlist-meta";

async function read(path: string): Promise<string> {
  return Bun.file(new URL(`../${path}`, import.meta.url)).text();
}

describe("playlist main bar UI", () => {
  it("maps every playlist category to an existing theme.css token without raw hexes", async () => {
    const theme = await read("src/ui/styles/theme.css");
    const metaSource = await read("src/ui/playlist-meta.ts");
    expect(metaSource).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    for (const category of PLAYLIST_CATEGORIES) {
      const meta = PLAYLIST_CATEGORY_META[category];
      expect(meta).toBeDefined();
      expect(meta.label.length).toBeGreaterThan(0);
      expect(meta.icon.length).toBeGreaterThan(0);
      expect(theme).toContain(`${meta.colorVar}:`);
    }
  });

  it("renders PlaylistBar and PlaylistIcon with Svelte 5 runes, design tokens, and zero raw hex colors", async () => {
    const bar = await read("src/ui/components/PlaylistBar.svelte");
    const icon = await read("src/ui/components/PlaylistIcon.svelte");

    for (const [name, source] of [
      ["PlaylistBar.svelte", bar],
      ["PlaylistIcon.svelte", icon],
    ] as const) {
      expect(source, `${name} should use Svelte 5 runes`).toContain("$props()");
      expect(source, `${name} should avoid export let`).not.toContain(
        "export let",
      );
      expect(source, `${name} should avoid $:`).not.toMatch(/^\s*\$:/m);
      expect(source, `${name} should contain no raw hex literals`).not.toMatch(
        /#[0-9a-fA-F]{3,8}\b/,
      );
    }

    expect(bar).toContain("var(--color-primary)");
    expect(bar).toContain("var(--color-secondary)");
    expect(bar).toContain("var(--color-danger)");
    expect(bar).toContain('data-part="Session.Queue"');
    expect(bar).toContain('data-part="Routine.Open"');
    expect(bar).toContain('data-part="Session.Current"');
    expect(bar).toContain('data-part="Routine.Upcoming"');
    expect(bar).toContain('data-part="Playlist.Clear"');
    expect(bar).toContain("ondragstart");
    expect(bar).toContain("ondragover");
    expect(bar).toContain("ondrop");
    expect(bar).toContain("prefers-reduced-motion: reduce");
  });

  it("integrates PlaylistBar into App.svelte without calling rebuildPass on reorder", async () => {
    const app = await read("src/App.svelte");
    expect(app).toContain("import PlaylistBar from");
    expect(app).toContain("<PlaylistBar");
    expect(app).toContain("onReorder={reorderPlaylist}");
    expect(app).toContain("onClear={confirmClearPlaylist}");
    expect(app).toContain("onSelectEntry={selectPlaylistEntryById}");

    const reorderFn = app.slice(
      app.indexOf("function reorderPlaylist("),
      app.indexOf("function clearPlaylistEntries("),
    );
    expect(reorderFn).toContain("reorderPlaylistEntries(");
    expect(reorderFn).toContain("persist()");
    expect(reorderFn).not.toContain("rebuildPass()");
  });

  it("demonstrates PlaylistBar in the styleguide section 12", async () => {
    const styleguide = await read("src/ui/StyleguideView.svelte");
    expect(styleguide).toContain(
      '{ id: "playlist", num: "12", label: "Playlist" }',
    );
    expect(styleguide).toContain('id="sg-playlist"');
    expect(styleguide).toContain("<PlaylistBar");
  });
});

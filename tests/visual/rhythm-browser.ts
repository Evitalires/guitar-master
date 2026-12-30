const report = (body: string) =>
  fetch("/listener-result", {
    method: "POST",
    body,
    headers: { "x-listener-test": location.hash.slice(1) },
  });
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(test: () => unknown, label: string) {
  const deadline = performance.now() + 12000;
  while (!test()) {
    if (performance.now() > deadline) throw Error(label);
    await sleep(40);
  }
}
async function run() {
  const frame = document.querySelector("iframe");
  if (!frame) throw Error("missing frame");
  const q = (selector: string) =>
    frame.contentDocument?.querySelector<HTMLElement>(selector);
  const part = (name: string) => `[data-part="${name}"]`;
  const click = async (selector: string) => {
    await until(() => q(selector), selector);
    q(selector)?.click();
    await sleep(100);
  };
  const select = async (selector: string, value: string) => {
    const el = q(selector) as HTMLSelectElement | null;
    if (!el) throw Error(selector);
    el.value = value;
    if (el.value !== value) throw Error(`Missing ${value} in ${selector}`);
    el.dispatchEvent(new Event("change", { bubbles: true }));
    await sleep(100);
  };
  await until(() => q(part("Playlist.Clear")), "Initial queue");
  await sleep(650);
  const win = frame.contentWindow as Window & typeof globalThis;
  win.confirm = () => true;
  await click(part("Playlist.Clear"));
  for (const [kind, pattern] of [
    ["Scale", "Dotted eighths"],
    ["Chord", "Reggae offbeats"],
  ] as const) {
    await click(part(`Session.Type.${kind}`));
    await click(part("Session.Rhythm"));
    await select(`${part("Session.RhythmChoice")} select`, pattern);
    if (
      !q(part("Session.Rhythm"))?.textContent?.includes(pattern) ||
      q("dialog[open][data-part=Routine]") ||
      !q('[aria-label="Song preview"]')
    )
      throw Error(`Missing ${kind} rhythm preview`);
    await click(`[aria-label="Close ${kind.toLowerCase()} rhythm"]`);
  }
  await click(part("Session.Type.Song"));
  await until(() => q(part("Session.Song")), "Song tab after hydration");
  await select(part("Session.Song"), "common-ground");
  await click(part("Session.Add"));
  const view = '[aria-label="Musical view"]';
  const prior = (q(view) as HTMLSelectElement).value;
  await select(view, "classic");
  const track = part("ClassicTrack");
  await until(() => q(`${track} .chord-name`), "Common Ground chord names");
  const names = Array.from(
    frame.contentDocument?.querySelectorAll(`${track} .chord-name`) ?? [],
  );
  if (
    names
      .slice(0, 3)
      .map((n) => n.textContent)
      .join() !== "Em,Em,Am"
  )
    throw Error("Classic TAB opening harmony");
  for (const width of [390, 1180]) {
    frame.width = String(width);
    await sleep(180);
    const label = names[0]?.getBoundingClientRect();
    const arrow = q(`${track} .stroke`)?.getBoundingClientRect();
    const thin = q(
      `${part("ClassicTab")} .wire[y1="60"]`,
    )?.getBoundingClientRect();
    if (!label || !arrow || !thin) throw Error("Missing chord geometry");
    if (
      label.width <= 0 ||
      label.right > arrow.left ||
      label.bottom > thin.top ||
      thin.top - label.bottom > 25
    )
      throw Error(`Classic TAB chord placement at ${width}`);
  }
  await report(
    "Common Ground · Em Em Am · chord labels beside arrows at 390 and 1180",
  );
  await select(view, prior);
  await click(part("Playlist.Clear"));
  await select(part("Session.Song"), "let-ring-68");
  await click(part("Session.Rhythm"));
  await until(() => q('[aria-label="Song preview"]'), "Open song rhythm");
  const modal = part("Session.RhythmPanel");
  for (const width of [390, 1180]) {
    frame.width = String(width);
    await sleep(160);
    const r = q(modal)?.getBoundingClientRect();
    const button = q(part("Session.Rhythm"))?.getBoundingClientRect();
    if (
      !r ||
      !button ||
      r.top < button.bottom ||
      r.left < 0 ||
      r.right > width ||
      q("dialog[open][data-part=Routine]")
    )
      throw Error("Rhythm panel anchor or playlist isolation");
  }
  const bottom = q(`${modal} footer`)?.getBoundingClientRect().bottom;
  const rhythmRect = q(modal)?.getBoundingClientRect();
  if (
    q(`${modal} header strong`) ||
    !bottom ||
    !rhythmRect ||
    Math.abs(rhythmRect.bottom - bottom - 23) > 2
  )
    throw Error(
      `Unexpected song rhythm heading or bottom space ${rhythmRect && bottom ? rhythmRect.bottom - bottom : "missing"}`,
    );
  await select(`${part("Session.RhythmChoice")} select`, "Pulse accents");
  if (
    q(part("Session.Pattern")) ||
    !q(part("Session.Rhythm"))?.textContent?.includes("Pulse accents")
  )
    throw Error("Expected a single rhythm button showing the selected pattern");
  await click('[aria-label="Close song rhythm"]');
  await click(part("Routine.Open"));
  await click(part("Routine.Browse"));
  await click(part("Routine.Filter.progression"));
  const proto = win.AudioBufferSourceNode.prototype;
  const start = proto.start;
  const starts: number[] = [];
  proto.start = function (...args) {
    if (this.buffer) starts.push(args[0] ?? 0);
    return start.apply(this, args);
  };
  const panel = '[aria-label="Progressions"]';
  await click(`${panel} footer button`);
  await until(() => starts.length > 2, "Recorded preview");
  await click(`${panel} footer button`);
  proto.start = start;
  await report(`Preview · ${starts.length} sample attacks`);
  for (const width of [390, 1180]) {
    frame.width = String(width);
    await sleep(140);
    const body = q(".pm-body");
    if (!body || body.scrollWidth > body.clientWidth + 1)
      throw Error(
        `Playlist overflow ${width}: ${body?.scrollWidth}/${body?.clientWidth}`,
      );
  }
  await click(`${panel} .primary`);
  await click(part("Routine.Filter.chord"));
  const chord = '[aria-label="Chord builder"]';
  await select(`${chord} .toolbar select`, "9");
  await select(`${chord} .toolbar .ui-select:nth-child(2) select`, "m7");
  await click(`${chord} .primary`);
  await click(part("Routine.Queue"));
  const rows = () =>
    Array.from(
      frame.contentDocument?.querySelectorAll('[data-part^="Routine.Item."]') ??
        [],
      (el) => el.textContent,
    );
  await report(JSON.stringify(rows()));
  if (
    !rows().some((t) => t?.includes("Bossa")) ||
    !rows().some((t) => t?.includes("Am7") && t.includes("Skank"))
  )
    throw Error("Missing arrangements");
  const menu = '[data-part="Routine.Rhythm"] select';
  await select(menu, "groove:three-beats-1");
  await select(
    '[data-part="Routine.Rhythm"] .ui-select + .ui-select select',
    "all",
  );
  await click(part("Routine.ApplyRhythm"));
  if (rows().filter((t) => t?.includes("Three beats")).length !== 2)
    throw Error("Waltz conversion");
  await select(menu, "");
  await click(part("Routine.ApplyRhythm"));
  await until(() => rows().some((t) => t?.includes("Bossa")), "restore");
  await click(part("Routine.Close"));
  await sleep(350);
  frame.contentWindow?.location.reload();
  await sleep(350);
  await click(part("Routine.Open"));
  await click(part("Routine.Queue"));
  await until(
    () =>
      rows().some((t) => t?.includes("Bossa")) &&
      rows().some((t) => t?.includes("Skank")),
    "persist",
  );
  await click(part("Routine.Close"));
  await click(part("Transport.PlayPause"));
  await until(
    () => q('[data-part="Transport.PlayPause"][aria-label="Pause"]'),
    "Play restored arrangement",
  );
  await click(part("Transport.PlayPause"));
  const { playlistQuality } = await import("./playlist-quality");
  await playlistQuality(frame, report);
  await report(
    "PASS · Songs, progression, chord type, preview, responsive, waltz, restore and reload",
  );
}
void run().catch((e) => report(`FAIL · ${String(e)}`));
export {};

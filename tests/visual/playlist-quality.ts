export async function playlistQuality(
  frame: HTMLIFrameElement,
  report: (body: string) => Promise<Response>,
) {
  const wait = (ms = 90) => new Promise((resolve) => setTimeout(resolve, ms));
  const get = (s: string) =>
    frame.contentDocument?.querySelector<HTMLElement>(s);
  const part = (name: string) => `[data-part="${name}"]`;
  const hit = async (s: string) => {
    const target = get(s);
    if (!target || target.matches(":disabled"))
      throw Error(`Unavailable control ${s}`);
    target.focus();
    target.click();
    await wait();
  };
  const check = (ok: unknown, context: string) => {
    if (!ok) throw Error(context);
  };
  const entries = () =>
    Array.from(
      frame.contentDocument?.querySelectorAll<HTMLElement>("[data-entry]") ??
        [],
    );
  const doc = frame.contentDocument;
  if (!doc) throw Error("Missing practice document");
  for (const theme of ["dark", "light"]) {
    if (theme === "light") {
      await hit(part("Settings"));
      await hit("#settings-tab-appearance");
      await hit('[data-part="Settings.Theme"] [role=switch]');
      await hit(part("Settings.Close"));
    }
    check(doc.documentElement.dataset.theme === theme, `Theme ${theme}`);
    await hit(part("Routine.Open"));
    check(
      doc.activeElement === get('.pm [aria-selected="true"]'),
      "Focus selected Playlist tab",
    );
    for (const [width, height] of [
      [1180, 800],
      [844, 390],
      [390, 844],
    ] as const) {
      frame.width = String(width);
      frame.height = String(height);
      await wait(180);
      for (const tab of ["Queue", "Browse"]) {
        await hit(part(`Routine.${tab}`));
        const dialog = get("dialog.pm[open]");
        const body = get(".pm-body");
        const bounds = dialog?.getBoundingClientRect();
        const name = `${theme} ${width} ${tab}`;
        check(
          bounds &&
            bounds.left >= 0 &&
            bounds.right <= width + 1 &&
            bounds.top >= 0 &&
            bounds.bottom <= height + 1,
          `${name} dialog bounds ${JSON.stringify(bounds)}`,
        );
        check(
          body &&
            body.scrollWidth <= body.clientWidth + 1 &&
            body.clientHeight > 60,
          `${name} body ${body?.clientWidth} / ${body?.scrollWidth} / ${body?.clientHeight}`,
        );
        check(
          dialog && dialog.scrollWidth <= dialog.clientWidth + 1,
          `${name} horizontal overflow`,
        );
        if (tab === "Browse") await hit(part("Routine.Filter.song"));
      }
    }
    frame.width = "1180";
    frame.height = "800";
    await wait();
    await hit(part("Routine.Close"));
    check(
      doc.activeElement === get(part("Routine.Open")),
      "Return focus to Playlist",
    );
    await report(
      `Playlist · ${theme} · desktop, landscape, portrait and return focus`,
    );
  }
  await hit(part("Routine.Open"));
  await hit(part("Routine.Browse"));
  await hit(part("Routine.Filter.scale"));
  const scaleItems = doc.querySelectorAll(
    '[data-part^="Routine.Elective.scale:"]',
  );
  check(scaleItems.length > 40, "Scale catalog truncated");
  const add = part(scaleItems[0]?.getAttribute("data-part") ?? "");
  await hit(add);
  await hit(add);
  await hit(part("Routine.Queue"));
  const before = entries();
  const last = before.at(-1);
  const preceding = before.at(-2);
  if (!last || !preceding || last.dataset.entry === preceding.dataset.entry)
    throw Error("Missing duplicate identities");
  check(
    before.length === 4 && last.textContent === preceding.textContent,
    "Duplicate exercises",
  );
  last.querySelector<HTMLButtonElement>(".move-up")?.click();
  await wait();
  check(
    entries().at(-2) === last && last.contains(doc.activeElement),
    "Reorder preserves entry focus",
  );
  last.querySelector<HTMLButtonElement>(".pm-remove")?.click();
  await wait();
  check(
    entries().length === 3 &&
      preceding.contains(doc.activeElement) &&
      !last.isConnected,
    "Removal focuses adjacent duplicate",
  );
  check(
    get(".pm-announcement")?.textContent?.includes("removed"),
    "Removal announcement",
  );
  await hit(part("Routine.Close"));
  await report(
    "Playlist · complete scale catalog, duplicate identity, reorder and removal focus",
  );
  const win = frame.contentWindow as Window & typeof globalThis;
  const drag = async (from: Element | undefined, to: Element | undefined) => {
    if (!from || !to) throw Error("Missing drag target");
    const dataTransfer = new win.DataTransfer();
    for (const [el, event] of [
      [from, "dragstart"],
      [to, "dragover"],
      [to, "drop"],
      [from, "dragend"],
    ] as const) {
      el.dispatchEvent(
        new win.DragEvent(event, {
          dataTransfer,
          bubbles: true,
          cancelable: true,
        }),
      );
      await wait(30);
    }
  };
  const chips = () =>
    Array.from(doc.querySelectorAll<HTMLButtonElement>(".pl-chip"));
  const first = chips()[0];
  const second = chips()[1];
  await drag(first, second);
  check(
    chips()[0] === second && chips()[1] === first,
    "Horizontal Playlist reorder",
  );
  await hit(part("Routine.Open"));
  const after = entries();
  await drag(after[1], after[2]);
  check(
    entries()[0] === after[0] &&
      entries()[1] === after[2] &&
      entries()[2] === after[1],
    "Vertical Playlist reorder",
  );
  const motion = win.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (motion && first)
    check(
      win.getComputedStyle(first).transitionDuration === "0s",
      "Reduced motion",
    );
  const coarse = win.matchMedia("(pointer: coarse)").matches;
  const rect = get(".pm-remove")?.getBoundingClientRect();
  if (coarse)
    check(rect && rect.width >= 36 && rect.height >= 40, "Touch targets");
  await hit(part("Routine.Close"));
  await report(
    `Both reorder paths · reduced motion ${motion} · coarse pointer ${coarse}`,
  );
  const chosen = chips()[0];
  if (!chosen) throw Error("Missing upcoming exercise");
  chosen.click();
  await wait(350);
  const selected = get(part("Session.Current"))?.textContent;
  check(selected?.includes("Am7"), "Activate arranged chord");
  const loaded = new Promise<void>((resolve) =>
    frame.addEventListener("load", () => resolve(), { once: true }),
  );
  win.location.reload();
  await loaded;
  for (
    let i = 0;
    i < 80 && get(part("Session.Current"))?.textContent !== selected;
    i++
  )
    await wait();
  check(
    get(part("Session.Current"))?.textContent === selected,
    "Manual playlist selection after reload",
  );
  await hit(part("Routine.Open"));
  await hit(part("Routine.Queue"));
  win.confirm = () => false;
  await hit(part("Routine.Clear"));
  check(entries().length === 3, "Cancel queue clear");
  win.confirm = () => true;
  await hit(part("Routine.Clear"));
  check(
    entries().length === 0 && get(".pm-empty")?.textContent?.includes("empty"),
    "Confirmed queue clear",
  );
  await report("Manual selection restored · clear cancelled then confirmed");
  await hit(part("Routine.Browse"));
  await hit(part("Routine.Filter.rhythm"));
  check(
    frame.contentDocument?.querySelectorAll(
      '[data-part^="Routine.Elective.rhythm:"]',
    ).length === 44,
    "Rhythm library size",
  );
  await hit(part("Routine.Elective.rhythm:bossa-1"));
  await hit(part("Routine.Queue"));
  check(
    entries().length === 1 && entries()[0]?.textContent?.includes("Bossa"),
    "Playable rhythm entry",
  );
  await hit(part("Routine.Close"));
  await hit(part("Transport.PlayPause"));
  for (let i = 0; i < 60 && !get('[aria-label="Pause"]'); i++) await wait();
  check(
    get(part("Transport.PlayPause"))?.getAttribute("aria-label") === "Pause",
    "Play Library rhythm",
  );
  await hit(part("Transport.PlayPause"));
  await report("Rhythms · 44 entries · Bossa added and played");
  const file = get(
    'input[type="file"][accept="application/json,.json"]',
  ) as HTMLInputElement | null;
  if (!file) throw Error("Missing Playlist import");
  const transfer = new win.DataTransfer();
  transfer.items.add(
    new win.File(
      [
        JSON.stringify({
          playlist: {
            activeEntryId: "valid",
            entries: [
              {
                id: "valid",
                artifact: { category: "chord", root: 0, quality: "M" },
              },
              {
                id: "gone",
                artifact: {
                  category: "song",
                  songId: "missing-m3",
                  title: "Unavailable M3",
                },
              },
            ],
          },
        }),
      ],
      "m3.json",
      { type: "application/json" },
    ),
  );
  file.files = transfer.files;
  file.dispatchEvent(new win.Event("change", { bubbles: true }));
  await wait(300);
  await hit(part("Routine.Open"));
  await hit(part("Routine.Queue"));
  await hit('[data-entry="gone"] .pm-load');
  const rhythm = get(".pm-rhythm select") as HTMLSelectElement | null;
  if (!rhythm) throw Error("Missing queue rhythm");
  rhythm.value = "Reggae offbeats";
  rhythm.dispatchEvent(new win.Event("change", { bubbles: true }));
  await wait();
  await hit(part("Routine.ApplyRhythm"));
  check(
    get('[data-entry="valid"].now')?.textContent?.includes("Reggae offbeats"),
    "Unavailable selection changed rhythm target",
  );
  await report("Unavailable song preserves current chord and rhythm target");
  frame.src = "/uistyleguide#sg-playlist";
  for (let i = 0; i < 120 && !get("#sg-playlist .pl-primary"); i++)
    await wait();
  await hit("#sg-playlist .pl-primary");
  check(get("dialog.pm[open]"), "Styleguide playlist dialog");
  await hit(part("Routine.Queue"));
  const demoCount = entries().length;
  await hit(part("Routine.Browse"));
  await hit(part("Routine.Filter.chord"));
  check(
    get('dialog.pm[open] [aria-label="Chord builder"]'),
    "Styleguide chord builder",
  );
  await hit('dialog.pm[open] [aria-label="Chord builder"] .primary');
  check(
    get('dialog.pm[open] [aria-label="Chord builder"]')?.textContent?.includes(
      "added",
    ),
    "Mock chord did not enter the demo playlist",
  );
  await hit(part("Routine.Close"));
  await hit("#sg-playlist .pl-primary");
  await hit(part("Routine.Queue"));
  check(
    entries().length === demoCount + 1,
    "Styleguide did not append exactly one arrangement",
  );
  await hit(part("Routine.Close"));
  await report("Styleguide · Playlist and chord builder");
  const change = async (selector: string, value: string) => {
    const el = get(selector) as HTMLSelectElement | null;
    if (!el) throw Error(selector);
    el.value = value;
    check(el.value === value, `Missing option ${value}`);
    el.dispatchEvent(new Event("change", { bubbles: true }));
    await wait(150);
  };
  await change("#sg-mock-loop .sg-mock-song select", "common-ground");
  await hit(part("Mirror.Toggle"));
  const mirror = part("Mirror");
  check(
    get(`${mirror} .chord-name`)?.textContent === "Em",
    "Missing Common Ground chord in preview",
  );
  const stage = get(`${mirror} ${part("Stage")}`);
  check(
    stage && !get(`${mirror} ${part("Stage.Attack")}`),
    "Preview must not score",
  );
  for (const [view, child] of [
    ["tab", "Stage.Highway"],
    ["notes", "Stage.Highway"],
    ["both", "Stage.Highway"],
    ["staff", "Stage.Staff"],
    ["staff-tab", "Stage.Highway"],
    ["staff-fret", "Stage.Fretboard"],
    ["classic", "ClassicTab"],
  ] as const) {
    await change('[aria-label="Preview musical view"]', view);
    check(
      stage === get(`${mirror} ${part("Stage")}`) &&
        stage?.dataset.view === view &&
        stage.querySelector(part(child)),
      `Preview mismatch ${view}`,
    );
    if (view === "tab" || view === "staff-fret") {
      const selector = `${mirror} ${part(child)} [data-traversal]`;
      const before = get(selector);
      if (!before) throw Error(`Missing projection marker ${view}`);
      const { eventId, traversal } = before.dataset;
      await change(
        '#sg-mock-loop [aria-label="Seek to attack"]',
        view === "tab" ? "8" : "4",
      );
      const after = get(selector);
      check(
        before === after &&
          after.dataset.traversal !== traversal &&
          after.dataset.eventId &&
          after.dataset.eventId !== eventId,
        `Stale paused projection ${view}`,
      );
    }
  }
  await hit(part("Mirror.Toggle"));
  await report(
    "PracticeStage · seven views · Em · paused seeks · stable mount · scoring disabled",
  );
}

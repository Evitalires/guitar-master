import { isPracticeLabPath } from "./routing";

function hintText(el: HTMLElement) {
  const part = el.closest<HTMLElement>("[data-part]")?.dataset.part;
  const label =
    el.getAttribute("aria-label") ??
    el.getAttribute("title") ??
    (el.matches("button,a,summary")
      ? el.textContent?.trim()
      : el.closest("label")?.firstChild?.textContent?.trim());
  return [part, label].filter(Boolean).join(" · ");
}

/** One tooltip per player. Dialogs are in the top layer, so host hints there too. */
export function practiceHints(root: HTMLElement, enabled: boolean) {
  if (!enabled) return;
  const tip = document.createElement("div");
  tip.setAttribute("role", "tooltip");
  tip.id = "practice-hint";
  tip.hidden = true;
  const events = new AbortController();
  const copyEnabled = isPracticeLabPath(window.location.pathname);
  const status = document.createElement("div");
  status.id = "practice-copy";
  status.setAttribute("role", "status");
  let statusTimer = 0;
  let sequence = 0;
  let pending: { el: HTMLElement; text: string } | undefined;
  async function copyHint(text: string) {
    if (!text) return;
    const request = ++sequence;
    let copied = false;
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
    } catch {
      // Browser permissions or an insecure origin can block clipboard access.
    }
    if (signal.aborted || request !== sequence) return;
    clearTimeout(statusTimer);
    const host = root.querySelector("dialog[open]") ?? root;
    host.append(status);
    status.textContent = copied ? `Copied · ${text}` : `Copy blocked · ${text}`;
    statusTimer = window.setTimeout(
      () => status.remove(),
      copied ? 1100 : 3000,
    );
  }
  let active: HTMLElement | undefined;
  let timer = 0;
  let press = false;
  let origin: PointerEvent | undefined;
  const observer = new MutationObserver(() => {
    if (active) {
      const el = active;
      const box = el.getBoundingClientRect();
      show(el, box.left + box.width / 2, box.top);
    }
  });
  function hide() {
    observer.disconnect();
    clearTimeout(timer);
    if (active) {
      const refs = active
        .getAttribute("aria-describedby")
        ?.split(" ")
        .filter((x) => x !== tip.id)
        .join(" ");
      if (refs) active.setAttribute("aria-describedby", refs);
      else active.removeAttribute("aria-describedby");
    }
    active = undefined;
    tip.hidden = true;
  }
  function show(el: HTMLElement, x: number, y: number) {
    hide();
    if (!el.isConnected) return;
    const host = el.closest("dialog") ?? root;
    host.append(tip);
    tip.textContent = hintText(el);
    tip.hidden = false;
    active = el;
    observer.observe(el, { attributeFilter: ["aria-label", "title"] });
    el.setAttribute(
      "aria-describedby",
      [el.getAttribute("aria-describedby"), tip.id].filter(Boolean).join(" "),
    );
    const box = tip.getBoundingClientRect();
    tip.style.left = `${Math.max(6, Math.min(innerWidth - box.width - 6, x - box.width / 2))}px`;
    tip.style.top = `${Math.max(
      6,
      y > box.height + 16
        ? y - box.height - 10
        : Math.min(innerHeight - box.height - 6, y + 28),
    )}px`;
  }
  function target(event: Event) {
    if (!(event.target instanceof Element)) return;
    const el = event.target;
    if (el.closest('[data-part="Audio.Tuner"],[data-part="Diagnostics.Pass"]'))
      return;
    if (el instanceof HTMLElement && el.matches(".practice-stage .tap")) {
      if (event instanceof PointerEvent) {
        const staff = root.querySelector<HTMLElement>(
          '[data-part="Stage.Staff"]',
        );
        if (staff && event.clientY <= staff.getBoundingClientRect().bottom)
          return staff;
        return (
          root.querySelector<HTMLElement>(
            '[data-part="Stage.Highway"],[data-part="Stage.Fretboard"]',
          ) ?? el
        );
      }
    }
    return (
      el.closest<HTMLElement>("button,input,select,a,summary,[data-part]") ??
      undefined
    );
  }
  const { signal } = events;
  root.addEventListener(
    "focusin",
    (e) => {
      hide();
      const el = target(e);
      // Tabs and category filters already expose their name and selection. An automatic hint
      // here would obscure the queue or search input on dialog entry.
      if (
        !el?.matches(":focus-visible") ||
        el.matches(
          '[role="tab"][data-part^="Routine."], [data-part^="Routine.Filter."]',
        )
      )
        return;
      const b = el.getBoundingClientRect();
      show(el, b.left + b.width / 2, b.top);
    },
    { signal },
  );
  root.addEventListener("focusout", hide, { signal });
  root.addEventListener(
    "pointerover",
    (e) => {
      if (e.pointerType === "touch") return;
      const el = target(e);
      hide();
      if (el)
        timer = window.setTimeout(() => show(el, e.clientX, e.clientY), 420);
    },
    { signal },
  );
  root.addEventListener(
    "pointerout",
    (e) => {
      if (e.pointerType !== "touch") hide();
    },
    { signal },
  );
  root.addEventListener(
    "pointerdown",
    (e) => {
      press = false;
      const el = target(e);
      pending = undefined;
      if (
        copyEnabled &&
        el &&
        e.isTrusted &&
        e.pointerType === "mouse" &&
        e.button === 0
      ) {
        const text = active === el ? (tip.textContent ?? "") : hintText(el);
        // Native pickers and disabled controls may never dispatch a click.
        if (el.matches("select,:disabled")) void copyHint(text);
        else pending = { el, text };
      }
      hide();
      if (!el || e.pointerType !== "touch") return;
      origin = e;
      timer = window.setTimeout(() => {
        press = true;
        show(el, e.clientX, e.clientY);
      }, 550);
    },
    { capture: true, signal },
  );
  root.addEventListener(
    "pointermove",
    (e) => {
      if (
        origin &&
        Math.hypot(e.clientX - origin.clientX, e.clientY - origin.clientY) > 10
      ) {
        origin = undefined;
        hide();
      }
    },
    { signal },
  );
  root.addEventListener(
    "pointerup",
    () => {
      origin = undefined;
      clearTimeout(timer);
      if (press) timer = window.setTimeout(hide, 2500);
    },
    { signal },
  );
  root.addEventListener(
    "pointercancel",
    () => {
      pending = undefined;
      origin = undefined;
      hide();
    },
    { signal },
  );
  root.addEventListener(
    "click",
    (e) => {
      if (pending && e.isTrusted && e.button === 0 && e.detail > 0) {
        const before = pending;
        pending = undefined;
        if (before.el === target(e)) void copyHint(before.text);
      }
      if (press && e.detail) {
        e.preventDefault();
        e.stopPropagation();
        press = false;
      }
    },
    { capture: true, signal },
  );
  root.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape" && !tip.hidden) {
        const inDialog =
          e.target instanceof Element &&
          e.target.closest("dialog[open]") !== null;
        hide();
        // Inside a modal dialog Escape should close the dialog, not only the hint.
        if (!inDialog) e.preventDefault();
      }
    },
    { signal },
  );
  window.addEventListener("scroll", hide, { capture: true, signal });
  return {
    destroy() {
      events.abort();
      clearTimeout(statusTimer);
      status.remove();
      hide();
      tip.remove();
    },
  };
}

// node tests/visual/listener-browser.mjs <chrome executable> tuner
const log = (body: string) =>
  fetch("/listener-result", {
    method: "POST",
    body,
    headers: { "x-listener-test": location.hash.slice(1) },
  });
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(check: () => unknown, label: string, ms = 5000) {
  const start = performance.now();
  while (!check()) {
    if (performance.now() - start > ms) throw Error(label);
    await sleep(30);
  }
}
async function run() {
  const host = document.querySelector("iframe");
  if (!host) throw Error("Missing host");
  host.src = "/practice-lab";
  const opener = '[data-part="Audio.Tuner.Open"]';
  await until(
    () => host.contentDocument?.querySelector(opener),
    "Practice Lab",
    12000,
  );
  const doc = host.contentDocument;
  const win = host.contentWindow as Window & typeof globalThis;
  if (!doc || !win.crossOriginIsolated) throw Error("Practice isolation");
  const get = (selector: string) => {
    const el = doc.querySelector<HTMLElement>(selector);
    if (!el) throw Error(selector);
    return el;
  };
  const ctx = new AudioContext();
  await ctx.resume();
  const requests: MediaStreamAudioDestinationNode[] = [];
  const ids: string[] = [];
  let deny = false;
  Object.defineProperties(win.navigator.mediaDevices, {
    enumerateDevices: {
      value: async () => [
        { kind: "audioinput", deviceId: "external", label: "Test interface" },
      ],
    },
    getUserMedia: {
      value: async (options: MediaStreamConstraints) => {
        if (deny) throw new win.DOMException("Test", "NotAllowedError");
        const opts = options.audio as MediaTrackConstraints;
        ids.push((opts.deviceId as { exact?: string })?.exact ?? "default");
        const stream = ctx.createMediaStreamDestination();
        requests.push(stream);
        return stream.stream;
      },
    },
  });
  const dialog = get('dialog[data-part="Audio.Tuner"]') as HTMLDialogElement;
  const ready = () =>
    until(
      () =>
        (dialog.open && dialog.textContent?.includes("6 saved")) ||
        (dialog.open && dialog.textContent?.includes("Session only")),
      "Input ready",
    );
  const tone = (hz: number, seconds = 0.65) => {
    const node = ctx.createOscillator();
    const gain = ctx.createGain();
    const dest = requests.at(-1);
    if (!dest) throw Error("No synthetic stream");
    gain.gain.value = 0.09;
    node.frequency.value = hz;
    node.connect(gain).connect(dest);
    node.start();
    node.stop(ctx.currentTime + seconds);
  };
  const note = () => dialog.querySelector(".note")?.textContent;
  const status = () => dialog.querySelector(".readout b")?.textContent;
  const play = async (hz: number, name: string, direction = "IN TUNE") => {
    tone(hz);
    await until(
      () => note() === name && status()?.includes(direction),
      `Expected ${name} ${direction}`,
      1100,
    );
    await until(() => !status(), "Clear after release", 1300);
  };
  get(opener).click();
  await ready();
  for (const [midi, name] of [
    [40, "E2"],
    [45, "A2"],
    [50, "D3"],
    [55, "G3"],
    [59, "B3"],
    [64, "E4"],
  ] as const)
    await play(440 * 2 ** ((midi - 69) / 12), name);
  await log("Auto · six open strings and release");
  await play(110 * 2 ** (-15 / 1200), "A2", "TUNE UP");
  await play(110 * 2 ** (15 / 1200), "A2", "TUNE DOWN");
  const ref = get(".base button");
  if (!ref.textContent?.includes("A2")) throw Error("Reference target lost");
  const proto = win.AudioContext.prototype;
  const create = proto.createOscillator;
  const voices: OscillatorNode[] = [];
  proto.createOscillator = function () {
    const voice = create.call(this);
    voices.push(voice);
    return voice;
  };
  ref.click();
  tone(110, 0.4);
  await sleep(500);
  proto.createOscillator = create;
  if (voices.length !== 1 || voices[0]?.frequency.value !== 110)
    throw Error("Expected one A2 reference at 110 Hz");
  if (status() || !ref.textContent?.includes("A2"))
    throw Error("Reference leakage or target loss");
  await sleep(1400);
  for (let i = 0; i < 8; i++) get('[aria-label="Lower A4"]').click();
  await play(108, "A2");
  get(".pick").click();
  await play(432 * 2 ** (-29 / 12), "E2");
  get(".modes button:last-child").click();
  await play(432, "A4");
  await log("Direction · reference isolation · manual · chromatic · 432 Hz");
  for (const [width, height] of [
    [360, 800],
    [768, 430],
    [844, 390],
    [1250, 850],
  ] as const) {
    host.width = String(width);
    host.height = String(height);
    await sleep(160);
    if (dialog.scrollHeight > dialog.clientHeight + 1)
      throw Error(
        `Vertical overflow ${width}: ${dialog.scrollHeight}/${dialog.clientHeight}`,
      );
    if (dialog.scrollWidth > dialog.clientWidth + 1)
      throw Error(
        `Horizontal overflow ${width}: ${dialog.scrollWidth}/${dialog.clientWidth}`,
      );
  }
  const device = get('[aria-label="Audio input"]') as HTMLSelectElement;
  device.value = "external";
  device.dispatchEvent(new win.Event("change", { bubbles: true }));
  await until(() => ids[1] === "external", "Exact microphone selection");
  await ready();
  const ended = (n: number) =>
    requests[n]?.stream.getAudioTracks()[0]?.readyState === "ended";
  if (!ended(0)) throw Error("Old track still active");
  get(".done").click();
  await until(() => ended(1), "Tuner-owned track not stopped");
  const mic = '[data-part="Audio.Connect"]';
  get(mic).click();
  await until(
    () => doc.querySelector('[data-part="Audio.Detection"]'),
    "Practice mic",
  );
  get(opener).click();
  await ready();
  get(".done").click();
  await sleep(250);
  if (ids.length !== 3 || ended(2))
    throw Error("Existing practice stream disrupted");
  get(mic).click();
  await until(() => ended(2), "Practice stop");
  deny = true;
  get(opener).click();
  await until(
    () => dialog.textContent?.includes("Microphone permission denied"),
    "Permission error",
  );
  deny = false;
  get("footer .mic").click();
  await ready();
  get(".done").click();
  await until(() => ended(3), "Retry cleanup");
  await ctx.close();
  await log(
    "PASS · Tuner · responsive · device switch · practice ownership · permission recovery",
  );
}
void run().catch((e) => log(`FAIL · ${String(e)}`));
export {};

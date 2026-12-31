// Run with node tests/visual/listener-browser.mjs <path to Chrome>.
// Disposable browser profile, no microphone permission, no saved student data.
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "vite";

const browser = process.argv[2];
if (!browser) throw Error("Supply a local Chrome executable");
const profile = await mkdtemp(join(tmpdir(), "gm-ls7-"));
const done = Promise.withResolvers();
const runId = randomUUID();
const suite =
  process.argv[3] === "rhythm"
    ? "rhythm-browser"
    : process.argv[3] === "tuner"
      ? "tuner-browser"
      : "listener-browser";
const viewport = ["portrait", "landscape", "fidelity"].includes(process.argv[3])
  ? process.argv[3]
  : "desktop";
const server = await createServer({
  server: { host: "127.0.0.1", port: 5183, strictPort: false },
  plugins: [
    {
      name: "local-listener-result",
      configureServer(server) {
        server.middlewares.use("/listener-result", (req, res) => {
          if (
            req.headers["x-listener-test"] !== runId ||
            req.method !== "POST" ||
            req.headers.origin !== `http://${req.headers.host}`
          ) {
            res.writeHead(403).end();
            return;
          }
          let text = "";
          req.on("data", (part) => {
            text += part;
          });
          req.on("end", () => {
            console.log(text);
            res.end();
            if (text.startsWith("PASS")) done.resolve();
            if (text.startsWith("FAIL")) done.reject(Error(text));
          });
        });
      },
    },
  ],
});
await server.listen();
const url = server.resolvedUrls.local[0];
const child = spawn(
  browser,
  [
    "--headless=new",
    "--no-first-run",
    "--no-default-browser-check",
    "--mute-audio",
    ...(process.argv[4] === "touch"
      ? [
          "--touch-events=enabled",
          "--blink-settings=primaryPointerType=2,availablePointerTypes=2",
          "--force-prefers-reduced-motion",
        ]
      : []),
    "--autoplay-policy=no-user-gesture-required",
    process.argv[4] === "touch" && viewport === "fidelity"
      ? "--window-size=844,390"
      : "--window-size=1440,960",
    `--user-data-dir=${profile}`,
    `${url}tests/visual/${suite}.html?viewport=${viewport}#${runId}`,
  ],
  { windowsHide: true, stdio: "ignore" },
);
child.once("error", done.reject);
child.once("exit", (code) => done.reject(Error(`Browser exited (${code})`)));
const timeout = setTimeout(() => done.reject(Error("Browser timeout")), 130000);
try {
  await done.promise;
} finally {
  clearTimeout(timeout);
  child.kill();
  await server.close();
}

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { delimiter, isAbsolute, join } from "node:path";

import { validateState } from "./state.ts";

// Node cannot spawn npm's Windows .cmd shim without a shell.
function bunExecutable() {
  if (process.versions.bun) return process.execPath;
  if (process.platform !== "win32") return "bun";
  for (const dir of (process.env.PATH ?? "").split(delimiter)) {
    if (!isAbsolute(dir)) continue;
    const direct = join(dir, "bun.exe");
    if (existsSync(direct)) return direct;
    const npm = join(dir, "node_modules", "bun", "bin", "bun.exe");
    if (existsSync(join(dir, "bun.cmd")) && existsSync(npm)) return npm;
  }
  throw Error("Bun executable not found on PATH");
}

function runtimeIdentity(root: string) {
  const executable = bunExecutable();
  if (process.versions.bun)
    return JSON.stringify(["bun", process.versions.bun, executable]);
  const result = spawnSync(executable, ["--version"], {
    cwd: root,
    encoding: "utf8",
  });
  if (result.status !== 0 || !result.stdout.trim())
    throw Error("Cannot verify Bun version");
  return JSON.stringify([
    process.release.name,
    process.version,
    executable,
    result.stdout.trim(),
  ]);
}

export function isVerificationInput(name: string) {
  return name !== "docs/current.md" && name !== "docs/progress.md";
}

function git(root: string, args: string[]) {
  const result = spawnSync("git", args, { cwd: root, encoding: "utf8" });
  if (result.status !== 0)
    throw new Error(result.stderr || "Cannot inspect workspace");
  return result.stdout;
}

export function splitTests(root: string) {
  const app: string[] = [];
  const harness: string[] = [];
  const seen = new Set<string>();
  for (const file of git(root, [
    "ls-files",
    "--cached",
    "--others",
    "--exclude-standard",
    "-z",
  ]).split("\0")) {
    if (!/(?:^|[._/-])(?:test|spec)\.[cm]?[jt]sx?$/.test(file)) continue;
    const source = readFileSync(join(root, file), "utf8");
    const bun = /^import\s+[^;"']+from\s+["']bun:test["']/m.test(source);
    const node =
      /^import\s+[^;"']+from\s+["'](?:\.\/|\.\.\/)+harness-runtime\.ts["']/m.test(
        source,
      );
    if (bun === node || seen.has(file))
      throw Error(`Ambiguous or unassigned test: ${file}`);
    seen.add(file);
    (node ? harness : app).push(`./${file}`);
  }
  if (!app.length || !harness.length)
    throw Error("Both test groups are required");
  return { app, harness };
}

export function fingerprint(root: string, split = false) {
  const hash = createHash("sha256").update(runtimeIdentity(root));
  if (split) hash.update(JSON.stringify(["split", process.execPath]));
  const files = git(root, [
    "ls-files",
    "--cached",
    "--others",
    "--exclude-standard",
    "-z",
  ])
    .split("\0")
    .filter(Boolean)
    .filter(isVerificationInput)
    .sort();
  for (const name of files) {
    const path = join(root, name);
    const digest = existsSync(path)
      ? createHash("sha256").update(readFileSync(path)).digest("hex")
      : "deleted";
    hash.update(JSON.stringify([name, digest]));
  }
  return hash.digest("hex");
}

export function reusable(
  raw: string,
  hash: string,
  build: boolean,
  now: number,
  content = false,
) {
  try {
    const receipt = JSON.parse(raw);
    return (
      receipt.hash === hash &&
      (content
        ? receipt.scope === "content" && receipt.check === false
        : receipt.scope !== "content" && receipt.check === true) &&
      receipt.tests === true &&
      typeof receipt.build === "boolean" &&
      (!build || receipt.build === true) &&
      Number.isSafeInteger(receipt.time) &&
      now >= receipt.time &&
      now - receipt.time < 300_000
    );
  } catch {
    return false;
  }
}

function invalidateOnFailure<T>(root: string, inspect: () => T) {
  try {
    return inspect();
  } catch (error) {
    for (const receipt of [
      ".verification.local",
      ".verification-content.local",
    ]) {
      const path = join(root, receipt);
      if (existsSync(path)) writeFileSync(path, "");
    }
    throw error;
  }
}

export function verify(
  root: string,
  requestedBuild: boolean,
  mode: "fresh" | "stop" | "confirm" = "fresh",
  split = false,
  full = false,
) {
  const plan = workspacePlan(root);
  const build = requestedBuild || plan === "build";
  const content = !build && !full && plan === "content";
  const path = join(
    root,
    content ? ".verification-content.local" : ".verification.local",
  );
  const { state, hash } = invalidateOnFailure(root, () => ({
    state: validateState(root),
    hash: fingerprint(root, split),
  }));
  if (
    mode !== "fresh" &&
    existsSync(path) &&
    reusable(readFileSync(path, "utf8"), hash, build, Date.now(), content)
  ) {
    if (mode === "confirm")
      console.log("Receipt matched. State checked, no commands rerun.");
    return;
  }
  writeFileSync(path, "");
  let fullBytes = 0;
  let summaryBytes = 0;
  const started = performance.now();
  if (split && process.versions.bun)
    throw Error("Use node .agents/verify.ts --split");
  const groups = content
    ? {
        app: [
          "playlist-content",
          "playlist",
          "playlist-playback",
          "playlist-presets",
          "session-timeline",
        ].map((name) => `./tests/${name}.test.ts`),
        harness: [] as string[],
      }
    : split
      ? splitTests(root)
      : undefined;
  if (content && mode !== "stop")
    console.log(
      "Content only · song and playlist validation and focused regressions",
    );
  const commands = [
    ...(content ? [] : [["run", "check"]]),
    ["test", ...(groups?.app ?? [])],
  ];
  if (groups?.harness.length)
    commands.push([
      "--test",
      "--test-reporter=tap",
      "--test-concurrency=1",
      ...groups.harness,
    ]);
  if (build) commands.push(["run", "build"]);
  for (const args of commands) {
    const node = args[0] === "--test";
    const label = node
      ? "node --test"
      : args[0] === "test"
        ? "bun test"
        : `bun ${args.join(" ")}`;
    // A nested node:test runner otherwise exits zero without executing files.
    const { NODE_TEST_CONTEXT: _context, ...childEnv } = process.env;
    const result = spawnSync(node ? process.execPath : bunExecutable(), args, {
      cwd: root,
      encoding: "utf8",
      env: node ? childEnv : process.env,
      maxBuffer: 16 * 1024 * 1024,
    });
    const log = [result.stdout, result.stderr, result.error?.message]
      .filter(Boolean)
      .join("\n");
    const incomplete =
      groups &&
      (node
        ? !/^# pass [1-9]\d*$/m.test(log) ||
          !/^# skipped 0$/m.test(log) ||
          !/^# todo 0$/m.test(log)
        : args[0] === "test" &&
          (Number(/Ran \d+ tests? across (\d+) files?/.exec(log)?.[1]) !==
            groups.app.length ||
            /^\s*[1-9]\d* (skip|todo)/m.test(log)));
    if (result.status !== 0 || incomplete) {
      writeFileSync(join(root, ".verification-error.local"), log);
      throw new Error(
        `${label} failed. See .verification-error.local\n${log.slice(0, 1500)}`,
      );
    }
    const summary = log
      .split(/\r?\n/)
      .filter((line) =>
        /svelte-check found|Checked \d+ files|^\s*\d+ (pass|fail|expect)|^Ran \d+ tests|built in |^(?:ℹ|#) (?:tests|pass|fail|skipped) /.test(
          line,
        ),
      );
    const compact = [label, "OK", summary.join(" · ")].join(" ");
    fullBytes += Buffer.byteLength(log);
    summaryBytes += Buffer.byteLength(`${compact}\n`);
    if (mode !== "stop") console.log(compact);
  }
  if (state !== validateState(root) || hash !== fingerprint(root, split))
    throw new Error("Workspace changed during verification. Run again.");
  writeFileSync(
    path,
    JSON.stringify({
      hash,
      scope: content ? "content" : "full",
      check: !content,
      tests: true,
      build,
      time: Date.now(),
      fullBytes,
      summaryBytes,
      elapsedMs: Math.round(performance.now() - started),
    }),
  );
}

export function stopPlan(changes: string[]) {
  const files = changes.filter(Boolean);
  // Only regular additions and edits. Deletions, renames and mixed work
  // require full checks, including callers that import a removed fixture.
  if (
    files.length &&
    files.every((line) =>
      /^(?: M|M |MM|A |AM|\?\?) (?:src\/content\/(?:songs|presets|progressions|exercises)\/[a-z0-9_-]+|tests\/visual\/(?:fret-check|listener-guitar|p3-transition-matrix))\.json$/.test(
        line,
      ),
    )
  )
    return "content";
  if (changes.some((line) => /src\/(audio|workers|renderer)\//.test(line)))
    return "build";
  if (
    changes.some((line) =>
      /\.(ts|js|svelte|css|json|lock|html|py)$|public\//i.test(line),
    )
  )
    return "check";
  return "state";
}

function workspacePlan(root: string) {
  const changes = git(root, ["status", "--porcelain", "-z", "-uall"]).split(
    "\0",
  );
  return stopPlan(changes);
}

export function verifyStop(root: string) {
  const plan = workspacePlan(root);
  if (plan === "state") {
    invalidateOnFailure(root, () => validateState(root));
    return;
  }
  verify(root, plan === "build", "stop");
}

if (typeof import.meta.main !== "boolean")
  throw Error(
    "This entry point requires Bun or Node with import.meta.main support",
  );

if (import.meta.main)
  verify(
    process.cwd(),
    process.argv.includes("--build"),
    process.argv.includes("--confirm") ? "confirm" : "fresh",
    process.argv.includes("--split"),
    process.argv.includes("--full"),
  );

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

export function fingerprint(root: string) {
  const hash = createHash("sha256").update(runtimeIdentity(root));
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
) {
  try {
    const receipt = JSON.parse(raw);
    return (
      receipt.hash === hash &&
      receipt.check === true &&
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
    const path = join(root, ".verification.local");
    if (existsSync(path)) writeFileSync(path, "");
    throw error;
  }
}

export function verify(
  root: string,
  build: boolean,
  mode: "fresh" | "stop" | "confirm" = "fresh",
) {
  const path = join(root, ".verification.local");
  const { state, hash } = invalidateOnFailure(root, () => ({
    state: validateState(root),
    hash: fingerprint(root),
  }));
  if (
    mode !== "fresh" &&
    existsSync(path) &&
    reusable(readFileSync(path, "utf8"), hash, build, Date.now())
  ) {
    if (mode === "confirm")
      console.log("Receipt matched. State checked, no commands rerun.");
    return;
  }
  writeFileSync(path, "");
  let fullBytes = 0;
  let summaryBytes = 0;
  const started = performance.now();
  const commands = [["run", "check"], ["test"]];
  if (build) commands.push(["run", "build"]);
  for (const args of commands) {
    const result = spawnSync(bunExecutable(), args, {
      cwd: root,
      encoding: "utf8",
      maxBuffer: 16 * 1024 * 1024,
    });
    const log = [result.stdout, result.stderr, result.error?.message]
      .filter(Boolean)
      .join("\n");
    if (result.status !== 0) {
      writeFileSync(join(root, ".verification-error.local"), log);
      throw new Error(
        `bun ${args.join(" ")} failed. See .verification-error.local\n${log.slice(0, 1500)}`,
      );
    }
    const summary = log
      .split(/\r?\n/)
      .filter((line) =>
        /svelte-check found|Checked \d+ files|^\s*\d+ (pass|fail|expect)|^Ran \d+ tests|built in /.test(
          line,
        ),
      );
    const compact = ["bun", ...args, "OK", summary.join(" · ")].join(" ");
    fullBytes += Buffer.byteLength(log);
    summaryBytes += Buffer.byteLength(`${compact}\n`);
    if (mode !== "stop") console.log(compact);
  }
  if (state !== validateState(root) || hash !== fingerprint(root))
    throw new Error("Workspace changed during verification. Run again.");
  writeFileSync(
    path,
    JSON.stringify({
      hash,
      check: true,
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

export function verifyStop(root: string) {
  const changes = git(root, ["status", "--porcelain", "-z", "-uall"]).split(
    "\0",
  );
  const plan = stopPlan(changes);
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
  );

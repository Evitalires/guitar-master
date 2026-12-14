import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

import { catalog, localPreferences, policies } from "./router";
import { reusable } from "./verify";

import { validateLinks, validateState } from "./state";
function read(file: string) {
  return readFileSync(file, "utf8");
}
export function validateChain(chain: readonly string[]) {
  if (
    !chain.length ||
    new Set(chain).size !== chain.length ||
    chain.some((key) => !Object.hasOwn(catalog, key))
  )
    throw Error(`Invalid or cyclic routing chain: ${chain}`);
}
function doctor() {
  const root = read("AGENTS.md");
  for (const name of [
    "task-router",
    "verify-and-close",
    "ui-design-system",
    "highway-renderer",
  ]) {
    const path = `.agents/skills/${name}/SKILL.md`;
    const source = read(path);
    const header = source.match(/^---\r?\n([\s\S]+?)\r?\n---/)?.[1];
    if (
      !root.includes(name) ||
      header?.match(/^name: (.+)$/m)?.[1] !== name ||
      !/^description:\s+(?:>[-]?\s+)?\w+/m.test(header)
    )
      throw Error(`Invalid or undiscoverable skill: ${name}`);
    validateLinks(path, source);
  }
  for (const file of [
    "docs/permissions.md",
    "docs/decisions.md",
    "docs/test.md",
  ]) {
    if (!root.includes(file) || !existsSync(file))
      throw Error(`Missing governance reference: ${file}`);
  }
  validateState();
  for (const file of [
    "AGENTS.md",
    "docs/model-routing.md",
    "docs/phase-0/roadmap.md",
    "docs/phase-1.md",
    "docs/phase-0/README.md",
  ])
    validateLinks(file, read(file));
  const settings = localPreferences();
  for (const policy of Object.values(policies))
    for (const chain of Object.values(policy)) validateChain(chain);
  const now = Date.now();
  const receipt = JSON.stringify({
    hash: "same",
    check: true,
    tests: true,
    build: false,
    time: now,
  });
  if (
    !reusable(receipt, "same", false, now) ||
    reusable(receipt, "different", false, now) ||
    reusable(receipt, "same", true, now) ||
    reusable(receipt, "same", false, now + 300000)
  )
    throw Error("Invalid receipt handling");
  const guard = JSON.parse(read(".agents/hooks.json"))["guitar-master-guards"]
    .PreToolUse[0];
  if (
    !new RegExp(guard.matcher).test("edit_file") ||
    guard.hooks[0].command !== "bun ./.agents/hooks/guard.ts pre"
  )
    throw Error("Pre-hook configuration mismatch");
  const probe = spawnSync("bun", [".agents/hooks/guard.ts", "pre"], {
    encoding: "utf8",
    input: JSON.stringify({
      toolCall: { name: "edit_file", args: { path: "docs/test.md" } },
    }),
  });
  if (probe.status !== 0 || JSON.parse(probe.stdout).decision !== "deny")
    throw Error("Protected-file simulation failed");
  console.log(
    "OK: governance, skills, links, state, routing, guard, receipts.",
    settings.strategy,
    "disabled:",
    settings.disabledProviders.join(",") || "none",
  );
}
if (import.meta.main) doctor();

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

import { catalog } from "./catalog.ts";
import { localPreferences, policies } from "./policy.ts";
import { reusable } from "./verify.ts";

import { validateLinks, validateState } from "./state.ts";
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
export function validateHooks(source: string) {
  const guards = JSON.parse(source)?.["guitar-master-guards"];
  const writes =
    "write_file|edit_file|write_to_file|replace_file_content|multi_replace_file_content|Edit|Write";
  for (const [event, mode, matcher] of [
    [
      "PreToolUse",
      "pre",
      `${writes}|apply_patch|run_command|exec_command|Bash`,
    ],
    ["PostToolUse", "post", writes],
    ["Stop", "stop", ""],
  ] as const) {
    const rules = guards?.[event];
    const rule = rules?.[0];
    const hook = rule?.hooks?.[0];
    if (
      !Array.isArray(rules) ||
      rules.length !== 1 ||
      rule?.matcher !== matcher ||
      !Array.isArray(rule.hooks) ||
      rule.hooks.length !== 1 ||
      hook?.type !== "command" ||
      hook.command !== `bun ./.agents/hooks/guard.ts ${mode}`
    )
      throw Error(`${event} hook configuration mismatch`);
  }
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
  validateHooks(read(".agents/hooks.json"));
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

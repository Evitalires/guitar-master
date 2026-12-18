import { expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { sections } from "../.agents/context";
import { validateHooks } from "../.agents/doctor";
import { validateState } from "../.agents/state";
import { reusable } from "../.agents/verify";

function withFixture(run: (root: string) => void) {
  const root = mkdtempSync(join(tmpdir(), "Guitar Master "));
  try {
    mkdirSync(join(root, "docs"));
    run(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test("documentation preflight checks both budgets and broken links without a receipt", () => {
  withFixture((root) => {
    const current = join(root, "docs/current.md");
    const progress = join(root, "docs/progress.md");
    const entry = "- **2026-12-18 · Session**\n";
    writeFileSync(current, "a".repeat(1400));
    for (const count of [1, 5]) {
      writeFileSync(progress, entry.repeat(count));
      expect(() => validateState(root)).not.toThrow();
    }
    for (const count of [0, 6]) {
      writeFileSync(progress, entry.repeat(count));
      expect(() => validateState(root)).toThrow(`found ${count}`);
    }
    writeFileSync(progress, entry);
    writeFileSync(current, "a".repeat(1401));
    expect(() => validateState(root)).toThrow("1,400");
    writeFileSync(current, "[missing](missing.md)");
    const run = () =>
      spawnSync("bun", [resolve(".agents/state.ts")], {
        cwd: root,
        encoding: "utf8",
      });
    const failure = run();
    expect(failure.status).toBe(1);
    expect(failure.stderr).toContain("missing local link missing.md");
    writeFileSync(current, "[progress](progress.md)");
    expect(run().status).toBe(0);
    expect(readdirSync(root)).toEqual(["docs"]);
  });
});

test("doctor rejects drift in every hook command and protected edit matcher", () => {
  const source = readFileSync(".agents/hooks.json", "utf8");
  validateHooks(source);
  for (const mode of ["pre", "post", "stop"]) {
    const changed = source.replace(
      `./.agents/hooks/guard.ts ${mode}`,
      `C:/other/guard.ts ${mode}`,
    );
    expect(() => validateHooks(changed)).toThrow("configuration mismatch");
  }
  expect(() => validateHooks(source.replace("|apply_patch", ""))).toThrow(
    "PreToolUse",
  );
});

test("portable hooks resolve from two distinct project roots with spaces", () => {
  const source = readFileSync(".agents/hooks.json", "utf8");
  validateHooks(source);
  for (let i = 0; i < 2; i++) {
    withFixture((root) => {
      mkdirSync(join(root, ".agents/hooks"), { recursive: true });
      for (const name of ["hooks/guard.ts", "verify.ts", "state.ts"]) {
        copyFileSync(join(".agents", name), join(root, ".agents", name));
      }
      const run = (mode: string, payload: unknown) => {
        const result = spawnSync("bun", ["./.agents/hooks/guard.ts", mode], {
          cwd: root,
          input: JSON.stringify(payload),
          encoding: "utf8",
        });
        expect(result.status).toBe(0);
        return JSON.parse(result.stdout);
      };
      const edit = (path: string) => ({
        toolCall: { name: "edit_file", args: { path } },
      });
      expect(run("pre", edit(join(root, "docs/test.md"))).decision).toBe(
        "deny",
      );
      mkdirSync(join(root, "src"));
      writeFileSync(join(root, "src/sample.css"), "color: \u0023abc");
      expect(run("post", edit("src/sample.css")).overwriteResult).toContain(
        "GUARDRAIL FAILED",
      );
      expect(
        run("stop", { hookEventName: "Stop", continuationActive: true }),
      ).toEqual({});
    });
  }
});

test("stop only reuses fresh successful verification of identical inputs", () => {
  const receipt = JSON.stringify({
    hash: "a",
    check: true,
    tests: true,
    time: 100,
    build: false,
  });
  expect(reusable(receipt, "a", false, 101)).toBe(true);
  expect(reusable(receipt, "b", false, 101)).toBe(false);
  expect(reusable(receipt, "a", true, 101)).toBe(false);
  expect(reusable(receipt, "a", false, 300100)).toBe(false);
  expect(reusable(receipt, "a", false, 99)).toBe(false);
  expect(reusable("{", "a", false, 101)).toBe(false);
  expect(
    reusable(
      JSON.stringify({ hash: "a", check: true, tests: false, time: 100 }),
      "a",
      false,
      101,
    ),
  ).toBe(false);
});

test("targeted context isolates decisions, lessons and multiline specimen sections", () => {
  expect(sections("adr", "ADR-014")).toHaveLength(1);
  expect(sections("lesson", "L-001")).toHaveLength(1);
  const technique = sections("ui", "technique");
  expect(technique).toHaveLength(1);
  expect(technique[0]).toContain("</section>");
  expect(technique[0]).not.toContain('id="sg-rhythm"');
  expect(sections("progress", "").length).toBeGreaterThan(0);
  expect(sections("harness", "").length).toBeGreaterThanOrEqual(16);
  expect(sections("harness", "H-001")).toHaveLength(1);
  expect(sections("harness", "H-001")[0]).toContain("H-001");
});

function decision(payload: unknown) {
  const run = spawnSync("bun", [".agents/hooks/guard.ts", "pre"], {
    input: JSON.stringify(payload),
    encoding: "utf8",
  });
  expect(run.status).toBe(0);
  return JSON.parse(run.stdout).decision;
}
test("guard recognizes protected writes in supported payloads while allowing reads", () => {
  expect(
    decision({
      toolCall: { name: "edit_file", args: { Path: "./docs/TEST.md" } },
    }),
  ).toBe("deny");
  expect(
    decision({ tool_name: "Edit", tool_input: { file_path: "docs/test.md" } }),
  ).toBe("deny");
  expect(
    decision({
      toolCall: {
        name: "apply_patch",
        args: { input: "*** Update File: docs/test.md" },
      },
    }),
  ).toBe("deny");
  expect(
    decision({
      toolCall: {
        name: "exec_command",
        args: { cmd: "Add-Content docs/test.md text" },
      },
    }),
  ).toBe("deny");
  expect(
    decision({
      toolCall: {
        name: "run_command",
        args: { CommandLine: "Get-Content docs/test.md" },
      },
    }),
  ).toBe("allow");
  expect(
    decision({ toolCall: { name: "Bash", args: { command: "git push" } } }),
  ).toBe("force_ask");
});

import { expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { sections } from "../.agents/context";
import { reusable } from "../.agents/verify";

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

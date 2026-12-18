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
import { contextPage, sections } from "../.agents/context";
import { validateHooks } from "../.agents/doctor";
import { validateState } from "../.agents/state";
import { decode, report } from "../.agents/telemetry";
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
const sample = {
  version: 2,
  kind: "usage",
  task: "private-task",
  event: "private-event",
  attempt: "private-attempt",
  category: "implementation",
  role: "local",
  unit: "request",
  host: "codex",
  model: "gpt-6.3-astra",
  input: 20,
  output: 4,
  cached: 0,
  passed: true,
};
const batch = (...items: unknown[]) =>
  decode(items.map((item) => JSON.stringify(item)).join("\n"));
test("telemetry preserves unknown values, rejects secrets and never counts a replay twice", () => {
  const events = batch(sample, sample);
  expect(JSON.stringify(events)).not.toContain("private-");
  expect(report(events).tasks[0]).toMatchObject({
    records: 1,
    uncached: 20,
    cached: 0,
    accepted: null,
    reasoning: null,
  });
  expect(
    report(batch({ ...sample, cached: null })).tasks[0]?.uncached,
  ).toBeNull();
  for (const extra of [
    { token: "secret" },
    { model: "secret" },
    { cached: 21 },
    { output: -1 },
    { version: 3 },
    { input: 1.5 },
  ])
    expect(() => batch({ ...sample, ...extra })).toThrow("Invalid telemetry");
  expect(() => report(batch(sample, { ...sample, input: 21 }))).toThrow(
    "Conflicting",
  );
  expect(() =>
    report(batch(sample, { ...sample, event: "2", unit: "turn" })),
  ).toThrow("Overlapping");
});
test("explicit outcome separates acceptance, intervention and compliance from coordination and retries", () => {
  const parent = {
    ...sample,
    event: "2",
    attempt: "2",
    role: "parent",
    passed: false,
  };
  const outcome = {
    version: 2,
    kind: "outcome",
    task: sample.task,
    event: "3",
    host: "manual",
    accepted: true,
    technical: true,
    compliant: false,
    assisted: true,
    verificationAttempts: 2,
  };
  expect(report(batch(parent, sample)).acceptedTasks).toBe(0);
  const result = report(batch(parent, sample, outcome, outcome));
  expect(result.acceptedTasks).toBe(1);
  expect(result.tasks[0]).toMatchObject({
    attempts: 2,
    failedAttempts: 1,
    coordinationInput: 20,
    input: 40,
    technical: true,
    compliant: false,
    assisted: true,
    verificationAttempts: 2,
  });
  expect(() => report(batch(outcome, { ...outcome, event: "4" }))).toThrow(
    "Conflicting",
  );
});
test("usage CLI keeps legacy summaries separate and imports sanitized JSONL once", () => {
  withFixture((root) => {
    const run = (args: string[], input = "") =>
      spawnSync("bun", [resolve(".agents/usage.ts"), ...args], {
        cwd: root,
        input,
        encoding: "utf8",
      });
    expect(run(["sol", "visual", "pass", "10", "0", "1"]).status).toBe(0);
    const data = JSON.stringify(sample);
    expect(run(["--import"], `${data}\n{bad`).status).not.toBe(0);
    expect(readdirSync(root)).not.toContain(".telemetry.local");
    expect(run(["--import"], data).stdout).toContain('"added":1');
    expect(run(["--import"], data).stdout).toContain('"added":0');
    expect(readFileSync(join(root, ".telemetry.local"), "utf8")).not.toContain(
      "private-",
    );
    expect(
      JSON.parse(run(["--events", sample.task]).stdout).tasks[0].input,
    ).toBe(20);
    expect(JSON.parse(run([]).stdout).input).toBe(10);
  });
});
test("context bundles deduplicate exact IDs and enforce one UTF-8 budget", () => {
  for (const [kind, partial] of [
    ["lesson", "L-00"],
    ["harness", "H-00"],
    ["adr", "ADR-01"],
  ] as const)
    expect(sections(kind, partial)).toHaveLength(0);
  const q = ["harness", "H-001"];
  const first = contextPage(q);
  expect(first.bytes).toBe(Buffer.byteLength(first.text));
  expect(contextPage([...q, "--also", ...q])).toEqual(first);
  const both = [...q, "--also", "lesson", "L-041"];
  const page = contextPage([...both, "--bytes", String(first.bytes)]);
  expect(page.text).toBe(first.text);
  expect(page.next?.offset).toBe(1);
  expect(contextPage([...both, "--offset", "1"]).text).toContain("L-041");
  expect(contextPage([...q, "--bytes", "1"]).next).toMatchObject({
    offset: 0,
    minBytes: first.bytes,
  });
  expect(contextPage(["lesson", "--bytes", "100"]).remaining).toBeGreaterThan(
    0,
  );
  expect(() => contextPage([...q, "--also", "lesson", "L-999"])).toThrow(
    "No match",
  );
  expect(() => contextPage([...q, "--bytes", "0"])).toThrow("Invalid");
  const run = spawnSync("bun", [".agents/context.ts", ...q, "--bytes", "1"], {
    encoding: "utf8",
  });
  expect(run.status).toBe(2);
  expect(run.stdout).toBe("");
  expect(run.stderr).toContain("--offset 0");
});
test("continuity reports measured switches and stays without assuming cache or reconstruction", () => {
  const a = { ...sample, provider: "openai" };
  const b = { ...a, previous: a.event, event: "b", cached: null };
  const c = {
    ...a,
    previous: "b",
    event: "c",
    model: "gpt-6.2-sol",
    prefixStable: false,
    rebuildBytes: 120,
  };
  const d = { ...c, event: "d", previous: "missing" };
  const changes = report(batch(a, b, c, d)).tasks[0]?.continuity;
  expect(changes?.[0]).toMatchObject({
    change: "stay",
    cached: null,
    rebuildBytes: null,
    prefixStable: null,
  });
  expect(changes?.[1]).toMatchObject({
    change: "switch",
    cached: 0,
    rebuildBytes: 120,
    prefixStable: false,
  });
  expect(changes?.[2]?.change).toBe("unknown");
  expect(
    report(batch({ ...a, provider: null }, b)).tasks[0]?.continuity[0]?.change,
  ).toBe("unknown");
});
test("exact lookup ignores cross references in other titles", () => {
  withFixture((root) => {
    for (const [kind, file, heading, id, other] of [
      ["harness", "harness-roadmap.md", "## ", "H-001", "H-002"],
      ["adr", "decisions.md", "## 1. ", "ADR-009", "ADR-010"],
      ["lesson", "lessons.md", "### [2026-12-18] ", "L-041", "L-042"],
    ] as const) {
      const first = `${heading}${id} · original`;
      writeFileSync(
        join(root, "docs", file),
        `${first}\n${heading}${other} · see ${id}\n`,
      );
      const result = spawnSync(
        "bun",
        [resolve(".agents/context.ts"), kind, id.toLowerCase()],
        { cwd: root, encoding: "utf8" },
      );
      expect(result.status).toBe(0);
      expect(result.stdout.trim()).toBe(first);
    }
  });
});

test("paged indexes and mixed mandatory sections round-trip without gaps", () => {
  for (const query of [
    ["harness"],
    [
      "harness",
      "H-001",
      "--also",
      "lesson",
      "L-041",
      "--also",
      "adr",
      "ADR-014",
    ],
  ]) {
    let offset = 0;
    let budget = 100;
    let text = "";
    for (let step = 0; step < 50; step++) {
      const p = contextPage([
        ...query,
        "--offset",
        String(offset),
        "--bytes",
        String(budget),
      ]);
      expect(Buffer.byteLength(p.text)).toBeLessThanOrEqual(budget);
      text += p.text;
      if (!p.next) break;
      offset = p.next.offset;
      budget = Math.max(100, p.next.minBytes);
    }
    expect(text).toBe(contextPage([...query, "--bytes", "1000000"]).text);
  }
});
test("attempt verdicts apply once across requests regardless of arrival order", () => {
  const pending = { ...sample, passed: null };
  const failed = { ...sample, event: "2", passed: false };
  const retry = { ...sample, event: "3", attempt: "retry" };
  for (const rows of [
    [pending, failed, retry],
    [retry, failed, pending],
  ]) {
    expect(report(batch(...rows)).tasks[0]).toMatchObject({
      attempts: 2,
      failedAttempts: 1,
      accepted: null,
      input: 60,
    });
  }
  expect(report(batch(pending, retry)).tasks[0]?.failedAttempts).toBeNull();
  for (const rows of [
    [sample, failed],
    [failed, sample],
  ]) {
    expect(report(batch(...rows)).tasks[0]).toMatchObject({
      attempts: 1,
      failedAttempts: 1,
    });
  }
  expect(report(batch({ ...sample, unit: "task" })).tasks[0]).toMatchObject({
    attempts: null,
    failedAttempts: null,
  });
});
test("appending a verdict preserves a valid unterminated JSONL record and task isolation", () => {
  withFixture((root) => {
    const cli = (args: string[], input = "") =>
      spawnSync("bun", [resolve(".agents/usage.ts"), ...args], {
        cwd: root,
        input,
        encoding: "utf8",
      });
    const path = join(root, ".telemetry.local");
    writeFileSync(path, JSON.stringify(batch(sample)[0]));
    const outcome = {
      version: 2,
      task: sample.task,
      host: "manual",
      kind: "outcome",
      event: "done",
      accepted: true,
      technical: true,
      assisted: false,
    };
    const data = [outcome, { ...sample, task: "another" }]
      .map((row) => JSON.stringify(row))
      .join("\n");
    expect(cli(["--import"], data).status).toBe(0);
    expect(cli(["--import"], data).stdout).toContain('"added":0');
    const result = JSON.parse(cli(["--events", sample.task]).stdout);
    expect(result.acceptedTasks).toBe(1);
    expect(result.tasks).toHaveLength(1);
    expect(result.tasks[0]).toMatchObject({
      records: 1,
      accepted: true,
      compliant: null,
      assisted: false,
      input: 20,
    });
    expect(JSON.parse(cli(["--events", "another"]).stdout).acceptedTasks).toBe(
      0,
    );
    const before = readFileSync(path, "utf8");
    expect(
      cli(
        ["--import"],
        JSON.stringify({ ...outcome, event: "conflict", accepted: false }),
      ).status,
    ).not.toBe(0);
    expect(readFileSync(path, "utf8")).toBe(before);
  });
});

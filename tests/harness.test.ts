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
import { contextPage, sections } from "../.agents/context.ts";
import { validateHooks } from "../.agents/doctor.ts";
import { validateState } from "../.agents/state.ts";
import { decode, report } from "../.agents/telemetry.ts";
import {
  fingerprint,
  reusable,
  splitTests,
  stopPlan,
  verify,
  verifyStop,
} from "../.agents/verify.ts";
import { expect, nodeExpect, test } from "./harness-runtime.ts";

function withFixture(run: (root: string) => void) {
  const root = mkdtempSync(join(tmpdir(), "Guitar Master "));
  try {
    mkdirSync(join(root, "docs"));
    run(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const validClosure = `- **2026-12-18 · Session**
  - Cambios · Fixture
  - Verificación · bun test — 1 prueba
  - Visual · no aplica
  - Incidente · ninguno
`;

test("documentation preflight checks both budgets and broken links without a receipt", () => {
  withFixture((root) => {
    const current = join(root, "docs/current.md");
    const progress = join(root, "docs/progress.md");
    const entry = validClosure;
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
      spawnSync(process.execPath, [resolve(".agents/state.ts")], {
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
        const result = spawnSync(
          process.execPath,
          ["./.agents/hooks/guard.ts", mode],
          {
            cwd: root,
            input: JSON.stringify(payload),
            encoding: "utf8",
          },
        );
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
  expect(reusable(receipt.replace("false", "null"), "a", false, 101)).toBe(
    false,
  );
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
  const run = spawnSync(process.execPath, [".agents/hooks/guard.ts", "pre"], {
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
test("disjoint Codex turn totals reconcile with request totals even after replay", () => {
  const first = { ...sample, cached: 12, reasoning: 1, calls: 1 };
  const second = { ...first, event: "r2", input: 8, cached: 2 };
  const third = { ...first, event: "r3", input: 10, cached: 5 };
  const requests = report(batch(first, second, third)).tasks[0];
  const turns = batch(
    {
      ...first,
      unit: "turn",
      event: "t1",
      input: 28,
      cached: 14,
      output: 8,
      reasoning: 2,
      calls: 2,
    },
    { ...third, unit: "turn", event: "t2" },
  );
  const result = report([...turns, ...turns]).tasks[0];
  const measured = {
    input: 38,
    cached: 19,
    uncached: 19,
    output: 12,
    reasoning: 3,
    calls: 3,
  };
  expect(requests).toMatchObject(measured);
  expect(result).toMatchObject({ ...measured, records: 2, accepted: null });
  expect(() => report([...turns, ...batch(first)])).toThrow("Overlapping");
});

test("unmapped Codex models cannot silently acquire a model identity or a verdict", () => {
  const turn = { ...sample, unit: "turn", provider: "openai", passed: null };
  expect(() => batch({ ...turn, model: "unmapped-model" })).toThrow(
    "Invalid telemetry",
  );
  const anonymous = {
    ...turn,
    model: null,
    previous: turn.event,
    event: "second",
  };
  const task = report(batch(turn, anonymous)).tasks[0];
  expect(task?.continuity[0]?.change).toBe("unknown");
  expect(task?.accepted).toBeNull();
  const missing = report(
    batch({ ...turn, input: null, cached: null, output: null }),
  ).tasks[0];
  expect(missing).toMatchObject({
    input: null,
    uncached: null,
    output: null,
    calls: null,
  });
});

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
test("quality counts disjoint task outcomes without rewriting historical acceptance", () => {
  const good = {
    version: 2,
    kind: "outcome",
    task: "good",
    event: "final",
    host: "manual",
    accepted: true,
    technical: true,
    compliant: true,
    assisted: false,
  };
  const events = batch(
    good,
    good,
    { ...good, task: "help", assisted: true },
    { ...good, task: "incomplete", assisted: null },
    { ...good, task: "missing-check", technical: null },
    {
      ...good,
      task: "incident",
      technical: false,
      compliant: false,
      assisted: true,
    },
    { ...good, task: "noncompliant", compliant: false, assisted: null },
    { ...good, task: "rejected", accepted: false },
    { ...sample, task: "usage-only" },
  );
  expect(report(events)).toMatchObject({
    acceptedTasks: 6,
    unassistedQualifiedTasks: 1,
    assistedQualifiedTasks: 1,
    failedQualityTasks: 3,
    unknownQualityTasks: 3,
  });
  expect(report(events).tasks.map((t) => t.quality)).toEqual([
    "unassisted",
    "assisted",
    "unknown",
    "unknown",
    "failed",
    "failed",
    "failed",
    "unknown",
  ]);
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
      spawnSync(process.execPath, [resolve(".agents/usage.ts"), ...args], {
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
  const run = spawnSync(
    process.execPath,
    [".agents/context.ts", ...q, "--bytes", "1"],
    {
      encoding: "utf8",
    },
  );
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
        process.execPath,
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
      spawnSync(process.execPath, [resolve(".agents/usage.ts"), ...args], {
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
test("P01 requires an exact three-point lesson, missing signals require review and P05 lacks evidence", () => {
  withFixture((root) => {
    const path = join(root, "docs/progress.md");
    const lessons = join(root, "docs/lessons.md");
    writeFileSync(join(root, "docs/current.md"), "ok");
    const check = (value: string) => {
      writeFileSync(path, value);
      return () => validateState(root);
    };
    expect(check(validClosure)).not.toThrow();
    expect(check(validClosure.replace("  - Incidente · ninguno", ""))).toThrow(
      "review required",
    );
    expect(check(validClosure.replace("ninguno", "pendiente"))).toThrow(
      "incident review",
    );
    expect(
      check(validClosure.replace("bun test — 1 prueba", "bun test")),
    ).toThrow("measured counts");
    expect(check(validClosure.replace("  - Visual · no aplica", ""))).toThrow(
      "Visual",
    );
    expect(
      check(validClosure.replace("Cambios · Fixture", "Cambios · ")),
    ).toThrow("Cambios");
    expect(check(`${validClosure}  - extra\n  - extra\n`)).toThrow("3-5");
    const incident = validClosure.replace("ninguno", "L-045");
    expect(check(incident)).toThrow("L-045");
    const header = "### [2026-12-18] L-045 [test] Example\n";
    const body =
      "- **Síntoma:** failed\n- **Causa raíz:** cause\n- **Regla preventiva:** check\n";
    writeFileSync(lessons, `${header.replace("045", "0450")}${body}`);
    expect(check(incident)).toThrow("L-045");
    writeFileSync(lessons, `${header}${body.replace("cause", "")}`);
    expect(check(incident)).toThrow("L-045");
    writeFileSync(lessons, `${header}${body}`);
    expect(check(incident)).not.toThrow();
    expect(check(incident.replace("L-045", "L-045, L-046"))).toThrow("L-046");
    expect(
      check(validClosure.replace("\n  - Incidente", " | Incidente")),
    ).not.toThrow();
  });
});

function runFixtureGate(root: string, ...args: string[]) {
  const result = spawnSync(
    process.execPath,
    [resolve(".agents/verify.ts"), ...args],
    {
      cwd: root,
      encoding: "utf8",
    },
  );
  if (result.status !== 0) throw Error(result.stderr);
  return result.stdout;
}

function withVerificationProject(run: (root: string) => void) {
  withFixture((root) => {
    const git = (...args: string[]) =>
      expect(spawnSync("git", args, { cwd: root }).status).toBe(0);
    git("init", "-q");
    writeFileSync(join(root, ".gitignore"), "*.local\n");
    writeFileSync(join(root, "docs/current.md"), "ok");
    writeFileSync(join(root, "docs/progress.md"), validClosure);
    writeFileSync(
      join(root, "package.json"),
      JSON.stringify({
        scripts: { check: "bun check.ts", build: "bun build-fixture.ts" },
      }),
    );
    writeFileSync(
      join(root, "check.ts"),
      `
   import {appendFileSync,readFileSync,existsSync} from "node:fs";
   appendFileSync("ran.local","c");
   if(existsSync("action.local")){
     const action=readFileSync("action.local","utf8");
     if(action==="fail")process.exit(1);
     if(action==="state")appendFileSync("docs/current.md"," changed");
     if(action==="progress")appendFileSync("docs/progress.md","\\n");
     if(action==="source")appendFileSync("check.ts","\\n");
   }`,
    );
    writeFileSync(
      join(root, "build-fixture.ts"),
      'import {appendFileSync} from "node:fs";appendFileSync("ran.local","b");',
    );
    writeFileSync(
      join(root, "tiny.test.ts"),
      'import {test} from "bun:test";import {appendFileSync} from "node:fs";test("small",()=>{appendFileSync("ran.local","t")});',
    );
    git("add", "--", "check.ts");
    run(root);
  });
}
test("only data-only playlist edits qualify for the focused gate", () => {
  const preset = "?? src/content/presets/blues.json";
  const song = "?? src/content/songs/study-1.json";
  expect(stopPlan([song])).toBe("content");
  expect(stopPlan([song, " M src/App.svelte"])).toBe("check");
  expect(stopPlan([" D src/content/songs/study-1.json"])).toBe("check");
  expect(stopPlan([song, " M src/renderer/song-content.ts"])).toBe("build");
  expect(stopPlan([preset, " M tests/visual/fret-check.json", ""])).toBe(
    "content",
  );
  expect(stopPlan(["A  src/content/progressions/a.json"])).toBe("content");
  expect(stopPlan([" D tests/visual/listener-guitar.json"])).toBe("check");
  expect(stopPlan(["R  src/content/exercises/new.json", "old.json"])).toBe(
    "check",
  );
  expect(stopPlan([preset, " M src/engine/playlist-presets.ts"])).toBe("check");
  expect(stopPlan([preset, " M src/audio/example.ts"])).toBe("build");
  expect(stopPlan([" M package.json"])).toBe("check");
});

test("content verification reuses only its own receipt and cannot replace a build", () => {
  withVerificationProject((root) => {
    mkdirSync(join(root, "tests"));
    for (const name of [
      "playlist-content",
      "playlist",
      "playlist-playback",
      "playlist-presets",
      "session-timeline",
    ]) {
      copyFileSync(
        join(root, "tiny.test.ts"),
        join(root, "tests", `${name}.test.ts`),
      );
    }
    const git = (...args: string[]) =>
      expect(spawnSync("git", args, { cwd: root }).status).toBe(0);
    git("add", ".");
    git(
      "-c",
      "user.name=Fixture",
      "-c",
      "user.email=fixture@example.invalid",
      "commit",
      "--no-gpg-sign",
      "-qm",
      "fixture",
    );
    mkdirSync(join(root, "src/content/exercises"), { recursive: true });
    writeFileSync(join(root, "src/content/exercises/a.json"), "{}");
    const ran = () => readFileSync(join(root, "ran.local"), "utf8");
    verifyStop(root);
    expect(ran()).toBe("ttttt");
    verifyStop(root);
    expect(ran()).toBe("ttttt");
    verify(root, true, "confirm");
    expect(ran()).toBe("tttttcttttttb");
  });
});

test("real receipt reuse rechecks state, build coverage and tracked and untracked inputs", () => {
  withVerificationProject((root) => {
    const ran = () => readFileSync(join(root, "ran.local"), "utf8");
    const hash = fingerprint(root);
    runFixtureGate(root);
    verifyStop(root);
    writeFileSync(join(root, "docs/current.md"), "new valid state");
    expect(fingerprint(root)).toBe(hash);
    expect(runFixtureGate(root, "--confirm")).toContain("Receipt matched");
    expect(ran()).toBe("ct");
    runFixtureGate(root, "--build", "--confirm");
    verify(root, false, "stop");
    expect(ran()).toBe("ctctb");
    runFixtureGate(root);
    expect(ran()).toBe("ctctbct");
    writeFileSync(join(root, "new.ts"), "export {};");
    expect(fingerprint(root)).not.toBe(hash);
    verifyStop(root);
    expect(ran()).toBe("ctctbctct");
    const before = fingerprint(root);
    writeFileSync(join(root, "check.ts"), "// edited");
    expect(fingerprint(root)).not.toBe(before);
    writeFileSync(join(root, "docs/current.md"), "[missing](gone.md)");
    expect(() => verify(root, false, "confirm")).toThrow("missing local link");
    expect(readFileSync(join(root, ".verification.local"), "utf8")).toBe("");
  });
}, 15000);
test("failed runs and source or state mutations cannot publish reusable receipts", () => {
  withVerificationProject((root) => {
    const receipt = join(root, ".verification.local");
    for (const action of ["fail", "source", "state", "progress"]) {
      writeFileSync(
        receipt,
        JSON.stringify({
          hash: fingerprint(root),
          time: Date.now(),
          check: true,
          tests: true,
          build: false,
        }),
      );
      writeFileSync(join(root, "action.local"), action);
      expect(() => runFixtureGate(root)).toThrow(
        action === "fail" ? "check failed" : "Workspace changed",
      );
      expect(readFileSync(receipt, "utf8")).toBe("");
    }
  });
}, 15000);

test("Node matchers preserve the Bun boundary cases", async () => {
  for (const check of [nodeExpect, expect]) {
    const optional: { field?: undefined } = { field: undefined };
    check(optional).toEqual({});
    check({ a: [{ b: 1, c: 2 }] }).toMatchObject({ a: [{ b: 1 }] });
    expect(() => check({ a: [0, 1] }).toMatchObject({ a: [1] })).toThrow();
    expect(() => check("2").toBeGreaterThan(1)).toThrow();
    expect(() => check({ a: 2 }).toEqual({ a: 1 })).toThrow();
    await check(Promise.reject(Error("bad input"))).rejects.toThrow("bad");
  }
});

test("split gate isolates receipts and invalidates failures in either group", () => {
  withVerificationProject((root) => {
    const receipt = () =>
      readFileSync(join(root, ".verification.local"), "utf8");
    const write = (file: string, data: string) =>
      writeFileSync(join(root, file), data);
    copyFileSync("tests/harness-runtime.ts", join(root, "harness-runtime.ts"));
    write(
      "split.test.ts",
      `import {test} from "./harness-runtime.ts";
 import {existsSync} from "node:fs";
 test("split",()=>{if(existsSync("node.local"))throw Error("injected")});`,
    );
    write(
      "tiny.test.ts",
      `import {test} from "bun:test";
 import {existsSync} from "node:fs";
 test("tiny",()=>{if(existsSync("bun.local"))throw Error("injected")});`,
    );
    expect(splitTests(root)).toEqual({
      app: ["./tiny.test.ts"],
      harness: ["./split.test.ts"],
    });
    const run = (...args: string[]) =>
      spawnSync("node", [resolve(".agents/verify.ts"), ...args], {
        cwd: root,
        encoding: "utf8",
      });
    expect(run().status).toBe(0);
    expect(run("--split", "--confirm").stdout).toContain("node --test OK");
    expect(run("--split", "--confirm").stdout).toContain("Receipt matched");
    expect(run("--confirm").stdout).toContain("bun test OK");
    for (const group of ["bun", "node"]) {
      expect(run("--split").status).toBe(0);
      expect(JSON.parse(receipt()).tests).toBe(true);
      write(`${group}.local`, "fail");
      const failed = run("--split");
      expect(failed.status).toBe(1);
      expect(failed.stderr).toContain(
        group === "bun" ? "bun test failed" : "node --test failed",
      );
      expect(receipt()).toBe("");
      rmSync(join(root, `${group}.local`));
    }
    write("extra.spec.ts", "export {}");
    expect(() => splitTests(root)).toThrow("unassigned");
    write(
      "extra.spec.ts",
      'import {test} from "bun:test";\nimport {expect} from "./harness-runtime.ts";',
    );
    expect(() => splitTests(root)).toThrow("Ambiguous");
  });
}, 30000);

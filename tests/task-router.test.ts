import { spawnSync } from "node:child_process";
import { validateChain } from "../.agents/doctor.ts";
import {
  type Request,
  availableModels,
  cooldowns,
  parseReset,
  policies,
  preferences,
  select,
} from "../.agents/router.ts";
import { attempt, summary } from "../.agents/usage.ts";
import { isVerificationInput, stopPlan } from "../.agents/verify.ts";
import { expect, test } from "./harness-runtime.ts";

test("an empty user pin cannot authorize an alternative", () => {
  const run = spawnSync(
    process.execPath,
    [
      ".agents/router.ts",
      "visual",
      "--parent",
      "sol",
      "--available",
      "hydrogen",
      "--pin=",
    ],
    { encoding: "utf8" },
  );
  expect(run.status).toBe(1);
  expect(run.stderr).toContain("Unknown model");
});
test("build-sensitive assets take precedence over file extensions", () => {
  expect(stopPlan(["?? src/renderer/icon.svg"])).toBe("build");
  expect(stopPlan([" M docs/current.md", " D src/workers/old.wasm"])).toBe(
    "build",
  );
  expect(stopPlan([" M tests/harness.test.ts"])).toBe("check");
  expect(stopPlan([" M docs/progress.md"])).toBe("state");
});
const base: Request = {
  work: "mechanical",
  parent: "sol",
  available: ["astra", "deepseek", "hydrogen", "luna"],
};

test("balanced dispatch and delegation threshold", () => {
  expect(select(base)).toMatchObject({
    model: "deepseek",
    provider: "opencode",
    mode: "delegate",
  });
  expect(select({ ...base, small: true })).toMatchObject({
    model: "sol",
    mode: "local",
  });
  expect(
    select(
      { ...base, small: true },
      preferences({ preferLocalForSimpleTasks: false }),
    ).model,
  ).toBe("deepseek");
  expect(select({ ...base, work: "implementation" }).mode).toBe("local");
  expect(select({ ...base, work: "visual" }).model).toBe("hydrogen");
});

test("high risk and critical work override task size", () => {
  for (const strategy of Object.keys(policies)) {
    const config = preferences({ strategy });
    expect(
      select({ ...base, work: "architecture", small: true }, config),
    ).toMatchObject({ review: "independent", model: "astra" });
    expect(
      select({ ...base, critical: true, small: true }, config),
    ).toMatchObject({
      review: "independent + human approval where required",
      model: "astra",
    });
  }
  expect(select({ ...base, work: "architecture", available: [] }).mode).toBe(
    "blocked",
  );
  expect(
    select({ ...base, work: "architecture", available: ["astra62"] }).model,
  ).toBe("astra62");
  expect(select({ ...base, failures: 2, pin: "sol" }).mode).toBe("stop");
});

test("respect policy, provider, exact model and execution boundaries", () => {
  const visual: Request = { ...base, work: "visual" };
  expect(
    select(visual, preferences({ disabledProviders: ["antigravity"] })),
  ).toMatchObject({ mode: "local", skipped: ["hydrogen: disabled"] });
  expect(select({ ...base, openai: true }).model).toBe("luna");
  expect(select({ ...base, pin: "deepseek", openai: true }).mode).toBe(
    "blocked",
  );
  expect(select({ ...base, pin: "luna", local: true }).mode).toBe("blocked");
  expect(select({ ...base, local: true }).mode).toBe("local");
  expect(
    select({ ...base, pin: "hydrogen", unavailable: ["hydrogen"] }).mode,
  ).toBe("blocked");
  expect(select(visual, preferences({ strategy: "economy" })).model).toBe(
    "sol",
  );
  expect(
    select(
      { ...base, work: "implementation" },
      preferences({ strategy: "quality" }),
    ).model,
  ).toBe("astra");
});

test("PowerShell lists, exact catalog IDs, invalid configuration and cycles", () => {
  expect(availableModels("gpt-6.2-sol,deepseek luna")).toEqual([
    "sol",
    "deepseek",
    "luna",
  ]);
  expect(availableModels("none")).toEqual([]);
  expect(() => availableModels("sol,typo")).toThrow();
  expect(() => preferences({ strategy: "unknown" })).toThrow();
  expect(() => preferences({ disabledProviders: ["missing"] })).toThrow();
  expect(() => validateChain(["sol", "astra", "sol"])).toThrow();
  expect(() => validateChain(["fake"])).toThrow();
});

test("availability failures expire, remain scoped and do not spend a fix", () => {
  const log = JSON.stringify({ session: "a", failed: "deepseek", time: 1 });
  expect(cooldowns(log, "b", 2).unavailable).toEqual([]);
  expect(cooldowns(log, "a", 3600001).unavailable).toEqual([]);
  const { unavailable } = cooldowns(log, "a", 2);
  expect(select({ ...base, unavailable, failures: 1 })).toMatchObject({
    model: "luna",
    skipped: ["deepseek: session outage"],
  });
});

test("a known Gemini reset restores visual routing across threads at the exact deadline", () => {
  const time = Date.parse("2026-12-14T18:03:09Z");
  const resetAt = parseReset("2026-12-14T21:03:09Z", time);
  const raw = JSON.stringify({
    session: "a",
    time,
    failed: "hydrogen",
    resetAt,
  });
  const visual: Request = { ...base, work: "visual" };
  for (const thread of ["a", "b", undefined]) {
    const before = cooldowns(raw, thread, resetAt - 1);
    expect(select({ ...visual, ...before })).toMatchObject({
      model: "sol",
      mode: "local",
      skipped: ["hydrogen: quota until 2026-12-14T21:03:09.000Z"],
    });
    expect(select({ ...visual, ...before, pin: "hydrogen" }).mode).toBe(
      "blocked",
    );
    const after = { ...visual, ...cooldowns(raw, thread, resetAt) };
    expect(select(after).model).toBe("hydrogen");
    expect(
      select(after, preferences({ disabledProviders: ["antigravity"] })).model,
    ).toBe("sol");
  }
});

test("new deadlines supersede earlier failures without affecting other models", () => {
  const events = [
    { session: "a", time: 1, failed: "deepseek" },
    { session: "b", time: 2, failed: "deepseek", resetAt: 999 },
    { session: "b", time: 3, failed: "deepseek", resetAt: 100 },
  ];
  const raw = events.map((event) => JSON.stringify(event)).join("\n");
  expect(select({ ...base, ...cooldowns(raw, "a", 99) }).model).toBe("luna");
  expect(select({ ...base, ...cooldowns(raw, "a", 100) }).model).toBe(
    "deepseek",
  );
  expect(
    select({ ...base, work: "visual", ...cooldowns(raw, "a", 99) }).model,
  ).toBe("hydrogen");
  const outage = JSON.stringify({
    session: "a",
    time: 101,
    failed: "deepseek",
  });
  expect(
    select({ ...base, ...cooldowns([raw, outage].join("\n"), "a", 102) }).model,
  ).toBe("luna");
});

test("out-of-order writes cannot release a newer quota restriction early", () => {
  const raw = [
    { session: "b", time: 30, failed: "hydrogen", resetAt: 300 },
    { session: "a", time: 10, failed: "hydrogen", resetAt: 100 },
    { session: "a", time: 40, failed: "hydrogen" },
  ]
    .map((event) => JSON.stringify(event))
    .join("\n");
  expect(
    select({ ...base, pin: "hydrogen", ...cooldowns(raw, "a", 150) }).mode,
  ).toBe("blocked");
  expect(
    select({ ...base, pin: "hydrogen", ...cooldowns(raw, "a", 300) }).model,
  ).toBe("hydrogen");
});

test("invalid, ambiguous and stale reset times are rejected", () => {
  const now = Date.parse("2026-12-14T18:00:00Z");
  for (const invalid of [
    "",
    "2026-12-14T18:00:00Z",
    "2027-02-30T00:00:00Z",
    "2026-12-15T01:00:00",
  ]) {
    expect(() => parseReset(invalid, now)).toThrow();
  }
});

test("only progress records are separate from the source fingerprint", () => {
  for (const file of ["docs/progress.md", "docs/current.md"])
    expect(isVerificationInput(file)).toBe(false);
  for (const file of [
    "docs/decisions.md",
    "docs/test.md",
    "tests/current.md",
    "bun.lock",
    "src/main.ts",
    ".agents/router.ts",
  ])
    expect(isVerificationInput(file)).toBe(true);
});

test("usage counts accepted tasks once and includes failed workers and coordination", () => {
  const rows = [
    attempt("sol visual pass 100 80 20 t1 parent 0.05".split(" ")),
    attempt("hydrogen visual fail 50 0 10 t1 worker 0.05".split(" ")),
    attempt("astra visual pass 400 0 20 t1 worker 0.40".split(" ")),
  ];
  expect(summary(rows)).toMatchObject({
    runs: 3,
    acceptedTasks: 1,
    firstPassPercent: 0,
    coordinationPercent: 20,
    usdPerAccepted: 0.5,
    cached: 80,
    input: 550,
    output: 50,
  });
  expect(
    summary([...rows, attempt("luna mechanical pass 1 0 0".split(" "))])
      .usdPerAccepted,
  ).toBeNull();
  expect(summary([]).usdPerAccepted).toBeNull();
  expect(
    summary([attempt("sol visual pass 1 0 2 t2 local".split(" "))])
      .firstPassPercent,
  ).toBe(100);
  expect(() => attempt("luna mechanical pass 2 3 0".split(" "))).toThrow();
  expect(JSON.stringify(rows)).not.toContain("t1");
});

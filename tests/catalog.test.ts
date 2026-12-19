import { spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { categories, modelKey } from "../.agents/catalog.ts";
import { decode } from "../.agents/telemetry.ts";
import { attempt } from "../.agents/usage.ts";
import { expect, test } from "./harness-runtime.ts";

const historical = [
  ["astra", "gpt-6.3-astra", "openai"],
  ["astra62", "gpt-6.2-astra", "openai"],
  ["sol", "gpt-6.2-sol", "openai"],
  ["sol61", "gpt-6.1-sol", "openai"],
  ["luna", "gpt-6-luna", "openai"],
  ["hydrogen", "gemini-4-hydrogen", "antigravity"],
  ["deepseek", "opencode/deepseek-v4.1-flash-free", "deepseek"],
] as const;

const sample = {
  version: 2,
  kind: "usage",
  task: "fixture",
  attempt: "one",
  event: "one",
  host: "manual",
  unit: "turn",
  role: "local",
  category: "implementation",
};

test("historical model IDs and categories remain readable across both reporting formats", () => {
  expect(categories).toEqual([
    "mechanical",
    "implementation",
    "visual",
    "architecture",
  ]);
  for (const [key, model, provider] of historical) {
    expect(modelKey(key)).toBe(key);
    for (const category of categories) {
      expect(attempt([model, category, "pass", "10", "4", "2"]).model).toBe(
        key,
      );
      const [row] = decode(
        JSON.stringify({ ...sample, category, model, provider }),
      );
      expect(row).toMatchObject({ model, category, provider });
    }
  }
});

test("reporting rejects unknown categories and conflicting identities", () => {
  expect(() =>
    attempt(["astra", "constructor", "pass", "10", "4", "2"]),
  ).toThrow();
  expect(() =>
    decode(JSON.stringify({ ...sample, category: "constructor" })),
  ).toThrow();
  expect(() =>
    decode(
      JSON.stringify({
        ...sample,
        model: "gpt-6.3-astra",
        provider: "deepseek",
      }),
    ),
  ).toThrow();
  expect(() => modelKey("unknown")).toThrow();
});

test("legacy and v2 reporting load without a policy, router or preferences", () => {
  const cwd = mkdtempSync(join(tmpdir(), "gm-report-"));
  try {
    for (const name of ["catalog.ts", "telemetry.ts", "usage.ts"])
      copyFileSync(
        join(import.meta.dirname, "../.agents", name),
        join(cwd, name),
      );
    function run(args: string[], input = "") {
      const result = spawnSync(process.execPath, ["usage.ts", ...args], {
        cwd,
        input,
        encoding: "utf8",
      });
      if (result.status !== 0)
        throw Error(result.stderr || String(result.error));
      return result.stdout;
    }
    run(["astra", "visual", "pass", "5", "2", "1"]);
    expect(JSON.parse(run([])).runs).toBe(1);
    expect(JSON.parse(run(["--import"], JSON.stringify(sample))).added).toBe(1);
    expect(JSON.parse(run(["--events"])).tasks).toHaveLength(1);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

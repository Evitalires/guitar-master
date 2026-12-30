import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { stopPlan } from "../.agents/verify.ts";
import { expect, test } from "./harness-runtime.ts";

test("Python changes require verification and preserve build priority", () => {
  expect(stopPlan([" M benchmarks/gm02/submission.py"])).toBe("check");
  expect(stopPlan(["?? benchmarks/gm02/test_new.py"])).toBe("check");
  expect(stopPlan([" D old.py", " M src/audio/example.ts"])).toBe("build");
});

test("GM02 Python submission regressions pass", () => {
  const python = !process.versions.bun
    ? process.platform === "win32"
      ? "python"
      : "python3"
    : process.platform === "win32"
      ? (Bun.which("python") ?? Bun.which("python3"))
      : (Bun.which("python3") ?? Bun.which("python"));
  if (!python) throw Error("Python 3 is required for GM02 verification");
  const result = spawnSync(python, ["-B", "-m", "unittest", "discover", "-v"], {
    cwd: join(import.meta.dirname, "../benchmarks/gm02"),
    encoding: "utf8",
    timeout: 15000,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error(result.stderr || "Python suite failed");
  expect(result.stderr).toMatch(/Ran [1-9]\d* tests? in /);
  expect(result.stderr).toContain("test_submission.SubmissionTests");
  expect(result.stderr.trimEnd().endsWith("OK")).toBe(true);
}, 20000);

import { createHash } from "node:crypto";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { modelKey, policies } from "./router";

import { telemetry } from "./telemetry";

type Usage = {
  model: string;
  task: string;
  accepted: boolean;
  input: number;
  cached: number;
  output: number;
  group?: string;
  role?: string;
  usd?: number;
};
const path = ".usage.local";
export function attempt(args: string[]): Usage {
  const [
    model,
    task,
    outcome,
    rawInput,
    rawCached,
    rawOutput,
    key,
    role,
    cost,
  ] = args;
  const input = Number(rawInput);
  const cached = Number(rawCached);
  const output = Number(rawOutput);
  if (
    !model ||
    !task ||
    !Object.hasOwn(policies.balanced, task) ||
    (outcome !== "pass" && outcome !== "fail") ||
    ![6, 8, 9].includes(args.length) ||
    args
      .slice(3, 6)
      .some((v) => !/^\d+$/.test(v) || !Number.isSafeInteger(Number(v))) ||
    cached > input ||
    (args.length > 6 &&
      (!key ||
        !role ||
        !["parent", "local", "worker", "review"].includes(role))) ||
    (cost !== undefined &&
      (!cost.trim() || !Number.isFinite(Number(cost)) || Number(cost) < 0))
  )
    throw Error(
      "Expected model category pass|fail input cachedSubset output [taskKey parent|local|worker|review [USD]]",
    );
  return {
    model: modelKey(model),
    task,
    accepted: outcome === "pass",
    input,
    cached,
    output,
    group: key
      ? createHash("sha256").update(key).digest("hex").slice(0, 16)
      : undefined,
    role,
    usd: cost === undefined ? undefined : Number(cost),
  };
}

export function summary(rows: Usage[]) {
  const accepted = new Set<string>();
  const finished = new Set<string>();
  const failed = new Set<string>();
  const models = new Map<string, number>();
  let input = 0;
  let cached = 0;
  let output = 0;
  let coordination = 0;
  let cost = 0;
  let unlinked = 0;
  for (const row of rows) {
    const key = `${row.model} ${row.task}`;
    models.set(key, (models.get(key) ?? 0) + 1);
    input += row.input;
    cached += row.cached;
    output += row.output;
    if (!row.group) unlinked++;
    else {
      if (!row.accepted) failed.add(row.group);
      if (row.role === "parent" || row.role === "local") {
        finished.add(row.group);
        if (row.accepted) accepted.add(row.group);
      }
    }
    if (row.role === "parent") coordination += row.input + row.output;
    cost += row.usd ?? 0;
  }
  return {
    runs: rows.length,
    byModelAndTask: Object.fromEntries(models),
    input,
    cached,
    output,
    unlinked,
    acceptedTasks: accepted.size,
    firstPassPercent:
      !unlinked && finished.size
        ? (100 * [...accepted].filter((key) => !failed.has(key)).length) /
          finished.size
        : null,
    coordinationPercent:
      !unlinked && input + output > 0
        ? (100 * coordination) / (input + output)
        : null,
    usdPerAccepted:
      !unlinked && accepted.size && rows.every((row) => row.usd !== undefined)
        ? cost / accepted.size
        : null,
  };
}
if (import.meta.main) {
  const args = process.argv.slice(2);
  if (args[0] === "--import" || args[0] === "--events")
    console.log(
      JSON.stringify(
        telemetry(args, args[0] === "--import" ? await Bun.stdin.text() : ""),
      ),
    );
  else if (args.length)
    appendFileSync(path, `${JSON.stringify(attempt(args))}\n`);
  else {
    const rows = existsSync(path)
      ? readFileSync(path, "utf8")
          .split("\n")
          .filter(Boolean)
          .map((s) => JSON.parse(s) as Usage)
      : [];
    console.log(JSON.stringify(summary(rows)));
    if (existsSync(".verification.local")) {
      const { fullBytes, summaryBytes, elapsedMs } = JSON.parse(
        readFileSync(".verification.local", "utf8") || "{}",
      );
      if (fullBytes)
        console.log("Last verification (bytes, ms)", {
          fullBytes,
          summaryBytes,
          elapsedMs,
        });
    }
  }
}

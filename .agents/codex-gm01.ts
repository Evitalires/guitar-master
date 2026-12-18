import { createHash } from "node:crypto";
import { createReadStream, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { decode } from "./telemetry";

// Only the four independently evaluated single-turn Codex sessions.
const allowedNames = [
  "1a3fb33cdb5387c301969dec93fc1cd7416d5526c8a5bc0575ff492e7da0cb8e",
  "511b33cfaa0190d3e4acd08a3de4aba7ba13912b28ed897e247168bc7544bd3d",
  "2e14fef8a599548ae9b4c1677185a78037bfc63cdc63a6337ab8a78162be48d9",
  "59a19008e5dc358595169c3d552a8a86aa39c6b33d6a55ea65bcf6b4e22d1f13",
];
const starts = new Map([
  ["01", "18:54:18.178"],
  ["02", "19:05:51.445"],
  ["03", "19:17:27.540"],
  ["04", "19:25:47.953"],
]);
function reject(): never {
  throw Error("Unsupported or inconsistent GM01 metadata");
}
function field(line: string, name: string): string {
  // Match unescaped metadata keys only. Never parse message bodies or tool arguments.
  const match = new RegExp(`(?<!\\\\)"${name}":("(?:[^"\\\\]|\\\\.)*")`).exec(
    line,
  );
  if (!match?.[1]) return reject();
  return JSON.parse(match[1]);
}
function counters(line: string, name: string) {
  const block = new RegExp(`"${name}":\\{([^{}]*)\\}`).exec(line)?.[1];
  if (!block) return reject();
  function metric(key: string) {
    const match = new RegExp(`(?:^|,)"${key}":(\\d+)(?:,|$)`).exec(block ?? "");
    const n = Number(match?.[1]);
    return Number.isSafeInteger(n) ? n : reject();
  }
  const result = {
    input: metric("input_tokens"),
    cached: metric("cached_input_tokens"),
    output: metric("output_tokens"),
    reasoning: metric("reasoning_output_tokens"),
  };
  if (result.cached > result.input || result.reasoning > result.output)
    reject();
  return result;
}

export async function extract(
  lines: AsyncIterable<string> | Iterable<string>,
  id: string,
  root: string,
) {
  const start = starts.get(id);
  if (!start) return reject();
  const expected = resolve(root, "..", `gm01-participant-${id}`);
  const begin = `2026-12-18T${start}Z`;
  let ordinal = 0;
  let active = false;
  let end = "";
  let model = "";
  let effort = "";
  let calls = 0;
  let requests = 0;
  let confirmations = 0;
  const sum = { input: 0, cached: 0, output: 0, reasoning: 0 };
  for await (const line of lines) {
    const header =
      /^\{"timestamp":"([^"]+)","ordinal":(\d+),"type":"(\w+)","payload":\{(?:"type":"(\w+)")?/.exec(
        line,
      );
    if (!header || Number(header[2]) !== ordinal++ || end) return reject();
    const [, time, , type, sub] = header;
    if (ordinal === 1) {
      if (
        type !== "session_meta" ||
        time !== begin ||
        field(line, "cwd") !== expected ||
        field(line, "cli_version") !== "0.179.0-alpha.5.1" ||
        field(line, "model_provider") !== "openai"
      )
        reject();
      model = field(line, "model");
      continue;
    }
    if (type === "event_msg" && sub === "task_started") {
      if (active || time !== begin) reject();
      active = true;
      continue;
    }
    if (
      !active ||
      type === "session_meta" ||
      type === "compacted" ||
      sub === "context_compacted" ||
      sub === "turn_aborted"
    )
      reject();
    if (type === "turn_context") {
      if (
        effort ||
        field(line, "cwd") !== expected ||
        field(line, "model") !== model
      )
        reject();
      effort = field(line, "effort");
    } else if (type === "response_item") {
      if (sub === "function_call" || sub === "custom_tool_call") calls++;
    } else if (type === "token_usage_record") {
      if (field(line, "model") !== model || requests !== confirmations)
        reject();
      const usage = counters(line, "usage");
      const turn = counters(line, "turn_token_usage");
      for (const k of Object.keys(sum) as (keyof typeof sum)[]) {
        sum[k] += usage[k];
        if (sum[k] !== turn[k]) reject();
      }
      requests++;
    } else if (type === "event_msg" && sub === "token_count") {
      if (
        ++confirmations !== requests ||
        JSON.stringify(sum) !==
          JSON.stringify(counters(line, "total_token_usage"))
      )
        reject();
    } else if (type === "event_msg" && sub === "task_complete") {
      if (!time || !(Date.parse(time) > Date.parse(begin))) return reject();
      end = time;
    }
  }
  if (!end || !effort || !requests || requests !== confirmations) reject();
  const task = `gm01-p${id}`;
  const event = {
    version: 2,
    kind: "usage",
    task,
    event: "turn-1",
    attempt: "1",
    category: "implementation",
    role: "local",
    host: "codex",
    unit: "turn",
    provider: "openai",
    model,
    effort,
    ...sum,
    calls,
    compactions: 0,
  };
  decode(JSON.stringify(event));
  return { event, requests, begin, end };
}
if (import.meta.main) {
  try {
    const [id, path, option] = process.argv.slice(2);
    if (
      !id ||
      !starts.has(id) ||
      !path ||
      process.argv.length > 5 ||
      (option && option !== "--event")
    )
      reject();
    const file = realpathSync(path ?? "");
    if (
      createHash("sha256").update(basename(file)).digest("hex") !==
        allowedNames[Number(id) - 1] ||
      dirname(file) !==
        join(homedir(), ".codex", "sessions", "2026", "12", "18") ||
      !/^rollout-2026-12-18T[\d-]+[a-f0-9-]+\.jsonl$/.test(basename(file))
    )
      reject();
    const lines = createInterface({
      input: createReadStream(file),
      crlfDelay: Number.POSITIVE_INFINITY,
    });
    const result = await extract(
      lines,
      id ?? "",
      resolve(import.meta.dir, ".."),
    );
    console.log(JSON.stringify(option ? result.event : result));
  } catch {
    console.error("Codex GM01 validation failed. No event exported.");
    process.exitCode = 1;
  }
}

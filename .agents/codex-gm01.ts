import { createHash } from "node:crypto";
import { createReadStream, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { decode } from "./telemetry.ts";

// Only the four independently evaluated single-turn Codex sessions.
const allowedNames = [
  "1a3fb33cdb5387c301969dec93fc1cd7416d5526c8a5bc0575ff492e7da0cb8e",
  "511b33cfaa0190d3e4acd08a3de4aba7ba13912b28ed897e247168bc7544bd3d",
  "2e14fef8a599548ae9b4c1677185a78037bfc63cdc63a6337ab8a78162be48d9",
  "59a19008e5dc358595169c3d552a8a86aa39c6b33d6a55ea65bcf6b4e22d1f13",
];
// Frozen eval-01 boundaries, UTC to millisecond precision.
const runs = new Map([
  [
    "01",
    {
      start: "18:54:18.178",
      end: "18:56:27.596",
      model: "gpt-6.2-sol",
      effort: "low",
    },
  ],
  [
    "02",
    {
      start: "19:05:51.445",
      end: "19:09:13.363",
      model: "gpt-6.2-sol",
      effort: "medium",
    },
  ],
  [
    "03",
    {
      start: "19:17:27.540",
      end: "19:19:00.433",
      model: "gpt-6.3-astra",
      effort: "low",
    },
  ],
  [
    "04",
    {
      start: "19:25:47.953",
      end: "19:27:58.684",
      model: "gpt-6.3-astra",
      effort: "medium",
    },
  ],
]);
function reject(): never {
  throw Error("Unsupported or inconsistent GM01 metadata");
}
// Validate the whole JSON grammar but decode only the selected scalar paths.
// In particular, never deserialize message content, tool inputs or outputs.
const metrics = [
  "input_tokens",
  "cached_input_tokens",
  "output_tokens",
  "reasoning_output_tokens",
];
const selected = new Set([
  "timestamp",
  "ordinal",
  "type",
  ...["type", "cwd", "model", "cli_version", "model_provider", "effort"].map(
    (k) => `payload/${k}`,
  ),
  ...["usage", "turn_token_usage", "info/total_token_usage"].flatMap((group) =>
    metrics.map((k) => `payload/${group}/${k}`),
  ),
]);
function metadata(line: string) {
  const fields = new Map<string, unknown>();
  let pos = 0;
  const whitespace = /[ \t\r\n]*/y;
  const scalar =
    /"(?:[\x20-\x21\x23-\x5b\x5d-\uffff]|\\(?:["\\/bfnrt]|u[\da-fA-F]{4}))*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[Ee][+-]?\d+)?|true|false|null/y;
  function skip() {
    whitespace.lastIndex = pos;
    whitespace.test(line);
    pos = whitespace.lastIndex;
  }
  function token() {
    scalar.lastIndex = pos;
    if (!scalar.test(line)) reject();
    pos = scalar.lastIndex;
  }
  function visit(path: string | null, depth: number) {
    if (depth > 128) reject();
    skip();
    const start = pos;
    const object = line[pos] === "{";
    if ((path === "" || path === "payload") && !object) reject();
    if (path && selected.has(path) && (object || line[pos] === "[")) reject();
    if (!object && line[pos] !== "[") {
      token();
      if (path && selected.has(path)) {
        if (pos - start > 1024) reject();
        fields.set(path, JSON.parse(line.slice(start, pos)));
      }
      return;
    }
    pos++;
    skip();
    const close = object ? "}" : "]";
    const keys = new Set<string>();
    if (line[pos] !== close) {
      while (true) {
        let child: string | null = null;
        if (object) {
          if (line[pos] !== '"') reject();
          const from = pos;
          token();
          if (path !== null) {
            if (pos - from > 256) reject();
            const k: string = JSON.parse(line.slice(from, pos));
            if (keys.has(k)) reject();
            keys.add(k);
            if (k && !k.includes("/")) {
              const next = path ? `${path}/${k}` : k;
              if (
                selected.has(next) ||
                [
                  "payload",
                  "payload/usage",
                  "payload/turn_token_usage",
                  "payload/info",
                  "payload/info/total_token_usage",
                ].includes(next)
              )
                child = next;
            }
          }
          skip();
          if (line[pos++] !== ":") reject();
        }
        visit(child, depth + 1);
        skip();
        if (line[pos] !== ",") break;
        pos++;
        skip();
      }
    }
    if (line[pos++] !== close) reject();
  }
  visit("", 0);
  skip();
  if (pos !== line.length) reject();
  return fields;
}
type Fields = ReturnType<typeof metadata>;
function field(fields: Fields, name: string) {
  const value = fields.get(`payload/${name}`);
  return typeof value === "string" && value.length ? value : reject();
}
function counters(fields: Fields, name: string) {
  function metric(key: string) {
    const n = fields.get(`payload/${name}/${key}`);
    return typeof n === "number" && Number.isSafeInteger(n) && n >= 0
      ? n
      : reject();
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
  const run = runs.get(id);
  if (!run) return reject();
  const expected = resolve(root, "..", `gm01-participant-${id}`);
  const begin = `2026-12-18T${run.start}Z`;
  const finish = `2026-12-18T${run.end}Z`;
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
    const fields = metadata(line);
    const time = fields.get("timestamp");
    const type = fields.get("type");
    if (
      typeof time !== "string" ||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(time) ||
      !Number.isFinite(Date.parse(time)) ||
      new Date(time).toISOString() !== time ||
      time < begin ||
      time > finish ||
      fields.get("ordinal") !== ordinal++ ||
      typeof type !== "string" ||
      !type ||
      end
    )
      return reject();
    const sub =
      type === "response_item" || type === "event_msg"
        ? field(fields, "type")
        : null;
    if (ordinal === 1) {
      if (
        type !== "session_meta" ||
        time !== begin ||
        field(fields, "cwd") !== expected ||
        field(fields, "cli_version") !== "0.179.0-alpha.5.1" ||
        field(fields, "model_provider") !== "openai"
      )
        reject();
      if (fields.has("payload/model")) model = field(fields, "model");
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
        field(fields, "cwd") !== expected ||
        (model && field(fields, "model") !== model)
      )
        reject();
      model = field(fields, "model");
      effort = field(fields, "effort");
      if (model !== run.model || effort !== run.effort) reject();
    } else if (type === "response_item") {
      if (sub === "function_call" || sub === "custom_tool_call") calls++;
    } else if (type === "token_usage_record") {
      if (field(fields, "model") !== model || requests !== confirmations)
        reject();
      const usage = counters(fields, "usage");
      const turn = counters(fields, "turn_token_usage");
      for (const k of Object.keys(sum) as (keyof typeof sum)[]) {
        sum[k] += usage[k];
        if (sum[k] !== turn[k]) reject();
      }
      requests++;
    } else if (type === "event_msg" && sub === "token_count") {
      if (
        ++confirmations !== requests ||
        JSON.stringify(sum) !==
          JSON.stringify(counters(fields, "info/total_token_usage"))
      )
        reject();
    } else if (type === "event_msg" && sub === "task_complete") {
      if (time !== finish) return reject();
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
      !runs.has(id) ||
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
      resolve(import.meta.dirname, ".."),
    );
    console.log(JSON.stringify(option ? result.event : result));
  } catch {
    console.error("Codex GM01 validation failed. No event exported.");
    process.exitCode = 1;
  }
}

import { resolve } from "node:path";
import { extract } from "../.agents/codex-gm01.ts";
import { decode, report } from "../.agents/telemetry.ts";
import { expect, test } from "./harness-runtime.ts";

const start = "2026-12-18T18:54:18.178Z";
const cwd = resolve("..", "gm01-participant-01");
const model = "gpt-6.2-sol";
const usage = {
  input_tokens: 10,
  cached_input_tokens: 0,
  output_tokens: 5,
  reasoning_output_tokens: 2,
};
function fixture() {
  return [
    {
      type: "session_meta",
      payload: {
        cwd,
        nested: { model: "untrusted" },
        model_provider: "openai",
        cli_version: "0.179.0-alpha.5.1",
      },
    },
    { type: "event_msg", payload: { type: "task_started" } },
    { type: "turn_context", payload: { cwd, model, effort: "low" } },
    {
      type: "response_item",
      payload: { type: "message", content: "sentinel" },
    },
    {
      type: "response_item",
      payload: { type: "custom_tool_call", input: "sentinel" },
    },
    {
      type: "token_usage_record",
      payload: { model, usage, turn_token_usage: usage },
    },
    {
      type: "event_msg",
      payload: { type: "token_count", info: { total_token_usage: usage } },
    },
    {
      type: "event_msg",
      payload: { type: "task_complete", last_agent_message: "sentinel" },
    },
  ].map((item, ordinal) =>
    JSON.stringify({
      timestamp: ordinal === 7 ? "2026-12-18T18:56:27.596Z" : start,
      ordinal,
      ...item,
    }),
  );
}
test("GM01 projects one validated turn without content, identifiers or verdict", async () => {
  const result = await extract(fixture(), "01", process.cwd());
  expect(result.requests).toBe(1);
  const json = JSON.stringify(result.event);
  expect(json).not.toContain("sentinel");
  expect(json).not.toContain("participant");
  expect(report(decode(json)).tasks[0]).toMatchObject({
    input: 10,
    cached: 0,
    uncached: 10,
    output: 5,
    reasoning: 2,
    calls: 1,
    accepted: null,
  });
});
test("GM01 rejects foreign, truncated, reordered and inconsistent rollouts", async () => {
  const lines = fixture();
  for (const bad of [
    lines.slice(0, -1),
    lines.filter((_, i) => i !== 3),
    [...lines, ...lines],
    lines.map((s) => s.replace("participant-01", "participant-02")),
    lines.map((s, i) =>
      i === 6 ? s.replace('input_tokens":10', 'input_tokens":11') : s,
    ),
    lines.map((s) => s.replace("cached_input_tokens", "unknown")),
    lines.map((s) => s.replace("custom_tool_call", "context_compacted")),
  ])
    await expect(extract(bad, "01", process.cwd())).rejects.toThrow(
      "Unsupported",
    );
  await expect(extract(lines, "05", process.cwd())).rejects.toThrow(
    "Unsupported",
  );
});
test("GM01 handles reordered keys and ignores misleading nested metadata", async () => {
  const lines = fixture().map((s) =>
    s
      .replace('"effort":"low"', '"other":{"effort":"medium"},"effort":"low"')
      .replace('"type":"custom_tool_call"', '"id":1, "type":"custom_tool_call"')
      .replace('"usage":', '"nested":{"usage":{}},"usage":'),
  );
  const result = await extract(lines, "01", process.cwd());
  expect(result.event.calls).toBe(1);
  expect(result.event.effort).toBe("low");
  expect(result.event.input).toBe(10);
});
test("GM01 rejects malformed completion, ambiguous metadata and noncanonical UTC", async () => {
  const lines = fixture();
  for (const bad of [
    lines.map((s, i) => (i === 7 ? s.slice(0, -2) : s)),
    lines.map((s) => s.replace("18:56:27.596Z", "18:56:27.596Z (sentinel)")),
    lines.map((s) =>
      s.replace(
        "2026-12-18T18:56:27.596Z",
        "Dec 18 2026 18:56:27 GMT (sentinel)",
      ),
    ),
    lines.map((s) => s.replace("2026-12-18T18:56", "2027-02-30T18:56")),
    lines.map((s) => s.replace('"effort":"low"', '"nested":{"effort":"low"}')),
    lines.map((s) =>
      s.replace('"effort":"low"', '"effort":"low","effort":"medium"'),
    ),
    lines.map((s) => s.replace('"content":"sentinel"', '"content":[1,]')),
  ])
    await expect(extract(bad, "01", process.cwd())).rejects.toThrow(
      "Unsupported",
    );
});
test("GM01 validates every timestamp against the frozen interval and pins identity", async () => {
  const rows = fixture();
  for (const invalid of [
    rows.map((s, i) =>
      i === 5 ? s.replace(start, "2026-12-18T18:54:18.177Z") : s,
    ),
    rows.map((s, i) =>
      i === 5 ? s.replace(start, "2027-12-18T18:54:18.178Z") : s,
    ),
    rows.map((s, i) => (i === 7 ? s.replace("2026-", "2030-") : s)),
    rows.map((s, i) => (i === 7 ? s.replace("27.596", "27.595") : s)),
    rows.map((s) => s.replace(model, "gemini-4-hydrogen")),
    rows.map((s) => s.replace(model, "gpt-6.3-astra")),
    rows.map((s) => s.replace('"low"', '"medium"')),
    rows.map((s) => s.replace('"openai"', '"antigravity"')),
  ])
    await expect(extract(invalid, "01", process.cwd())).rejects.toThrow(
      "Unsupported",
    );
});
test("GM01 normalizes escaped metadata keys before checking duplicates", async () => {
  const escaped = Array.from(
    "reasoning_output_tokens",
    (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`,
  ).join("");
  const rows = fixture().map((s) =>
    s.replaceAll('"reasoning_output_tokens":2', `"${escaped}":2`),
  );
  expect((await extract(rows, "01", process.cwd())).event.reasoning).toBe(2);
  for (const bad of [
    rows.map((s) =>
      s.replace(`"${escaped}":2`, `"reasoning_output_tokens":4,"${escaped}":2`),
    ),
    rows.map((s) =>
      s.replace(`"${escaped}":2`, `"${"x".repeat(257)}":1,"${escaped}":2`),
    ),
  ])
    await expect(extract(bad, "01", process.cwd())).rejects.toThrow(
      "Unsupported",
    );
});
test("v2 enforces provider identity and reasoning subset while preserving unknowns", async () => {
  const { event } = await extract(fixture(), "01", process.cwd());
  const parse = (extra: Record<string, unknown>) =>
    decode(JSON.stringify({ ...event, ...extra }));
  expect(() => parse({ reasoning: 6, output: 5 })).toThrow("Invalid telemetry");
  expect(() => parse({ model: "gemini-4-hydrogen" })).toThrow(
    "Invalid telemetry",
  );
  expect(() => parse({ provider: "deepseek" })).toThrow("Invalid telemetry");
  expect(parse({ reasoning: 5, output: 5 })).toHaveLength(1);
  expect(parse({ provider: null, output: null })[0]).toMatchObject({
    provider: null,
    output: null,
    reasoning: 2,
  });
  expect(
    parse({
      model: "opencode/deepseek-v4.1-flash-free",
      provider: "deepseek",
      host: "t3",
    }),
  ).toHaveLength(1);
});

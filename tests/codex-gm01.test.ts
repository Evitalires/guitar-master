import { expect, test } from "bun:test";
import { resolve } from "node:path";
import { extract } from "../.agents/codex-gm01";
import { decode, report } from "../.agents/telemetry";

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
        model,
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
      timestamp: ordinal === 7 ? "2026-12-18T18:55:00.000Z" : start,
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

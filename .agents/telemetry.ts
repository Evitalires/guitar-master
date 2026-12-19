import { createHash } from "node:crypto";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { catalog, policies } from "./router";

const file = ".telemetry.local";
const fail = (): never => {
  throw Error("Invalid telemetry metadata");
};
function key(value: unknown, stored = false) {
  if (typeof value !== "string" || !value.trim()) return fail();
  if (stored) return /^[a-f0-9]{64}$/.test(value) ? value : fail();
  return createHash("sha256").update(value).digest("hex");
}
function choice<const T extends readonly string[]>(
  v: unknown,
  options: T,
): T[number] {
  if (typeof v !== "string" || !options.includes(v)) return fail();
  return v;
}
function count(v: unknown) {
  if (v == null) return null;
  return typeof v === "number" && Number.isSafeInteger(v) && v >= 0
    ? v
    : fail();
}
function flag(v: unknown) {
  if (v == null) return null;
  return typeof v === "boolean" ? v : fail();
}
function parse(raw: unknown, stored: boolean) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return fail();
  const r = raw as Record<string, unknown>;
  if (r.version !== 2) return fail();
  const base = {
    version: 2,
    task: key(r.task, stored),
    event: key(r.event, stored),
    host: choice(r.host, ["codex", "opencode", "t3", "antigravity", "manual"]),
  };
  if (r.kind === "outcome")
    return {
      ...base,
      kind: "outcome" as const,
      accepted: flag(r.accepted),
      technical: flag(r.technical),
      compliant: flag(r.compliant),
      assisted: flag(r.assisted),
      verificationAttempts: count(r.verificationAttempts),
      durationMs: count(r.durationMs),
    };
  if (r.kind !== "usage") return fail();
  const output = count(r.output);
  const reasoning = count(r.reasoning);
  if (output !== null && reasoning !== null && reasoning > output)
    return fail();
  const models = Object.values(catalog);
  const model =
    r.model == null
      ? null
      : choice(
          r.model,
          models.map((entry) => entry[1]),
        );
  const provider =
    r.provider == null
      ? null
      : choice(r.provider, ["openai", "opencode", "antigravity", "deepseek"]);
  if (model && provider) {
    const source = models.find((entry) => entry[1] === model)?.[0];
    const expected =
      provider === "openai"
        ? "codex"
        : provider === "deepseek"
          ? "opencode"
          : provider;
    if (source !== expected) return fail();
  }
  const input = count(r.input);
  const cached = count(r.cached);
  if (cached !== null && (input === null || cached > input)) return fail();
  return {
    ...base,
    kind: "usage" as const,
    attempt: key(r.attempt, stored),
    category: choice(r.category, Object.keys(policies.balanced)),
    risk:
      r.risk == null
        ? null
        : choice(r.risk, ["low", "medium", "high", "critical"]),
    role: choice(r.role, ["parent", "worker", "local", "review"]),
    unit: choice(r.unit, ["request", "turn", "task"]),
    model,
    provider,
    effort:
      r.effort == null
        ? null
        : choice(r.effort, ["minimal", "low", "medium", "high", "xhigh"]),
    previous: r.previous == null ? null : key(r.previous, stored),
    prefixStable: flag(r.prefixStable),
    rebuildBytes: count(r.rebuildBytes),
    input,
    cached,
    output,
    reasoning,
    calls: count(r.calls),
    toolBytes: count(r.toolBytes),
    repeatedReads: count(r.repeatedReads),
    compactions: count(r.compactions),
    passed: flag(r.passed),
  };
}
type Event = ReturnType<typeof parse>;
type Usage = Extract<Event, { kind: "usage" }>;

export function decode(text: string, stored = false) {
  return text
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .map((line) => {
      let raw: unknown;
      try {
        raw = JSON.parse(line);
      } catch {
        return fail();
      }
      const event = parse(raw, stored);
      if (Object.keys(raw as object).some((k) => !Object.hasOwn(event, k)))
        return fail();
      return event;
    });
}

function unique(events: Event[]) {
  const seen = new Map<string, Event>();
  for (const event of events) {
    const id = [event.task, event.host, event.event].join("/");
    const prior = seen.get(id);
    if (prior && JSON.stringify(prior) !== JSON.stringify(event))
      throw Error("Conflicting event ID");
    seen.set(id, event);
  }
  return [...seen.values()];
}

function continuity(rows: Usage[]) {
  const byEvent = new Map<string, Usage | null>();
  for (const row of rows)
    byEvent.set(row.event, byEvent.has(row.event) ? null : row);
  return rows.flatMap((row) => {
    if (!row.previous) return [];
    const prev = byEvent.get(row.previous);
    const comparable =
      prev &&
      prev !== row &&
      prev.model &&
      row.model &&
      prev.provider &&
      row.provider;
    const change = !comparable
      ? "unknown"
      : prev.model !== row.model || prev.provider !== row.provider
        ? "switch"
        : "stay";
    return [
      {
        event: row.event,
        change,
        prefixStable: row.prefixStable,
        rebuildBytes: row.rebuildBytes,
        cached: row.cached,
        uncached:
          row.input === null || row.cached === null
            ? null
            : row.input - row.cached,
      },
    ];
  });
}

// Several requests may share one attempt. A missing verdict on an
// intermediate request must not erase the attempt's reported result.
function attemptCounts(rows: Usage[]) {
  if (!rows.length || rows[0]?.unit === "task")
    return { attempts: null, failedAttempts: null };
  const results = new Map<string, boolean | null>();
  for (const { attempt, passed } of rows) {
    const prior = results.get(attempt);
    // Preserve v2's count of distinct attempts with any recorded failure.
    if (prior !== false) results.set(attempt, passed ?? prior ?? null);
  }
  const verdicts = [...results.values()];
  return {
    attempts: results.size,
    failedAttempts: verdicts.includes(null)
      ? null
      : verdicts.filter((v) => v === false).length,
  };
}

function taskReport(events: Event[]) {
  const rows = events.filter((e): e is Usage => e.kind === "usage");
  const outcomes = events.filter((e) => e.kind === "outcome");
  if (outcomes.length > 1) throw Error("Conflicting task outcomes");
  if (
    new Set(rows.map((r) => r.unit)).size > 1 ||
    (rows[0]?.unit === "task" && rows.length > 1)
  )
    throw Error("Overlapping telemetry units");
  const total = (metric: (row: Usage) => number | null, items = rows) => {
    if (!items.length) return null;
    let sum = 0;
    for (const item of items) {
      const value = metric(item);
      if (value === null) return null;
      sum += value;
      if (!Number.isSafeInteger(sum)) return fail();
    }
    return sum;
  };
  const input = total((r) => r.input);
  const cached = total((r) => r.cached);
  const parents = rows.filter((r) => r.role === "parent");
  const outcome = outcomes[0];
  // v2 reports final task outcomes, not proof of a particular execution.
  const checks = [outcome?.accepted, outcome?.technical, outcome?.compliant];
  const quality = checks.includes(false)
    ? "failed"
    : checks.some((value) => value !== true) || outcome?.assisted == null
      ? "unknown"
      : outcome.assisted
        ? "assisted"
        : "unassisted";
  return {
    quality,
    task: events[0]?.task,
    records: rows.length,
    continuity: continuity(rows),
    unit: rows[0]?.unit ?? null,
    ...attemptCounts(rows),
    input,
    cached,
    uncached: input === null || cached === null ? null : input - cached,
    output: total((r) => r.output),
    reasoning: total((r) => r.reasoning),
    calls: total((r) => r.calls),
    toolBytes: total((r) => r.toolBytes),
    repeatedReads: total((r) => r.repeatedReads),
    compactions: total((r) => r.compactions),
    coordinationInput:
      rows[0]?.unit === "task" ? null : total((r) => r.input, parents),
    coordinationOutput:
      rows[0]?.unit === "task" ? null : total((r) => r.output, parents),
    accepted: outcome?.accepted ?? null,
    technical: outcome?.technical ?? null,
    compliant: outcome?.compliant ?? null,
    assisted: outcome?.assisted ?? null,
    verificationAttempts: outcome?.verificationAttempts ?? null,
    durationMs: outcome?.durationMs ?? null,
  };
}

export function report(events: Event[]) {
  const groups = new Map<string, Event[]>();
  for (const e of unique(events)) {
    const group = groups.get(e.task) ?? [];
    group.push(e);
    groups.set(e.task, group);
  }
  const tasks = [...groups.values()].map(taskReport);
  return {
    acceptedTasks: tasks.filter((t) => t.accepted === true).length,
    unassistedQualifiedTasks: tasks.filter((t) => t.quality === "unassisted")
      .length,
    assistedQualifiedTasks: tasks.filter((t) => t.quality === "assisted")
      .length,
    failedQualityTasks: tasks.filter((t) => t.quality === "failed").length,
    unknownQualityTasks: tasks.filter((t) => t.quality === "unknown").length,
    tasks,
  };
}

export function telemetry(args: string[], input: string) {
  const data = existsSync(file) ? readFileSync(file, "utf8") : "";
  const prior = decode(data, true);
  if (args[0] === "--import" && args.length === 1) {
    const batch = decode(input);
    if (!batch.length) return fail();
    const existing = unique(prior);
    const all = unique([...existing, ...batch]);
    report(all);
    const added = all.slice(existing.length);
    if (added.length) {
      const separator = data && !data.endsWith("\n") ? "\n" : "";
      appendFileSync(
        file,
        `${separator}${added.map((e) => JSON.stringify(e)).join("\n")}\n`,
        { mode: 0o600 },
      );
    }
    return { added: added.length };
  }
  if (args[0] !== "--events" || args.length > 2) return fail();
  const task = args[1] === undefined ? null : key(args[1]);
  return report(prior.filter((e) => task === null || task === e.task));
}

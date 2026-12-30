import { createHash } from "node:crypto";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { parseArgs } from "node:util";

import { type Model, type Work, catalog, isWork, modelKey } from "./catalog.ts";
import { localPreferences, policies, preferences } from "./policy.ts";

export { catalog, modelKey, type Model, type Work } from "./catalog.ts";
export { localPreferences, policies, preferences } from "./policy.ts";

export interface Request {
  work: Work;
  parent: Model;
  available: Model[];
  unavailable?: Model[];
  resets?: Partial<Record<Model, number>>;
  pin?: Model;
  small?: boolean;
  local?: boolean;
  openai?: boolean;
  failures?: number;
  critical?: boolean;
}
export function select(req: Request, config = preferences({})) {
  const high = req.critical || req.work === "architecture";
  const review = high
    ? req.critical
      ? "independent + human approval where required"
      : "independent"
    : "checks";
  const skipped: string[] = [];
  if ((req.failures ?? 0) >= 2)
    return { mode: "stop", skipped: ["circuit breaker"], review };
  const simple = req.small && !high && config.preferLocalForSimpleTasks;
  const chain = req.pin
    ? [req.pin]
    : req.local
      ? [req.parent]
      : policies[config.strategy][high ? "architecture" : req.work];
  const candidates =
    simple && !req.pin ? new Set([req.parent, ...chain]) : chain;
  for (const model of candidates) {
    const [provider, id] = catalog[model];
    const reset = req.resets?.[model];
    const reason =
      req.local && model !== req.parent
        ? "local only"
        : req.openai && provider !== "codex"
          ? "OpenAI only"
          : config.disabledProviders.includes(provider)
            ? "disabled"
            : reset !== undefined
              ? `quota until ${new Date(reset).toISOString()}`
              : req.unavailable?.includes(model)
                ? "session outage"
                : model !== req.parent && !req.available.includes(model)
                  ? "not eligible"
                  : null;
    if (reason) {
      skipped.push(`${model}: ${reason}`);
      continue;
    }
    return {
      mode: model === req.parent ? "local" : "delegate",
      model,
      id,
      provider,
      review,
      skipped,
    };
  }
  return { mode: "blocked", review, skipped };
}

const journal = ".routes.local";
export function availableModels(raw: string) {
  return raw === "none"
    ? []
    : raw
        .trim()
        .split(/[,\s]+/)
        .map(modelKey);
}
export function parseReset(value: string, now: number) {
  const time = Date.parse(value);
  if (
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(value) ||
    !Number.isFinite(time) ||
    time <= now ||
    new Date(time).toISOString() !== value.replace("Z", ".000Z")
  )
    throw Error("Expected a future UTC reset: YYYY-MM-DDTHH:mm:ssZ");
  return time;
}

export function cooldowns(
  raw: string,
  session: string | undefined,
  now: number,
) {
  const sessions = new Map<Model, number>();
  const deadlines = new Map<Model, { time: number; resetAt: number }>();
  const resets: Partial<Record<Model, number>> = {};
  for (const line of raw.split("\n").filter(Boolean)) {
    const event = JSON.parse(line);
    if (!event.failed || !Number.isSafeInteger(event.time) || event.time > now)
      continue;
    const model = modelKey(event.failed);
    // A known reset applies to this model across the workspace, even in new threads.
    if (Number.isSafeInteger(event.resetAt) && event.resetAt > event.time) {
      const previous = deadlines.get(model);
      if (!previous || event.time >= previous.time)
        deadlines.set(model, { time: event.time, resetAt: event.resetAt });
    } else if (
      session &&
      event.session === session &&
      now - event.time < 3_600_000
    ) {
      sessions.set(model, Math.max(event.time, sessions.get(model) ?? 0));
    }
  }
  for (const [model, { resetAt }] of deadlines) {
    if (resetAt > now) resets[model] = resetAt;
    if ((sessions.get(model) ?? 0) < resetAt) sessions.delete(model);
  }
  return { unavailable: [...sessions.keys()], resets };
}
if (import.meta.main) {
  const { positionals, values: v } = parseArgs({
    allowPositionals: true,
    options: {
      catalog: { type: "boolean" },
      parent: { type: "string" },
      available: { type: "string" },
      session: { type: "string" },
      failed: { type: "string" },
      "reset-at": { type: "string" },
      pin: { type: "string" },
      small: { type: "boolean" },
      local: { type: "boolean" },
      openai: { type: "boolean" },
      critical: { type: "boolean" },
      failures: { type: "string" },
      record: { type: "boolean" },
    },
  });
  if (v.catalog) {
    console.log(catalog);
    process.exit(0);
  }
  const work = positionals[0];
  if (
    !work ||
    !isWork(work) ||
    positionals.length !== 1 ||
    !v.parent ||
    v.available === undefined ||
    !/^[012]$/.test(v.failures ?? "0")
  )
    throw Error(
      "Usage: bun run route <mechanical|implementation|visual|architecture> --parent <model> --available <csv|none>",
    );
  if ((v.record || v.failed) && !v.session)
    throw Error("Session required for recording or outages");
  const session = v.session
    ? createHash("sha256").update(v.session).digest("hex").slice(0, 16)
    : undefined;
  const time = Date.now();
  const failed = v.failed === undefined ? undefined : modelKey(v.failed);
  const resetAt =
    v["reset-at"] === undefined ? undefined : parseReset(v["reset-at"], time);
  if (resetAt !== undefined && !failed)
    throw Error("--reset-at requires --failed MODEL");
  const raw = existsSync(journal) ? readFileSync(journal, "utf8") : "";
  const event = { session, time, failed, resetAt };
  const active = cooldowns(
    failed ? [raw, JSON.stringify(event)].join("\n") : raw,
    session,
    time,
  );
  const parent = modelKey(v.parent);
  const config = localPreferences();
  const result = select(
    {
      work,
      parent,
      available: availableModels(v.available),
      ...active,
      pin: v.pin === undefined ? undefined : modelKey(v.pin),
      local: v.local,
      openai: v.openai,
      small: v.small,
      critical: v.critical,
      failures: Number(v.failures ?? 0),
    },
    config,
  );
  if (v.record)
    appendFileSync(
      journal,
      `${JSON.stringify({
        ...event,
        work,
        parent,
        strategy: config.strategy,
        ...result,
      })}\n`,
    );
  console.log(JSON.stringify(result));
  if (!result.model) process.exitCode = 2;
}

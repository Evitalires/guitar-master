import { type Model, type Provider, type Work, catalog } from "./catalog.ts";

export type Effort = "low" | "medium" | "high";
type Target = { model: Model; provider: Provider; effort: Effort };

export interface Scenario {
  work: Work;
  bounded: boolean;
  critical: boolean;
  finalReview: boolean;
  failures: number;
  pin?: Partial<Target>;
  current?: Target;
  localOnly?: boolean;
  // Explicitly supplied host evidence. No catalog or account discovery.
  options: readonly {
    model: Model;
    allowed: boolean;
    available: boolean | null;
    quota: boolean | null;
    efforts: readonly Effort[];
  }[];
}

type Recommendation = {
  dispatch: false;
  requiredEffort: Effort;
  reviewRequired: boolean;
  reasons: string[];
} & (
  | { status: "stop" | "blocked" }
  | {
      status: "advisory";
      target: Target;
      id: string;
      continuity: "same" | "change" | "unknown";
    }
);

const levels: readonly Effort[] = ["low", "medium", "high"];

// Offline simulation only. Host approval and actual execution are separate.
export function simulateRecommendation(s: Scenario): Recommendation {
  const reviewRequired =
    s.critical || s.work === "architecture" || s.finalReview;
  const requiredEffort: Effort =
    s.finalReview || s.critical
      ? "high"
      : s.work === "architecture" || !s.bounded
        ? "medium"
        : "low";
  const reasons: string[] = [];
  const base = {
    dispatch: false as const,
    requiredEffort,
    reviewRequired,
    reasons,
  };
  const block = (reason: string): Recommendation => ({
    ...base,
    status: "blocked",
    reasons: [...reasons, reason],
  });
  if (!Number.isSafeInteger(s.failures) || s.failures < 0)
    return block("invalid failure count");
  if (s.failures >= 2)
    return { ...base, status: "stop", reasons: ["circuit breaker"] };
  if (s.finalReview && s.localOnly) return block("independent review required");
  const local = s.localOnly ? s.current : undefined;
  const effort = s.pin?.effort ?? local?.effort ?? requiredEffort;
  if (levels.indexOf(effort) < levels.indexOf(requiredEffort))
    return block("effort below minimum");
  if (s.localOnly && !s.current) return block("unknown local identity");
  const model = s.pin?.model ?? local?.model ?? "astra";
  if (!Object.hasOwn(catalog, model)) return block("unknown model");
  const [provider, id] = catalog[model];
  if (s.pin?.provider !== undefined && s.pin.provider !== provider)
    return block("provider conflict");
  const matches = s.options.filter((o) => o.model === model);
  const option = matches[0];
  if (!option || matches.length !== 1)
    return block("missing or ambiguous host evidence");
  if (!option.allowed) return block("excluded by policy");
  if (option.available !== true) return block("availability unconfirmed");
  if (option.quota !== true) return block("quota unconfirmed");
  if (!option.efforts.includes(effort)) return block("unsupported effort");
  const continuity = !s.current
    ? "unknown"
    : s.current.model === model &&
        s.current.provider === provider &&
        s.current.effort === effort
      ? "same"
      : "change";
  if (s.localOnly && continuity !== "same") return block("local constraint");
  reasons.push(
    s.finalReview
      ? "final review"
      : s.critical
        ? "critical risk"
        : s.work === "architecture"
          ? "architecture"
          : s.bounded
            ? "bounded task"
            : "complex task",
  );
  return {
    ...base,
    status: "advisory",
    target: { model, provider, effort },
    id,
    continuity,
  };
}

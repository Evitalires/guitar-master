// In-memory evidence only. No routing, host calls, persistence or authorization.
type Signal = boolean | null;
type Attempt = Readonly<{ task: string; attempt: string; revision: string }>;
type Target = Readonly<{
  host: string;
  provider: string;
  model: string;
  effort: string;
}>;

export type ExecutionRequest = Attempt & {
  readonly requested: Target;
  readonly requiresShell: boolean;
};

export type ExecutionEvidence = Attempt & {
  readonly observed: { [K in keyof Target]: string | null };
  readonly providerAvailable: Signal;
  readonly shellAvailable: Signal;
  readonly turnCompleted: Signal;
  readonly executionSucceeded: Signal;
};

export type OutcomeEvidence = Attempt & {
  readonly delivered: Signal;
  readonly technical: Signal;
  readonly compliant: Signal;
  readonly accepted: Signal;
  readonly assisted: Signal;
};

export type Assessment = {
  status: "failed" | "unknown" | "assisted" | "independent";
  failed: string[];
  missing: string[];
};

export function assessAttempt(
  request: ExecutionRequest,
  execution: ExecutionEvidence,
  outcome: OutcomeEvidence,
): Assessment {
  const failed: string[] = [];
  const missing: string[] = [];
  for (const key of ["task", "attempt", "revision"] as const) {
    if (
      !request[key]?.trim() ||
      [execution, outcome].some((row) => row[key] !== request[key])
    )
      failed.push(key);
  }
  for (const key of ["host", "provider", "model", "effort"] as const) {
    const actual = execution.observed[key];
    if (!request.requested[key]?.trim() || !actual?.trim()) missing.push(key);
    else if (request.requested[key] !== actual) failed.push(key);
  }
  function requireEvidence(key: string, value: Signal) {
    if (value === false) failed.push(key);
    else if (value !== true) missing.push(key);
  }
  requireEvidence("providerAvailable", execution.providerAvailable);
  if (request.requiresShell !== false)
    requireEvidence("shellAvailable", execution.shellAvailable);
  requireEvidence("turnCompleted", execution.turnCompleted);
  requireEvidence("executionSucceeded", execution.executionSucceeded);
  for (const key of [
    "delivered",
    "technical",
    "compliant",
    "accepted",
  ] as const)
    requireEvidence(key, outcome[key]);
  if (typeof outcome.assisted !== "boolean") missing.push("assisted");
  if (failed.length) return { status: "failed", failed, missing };
  if (missing.length) return { status: "unknown", failed, missing };
  return {
    status: outcome.assisted ? "assisted" : "independent",
    failed,
    missing,
  };
}

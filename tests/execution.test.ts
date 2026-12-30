import { assessAttempt } from "../.agents/execution.ts";
import { expect, test } from "./harness-runtime.ts";

const ref = { task: "fixture", attempt: "one", revision: "base" };
const target = {
  host: "runner",
  provider: "vendor",
  model: "test",
  effort: "low",
};
const request = { ...ref, requested: target, requiresShell: true };
const execution = {
  ...ref,
  observed: target,
  providerAvailable: true,
  shellAvailable: true,
  turnCompleted: true,
  executionSucceeded: true,
};
const outcome = {
  ...ref,
  delivered: true,
  technical: true,
  compliant: true,
  accepted: true,
  assisted: false,
};

test("only complete unassisted evidence qualifies as independent", () => {
  expect(assessAttempt(request, execution, outcome).status).toBe("independent");
  for (const [assisted, status] of [
    [true, "assisted"],
    [null, "unknown"],
  ] as const)
    expect(
      assessAttempt(request, execution, { ...outcome, assisted }).status,
    ).toBe(status);
});

test("rejects evidence from another task, attempt or base", () => {
  for (const key of ["task", "attempt", "revision"]) {
    expect(
      assessAttempt(request, { ...execution, [key]: "other" }, outcome).failed,
    ).toEqual([key]);
    expect(
      assessAttempt(request, execution, { ...outcome, [key]: "other" }).failed,
    ).toEqual([key]);
  }
});

test("unknown identity stays unknown and substitution fails", () => {
  for (const key of ["host", "provider", "model", "effort"]) {
    const assess = (value: string | null) =>
      assessAttempt(
        request,
        { ...execution, observed: { ...target, [key]: value } },
        outcome,
      );
    expect(assess(null).status).toBe("unknown");
    expect(assess("other").status).toBe("failed");
  }
});

test("a closed turn cannot hide execution failure or missing files", () => {
  expect(
    assessAttempt(
      request,
      { ...execution, executionSucceeded: false },
      { ...outcome, delivered: false, technical: null },
    ),
  ).toEqual({
    status: "failed",
    failed: ["executionSucceeded", "delivered"],
    missing: ["technical"],
  });
  for (const key of [
    "providerAvailable",
    "shellAvailable",
    "turnCompleted",
    "executionSucceeded",
  ]) {
    expect(
      assessAttempt(request, { ...execution, [key]: null }, outcome).status,
    ).toBe("unknown");
    expect(
      assessAttempt(request, { ...execution, [key]: false }, outcome).status,
    ).toBe("failed");
  }
});

test("shell evidence can be omitted only for work explicitly scoped without it", () => {
  expect(
    assessAttempt(
      { ...request, requiresShell: false },
      { ...execution, shellAvailable: null },
      outcome,
    ).status,
  ).toBe("independent");
});

test("acceptance cannot override failed or missing quality checks", () => {
  for (const key of ["technical", "compliant", "accepted", "delivered"]) {
    expect(
      assessAttempt(request, execution, {
        ...outcome,
        [key]: false,
        assisted: true,
      }).status,
    ).toBe("failed");
    expect(
      assessAttempt(request, execution, { ...outcome, [key]: null }).status,
    ).toBe("unknown");
  }
});

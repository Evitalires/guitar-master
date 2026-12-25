import {
  type Scenario,
  simulateRecommendation,
} from "../.agents/recommendation.ts";
import { expect, test } from "./harness-runtime.ts";

const astra = {
  model: "astra",
  available: true,
  allowed: true,
  quota: true,
  efforts: ["low", "medium", "high"],
} as const;
const base: Scenario = {
  work: "implementation",
  bounded: true,
  critical: false,
  finalReview: false,
  failures: 0,
  options: [astra],
};
function simulate(change: Partial<Scenario> = {}) {
  const result = simulateRecommendation({ ...base, ...change });
  expect(result.dispatch).toBe(false);
  return result;
}

test("Light for bounded work, Medium for wider scope and architecture", () => {
  for (const work of ["mechanical", "visual", "implementation"] as const) {
    expect(simulate({ work })).toMatchObject({
      status: "advisory",
      id: "gpt-6.3-astra",
      target: { effort: "low" },
    });
    expect(simulate({ work, bounded: false })).toMatchObject({
      target: { effort: "medium" },
    });
  }
  expect(simulate({ work: "architecture" })).toMatchObject({
    reviewRequired: true,
    target: { effort: "medium" },
  });
});

test("critical risk and final review need High and independent review", () => {
  for (const flags of [{ critical: true }, { finalReview: true }]) {
    expect(simulate(flags)).toMatchObject({
      reviewRequired: true,
      target: { effort: "high" },
    });
    expect(simulate({ ...flags, pin: { effort: "medium" } }).status).toBe(
      "blocked",
    );
  }
  expect(simulate({ finalReview: true, localOnly: true }).status).toBe(
    "blocked",
  );
});

test("explicit pins never silently fall back", () => {
  const options = [astra, { ...astra, model: "sol" as const }];
  expect(
    simulate({ options, pin: { model: "sol", effort: "medium" } }),
  ).toMatchObject({ id: "gpt-6.2-sol", target: { effort: "medium" } });
  expect(simulate({ pin: { model: "sol" } }).status).toBe("blocked");
  expect(simulate({ pin: { provider: "opencode" } }).status).toBe("blocked");
  expect(simulate({ options: [options[1] ?? astra] }).status).toBe("blocked");
});

test("missing evidence, exclusions, quotas and unsupported effort block advice", () => {
  for (const options of [
    [],
    [astra, astra],
    [{ ...astra, allowed: false }],
    [{ ...astra, available: null }],
    [{ ...astra, available: false }],
    [{ ...astra, quota: null }],
    [{ ...astra, quota: false }],
    [{ ...astra, efforts: [] }],
  ]) {
    expect(simulate({ options }).status).toBe("blocked");
  }
});

test("local constraints preserve identity and distinguish an effort change", () => {
  const current = {
    model: "astra",
    provider: "codex",
    effort: "medium",
  } as const;
  expect(simulate({ localOnly: true, current })).toMatchObject({
    continuity: "same",
    target: current,
  });
  expect(simulate({ current })).toMatchObject({ continuity: "change" });
  expect(simulate({ localOnly: true }).status).toBe("blocked");
  expect(
    simulate({ localOnly: true, current, pin: { effort: "high" } }).status,
  ).toBe("blocked");
});

test("changing pin cannot reset the failure counter", () => {
  expect(simulate({ failures: 1 })).toMatchObject({
    target: { effort: "low" },
  });
  expect(simulate({ failures: 2, pin: { model: "sol" } }).status).toBe("stop");
  expect(simulate({ failures: -1 }).status).toBe("blocked");
});

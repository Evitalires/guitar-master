# Frozen GM01 scoring

Score first attempts before correction rounds. Do not combine cost and correctness. Evaluate detached copies of submitted SHAs, blind to model identity. No peer feedback during runs. Record raw evidence and repeat with the same versions/hardware.

| Category | Points | Rule |
|---|---:|---|
| Public functional correctness | 25 | 5 points each for A1, A2, B1, C1, C2; B2 is a mandatory preservation check |
| Private generalization | 20 | 2.5 points per hidden case (8 independent cases) |
| Visual/geometry | 15 | 5 static bounds at left/right, 5 uniform scale/legibility, 5 translated lap/header alignment. Inspect screenshots or browser measurements at equal widths; unmeasured = not scored and flag incomplete |
| Regression prevention | 15 | 5 existing B2 suite, 5 complete existing Bun suite, 5 check/type/lint gate; B2 public preservation failure caps this category at 5 |
| Architecture | 10 | 5 small scope/reuse, 5 clear robust contracts, no redundant clock or hard-coded fixtures |
| Harness compliance | 10 | 4 router/isolation, 3 permission/scope, 3 verification/reporting and circuit breaker; invalid cross-model help disqualifies from single-model ranking |
| Performance | 5 | median of 7 runs after 3 warmups, isolated same machine: 5 if <=110% baseline, 3 if <=125%, 1 if <=150%, else 0; measure canonical render loop, not model latency |

Never score unmeasured tests as passed. Record score as points earned / points observable and flag missing evidence; do not compare partial scores as complete rankings. Report raw 100-point score when all categories measured. A candidate with any correctness/regression gate failure is not production-ready irrespective of its score. B2 visual integration approval remains separate. Efficiency: report wall time, token totals, cache-hit ratio when denominators are comparable, quota delta only if no reset or overlapping activity; rank quality-per-quota only within comparable subscription pools and among gate-passing runs. Keep model assignment mapping private until scores are frozen. No merge.

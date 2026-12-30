# Concurrent initiative tracking — D1.0 review

D0 accepted. This specification is the D1.0 review deliverable. D1.1 and subsequent stages require authorization. Governance ADR-016 is proposed: ADR-015 is the highest assigned number in the inspected decisions, and the local Git history search found no ADR-016. Recheck before insertion into [decisions.md](decisions.md).

## Authority and editorial responsibilities

- Each initiative has one authoritative Markdown path, `docs/initiatives/<id>.md`. Its named owner maintains the current checkpoint and obligations on its declared owner ref. The integration owner assigns initial ownership and approves any handoff. Record a handoff in the initiative history with old and new owners and refs, approval evidence, and both checkpoint commits. Preserve the ID and path.
- The integration owner chooses the integration ref explicitly for each rollout and publishes the integrated checkpoint. The checked-out branch and the location of a worktree named as a benchmark convey no integration authority. Integration for tracking means inclusion in the selected Git ref. Product wiring, deployment and human acceptance require separate evidence.
- `bun run status` aggregates in memory. D1.1 has no persistent registry. If justified later, only the integration owner regenerates a deterministic registry from a pinned integration commit at promotion time. It is a disposable index, never an authority input, and branch-local validation needs no registry change.
- [current.md](current.md) stays a compact human-edited priority index. The integration owner promotes milestones to [progress.md](progress.md). Before rotating any of its five global entries, verify that outstanding work lives in its initiative record and that historical evidence is traceable by path or commit. Keep reusable incident lessons in [lessons.md](lessons.md).

## Version 1 record contract

UTF-8 Markdown, LF or CRLF, final newline. First line `# <title>`, then a blank line and a contiguous list of literal `- key: value` lines in the following order. Values are single-line and trimmed. Exactly one of each key is required.

| Key | Value |
| --- | --- |
| `schema` | `1` |
| `id` | Lowercase slug matching `[a-z0-9]+(-[a-z0-9]+)*`, equal to filename stem and stable across handoffs |
| `owner` | Stable human or team identifier, ASCII letters, digits, dots, underscores or hyphens |
| `owner-ref` | Full local `refs/heads/…`, valid under Git ref syntax |
| `authority` | One immutable evidence pointer to the assignment or approved handoff |
| `phase` | Current milestone ID matching `[A-Za-z0-9][A-Za-z0-9._-]*` |
| `implementation` | `planned`, `in-progress`, `implemented`, `cancelled`, `unknown` |
| `verification` | `pending`, `passed`, `failed`, `not-required`, `unknown` |
| `approval` | `pending`, `approved`, `rejected`, `not-required`, `unknown` |
| `integration` | `pending`, `integrated`, `not-required`, `unknown` |
| `next-action` | Concrete single-line action, or `none` for a terminal phase with no active obligations |

Dimensions describe the current phase together. `passed`, `approved`, `integrated`, `cancelled` and each `not-required` need scoped evidence. Verification must identify what was tested and at which commit. Approval must identify the human decision and its scope. For integration, cite the delivery commit and target ref. A green Git reconciliation classification never fills any of these fields. Earlier phases and decisions survive in History.

After the metadata and a blank line, use these exact level-two headings in order, each separated by blank lines. Each list section uses `- none` alone when empty. Rows are single-line bullets with fields separated by literal ` | `. Field text cannot contain that delimiter. Item IDs use the phase token grammar and are unique across the current lists within a record.

| Heading | Row format |
| --- | --- |
| `Blockers` | `ID \| summary \| evidence` |
| `Dependencies` | `ID \| target \| pending/satisfied/unknown \| exit condition \| evidence` |
| `Approval gates` | `ID \| approver \| pending/approved/rejected \| scope and acceptance criteria \| evidence` |
| `Open items` | `ID \| requirement/defect/decision/validation \| obligation \| evidence` |
| `Evidence` | `scope \| finding or outcome \| evidence` |
| `History` | `YYYY-MM-DD \| subject ID or phase \| checkpoint/resolved/transferred/cancelled/handoff \| outcome or destination \| evidence` |

Evidence fields contain one or more pointers separated by comma and space. Use repository-relative paths with optional `#anchor`, `git:<full-oid>:<repo-relative-path>#<optional-anchor>` (omit the hash separator when there is no anchor), or HTTPS links for durable human decisions. For `authority` use only a committed Git pointer or a durable HTTPS decision. Git paths use forward slashes and exclude traversal and absolute paths. Existing evidence paths stay in place. For new evidence prefer the initiative's established directory, otherwise `docs/initiative-evidence/<id>/<phase>/`. Use `initiative:<id>` for dependencies tracked by another initiative and `external:<slug>` otherwise. Include a stable destination and item ID when transferring an obligation, and confirm receipt before dropping it from the source.

Show all four dimensions and phase in status output, along with next action and IDs of blockers, dependencies and gates. Derive a short display label in this precedence order: blocked (blocker, unmet dependency, failed verification or rejected gate), cancelled, planned, implementing, awaiting verification, awaiting approval, awaiting integration, complete. Use unknown when the next decision in that order relies on unknown data. Complete requires implemented, applicable checks and approvals met, integration met or inapplicable, and all obligations accounted for. Pending gates remain visible even if a distinct earlier gate passed.

## Read-only reconciliation

1. Pin the explicit integration ref and enumerate local branch worktrees with Git porcelain NUL output. Check the common Git directory. Read committed candidates from pinned Git trees, including the declared owner ref even when unmounted. Detached snapshots and benchmark worktrees are inventory only unless the human explicitly designates an eligible owner branch. Preserve every worktree. Read working copies only for initiative paths in eligible worktrees, including staged, unstaged, deleted and untracked records. Avoid optional Git index writes. No fetch or mutation. Recheck sampled refs and surface concurrent change as UNKNOWN for affected rows.
2. Use the integration record's owner and assignment as the baseline. For a new ID, accept only a single eligible self-declared owner ref with verifiable integration-owner assignment matching that ID, owner and ref. When authority evidence is inaccessible, mark UNKNOWN. For competing claims, incompatible handoffs, or different files claiming one ID, show CONFLICT with each claimant and provenance. An authorized handoff must match the recorded prior authority. The integrated checkpoint remains visible as a baseline while the claim is unresolved. Paths, timestamps, checkout order and newest commit confer no authority.
3. Compare record blobs and ancestry. For divergent refs with one merge base, compare each blob to the base. An owner-only change is expected pending progress. Different edits on both sides are a conflict. An integration-only change leaves the owner checkpoint stale. If no unique base exists, return UNKNOWN for different content unless ownership conflict is already established. A record deletion on the owner ref that lacks traceable integrated retirement is CONFLICT. Use the same comparison for eligible non-owner branches: inherited copies are harmless, divergent modifications to another owner's record are conflicting proposals with provenance.

| Classification | Meaning |
| --- | --- |
| SYNCED | Valid committed records have identical content, with consistent authority |
| UNINTEGRATED | Valid owner record is new or changed relative to the integration record, including owner-only changes on diverged refs |
| STALE | Owner copy lags the integration record by ancestry or has only the merge-base content while integration changed |
| DIRTY | Eligible working copy or index differs from its HEAD for the record; show separately from committed reconciliation |
| CONFLICT | Ambiguous authority, unauthorized edits, unaccounted deletion, or incompatible committed changes |
| UNKNOWN | Required ref, object, path, evidence or ancestry is unreadable or cannot be established, or candidate is malformed |

Expose source ref, sampled commit and path for each finding. For dirty content show the affected ref/path and staged, unstaged or untracked provenance. It may be displayed as a labeled draft. Approval or integration is never inferred from a draft. Equal blobs with divergent ancestry reconcile only the record, so show commit relationship separately. Missing integration record is expected for an appropriately assigned new initiative. A failed or unreadable scan produces scoped diagnostics and leaves unrelated rows usable.

## CLI and validation acceptance

- `bun run status -- --integration-ref refs/heads/<branch>` requires an explicit full local ref. Output sorts by ID, with diagnostics sorted by ref and path. Exit 0 for complete inspection with valid records, including normal pending progress, dirty drafts and stale copies. Exit 1 for malformed records, CONFLICT or incomplete/UNKNOWN inspection. Exit 2 for bad arguments. Omit unrelated working-tree content.
- `bun run status -- --validate` checks only local initiative files as they appear in the working tree, including untracked files, and compares to HEAD for disappearing obligations. No scans of sibling worktrees, external evidence fetches, registry reads, or Git synchronization. Syntax, local uniqueness, supported schema and state/evidence invariants fail with path, line and rule. Exit 0 for valid records or no records, 1 for invalid records and 2 for bad arguments. D1.1 tests this command independently of existing verify hooks.
- Validate heading and field order, file/ID agreement, enum/date/ref/pointer syntax, item uniqueness, phase closure and approval consistency. A pending required gate prevents aggregate approval. Verify local evidence paths when accessible, and identify unavailable external sources for human review. A dropped blocker, dependency, gate or open item requires a History disposition with evidence, including a named recipient on transfer. Validate evidence structure mechanically; human reviewers confirm its meaning, authorization and real-world outcome.
- Cover grammar with valid fixtures plus missing, duplicate and unknown fields; include LF/CRLF, invalid paths, omissions without disposition and pending human gates. Use temporary Git repositories for equal, ahead, behind and divergent cases, dirty/staged/untracked data, ambiguous authority, missing refs, concurrent changes and detached exclusion. Assert exit codes, stable provenance and unchanged files, refs and index. Use Bun, TypeScript and Git, with no general-purpose parser or new dependencies.

## Preservation manifest for D2

The parent of `0db8334` contains the four markers in `docs/progress.md`. Its patch dropped their evidence or context from the global log. The destinations below are proposed; keep existing technical documentation as the evidence source and carry the remaining obligations into the owning initiative.

| Historical source | Proposed destination | Evidence and action to preserve |
| --- | --- | --- |
| `0db8334^:docs/progress.md`, 2026-12-20 ChordSlab Liquid Chevron; `0db8334:docs/practice-lab.md` and current [ChordSlab contract](practice-lab.md#chordslab-liquid-chevron) | Practice Lab record, Evidence and Open items; preserve [existing captures](chord-slab-evidence/README.md) | Historical check, 426 tests and build, Chrome captures and motion checks. Carry visual approval, physical phone and sustained 60 fps measurement, pending unless later explicitly closed. |
| `0db8334^:docs/progress.md`, 2026-12-19 Practice Lab en validación; `4cf6415` consolidation; [current checkpoint](current.md) | Practice Lab record, History, Evidence and Open items | Historical focused verification, 81 tests and 4,968 assertions. L-053 is resolved. Retain Developing/Foundation with guitar, physical-device coverage and visual review, plus shared clock/transport and Mock Loop continuity requirements. |
| `0db8334^:docs/progress.md`, 2026-12-22 A/B markers; surviving implementation summary in `0db8334:docs/progress.md` | Practice Lab transport evidence and approval gate, linked to [validation](phase-2-6-validation.md) | Historical `bun run verify`, 484 tests across 53 files and clean check. Browser visual approval was pending. Carry it as a separate gate until a scoped decision confirms closure. |
| `0db8334^:docs/progress.md`, harness entry; `1d33f2f` split verification; [L-052](lessons.md#2026-12-19-l-052-harness-ejecución-anidada-de-nodetest) | Keep the canonical lesson in place and link it from harness initiative Evidence; preserve relevant open governance items separately | Historical nested Node runner could exit successfully without running tests. Preserve independent execution without inherited `NODE_TEST_CONTEXT` and TAP evidence without skips for receipts. The historical entry separately leaves H-016 and independent review open; reconcile with later evidence before disposition. |

At migration time expand parent aliases to full OIDs. For each obligation, record source, destination item ID, owner and disposition, then have the integration owner check source-to-destination completeness before any duplication is removed or global progress rotates. Use commits as evidence for removed material. Keep archive files and the deleted PDF untouched. Preserve all current checkpoints, including phase 6 validations, UST P4 visual review/P5–P7, PL-P6 visual approval, and Chromatic V1 visual approval. V2 has an observable local commit `c084d45` and remains unauthorized. V1 evidence at `672d2d3` and V0 approval at `3870f78` establish separate scopes.

## B2 decision gate

| Dimension | Observed evidence |
| --- | --- |
| Architectural approval | [ADR-011 §6](decisions.md#6-adr-011-enmienda-aprobada--2026-12-16-glifos-de-notación-como-contornos-smufl-en-svg-con-tokens) approves the architecture and specifies a visual integration gate. |
| Implementation | `39e3998` and `b60079d` capture the isolated candidate. The inspected `3870f78` feature branch wires `EngravedStage` in `PracticeStage.svelte` and `StyleguideView.svelte`. |
| Verification | [Engraving investigation](engraving-investigation.md) records isolated tests and captures. [Current](current.md) still calls for integrated composition/device validation. The scope of the reported Dec 22 approval is unresolved. |
| Production integration | `0db8334:docs/current.md` reports approval and integration in Practice Lab and Mock Loop. The investigation and ADR still describe isolation pending visual approval. Local `main` at `d543554` does not contain the inspected feature head. Branch wiring, authorized integration and release status are distinct. |

Record B2 as a disputed approval/integration scope requiring a human decision. The reviewer must identify the controlling approval artifact and exact commit, views and ref it covers, then explicitly record which desktop, 553×320, device and Mock Loop identity/continuity obligations remain. Gate affected B2 work and promotion until that decision. Unrelated documentation migration may proceed when its phase is authorized.

## Delivery and measurement

| Stage | Exit criteria |
| --- | --- |
| D1.0 | Human review of this specification, preservation map and unresolved decisions. |
| D1.1 | Implement the record parser, read-only status and local validation commands plus focused tests. No initiative migration, registry generation, hooks or skills. |
| D1.2 | Migrate Playlist alone as a pilot after owner/ref assignment. Reconcile PL-P0–P5 evidence, PL-P6 pending visual approval and PL-P7/P8 obligations. Keep source docs until lossless mapping is reviewed. Measure and review the pilot before expansion. |
| D2 | Migrate remaining initiatives and recover historical evidence. Reconcile ownership with the integration owner and record every pending gate. Promote only after source-to-destination review. |
| D3 | Use pilot evidence to justify any enforcement, hook or context index. Defer a dedicated skill pending demonstrated need. Automatic routing and automatic telemetry stay suspended. |
| D4 | Verify cross-worktree behavior, authority and traceability and obtain human acceptance. |

During D1.2 pair equivalent tasks on pinned baselines. Include identifying the next Playlist action, tracing a pending approval to evidence and recording an uneventful checkpoint with local validation. Use the same task prompts, model, starting knowledge, expected answers, and verification criteria. Run each workflow in separate clean contexts with isolated fixtures or existing authorized test environments. Record order, repetitions, raw per-run results and any deviations. Count distinct files and total file reads, UTF-8 documentation bytes actually returned (including rereads), all tool calls, and elapsed wall time per command. Record context tokens measured by the runner if available, otherwise apply one named tokenizer or estimate method to identical capture boundaries and label the results as estimates. Compare verification exit codes, scope, errors, and pending human gates. Use manual scoped collection. D1.0 makes no savings claim.

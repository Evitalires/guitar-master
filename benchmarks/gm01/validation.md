# Preparation validation — 2026-12-18

Technical parent d543554809c68fe08baa14b19dc908e8907716e4. B2 source unchanged. Existing AGENTS.md suspends routing; no participants assigned.

All 24 mirrored source and existing-test files were verified by Git blob SHA against the frozen tree.

Executable verification in an isolated source mirror with Node 24.24.0 TypeScript transformation and extension-resolution hook:
- Baseline existing B2 suite: 26/26 passed via limited bun:test compatibility adapter (not Bun).
- Public standalone assertions: expected 1/6 passed, five fail on three targeted defects.
- Private evaluator: expected 2/8 passed.
- A disposable reference-only scratch implementation (not in any commit or participant checkout) demonstrates solvability: 6/6 public, 8/8 private, 26/26 B2 compatibility regressions.

Bun and PowerShell are absent in preparation environment; native type/lint/Svelte/full-suite and setup script execution are NOT verified here. The 320-test baseline result in the repository is historical. Required native baseline preflight via setup.ps1 on the user's machine before any model starts. No production implementation, visual approval, physical-device verification, or browser performance claim.

## Native preflight and documentation-only correction

Windows (Bun 1.4.5): 26/26 existing B2 tests passed, 7506 assertions. The full gate stopped in validateState because the preparation added a sixth dated progress entry. The oldest entry (2026-12-14, Phase 4 Player Lab) is preserved in the history archive with its link adjusted for the new location. The setup script now accepts descendants of the original preparation commit while retaining the technical parent and identical-branch checks. The native full gate and public fingerprint must be rerun before participant execution.

# B2 review exports (2026-12-17)

Three archives prepared for external review. B2 remains isolated in `src/engraving/` and is not integrated into production.

| Archive | Contents |
| --- | --- |
| `B2-evidence.zip` | Complete `engraving-evidence/` directory plus curated `engraving-b2-review/` package and B2 clock playback GIF/WebP recording. |
| `B2-documentation.zip` | Updated documentation, ADRs, tickets, capability matrix, validation reports, current/progress state, and `measurements.json`. |
| `B2-source.zip` | Isolated B2 source, shared temporal dependencies, production UI files, tests, evaluation harness, `package.json`, and Git evidence. |

## Sizes and SHA-256

| Archive | Files | Size | SHA-256 |
| --- | ---: | ---: | --- |
| `B2-evidence.zip` | 108 | 6.99 MB | `a7f0f01dd996f345613934dacaed18d82774b386cd9aa69b52994b8799b31322` |
| `B2-documentation.zip` | 32 | 0.17 MB | `1d7e4a65ed11dcc476b8a1e8e006dff0507be3a4f324aa9d41ff0a4d4e4fbae1` |
| `B2-source.zip` | 63 | 0.88 MB | `f56921ce303d8a76d71a045cd090f815783c5f9d8d00a59da61efb27d403c6d4` |

## Verification notes

- B2 is untracked in Git, so its modules and tests are included as full files and as new-file diffs in `B2-source.zip/git/git-diff-untracked-b2.patch`.
- The working tree also contains uncommitted changes from earlier sessions; `git/README.md` explains the `1586585` baseline limitation.
- No `node_modules`, `dist`, `.git`, environment files, credentials, or unrelated audio sample libraries are included.
- `docs/engraving-evidence/` has 77 files; the curated review package has 30 files (28 images/recordings + README + manifest).

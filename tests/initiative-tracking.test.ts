import { afterEach, expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve, sep } from "node:path";
import { Git } from "../scripts/initiative-tracking/git";
import {
  displayStatus,
  lostItems,
  parseRecord,
} from "../scripts/initiative-tracking/record";
import { runCli } from "../scripts/initiative-tracking/status";

const path = "docs/initiatives/playlist.md";
const integration = "refs/heads/integration";
const owner = "refs/heads/playlist";
const args = ["--integration-ref", integration];
const sampleCommit = "a".repeat(40);
const temporary: string[] = [];

afterEach(() => {
  const parent = resolve(tmpdir());
  for (const root of temporary.splice(0)) {
    if (
      dirname(root) !== parent ||
      !root.startsWith(`${parent}${sep}gm-initiative-`)
    )
      throw new Error("unexpected fixture path");
    rmSync(root, { recursive: true, force: true });
  }
});

function record(
  commit = sampleCommit,
  overrides: {
    next?: string;
    owner?: string;
    ref?: string;
    approval?: string;
    items?: string;
    history?: string;
    evidence?: string;
  } = {},
) {
  return `# Playlist

- schema: 1
- id: playlist
- owner: ${overrides.owner ?? "team"}
- owner-ref: ${overrides.ref ?? owner}
- authority: git:${commit}:assignment.md
- phase: PL-P6
- implementation: implemented
- verification: pending
- approval: ${overrides.approval ?? "pending"}
- integration: pending
- next-action: ${overrides.next ?? "Review compact layout"}

## Blockers

- none

## Dependencies

- none

## Approval gates

- visual | human | pending | Approve compact layout | assignment.md

## Open items

${overrides.items ?? "- layout | validation | Check phone | assignment.md"}

## Evidence

${overrides.evidence ?? "- PL-P6 | checkpoint | assignment.md"}

## History

${overrides.history ?? "- none"}
`;
}

function write(root: string, path: string, content: string) {
  const file = join(root, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
}

function fixture() {
  const folder = resolve(mkdtempSync(join(tmpdir(), "gm-initiative-")));
  temporary.push(folder);
  const root = join(folder, "integration");
  const branch = join(folder, "owner");
  mkdirSync(root);
  const git = new Git(root);
  git.run("init", "-b", "integration");
  git.run("config", "user.name", "Fixture");
  git.run("config", "user.email", "fixture@example.invalid");
  git.run("config", "core.autocrlf", "false");
  write(
    root,
    "assignment.md",
    `initiative-authority: playlist | team | ${owner}\ninitiative-authority: playlist | other | refs/heads/other\n`,
  );
  commit(root);
  const assignment = git.commit("HEAD");
  return {
    root,
    branch,
    git,
    assignment,
    seed() {
      write(root, path, record(assignment));
      commit(root);
    },
    mount() {
      git.run("worktree", "add", "-b", "playlist", branch);
    },
    status(...options: string[]) {
      return runCli([...args, ...options], git);
    },
  };
}

function commit(root: string) {
  const git = new Git(root);
  git.run("add", "--all");
  git.run("commit", "-m", "fixture");
}

test("parses LF and CRLF and keeps verification, approval and integration independent", () => {
  const parsed = parseRecord(path, record());
  expect(parseRecord(path, record().replaceAll("\n", "\r\n"))).toEqual(parsed);
  expect(displayStatus(parsed)).toBe("awaiting verification");
  expect(parsed.meta.approval).toBe("pending");
  expect(() =>
    parseRecord(path, record(sampleCommit, { approval: "approved" })),
  ).toThrow("all required gates");
});

test("rejects malformed fields, paths, duplicate identifiers and missing scoped evidence", () => {
  for (const source of [
    record().replace("- schema: 1", "- schema: 2"),
    record().replace("- id: playlist", "- unknown: playlist"),
    record().replace("- id: playlist", "- schema: 1\n- id: playlist"),
    record().replace("- id: playlist\n", ""),
    record().replace("- id: playlist", "- id: other"),
    record().replace(owner, "refs/heads/bad..name"),
    record().replace("Check phone | assignment.md", "Check phone | ../secret"),
    record().replace("Check phone | assignment.md", "Check phone | "),
    record().replace("- layout |", "- visual |"),
    record().replace("- verification: pending", "- verification: passed"),
    record().replace(
      "- next-action: Review compact layout",
      "- next-action: none",
    ),
    record().trimEnd(),
  ])
    expect(() => parseRecord(path, source)).toThrow();
});

test("requires a fresh disposition for disappearing obligations and a specific transfer destination", () => {
  const before = parseRecord(path, record());
  expect(
    lostItems(
      before,
      parseRecord(path, record(sampleCommit, { items: "- none" })),
    ),
  ).toHaveLength(1);
  const after = parseRecord(
    path,
    record(sampleCommit, {
      items: "- none",
      history:
        "- 2026-12-25 | layout | transferred | initiative:practice#phone | assignment.md",
    }),
  );
  expect(lostItems(before, after)).toEqual([]);
  expect(() =>
    parseRecord(
      path,
      record(sampleCommit, {
        history:
          "- 2026-12-25 | layout | transferred | review later | assignment.md",
      }),
    ),
  ).toThrow("destination");
});

test("reconciles equal, ahead, behind, owner-only divergence and concurrent edits", () => {
  const f = fixture();
  f.seed();
  f.mount();
  expect(f.status().output).toContain("playlist SYNCED");
  write(f.branch, path, record(f.assignment, { next: "Owner checkpoint" }));
  commit(f.branch);
  expect(f.status().output).toContain("owner ahead");
  expect(f.status().output).toContain("UNINTEGRATED");
  write(f.root, "other.md", "unrelated\n");
  commit(f.root);
  expect(f.status().output).toContain("UNINTEGRATED");
  expect(f.status().output).toContain("diverged");
  write(f.root, path, record(f.assignment, { next: "Integrated checkpoint" }));
  commit(f.root);
  expect(f.status().code).toBe(1);
  expect(f.status().output).toContain("CONFLICT");
  const behind = fixture();
  behind.seed();
  behind.mount();
  write(
    behind.root,
    path,
    record(behind.assignment, { next: "Integration advanced" }),
  );
  commit(behind.root);
  expect(behind.status().output).toContain("STALE");
  expect(behind.status().output).toContain("owner behind");
}, 30_000);

test("finds explicit new assignments and competing owner claims", () => {
  const f = fixture();
  f.mount();
  write(f.branch, path, record(f.assignment));
  commit(f.branch);
  expect(f.status().output).toContain("UNINTEGRATED");
  const other = join(dirname(f.root), "other");
  f.git.run("worktree", "add", "-b", "other", other);
  write(
    other,
    path,
    record(f.assignment, { owner: "other", ref: "refs/heads/other" }),
  );
  commit(other);
  const disputed = f.status();
  expect(disputed.code).toBe(1);
  expect(disputed.output).toContain("competing owner claim by other");
  expect(disputed.output).toContain("competing owner claim by team");
});

test("reconciles an authorized handoff while preserving the prior owner's checkpoint", () => {
  const f = fixture();
  f.seed();
  f.mount();
  const oldCheckpoint = f.git.commit("HEAD");
  const incoming = join(dirname(f.root), "incoming");
  const incomingRef = "refs/heads/incoming";
  f.git.run("worktree", "add", "-b", "incoming", incoming);
  write(incoming, "incoming.md", "Incoming checkpoint evidence\n");
  commit(incoming);
  const incomingCheckpoint = new Git(incoming).commit("HEAD");
  write(
    f.root,
    "handoff.md",
    `initiative-authority: playlist | successor | ${incomingRef} | handoff | team | ${owner} | ${oldCheckpoint} | ${incomingCheckpoint}\n`,
  );
  commit(f.root);
  const decision = `git:${f.git.commit("HEAD")}:handoff.md`;
  write(
    incoming,
    path,
    record(f.assignment, {
      owner: "successor",
      ref: incomingRef,
      history: `- 2026-12-25 | playlist | handoff | ${oldCheckpoint} to ${incomingCheckpoint} | ${decision}`,
    }).replace(`git:${f.assignment}:assignment.md`, decision),
  );
  commit(incoming);
  const status = f.status();
  expect(status.code).toBe(0);
  expect(status.output).toContain("playlist UNINTEGRATED");
  expect(status.output).toContain(incomingRef);
}, 30_000);

test("reports missing refs, inaccessible authority, and changed sampled refs", () => {
  const f = fixture();
  f.seed();
  expect(f.status().code).toBe(1);
  expect(f.status().output).toContain("UNKNOWN");
  expect(runCli(["--integration-ref", "refs/heads/absent"], f.git).code).toBe(
    1,
  );
  f.mount();
  class ChangedGit extends Git {
    override commit(ref: string) {
      const pinned = super.commit(ref);
      return ref === owner ? sampleCommit : pinned;
    }
  }
  const changed = runCli(args, new ChangedGit(f.root));
  expect(changed.code).toBe(1);
  expect(changed.output).toContain("ref changed during inspection");
  const inaccessible = fixture();
  inaccessible.mount();
  write(
    inaccessible.branch,
    path,
    record(inaccessible.assignment).replace(
      `git:${inaccessible.assignment}:assignment.md`,
      "https://example.org/authority",
    ),
  );
  commit(inaccessible.branch);
  expect(inaccessible.status().output).toContain(
    "ownership assignment or handoff could not be established",
  );
});

test("reports staged, unstaged and untracked records while preserving index, refs and files", () => {
  const f = fixture();
  f.seed();
  f.mount();
  write(f.branch, path, record(f.assignment, { next: "Staged draft" }));
  const branchGit = new Git(f.branch);
  branchGit.run("add", path);
  write(f.branch, path, record(f.assignment, { next: "Unstaged draft" }));
  const draft = "docs/initiatives/draft.md";
  write(
    f.branch,
    draft,
    record(f.assignment).replace("- id: playlist", "- id: draft"),
  );
  const index = branchGit
    .run("rev-parse", "--path-format=absolute", "--git-path", "index")
    .trim();
  const baseline = [
    readFileSync(index),
    readFileSync(join(f.branch, path)),
    readFileSync(join(f.branch, draft)),
    f.git.run("show-ref"),
  ];
  const first = f.status("--verbose");
  expect(first.code).toBe(0);
  expect(first.output).toContain("staged, unstaged");
  expect(first.output).toContain("untracked");
  expect(f.status("--verbose")).toEqual(first);
  expect([
    readFileSync(index),
    readFileSync(join(f.branch, path)),
    readFileSync(join(f.branch, draft)),
    f.git.run("show-ref"),
  ]).toEqual(baseline);
});

test("excludes detached and benchmark worktrees and requires explicit CLI arguments", () => {
  const f = fixture();
  f.seed();
  f.mount();
  const detached = join(dirname(f.root), "detached");
  f.git.run("worktree", "add", "--detach", detached);
  write(detached, path, "broken");
  const benchmark = join(dirname(f.root), "benchmark");
  f.git.run("worktree", "add", "-b", "benchmark/snapshot", benchmark);
  write(benchmark, path, "broken");
  expect(f.status().code).toBe(0);
  expect(runCli([], f.git).code).toBe(2);
  expect(runCli(["--integration-ref", "integration"], f.git).code).toBe(2);
  expect(runCli([...args, "--validate"], f.git).code).toBe(2);
});

test("validates locally and requires a committed disposition for complete deletion", () => {
  const f = fixture();
  f.seed();
  f.mount();
  write(
    f.branch,
    path,
    record(f.assignment, { evidence: "- PL-P6 | checkpoint | missing.md" }),
  );
  expect(runCli(["--validate"], new Git(f.branch)).output).toContain(
    "missing evidence",
  );
  expect(runCli(["--validate"], f.git).code).toBe(0);
  write(f.branch, path, record(f.assignment, { items: "- none" }));
  new Git(f.branch).run("add", path);
  write(f.branch, path, record(f.assignment));
  expect(f.status().output).toContain("staged: docs/initiatives/playlist.md");
  rmSync(join(f.branch, path));
  expect(runCli(["--validate"], new Git(f.branch)).output).toContain(
    "missing record",
  );
  expect(f.status().code).toBe(1);
  commit(f.branch);
  expect(f.status().output).toContain(
    "record removed without integrated disposition",
  );
  expect(runCli(["--validate"], new Git(f.branch)).code).toBe(1);
  write(
    f.root,
    "docs/initiative-evidence/playlist/retirement.md",
    `initiative-retirement: playlist | other | ${owner} | cancelled | Cancelled | git:${f.assignment}:assignment.md\n`,
  );
  commit(f.root);
  rmSync(join(f.root, path));
  expect(runCli(["--validate"], f.git).code).toBe(1);
  commit(f.root);
  expect(f.status().code).toBe(1);
  write(
    f.root,
    "docs/initiative-evidence/playlist/retirement.md",
    `initiative-retirement: playlist | team | ${owner} | transferred | initiative:practice#playlist | git:${f.assignment}:assignment.md\n`,
  );
  commit(f.root);
  expect(f.status()).toEqual({ code: 0, output: "No initiative records" });
  expect(runCli(["--validate"], f.git).code).toBe(0);
}, 30_000);

test("validates the package command entry point and exit code", () => {
  const f = fixture();
  const cli = resolve("scripts/initiative-tracking/cli.ts");
  const result = execFileSync(process.execPath, [cli, ...args], {
    cwd: f.root,
    encoding: "utf8",
  });
  expect(result.trim()).toBe("No initiative records");
});

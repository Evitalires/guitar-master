import { resolve } from "node:path";
import { Git, changes, isRecord, worktrees } from "./git";
import {
  type Initiative,
  directory,
  displayStatus,
  localRef,
  lostItems,
  oid,
  parseRecord,
  pointer,
} from "./record";

type Diagnostic = {
  kind: "UNKNOWN" | "CONFLICT" | "INVALID" | "DIRTY" | "REVIEW";
  ref: string;
  path: string;
  message: string;
  commit?: string;
};
type Candidate = {
  ref: string;
  commit: string;
  blob: string;
  record: Initiative;
};
type Snapshot = {
  commit: string;
  records: Map<string, Candidate>;
  missing: Set<string>;
  invalid: Set<string>;
};
type Result = { lines: string[]; diagnostics: Diagnostic[] };
const message = (error: unknown) =>
  error instanceof Error
    ? (error.message.split("\n")[0] ?? String(error))
    : String(error);
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

function checkEvidence(
  git: Git,
  record: Initiative,
  report: (kind: Diagnostic["kind"], detail: string) => void,
  commit?: string,
) {
  for (const { fields, line } of record.evidence) {
    for (const value of fields) {
      const target = pointer(value);
      if (target?.url) {
        report(
          "REVIEW",
          `${record.path}:${line}: external evidence requires human review`,
        );
      } else if (target?.path) {
        const tree = target.commit ?? commit;
        try {
          if (
            !(tree ? git.blob(tree, target.path) : git.safeFile(target.path))
          ) {
            report(
              "INVALID",
              `${record.path}:${line}: missing evidence ${value}`,
            );
          }
        } catch (error) {
          report("UNKNOWN", `${record.path}:${line}: ${message(error)}`);
        }
      }
    }
  }
}

function retirement(
  git: Git,
  tree: string,
  path: string,
  previous?: Candidate,
): boolean {
  const id = path.slice(directory.length + 1, -3);
  const content = git.file(
    tree,
    `docs/initiative-evidence/${id}/retirement.md`,
  );
  if (!content) return false;
  // A committed deletion leaves its authority in the deletion's first parent.
  const priorTree = git.blob(tree, path)
    ? tree
    : git
        .run(
          "log",
          "-1",
          "--first-parent",
          "--diff-merges=first-parent",
          "--diff-filter=D",
          "--no-renames",
          "--format=%P",
          tree,
          "--",
          path,
        )
        .trim()
        .split(/\s+/)[0];
  const priorSource = priorTree ? git.file(priorTree, path) : undefined;
  const prior = priorSource ? parseRecord(path, priorSource) : previous?.record;
  if (!prior) return false;
  return Boolean(
    content?.split(/\r?\n/).some((line) => {
      const [record, owner, ownerRef, action, destination, evidence, extra] =
        line.split(" | ");
      if (
        record !== `initiative-retirement: ${id}` ||
        !owner ||
        !ownerRef ||
        !localRef(ownerRef) ||
        extra !== undefined
      )
        return false;
      if (owner !== prior.meta.owner || ownerRef !== prior.meta["owner-ref"])
        return false;
      const target = pointer(evidence ?? "");
      if (
        !target?.commit ||
        !target.path ||
        !git.blob(target.commit, target.path) ||
        !git.mergeBases(tree, target.commit).includes(target.commit)
      )
        return false;
      return (
        (action === "cancelled" && Boolean(destination?.trim())) ||
        (action === "transferred" &&
          /^(initiative|external):[a-z0-9-]+#[A-Za-z0-9][A-Za-z0-9._-]*$/.test(
            destination ?? "",
          ))
      );
    }),
  );
}

function classifyAuthority(
  git: Git,
  candidate: Candidate,
  integrated: Candidate | undefined,
  integrationCommit: string,
): Diagnostic["kind"] | undefined {
  const { meta, sections } = candidate.record;
  const target = pointer(meta.authority);
  if (!target?.commit || !target.path) return "UNKNOWN";
  if (!git.mergeBases(integrationCommit, target.commit).includes(target.commit))
    return "UNKNOWN";
  const data = git.file(target.commit, target.path);
  if (!data) return "UNKNOWN";
  const assignment = `initiative-authority: ${meta.id} | ${meta.owner} | ${meta["owner-ref"]}`;
  const previous = integrated?.record.meta;
  const changed =
    previous &&
    (meta.owner !== previous.owner ||
      meta["owner-ref"] !== previous["owner-ref"] ||
      meta.authority !== previous.authority);
  if (!changed)
    return data
      .split(/\r?\n/)
      .some(
        (line) =>
          line === assignment || line.startsWith(`${assignment} | handoff | `),
      )
      ? undefined
      : "UNKNOWN";
  const handoff = `${assignment} | handoff | ${previous.owner} | ${previous["owner-ref"]} | `;
  const [oldCheckpoint, newCheckpoint, extra] =
    data
      .split(/\r?\n/)
      .find((line) => line.startsWith(handoff))
      ?.slice(handoff.length)
      .split(" | ") ?? [];
  if (
    extra !== undefined ||
    !oldCheckpoint ||
    !newCheckpoint ||
    !oid.test(oldCheckpoint) ||
    !oid.test(newCheckpoint) ||
    !git.mergeBases(integrated.commit, oldCheckpoint).includes(oldCheckpoint) ||
    git.blob(oldCheckpoint, integrated.record.path) !== integrated.blob ||
    !git.mergeBases(candidate.commit, newCheckpoint).includes(newCheckpoint) ||
    !sections.History.some(
      ({ fields }) =>
        fields[1] === meta.id &&
        fields[2] === "handoff" &&
        fields[3]?.includes(newCheckpoint) &&
        fields[4]?.split(", ").includes(meta.authority),
    )
  )
    return "CONFLICT";
  return undefined;
}

export function validate(git: Git): Result {
  const diagnostics: Diagnostic[] = [];
  const head = git.commit("HEAD");
  const local = git
    .run(
      "ls-files",
      "--cached",
      "--others",
      "--exclude-standard",
      "-z",
      "--",
      directory,
    )
    .split("\0")
    .filter(isRecord);
  const historical = git.records(head);
  const paths = new Set([...local, ...historical, ...git.deletedRecords(head)]);
  for (const path of [...paths].sort(compare)) {
    const report = (kind: Diagnostic["kind"], detail: string) =>
      diagnostics.push({ kind, ref: "working tree", path, message: detail });
    try {
      const content = git.worktreeFile(path);
      const previous = git.file(head, path);
      if (content === undefined) {
        if (!retirement(git, head, path))
          report(
            "INVALID",
            `${path}:1: missing record without committed retirement or migration`,
          );
        continue;
      }
      const record = parseRecord(path, content);
      checkEvidence(git, record, report);
      if (previous)
        for (const error of lostItems(parseRecord(path, previous), record))
          report("INVALID", error);
    } catch (error) {
      report("INVALID", message(error));
    }
  }
  if (git.commit("HEAD") !== head)
    diagnostics.push({
      kind: "UNKNOWN",
      ref: "HEAD",
      path: directory,
      message: "HEAD changed during validation",
    });
  return { diagnostics, lines: [`Validated ${paths.size} initiative paths`] };
}

export function inspect(git: Git, integrationRef: string): Result {
  const diagnostics: Diagnostic[] = [];
  const lines: string[] = [];
  const integrationCommit = git.commit(integrationRef);
  const inventory = worktrees(git);
  const commonDir = git
    .run("rev-parse", "--path-format=absolute", "--git-common-dir")
    .trim();
  const snapshots = new Map<string, Snapshot>();
  function scan(ref: string, commit: string) {
    const snapshot: Snapshot = {
      commit,
      records: new Map(),
      missing: new Set(),
      invalid: new Set(),
    };
    snapshots.set(ref, snapshot);
    try {
      for (const path of git.records(commit)) {
        try {
          const blob = git.blob(commit, path);
          if (!blob) throw new Error("record blob is missing");
          const record = parseRecord(path, git.run("cat-file", "blob", blob));
          snapshot.records.set(path, { ref, commit, blob, record });
        } catch (error) {
          snapshot.invalid.add(path);
          diagnostics.push({
            kind: "UNKNOWN",
            ref,
            commit,
            path,
            message: message(error),
          });
        }
      }
      for (const path of git.deletedRecords(commit)) {
        if (!snapshot.records.has(path) && !snapshot.invalid.has(path))
          snapshot.missing.add(path);
      }
    } catch (error) {
      diagnostics.push({
        kind: "UNKNOWN",
        ref,
        commit,
        path: directory,
        message: message(error),
      });
    }
    return snapshot;
  }
  const base = scan(integrationRef, integrationCommit);
  const designated = new Set(
    [...base.records.values()].map(({ record }) => record.meta["owner-ref"]),
  );
  for (const { ref, head } of inventory) {
    if (
      ref !== integrationRef &&
      (!ref.startsWith("refs/heads/benchmark/") || designated.has(ref))
    )
      scan(ref, head);
  }
  for (const ref of new Set([
    ...designated,
    ...[...snapshots.values()].flatMap(({ records }) =>
      [...records.values()].map(({ record }) => record.meta["owner-ref"]),
    ),
  ])) {
    if (snapshots.has(ref)) continue;
    if (ref.startsWith("refs/heads/benchmark/") && !designated.has(ref))
      continue;
    try {
      scan(ref, git.commit(ref));
    } catch (error) {
      diagnostics.push({
        kind: "UNKNOWN",
        ref,
        path: directory,
        message: message(error),
      });
    }
  }
  for (const worktree of inventory) {
    const { ref, head, path: root } = worktree;
    if (!snapshots.has(ref)) continue;
    try {
      const local = new Git(root);
      if (
        resolve(
          local
            .run("rev-parse", "--path-format=absolute", "--git-common-dir")
            .trim(),
        ) !== resolve(commonDir)
      )
        throw new Error("different common Git directory");
      if (
        local.run("symbolic-ref", "HEAD").trim() !== ref ||
        local.commit("HEAD") !== head
      )
        throw new Error("worktree changed during inspection");
      for (const [path, kinds] of changes(local, head)) {
        diagnostics.push({
          kind: "DIRTY",
          ref,
          commit: head,
          path,
          message: kinds.join(", "),
        });
        const source = local.worktreeFile(path);
        try {
          if (source !== undefined) {
            const record = parseRecord(path, source);
            const checkpoint = snapshots.get(ref)?.records.get(path);
            const report = (kind: Diagnostic["kind"], detail: string) =>
              diagnostics.push({
                kind,
                ref,
                commit: head,
                path,
                message: detail,
              });
            checkEvidence(local, record, report);
            if (checkpoint)
              for (const detail of lostItems(checkpoint.record, record))
                report("INVALID", detail);
          } else if (
            snapshots.get(ref)?.records.has(path) &&
            !retirement(
              git,
              integrationCommit,
              path,
              snapshots.get(ref)?.records.get(path),
            )
          ) {
            diagnostics.push({
              kind: "CONFLICT",
              ref,
              commit: head,
              path,
              message: "working record removed without integrated disposition",
            });
          }
          if (kinds.includes("staged")) {
            const stagedPaths = local.run(
              "ls-files",
              "-z",
              "--stage",
              "--",
              path,
            );
            if (
              stagedPaths &&
              !/^100[67][0-7]{2} [a-f0-9]+ 0\t[^\0]+\0$/.test(stagedPaths)
            )
              throw new Error(`${path}: invalid staged record entry`);
            if (stagedPaths) {
              const staged = parseRecord(path, local.run("show", `:${path}`));
              const checkpoint = snapshots.get(ref)?.records.get(path);
              if (checkpoint) {
                for (const detail of lostItems(checkpoint.record, staged))
                  diagnostics.push({
                    kind: "INVALID",
                    ref,
                    commit: head,
                    path,
                    message: `staged: ${detail}`,
                  });
              }
            } else if (
              snapshots.get(ref)?.records.has(path) &&
              !retirement(
                git,
                integrationCommit,
                path,
                snapshots.get(ref)?.records.get(path),
              )
            ) {
              diagnostics.push({
                kind: "CONFLICT",
                ref,
                commit: head,
                path,
                message: "staged record removal without integrated disposition",
              });
            }
          }
        } catch (error) {
          diagnostics.push({
            kind: "INVALID",
            ref,
            commit: head,
            path,
            message: message(error),
          });
        }
      }
    } catch (error) {
      diagnostics.push({
        kind: "UNKNOWN",
        ref,
        commit: head,
        path: directory,
        message: message(error),
      });
    }
  }

  const changed = new Set<string>();
  for (const [ref, snapshot] of snapshots) {
    try {
      if (git.commit(ref) === snapshot.commit) continue;
    } catch {
      /* A removed ref is also a changed snapshot. */
    }
    changed.add(ref);
    diagnostics.push({
      kind: "UNKNOWN",
      ref,
      commit: snapshot.commit,
      path: directory,
      message: "ref changed during inspection",
    });
  }
  const paths = new Set(
    [...snapshots.values()].flatMap(({ records, missing, invalid }) => [
      ...records.keys(),
      ...missing,
      ...invalid,
    ]),
  );
  const ancestry = new Map<string, string[]>();
  function bases(left: string, right: string) {
    const key = `${left}:${right}`;
    const known = ancestry.get(key);
    if (known) return known;
    const result = git.mergeBases(left, right);
    ancestry.set(key, result);
    return result;
  }
  for (const path of [...paths].sort(compare)) {
    const integrated = base.records.get(path);
    const candidates = [...snapshots.values()].flatMap(
      ({ records }) => records.get(path) ?? [],
    );
    let claims = candidates.filter(
      ({ ref, record }) => ref === record.meta["owner-ref"],
    );
    const report = (
      kind: Diagnostic["kind"],
      details: string,
      source?: Candidate,
    ) =>
      diagnostics.push({
        kind,
        ref: source?.ref ?? integrationRef,
        commit: source?.commit ?? integrationCommit,
        path,
        message: details,
      });
    const retired = () =>
      retirement(git, integrationCommit, path, integrated ?? candidates[0]);
    let selected = integrated;
    let status = "UNKNOWN";
    let relationship = "";
    try {
      if (integrated && claims.length === 2) {
        const old = claims.find(
          ({ ref, blob }) =>
            ref === integrated.record.meta["owner-ref"] &&
            blob === integrated.blob,
        );
        const replacement = claims.find((candidate) => candidate !== old);
        if (
          old &&
          replacement &&
          !classifyAuthority(git, replacement, integrated, integrationCommit)
        )
          claims = [replacement];
      }
      const owner = claims[0];
      const invalid = [...snapshots].some(
        ([ref, snapshot]) =>
          snapshot.invalid.has(path) ||
          (changed.has(ref) &&
            (snapshot.records.has(path) || snapshot.missing.has(path))),
      );
      if (claims.length > 1) {
        for (const claim of claims)
          report(
            "CONFLICT",
            `competing owner claim by ${claim.record.meta.owner}`,
            claim,
          );
        status = "CONFLICT";
      } else if (invalid || changed.has(integrationRef)) {
        report("UNKNOWN", "candidate snapshot is invalid or changed");
      } else if (!integrated && retired()) {
        for (const candidate of candidates)
          report("CONFLICT", "active copy of retired record", candidate);
        if (!candidates.length) continue;
        status = "CONFLICT";
      } else if (!owner) {
        const ownerRef = integrated?.record.meta["owner-ref"];
        const deleted =
          base.missing.has(path) ||
          [...snapshots].some(
            ([ref, snapshot]) =>
              snapshot.missing.has(path) && (!ownerRef || ref === ownerRef),
          );
        status = deleted ? "CONFLICT" : "UNKNOWN";
        report(
          deleted ? "CONFLICT" : "UNKNOWN",
          deleted
            ? "record removed without integrated disposition"
            : `no authoritative checkpoint${ownerRef ? ` at ${ownerRef}` : ""}`,
        );
      } else {
        const authority = classifyAuthority(
          git,
          owner,
          integrated,
          integrationCommit,
        );
        if (authority) {
          status = authority;
          report(
            authority,
            "ownership assignment or handoff could not be established",
            owner,
          );
        } else {
          selected = owner;
          const common = bases(owner.commit, integrationCommit);
          relationship =
            owner.commit === integrationCommit
              ? "same commit"
              : common.includes(integrationCommit)
                ? "owner ahead"
                : common.includes(owner.commit)
                  ? "owner behind"
                  : common.length
                    ? "diverged"
                    : "no common base";
          const ancestor =
            common.length === 1 && common[0]
              ? git.blob(common[0], path)
              : undefined;
          if (integrated?.blob === owner.blob) status = "SYNCED";
          else if (
            integrated &&
            owner.ref !== integrated.record.meta["owner-ref"]
          )
            status = "UNINTEGRATED";
          else if (common.length !== 1) status = "UNKNOWN";
          else if (base.missing.has(path) && !integrated) status = "CONFLICT";
          else if (ancestor === integrated?.blob) status = "UNINTEGRATED";
          else if (ancestor === owner.blob) {
            status = "STALE";
            selected = integrated;
          } else status = "CONFLICT";
          if (status === "CONFLICT" || status === "UNKNOWN")
            report(
              status,
              "committed record versions cannot be reconciled",
              owner,
            );
          for (const candidate of candidates) {
            if (
              candidate === owner ||
              candidate === integrated ||
              candidate.blob === owner.blob ||
              candidate.blob === integrated?.blob
            )
              continue;
            const inherited = [owner.commit, integrationCommit].some((tip) => {
              const common = bases(candidate.commit, tip);
              return (
                common.length === 1 &&
                common[0] &&
                git.blob(common[0], path) === candidate.blob
              );
            });
            if (!inherited) {
              report("CONFLICT", "non-owner record edit", candidate);
              status = "CONFLICT";
            }
          }
          for (const [ref, snapshot] of snapshots) {
            if (
              ref !== integrationRef &&
              ref !== owner.ref &&
              snapshot.missing.has(path)
            ) {
              status = "CONFLICT";
              diagnostics.push({
                kind: "CONFLICT",
                ref,
                commit: snapshot.commit,
                path,
                message: "non-owner record removal",
              });
            }
          }
          if (integrated && status === "UNINTEGRATED") {
            for (const detail of lostItems(integrated.record, owner.record)) {
              report("CONFLICT", detail, owner);
              status = "CONFLICT";
            }
          }
        }
      }
      const checked = new Set<string>();
      for (const candidate of [integrated, ...candidates]) {
        if (!candidate || checked.has(candidate.commit)) continue;
        checked.add(candidate.commit);
        checkEvidence(
          git,
          candidate.record,
          (kind, detail) => {
            if (kind === "INVALID" || kind === "UNKNOWN") {
              if (status !== "CONFLICT") status = "UNKNOWN";
              report("UNKNOWN", detail, candidate);
            } else report(kind, detail, candidate);
          },
          candidate.commit,
        );
      }
    } catch (error) {
      report("UNKNOWN", message(error), selected);
      if (status !== "CONFLICT") status = "UNKNOWN";
    }
    if (status === "CONFLICT" || status === "UNKNOWN") selected = integrated;
    if (!selected) {
      lines.push(`${path} ${status}`);
      continue;
    }
    const { meta, sections } = selected.record;
    const ids = [
      ...sections.Blockers,
      ...sections.Dependencies,
      ...sections["Approval gates"],
    ]
      .map(({ fields }) => fields[0])
      .join(", ");
    lines.push(
      `${meta.id} ${status} · ${meta.phase} · ${displayStatus(selected.record)} [${meta.implementation}/${meta.verification}/${meta.approval}/${meta.integration}]${relationship ? ` · ${relationship}` : ""}\n  ${selected.ref}@${selected.commit.slice(0, 12)} · next ${meta["next-action"]}${ids ? ` · items ${ids}` : ""}`,
    );
    for (const candidate of candidates)
      report("REVIEW", "committed checkpoint", candidate);
  }
  return {
    diagnostics,
    lines: lines.length ? lines : ["No initiative records"],
  };
}

export function runCli(
  args: string[],
  git: Git,
): { code: number; output: string } {
  const verbose = args.includes("--verbose");
  const flags = args.filter((arg) => arg !== "--verbose");
  const validateOnly = flags.length === 1 && flags[0] === "--validate";
  const ref = flags[1];
  if (
    args.length - flags.length > 1 ||
    (!validateOnly &&
      (flags.length !== 2 ||
        flags[0] !== "--integration-ref" ||
        !ref ||
        !localRef(ref)))
  ) {
    return {
      code: 2,
      output:
        "Usage: bun run status -- --integration-ref refs/heads/<branch> [--verbose] | --validate [--verbose]",
    };
  }
  try {
    const { lines, diagnostics } = validateOnly
      ? validate(git)
      : inspect(git, ref ?? "");
    const groups = new Map<string, { line: string; count: number }>();
    for (const entry of diagnostics.sort(
      (a, b) =>
        compare(a.ref, b.ref) ||
        compare(a.path, b.path) ||
        compare(a.message, b.message),
    )) {
      if (
        !verbose &&
        entry.kind === "REVIEW" &&
        entry.message === "committed checkpoint"
      )
        continue;
      const source = `${entry.ref}${entry.commit ? `@${verbose ? entry.commit : entry.commit.slice(0, 12)}` : ""}`;
      const line = `${entry.kind} ${source} ${entry.path}: ${entry.message}`;
      const key = !verbose && entry.kind === "REVIEW" ? entry.kind : line;
      const prior = groups.get(key);
      if (prior) prior.count++;
      else
        groups.set(key, {
          line:
            key === "REVIEW"
              ? "REVIEW external evidence requires human review"
              : line,
          count: 1,
        });
    }
    const failed = diagnostics.some(
      ({ kind }) =>
        kind === "CONFLICT" || kind === "UNKNOWN" || kind === "INVALID",
    );
    return {
      code: failed ? 1 : 0,
      output: [
        ...lines,
        ...[...groups.values()].map(({ line, count }) =>
          count === 1 ? line : `${line} (${count})`,
        ),
      ].join("\n"),
    };
  } catch (error) {
    return {
      code: 1,
      output: `UNKNOWN ${ref ?? "working tree"}: ${message(error)}`,
    };
  }
}

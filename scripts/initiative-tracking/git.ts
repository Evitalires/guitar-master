import { execFileSync } from "node:child_process";
import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { isAbsolute, relative, resolve } from "node:path";
import { directory, oid, recordPath } from "./record";

export class Git {
  constructor(readonly cwd: string) {}

  run(...args: string[]): string {
    return execFileSync(
      "git",
      [
        "--no-optional-locks",
        "--no-lazy-fetch",
        "--literal-pathspecs",
        "-c",
        "core.fsmonitor=false",
        ...args,
      ],
      {
        cwd: this.cwd,
        encoding: "utf8",
        env: {
          ...process.env,
          GIT_OPTIONAL_LOCKS: "0",
          GIT_NO_REPLACE_OBJECTS: "1",
        },
        maxBuffer: 16 * 1024 * 1024,
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
  }

  commit(ref: string): string {
    const value = this.run("rev-parse", "--verify", `${ref}^{commit}`).trim();
    if (!oid.test(value)) throw new Error(`invalid commit for ${ref}`);
    return value;
  }

  // Exit 1 is the documented no-result case. Other failures are inspection errors.
  mergeBases(left: string, right: string): string[] {
    try {
      return this.run("merge-base", "--all", left, right).trim().split("\n");
    } catch (error) {
      if ((error as { status?: number }).status === 1) return [];
      throw error;
    }
  }

  blob(tree: string, path: string): string | undefined {
    const entry = this.run("ls-tree", "-z", tree, "--", path);
    if (!entry) return;
    const match = /^100[67][0-7]{2} blob ([a-f0-9]+)\t/.exec(entry);
    if (!match?.[1])
      throw new Error(`expected regular committed file: ${path}`);
    return match[1];
  }

  file(tree: string, path: string): string | undefined {
    const blob = this.blob(tree, path);
    return blob ? this.run("cat-file", "blob", blob) : undefined;
  }

  records(tree: string): string[] {
    return this.run("ls-tree", "-r", "--name-only", "-z", tree, "--", directory)
      .split("\0")
      .filter(isRecord);
  }

  deletedRecords(tree: string): string[] {
    return [
      ...new Set(
        this.run(
          "log",
          "--first-parent",
          "--diff-merges=first-parent",
          "--format=",
          "--no-renames",
          "--diff-filter=D",
          "--name-only",
          "-z",
          tree,
          "--",
          directory,
        )
          .split("\0")
          .filter(isRecord),
      ),
    ];
  }

  worktreeFile(path: string): string | undefined {
    const file = this.safeFile(path);
    return file
      ? new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
          readFileSync(file),
        )
      : undefined;
  }

  safeFile(path: string): string | undefined {
    const root = realpathSync(this.cwd);
    try {
      const candidate = resolve(root, path);
      const actual = realpathSync(candidate);
      const inside = relative(root, actual);
      if (
        inside.startsWith("..") ||
        isAbsolute(inside) ||
        !lstatSync(candidate).isFile()
      )
        throw new Error(`expected regular in-worktree file: ${path}`);
      return actual;
    } catch (error) {
      if ((error as { code?: string }).code === "ENOENT") return;
      throw error;
    }
  }
}

export function isRecord(path: string): boolean {
  return recordPath.test(path);
}

export function worktrees(git: Git) {
  return git
    .run("worktree", "list", "--porcelain", "-z")
    .split("\0\0")
    .flatMap((block) => {
      const lines = block.split("\0");
      const path = lines.find((line) => line.startsWith("worktree "))?.slice(9);
      const ref = lines.find((line) => line.startsWith("branch "))?.slice(7);
      const head = lines.find((line) => line.startsWith("HEAD "))?.slice(5);
      return path && ref && head ? [{ path, ref, head }] : [];
    });
}

export function changes(git: Git, head: string) {
  const touched = new Map<string, string[]>();
  for (const [kind, args] of [
    [
      "staged",
      [
        "diff",
        "--cached",
        "--no-renames",
        "--name-only",
        "-z",
        head,
        "--",
        directory,
      ],
    ],
    [
      "unstaged",
      ["diff", "--no-renames", "--name-only", "-z", "--", directory],
    ],
    [
      "untracked",
      ["ls-files", "--others", "--exclude-standard", "-z", "--", directory],
    ],
  ] as const) {
    for (const path of git
      .run(...args)
      .split("\0")
      .filter(isRecord)) {
      const kinds = touched.get(path) ?? [];
      kinds.push(kind);
      touched.set(path, kinds);
    }
  }
  return touched;
}

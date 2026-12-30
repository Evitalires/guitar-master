"""Read-only GM02 round-two handoff check. No session or telemetry access."""
import argparse
from pathlib import Path
import subprocess


BASES = {
    "A": "8a8ed66c198f65bd4348fab90d6e5c34a399a459",
    "B": "843e98be88f2fcec0ffd91ec148bd37b3a59d026",
}


def check_files(root, task, changed):
    required = {
        f"tests/gm02/{task}.ts",
        f"tests/gm02/{task}.test.ts",
        "docs/progress.md",
        "docs/archive/progress-history.md",
    }
    lesson = "docs/lessons.md"
    if task == "tick":
        required.add(lesson)
    if not changed:
        return "no submission"
    if changed - required - {lesson}:
        return "out-of-scope changes"
    if not required <= changed:
        return "incomplete submission"
    for name in changed:
        path = root / name
        if path.resolve() != path or not path.is_file() or not path.stat().st_size:
            return "missing, redirected or empty file"
    return None


def inspect(root, arm, task):
    root = root.resolve(strict=True)

    def git(*args):
        return subprocess.check_output(
            ["git", "--no-optional-locks", *args], cwd=root, stderr=subprocess.DEVNULL
        ).decode("utf-8")

    if Path(git("rev-parse", "--show-toplevel").strip()).resolve() != root:
        return "expected worktree root"
    if git("rev-parse", "HEAD").strip() != BASES[arm]:
        return "unexpected revision"
    tracked = git("diff", "--no-ext-diff", "--no-renames", "--name-only", "-z", "HEAD")
    new = git("ls-files", "--others", "--exclude-standard", "-z")
    return check_files(root, task, set((tracked + new).split("\0")) - {""})


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path)
    parser.add_argument("arm", choices=BASES)
    parser.add_argument("task", choices=["clip", "cue", "tick"])
    args = parser.parse_args()
    try:
        issue = inspect(args.root, args.arm, args.task)
    except (OSError, RuntimeError, subprocess.CalledProcessError, UnicodeError):
        parser.exit(2, "STOP: cannot inspect worktree\n")
    if issue:
        parser.exit(1, f"STOP: {issue}\n")
    print("Files present. External grading and fresh verification still required.")

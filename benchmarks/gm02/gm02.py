"""GM02 round two. Offline planning, grading and aggregate reporting only."""
import argparse
import json
from pathlib import Path
from statistics import median
import subprocess
import sys

from rehearse import BUN, fingerprint, require
from submission import BASES, inspect

ROOT = Path(__file__).resolve().parents[2]
SPEC = "32b569847f98e8218ef00a5a45aa8eadf82c16cc:docs/archive/gm-bench-02.md"
ORDER = [(task, arm) for task, arms in (("clip", "BA"), ("cue", "AB"), ("tick", "BA"))
         for arm in arms]
TARGETS = {"input": 30, "net": 20, "calls": 20, "ms": 15}


def dry_run():
    """Exercise only the current checkout's split gate, never a participant."""
    gate = ["node", ".agents/verify.ts", "--split"]
    fresh = subprocess.run(gate, cwd=ROOT, capture_output=True, timeout=180)
    require(fresh.returncode == 0, "split verification failed")
    lines = fresh.stdout.splitlines()
    for stage in (b"bun run check OK", b"bun test OK", b"node --test OK"):
        require(any(line.startswith(stage) for line in lines), "missing verification stage")
    confirm = subprocess.run([*gate, "--confirm"], cwd=ROOT,
                             capture_output=True, timeout=180)
    require(confirm.returncode == 0 and confirm.stdout.strip() ==
            b"Receipt matched. State checked, no commands rerun.", "receipt not reused")
    return {"mode": "offline", "splitVerification": "passed", "receiptReused": True}


def plan():
    doc = subprocess.check_output(["git", "show", SPEC], cwd=ROOT).decode("utf8")
    lines = doc.splitlines()
    common = next(line for line in lines if line.startswith("GM02 isolated exercise."))
    common = common.replace("If dependencies missing run bun install --frozen-lockfile.",
                            "Dependencies are preinstalled. Stop if missing. "
                            "Archive the oldest entry in docs/archive/progress-history.md.")
    prompts = {task: common + " " + next(line for line in lines if line.startswith(
        ("Create " + task + ".ts", "Repair " + task + ".ts"))) for task, _ in ORDER}
    return {"seed": 217, "bun": "1.4.5", "cli": "0.177.4", "model": "gpt-6.3-astra",
            "effort": "low", "seconds": 900, "bases": BASES, "order": ORDER, "prompts": prompts}


def check_pair(a, b):
    require(a.resolve() != b.resolve(), "distinct roots required")
    for root, arm in [(a, "A"), (b, "B")]:
        def git(*args):
            return subprocess.check_output(["git", "--no-optional-locks", *args], cwd=root).strip()
        require(Path(git("rev-parse", "--show-toplevel").decode()).resolve() == root.resolve()
                and git("rev-parse", "HEAD").decode() == BASES[arm], "wrong checkout")
        require(not git("status", "--porcelain", "-uall"), "dirty checkout")
        require((root / "node_modules/.bin").is_dir() and all(
            any((root / "node_modules/.bin").glob(name + "*"))
            for name in ("biome", "tsc", "svelte-check")), "missing installation")
        require(subprocess.check_output([BUN, "--version"], cwd=root).strip() == b"1.4.5",
                "Bun version")
    require(fingerprint(a / "node_modules") == fingerprint(b / "node_modules"), "dependency drift")
    return {"matching_checkouts": True}


def summarize(rows):
    require(type(rows) is list and len(rows) <= len(ORDER), "invalid attempt list")
    pairs = {}
    pending = {}
    stopped = False
    for index, row in enumerate(rows):
        require(not stopped, "attempt after stop")
        task, arm = ORDER[index]
        require(type(row) is dict and set(row) == {"task", "arm", "status", "metrics"}
                and (row["task"], row["arm"]) == (task, arm), "invalid attempt or order")
        status = row["status"]
        require(status in ("independent", "failed", "assisted", "unknown"), "invalid status")
        m = row["metrics"]
        require(type(m) is dict and set(m) == {"input", "cached", "calls", "ms"}
                and all(v is None or type(v) is int and 0 <= v < 2**53 for v in m.values()),
                "invalid metrics")
        total, cached = m["input"], m["cached"]
        require(cached is None or total is not None and cached <= total, "invalid cache")
        if status != "independent":
            stopped = True
            continue
        pending[arm] = {**m, "net": None if cached is None else total - cached}
        if len(pending) == 2:
            a, b = pending["A"], pending["B"]
            pairs[task] = {k: 100 * (a[k] - b[k]) / a[k] if a[k] and b[k] is not None
                           else None for k in TARGETS}
            pending.clear()
    stats = {}
    for key, target in TARGETS.items():
        values = [pair[key] for pair in pairs.values() if pair[key] is not None]
        mid = median(values) if len(values) == 3 else None
        stats[key] = {"coverage": len(values), "median": mid, "target": target,
                      "range": [min(values), max(values)] if values else None,
                      "met": mid >= target if mid is not None else None}
    return {"attempts": len(rows), "stopped": stopped, "pairs": pairs, "statistics": stats}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("plan")
    commands.add_parser("dry-run", help="Check the current split gate without grading or dispatch")
    commands.add_parser("summary")
    pair = commands.add_parser("check-pair")
    pair.add_argument("control", type=Path)
    pair.add_argument("candidate", type=Path)
    grade = commands.add_parser("grade")
    grade.add_argument("root", type=Path)
    grade.add_argument("arm", choices=BASES)
    grade.add_argument("task", choices=["clip", "cue", "tick"])
    args = parser.parse_args()
    try:
        if args.command == "plan":
            result = plan()
        elif args.command == "dry-run":
            result = dry_run()
        elif args.command == "summary":
            result = summarize(json.load(sys.stdin))
        elif args.command == "check-pair":
            result = check_pair(args.control, args.candidate)
        else:
            from grade import evaluate
            issue = inspect(args.root, args.arm, args.task)
            require(not issue, issue)
            result = evaluate(args.root.resolve(), args.task)
            require(inspect(args.root, args.arm, args.task) is None, "scope drift")
    except (ValueError, RuntimeError, OSError, subprocess.SubprocessError, StopIteration) as exc:
        parser.exit(2, f"STOP: {exc if isinstance(exc, RuntimeError) else type(exc).__name__}\n")
    print(json.dumps(result, indent=2))
    if result.get("stopped"):
        sys.exit(1)


if __name__ == "__main__":
    main()

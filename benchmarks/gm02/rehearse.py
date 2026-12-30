"""Offline GM02 rehearsal. No Codex sessions or telemetry access."""
import hashlib
import io
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import zipfile

BASE = "843e98be88f2fcec0ffd91ec148bd37b3a59d026"
BUN = shutil.which("bun.exe") or shutil.which("bun")
CASES = {
    "single": ["harness", "H-009"],
    "related": ["harness", "H-009", "--also", "harness", "H-016"],
    "index": ["harness"],
    "all": ["harness", "Estado:"],
    "telemetry": ["harness", "H-010"],
}


def require(ok, message):
    if not ok:
        raise RuntimeError(message)


def fingerprint(root):
    digest = hashlib.sha256()
    for path in sorted(root.rglob("*")):
        if path.is_file():
            digest.update(path.relative_to(root).as_posix().encode() + b"\0")
            digest.update(hashlib.sha256(path.read_bytes()).digest())
    return digest.digest()


def prepare(root, archive):
    archive.extractall(root)
    for args in (["install", "--offline", "--frozen-lockfile", "--ignore-scripts"],
                 ["run", "check"], ["test"]):
        result = subprocess.run([BUN, *args], cwd=root, capture_output=True)
        if result.returncode:
            raise RuntimeError((result.stdout + result.stderr)[-1500:].decode(errors="replace"))
        print(" ".join(args), "OK", flush=True)
    for item in archive.infolist():
        if not item.is_dir():
            require((root / item.filename).read_bytes() == archive.read(item),
                    "fixture drift: " + item.filename)
    return fingerprint(root / "node_modules")


def measure(root, args, limit):
    offset, budget = 0, limit
    pages, diagnostic = [], 0
    while True:
        result = subprocess.run(
            [BUN, ".agents/context.ts", *args, "--offset", str(offset),
             "--bytes", str(budget)], cwd=root, capture_output=True, timeout=30)
        require(len(result.stdout) <= budget, "page exceeds budget")
        pages.append(result.stdout)
        diagnostic += len(result.stderr)
        if result.returncode == 0:
            require(not result.stderr and result.stdout, "unexpected final page")
            return b"".join(pages), len(pages), len(pages[0]), diagnostic
        match = re.search(rb"--offset (\d+) --bytes (\d+)", result.stderr)
        require(result.returncode == 2 and match, result.stderr.decode(errors="replace"))
        new_offset, new_budget = map(int, match.groups())
        require(new_offset > offset or (new_offset == offset and new_budget > budget),
                "continuation did not advance")
        offset, budget = new_offset, new_budget


def main():
    require(subprocess.check_output([BUN, "--version"]).strip() == b"1.4.5", "Bun version")
    data = subprocess.check_output(["git", "archive", "--format=zip", BASE])
    with tempfile.TemporaryDirectory(prefix="gm02-") as tmp, zipfile.ZipFile(io.BytesIO(data)) as archive:
        a, b = (Path(tmp) / name for name in ("a", "b"))
        require(prepare(a, archive) == prepare(b, archive), "dependency drift")
        print("case full_bytes first_bytes pages stderr_bytes")
        for name, args in CASES.items():
            full, count, _, _ = measure(a, args, 1048576)
            joined, pages, first, extra = measure(b, args, 8192)
            require(count == 1 and joined == full, name + " incomplete or different")
            print(name, len(full), first, pages, extra)


if __name__ == "__main__":
    main()

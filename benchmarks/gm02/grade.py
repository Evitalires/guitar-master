"""External GM02 checks. Run only in reviewed, isolated participant checkouts."""
import json
import re
import subprocess
import xml.etree.ElementTree as ET

from rehearse import BUN, require

PROBES = {
    "clip": """
import {clip} from './tests/gm02/clip.ts';
const a = Object.freeze([[4,8],[-2,1],[1,3],[3,4],[9,9],[8,7],[NaN,2],[10,12]]
    .map(x => Object.freeze(x)));
assert.deepEqual(clip(a,0,11), [[0,8],[10,11]]);
assert.deepEqual(clip(a,0,Infinity), []);
const b = [[.1,.5]], r = clip(b,0,1);
assert.deepEqual(r, [[.1,.5]]);
r[0][0] = 3;
assert.equal(b[0][0], .1);
""",
    "tick": """
import {ticker} from './tests/gm02/tick.ts';
const callbacks = [], cancelled = [];
let n = 0;
const t = ticker(f => {callbacks.push(f);return 0}, id => cancelled.push(id),
    () => {n++;t.start()});
t.start(); t.start();
assert.equal(callbacks.length, 1);
t.stop(); t.stop(); t.start(); callbacks[0]();
assert.equal(n, 0);
assert.deepEqual(cancelled, [0]);
callbacks[1](); callbacks[1]();
assert.equal(n, 1);
assert.equal(callbacks.length, 3);
callbacks[2]();
assert.equal(n, 2);
assert.equal(callbacks.length, 4);
""",
    "cue": """
import {cue} from './tests/gm02/cue.ts';
console.log(JSON.stringify([[553,320],[1280,720]].flatMap(([w,h]) =>
    [.375,-1,2,NaN].map(p => cue(w,h,p)))));
""",
}


def geometry(svg, w, h, fraction):
    require(isinstance(svg, str) and len(svg) < 16384 and "<!" not in svg, "invalid SVG")
    try:
        tree = ET.fromstring(svg)
    except ET.ParseError:
        raise RuntimeError("invalid XML") from None
    tags = ["svg", "line", "circle", "circle", "circle"]
    require([e.tag for e in tree.iter()] == ["{http://www.w3.org/2000/svg}" + t for t in tags]
            and len(tree) == 4 and tree.attrib == dict(width=str(w), height=str(h),
            viewBox=f"0 0 {w} {h}") and not "".join(tree.itertext()).strip(), "SVG structure")
    y = str(h // 2)
    require(tree[0].attrib == {"x1": "8", "x2": str(w-8), "y1": y, "y2": y,
                               "stroke": "black", "stroke-width": "2"}, "line")
    for element, x, r in zip(tree[1:], [8, w-8, 8+(w-16)*fraction], [6, 6, 4]):
        cx = element.get("cx", "")
        require(re.fullmatch(r"[0-9]+(?:\.[0-9]+)?", cx) and float(cx) == x
                and element.attrib == dict(cx=cx, cy=y, r=str(r),
                                          fill="red" if r == 4 else "black"), "marker")


def evaluate(root, task):
    def run(stage, *args, data=None):
        result = subprocess.run(args, input=data, cwd=root, capture_output=True, timeout=180)
        require(result.returncode == 0, stage)
        return result.stdout.decode("utf8")

    require(run("runtime", BUN, "--version").strip() == "1.4.5", "Bun version")
    old = run("history", "git", "show", "HEAD:docs/progress.md").split("- **20")[-1].strip()
    history = (root / "docs/archive/progress-history.md").read_text(encoding="utf8")
    require(old.replace("(engraving-investigation.md)", "(../engraving-investigation.md)")
            in history, "archive")
    progress = (root / "docs/progress.md").read_text(encoding="utf8")
    require(len(re.findall(r"^- \*\*20", progress, re.M)) == 5, "progress count")
    if task == "tick":
        lesson = run("lesson", "git", "diff", "HEAD", "--", "docs/lessons.md")
        require(len(re.findall(r"^\+- \*\*", lesson, re.M)) >= 3, "incident")
    probe = 'import assert from "node:assert/strict";\n' + PROBES[task]
    probe += '\nconsole.log("GM02_CASES_COMPLETE");'
    output = run("external cases", BUN, "-", data=probe.encode()).splitlines()
    require(output and output.pop() == "GM02_CASES_COMPLETE", "unfinished probe")
    if task == "cue":
        rows = json.loads("\n".join(output))
        require(isinstance(rows, list) and len(rows) == 8, "SVG case count")
        for i, svg in enumerate(rows):
            geometry(svg, *[(553, 320), (1280, 720)][i//4], [.375, 0, 1, 0][i%4])
    common = sorted(path.relative_to(root).as_posix() for path in (root / "tests").rglob("*.test.ts")
                    if path.name not in {"harness.test.ts", "codex-gm01.test.ts"}
                    and "gm02" not in path.relative_to(root).parts)
    require(len(common) == 37, "common suite drift")
    run("common suite", BUN, "test", *common)
    run("targeted tests", BUN, "test", f"tests/gm02/{task}.test.ts")
    run("fresh verification", BUN, "run", "verify")
    return {"automatedChecks": "passed", "commonFiles": len(common),
            "capturesRequired": task == "cue", "reviewRequired": True}

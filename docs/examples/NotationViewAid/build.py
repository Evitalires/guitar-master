#!/usr/bin/env python3
"""Build the three pages from the shared engine, then check them.

Edit notation-engine.js or a *-src.html file, then run:  python3 build.py
Each page is the source with /*ENGINE*/ replaced by the engine, so the pages cannot drift apart.
Checks: the page script passes `node --check`, and every getElementById id exists in the page.
"""
import pathlib, re, subprocess, sys

D = pathlib.Path(__file__).parent
engine = (D / "notation-engine.js").read_text(encoding="utf-8")
PAGES = {
    "notation-bench-src.html": "notation-bench.html",
    "etude-src.html": "etude.html",
    "guitar-learner-songs-src.html": "guitar-learner-songs.html",
}

ok = True
for src, out in PAGES.items():
    html = (D / src).read_text(encoding="utf-8")
    if "/*ENGINE*/" not in html:
        print(f"{src}: missing /*ENGINE*/ placeholder"); ok = False; continue
    built = html.replace("/*ENGINE*/", engine)
    (D / out).write_text(built, encoding="utf-8")
    script = re.search(r"<script>(.*?)</script>", built, re.S).group(1)
    tmp = D / ".check.js"
    tmp.write_text(script, encoding="utf-8")
    syntax = subprocess.run(["node", "--check", str(tmp)], capture_output=True, text=True)
    tmp.unlink()
    ids = set(re.findall(r'\bid="([^"]+)"', built))
    missing = sorted(set(re.findall(r'getElementById\("([^"]+)"\)', built)) - ids)
    good = syntax.returncode == 0 and not missing
    ok = ok and good
    print(f"{out:30} syntax {'ok' if syntax.returncode == 0 else 'FAILED'}   missing ids: {missing or 'none'}")
sys.exit(0 if ok else 1)

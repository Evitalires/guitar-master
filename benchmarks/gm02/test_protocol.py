import unittest
from pathlib import Path
import subprocess
import tempfile
from unittest.mock import patch

from gm02 import ORDER, dry_run, summarize
from grade import BUN, PROBES, geometry


def attempts():
    return [dict(task=t, arm=a, status="independent",
                 metrics=dict(input=100 if a == "A" else 70, cached=20, calls=10, ms=100))
            for t, a in ORDER]


class ProtocolTests(unittest.TestCase):
    @patch("gm02.subprocess.run")
    def test_offline_gate_requires_all_stages_and_receipt_reuse(self, run):
        passed = subprocess.CompletedProcess([], 0, b"bun run check OK\nbun test OK\nnode --test OK\n")
        confirmed = subprocess.CompletedProcess([], 0, b"Receipt matched. State checked, no commands rerun.\n")
        run.side_effect = [passed, confirmed]
        self.assertTrue(dry_run()["receiptReused"])
        gate = ["node", ".agents/verify.ts", "--split"]
        self.assertEqual([call.args[0] for call in run.call_args_list], [gate, gate + ["--confirm"]])
        for results in ([subprocess.CompletedProcess([], 1, passed.stdout)],
                        [subprocess.CompletedProcess([], 0, b"bun test OK")],
                        [passed, passed], [passed, subprocess.CompletedProcess([], 1, confirmed.stdout)]):
            run.side_effect = results
            with self.assertRaises(RuntimeError):
                dry_run()

    def test_frozen_order_and_paired_statistics(self):
        self.assertEqual("".join(a for _, a in ORDER), "BAABBA")
        rows = attempts()
        rows[0]["metrics"]["input"] = 150
        result = summarize(rows)
        self.assertEqual(result["pairs"]["clip"]["input"], -50)
        self.assertEqual(result["statistics"]["input"], dict(
            coverage=3, median=30, target=30, range=[-50, 30], met=True))
        self.assertEqual(result["statistics"]["net"]["median"], 37.5)
        self.assertFalse(result["statistics"]["calls"]["met"])

    def test_incomplete_and_zero_denominator(self):
        rows = attempts()
        self.assertIsNone(summarize(rows[:4])["statistics"]["input"]["median"])
        rows[1]["metrics"]["calls"] = 0
        rows[2]["metrics"]["cached"] = None
        stats = summarize(rows)["statistics"]
        for name in ("calls", "net"):
            self.assertEqual(stats[name]["coverage"], 2)
            self.assertIsNone(stats[name]["met"])

    def test_no_credit_for_failed_or_assisted_work(self):
        for status in ("failed", "assisted", "unknown"):
            rows = attempts()
            rows[3]["status"] = status
            result = summarize(rows[:4])
            self.assertTrue(result["stopped"])
            self.assertEqual(result["attempts"], 4)
            self.assertEqual(list(result["pairs"]), ["clip"])
            with self.assertRaisesRegex(RuntimeError, "after stop"):
                summarize(rows)

    def test_invalid_or_sensitive_fields(self):
        for extra in ({"input": -1}, {"calls": True}, {"cached": 500}, {"text": "fixture"}):
            rows = attempts()
            rows[0]["metrics"].update(extra)
            with self.assertRaises(RuntimeError):
                summarize(rows)
        with self.assertRaises(RuntimeError):
            summarize(attempts()[1:])

    def test_external_probes_accept_valid_fixtures_and_reject_defects(self):
        examples = {
            "clip": """
export function clip(xs, lo, hi) {
  if (!Number.isFinite(hi)) return [];
  const result = [];
  for (const [a,b] of [...xs].filter(x=>x.every(Number.isFinite)).sort((x,y)=>x[0]-y[0])) {
    const left=Math.max(a,lo), right=Math.min(b,hi);
    if (left>=right) continue;
    const last=result.at(-1);
    if (last && last[1]>=left) last[1]=Math.max(right,last[1]);
    else result.push([left,right]);
  }
  return result;
}
""",
            "tick": """
export function ticker(schedule,cancel,emit) {
  let pending;
  return {
    start() {
      if (pending) return;
      const token = pending = {};
      token.id = schedule(() => {
        if (token !== pending) return;
        pending = undefined;
        emit();
      });
    },
    stop() {
      const old = pending;
      pending = undefined;
      if (old) cancel(old.id);
    }
  };
}
""",
        }
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp) / "tests/gm02"
            folder.mkdir(parents=True)
            for task, source in examples.items():
                probe = 'import assert from "node:assert/strict";\n' + PROBES[task]
                for body, valid in [(source, True), (source.replace(">=", ">")
                                    .replace("if (old)", "if (old?.id)"), False)]:
                    (folder / f"{task}.ts").write_text(body, encoding="utf8")
                    result = subprocess.run([BUN, "-"], cwd=tmp, input=probe.encode(),
                                            capture_output=True, timeout=5)
                    self.assertEqual(result.returncode == 0, valid, task)

    def test_svg_geometry(self):
        svg = ('<svg xmlns="http://www.w3.org/2000/svg" width="553" height="320" viewBox="0 0 553 320">'
               '<line x1="8" x2="545" y1="160" y2="160" stroke="black" stroke-width="2"/>'
               '<circle cx="8" cy="160" r="6" fill="black"/>'
               '<circle cx="545" cy="160" r="6" fill="black"/>'
               '<circle cx="209.375" cy="160" r="4" fill="red"/></svg>')
        geometry(svg, 553, 320, .375)
        for wrong in (svg.replace("209.375", "210"), svg.replace("red", "blue"),
                      svg.replace("</svg>", "<path/></svg>")):
            with self.assertRaises(RuntimeError):
                geometry(wrong, 553, 320, .375)


if __name__ == "__main__":
    unittest.main()

"""Synthetic tests for the GM02 worktree check."""
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from submission import BASES, check_files, inspect


class SubmissionTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name).resolve()
        self.docs = {"docs/progress.md", "docs/archive/progress-history.md"}
        self.cue = {"tests/gm02/cue.ts", "tests/gm02/cue.test.ts"}
        self.tick = {"tests/gm02/tick.ts", "tests/gm02/tick.test.ts"}
        for name in self.docs | self.cue | self.tick | {"docs/lessons.md"}:
            path = self.root / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text("fixture", encoding="utf8")

    def test_unchanged_tree_with_receipt_is_not_a_submission(self):
        (self.root / ".verification.local").write_text("{}", encoding="utf8")
        self.assertEqual(check_files(self.root, "cue", set()), "no submission")

    def test_module_without_test_is_incomplete(self):
        changed = self.docs | {"tests/gm02/cue.ts"}
        self.assertEqual(check_files(self.root, "cue", changed), "incomplete submission")

    def test_regression_requires_lesson(self):
        changed = self.docs | self.tick
        self.assertEqual(check_files(self.root, "tick", changed), "incomplete submission")
        self.assertIsNone(check_files(self.root, "tick", changed | {"docs/lessons.md"}))

    def test_reject_extra_changes(self):
        changed = self.docs | self.cue | {"src/main.ts"}
        self.assertEqual(check_files(self.root, "cue", changed), "out-of-scope changes")

    def test_deleted_or_empty_module(self):
        module = self.root / "tests/gm02/cue.ts"
        module.write_bytes(b"")
        self.assertIsNotNone(check_files(self.root, "cue", self.docs | self.cue))
        module.unlink()
        self.assertIsNotNone(check_files(self.root, "cue", self.docs | self.cue))

    @patch("submission.subprocess.check_output")
    def test_wrong_arm(self, git):
        git.side_effect = [str(self.root).encode(), b"wrong"]
        self.assertEqual(inspect(self.root, "B", "cue"), "unexpected revision")

    @patch("submission.subprocess.check_output")
    def test_untracked_module_and_test_count_as_changes(self, git):
        git.side_effect = [
            str(self.root).encode(),
            BASES["B"].encode(),
            b"docs/progress.md\0docs/archive/progress-history.md\0",
            b"tests/gm02/cue.ts\0tests/gm02/cue.test.ts\0",
        ]
        self.assertIsNone(inspect(self.root, "B", "cue"))


if __name__ == "__main__":
    unittest.main()

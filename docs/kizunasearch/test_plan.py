"""Offline checks for the execution packet. No Cursor or database commands."""

import copy
import hashlib
import json
import re
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

import plan


class PlanTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.queue = plan.data(plan.HERE / "queue.json")
        cls.jobs, cls.level = plan.validate(cls.queue)
        cls.revision = plan.fingerprint(cls.jobs)

    def setUp(self):
        self.ledger = {"revision": self.revision, "accepted": {}, "active": None}

    def test_every_worker_has_a_single_decided_brief(self):
        count = 0
        for job in self.jobs.values():
            if job["owner"] == "operator":
                with self.assertRaises(ValueError):
                    plan.render(job, "preview", "preview")
                continue
            text = plan.render(job, "preview", "preview")
            worker, controller = text.split("\nRETURN FORMAT\n")
            for label in ["PROJECT INSTRUCTIONS", "OBJECTIVE AND ACCEPTANCE", "VERIFICATION"]:
                self.assertEqual(worker.count("\n" + label + "\n"), 1)
            self.assertIn(plan.MODEL, controller)
            self.assertNotIn(plan.MODEL, worker)
            self.assertIn(job["title"], worker)
            self.assertIn(job["checks"][0], worker)
            self.assertIn("**Acceptance**", worker)
            count += 1
        self.assertEqual(count, 80)

    def test_serial_replay_never_skips_a_dependency(self):
        self.assertEqual(plan.progress(self.ledger, self.jobs, self.revision), ["OP01"])
        for key in self.jobs:
            ready = plan.progress(self.ledger, self.jobs, self.revision)
            self.assertIn(key, ready)
            self.ledger["active"] = key
            self.assertEqual(plan.progress(self.ledger, self.jobs, self.revision), [])
            self.ledger["active"] = None
            self.ledger["accepted"][key] = "test fixture"
        self.assertEqual(plan.progress(self.ledger, self.jobs, self.revision), [])

    def test_partner_listing_is_independent_of_security_testing(self):
        for key in self.jobs:
            if key == "OP05":
                continue
            self.assertIn(key, plan.progress(self.ledger, self.jobs, self.revision))
            self.ledger["accepted"][key] = "test fixture"
        self.assertIn("A03", self.jobs["Q01"]["needs"])
        self.assertEqual(plan.progress(self.ledger, self.jobs, self.revision), ["OP05"])

    def test_inconsistent_progress_is_refused(self):
        for change in [{"accepted": {"C05": "test"}}, {"accepted": {"OP01": " "}},
                       {"active": "OP15"}, {"revision": "old"}]:
            with self.assertRaises(ValueError):
                plan.progress({**self.ledger, **change}, self.jobs, self.revision)

    def test_duplicate_and_forward_dependencies_fail(self):
        for bad in (["OP01", "OP01"], ["F02"], ["F01"], ["INVALID"]):
            q = copy.deepcopy(self.queue)
            q["jobs"][1]["needs"] = bad
            with self.assertRaisesRegex(ValueError, "dependency"):
                plan.validate(q)

    def test_scope_and_command_drift_fail(self):
        for field, val in [("paths", ["unlisted"]), ("checks", ["unapproved"])]:
            q = copy.deepcopy(self.queue)
            q["jobs"][1][field] = val
            with self.assertRaisesRegex(ValueError, "drift"):
                plan.validate(q)

    def test_unordered_writers_fail_even_in_nested_folders(self):
        q = copy.deepcopy(self.queue)
        j = q["jobs"][3]
        self.assertEqual(j["id"], "F03")
        original = plan.section
        j["paths"].append("crates/extra.rs")

        def overlapping(job):
            intro, body = original(job)
            if job["id"] == "F03":
                body = body.replace("`tools/checks/F03.json`.", "`tools/checks/F03.json`, `crates/extra.rs`.")
            return intro, body

        with patch.object(plan, "section", overlapping):
            with self.assertRaisesRegex(ValueError, "Unordered writers"):
                plan.validate(q)

    def test_control_settings_and_json_keys(self):
        for field, val in [("model", "auto"), ("max_concurrent_runs_per_checkout", 2)]:
            with self.assertRaisesRegex(ValueError, "controller"):
                plan.validate({**self.queue, field: val})
        with self.assertRaisesRegex(ValueError, "Duplicate key"):
            json.loads('{"x":1,"x":2}', object_pairs_hook=plan.unique)

    def test_resolved_paths_stay_inside_root(self):
        with TemporaryDirectory() as folder:
            root = Path(folder).resolve()
            (root / "escape").symlink_to(root.parent)
            for p in ("../private", "/private", "escape/file", ""):
                with self.assertRaises(ValueError):
                    plan.inside(root, p)

    def test_checkouts_and_instructions_must_match(self):
        with TemporaryDirectory() as folder:
            root = Path(folder).resolve()
            (root / ".git").mkdir()
            (root / "CONVENTIONS.md").write_text("Local instructions\n", encoding="utf-8")
            cfg = {"root": str(root), "target": "local:kizunasync/kizunasearch",
                   "baseline": "fixture", "rules": {}}

            remote = ""

            def local_git(*args):
                return {("rev-parse", "--show-toplevel"): str(root),
                        ("remote",): "origin" if remote else "",
                        ("remote", "get-url", "origin"): remote,
                        ("rev-parse", "HEAD"): "fixture"}[args]

            with patch.object(plan, "ROOT", root), patch.object(plan, "git", local_git):
                with self.assertRaisesRegex(ValueError, "Review instructions"):
                    plan.bind(cfg, self.jobs["F01"])
                cfg["rules"]["CONVENTIONS.md"] = hashlib.sha256((root / "CONVENTIONS.md").read_bytes()).hexdigest()
                self.assertIn("CONVENTIONS.md:1-1", plan.bind(cfg, self.jobs["F01"]))
                for prefix in ("https://github.com/", "git@github.com:", "ssh://git@github.com/"):
                    remote = prefix + "kizunasync/kizunasearch.git"
                    self.assertIn("CONVENTIONS.md:1-1", plan.bind(cfg, self.jobs["F01"]))
                remote = "git@github.com:kizunasync/kizunasync.git"
                with self.assertRaisesRegex(ValueError, "Wrong KizunaSearch remote"):
                    plan.bind(cfg, self.jobs["F01"])
                remote = ""
                (root / ".gstack").mkdir()
                with self.assertRaisesRegex(ValueError, "staging workspace"):
                    plan.bind(cfg, self.jobs["F01"])

    def test_levels_and_product_examples(self):
        index = plan.read(plan.HERE / "README.md")
        rows = re.findall(r"\| (\d+) \| ([A-Z][A-Z0-9, ]*) (?=\|)", index)
        self.assertEqual({key: int(level) for level, ids in rows for key in ids.split(", ")}, self.level)
        fixture = plan.data(plan.HERE / "reference/rust-probe/config.json")
        examples = re.findall(r"(?ms)^```json\n(.*?)^```$", plan.read(plan.ROOT / "PLAN.md"))
        self.assertEqual(json.loads(examples[0]), fixture)
        self.assertEqual(json.loads(examples[1])["radius_m"], 1000)


if __name__ == "__main__":
    unittest.main(verbosity=2)

#!/usr/bin/env python3
"""Run the reviewed local command list and save private, bounded evidence."""
import json
import os
from pathlib import Path
import re
import shutil
import signal
import subprocess
import sys
import tempfile
import time

ROOT = Path(__file__).resolve().parents[1]
CHECKS = ROOT / "tools/checks"
MAX_BYTES = 2_000_000
SUITES = {
    "rust": ["cargo", "test", "--workspace", "--locked", "--offline"],
    "release": ["cargo", "test", "--workspace", "--locked", "--offline", "--release"],
    "matcher": ["node", "--test", "docs/tests/search.test.mjs"],
    "planner": ["node", "--test", "packages/cli/planner.test.mjs"],
    "workflows": ["node", "--test", "packages/cli/workflows.test.mjs"],
    "site": ["node", "--test", "docs/tests/site.test.mjs"],
    "demos": ["node", "--test", "docs/tests/demos.test.mjs"],
    "session": ["node", "--test", "packages/cli/session.test.mjs"],
    "review": ["node", "--test", "packages/cli/review.test.mjs"],
    "refresh": ["node", "--test", "packages/cli/refresh.test.mjs"],
    "snippets": ["node", "--test", "packages/cli/snippets.test.mjs"],
    "reader": ["node", "--test", "packages/cli/reader.test.mjs"],
    "web": ["node", "scripts/verify.mjs"],
    "javascript": ["node", "--test", "sdks/javascript/client.test.mjs"],
    "python": ["python3", "-B", "-m", "unittest", "discover", "-s", "sdks/python"],
    "runtime": ["node", "--test", "tests/conformance/runtime.test.mjs"],
}


def select(job, config):
    if not re.fullmatch(r"[A-Z]+[0-9]{2}", job) or job != config.get("id"):
        raise ValueError("Invalid job identifier")
    cases = config.get("cases")
    if not isinstance(cases, list) or not cases:
        raise ValueError("No checks selected")
    for item in cases:
        name = item["suite"]
        if name not in SUITES or item["argv"] != SUITES[name] or not isinstance(item["minimum"], int) or item["minimum"] <= 0:
            raise ValueError("Unreviewed check")
        if shutil.which(item["argv"][0]) is None:
            raise FileNotFoundError(item["argv"][0])
        cwd = ROOT / "docs" if name == "web" else ROOT
        for arg in item["argv"]:
            if "/" in arg:
                file = (cwd / arg).resolve(strict=True)
                if ROOT not in file.parents:
                    raise ValueError("Path outside the checkout")
    return cases


def run(argv, cwd, dest, timeout):
    env = {k: v for k, v in os.environ.items() if k in {"HOME", "PATH", "TMPDIR", "LANG", "RUSTUP_HOME", "CARGO_HOME"}}
    env.update(CARGO_NET_OFFLINE="true", NO_COLOR="1", PYTHONDONTWRITEBYTECODE="1")
    with dest.open("xb") as stream:
        child = subprocess.Popen(argv, cwd=cwd, stdin=subprocess.DEVNULL, stdout=stream,
                                 stderr=subprocess.STDOUT, env=env, start_new_session=True)
        deadline = time.monotonic() + timeout
        while child.poll() is None:
            if time.monotonic() > deadline or stream.tell() > MAX_BYTES:
                try:
                    os.killpg(child.pid, signal.SIGKILL)
                except ProcessLookupError:
                    pass
                child.wait()
                return 124 if time.monotonic() > deadline else 125
            time.sleep(0.02)
        return 125 if stream.tell() > MAX_BYTES else child.returncode


def counts(log):
    total = [0, 0, 0]
    for line in log.splitlines():
        if match := re.search(r"test result: .*? (\d+) passed; (\d+) failed; (\d+) ignored", line):
            total = [n + int(extra) for n, extra in zip(total, match.groups())]
        elif match := re.search(r"(?:ℹ|#) (pass|fail|skipped|cancelled|todo) (\d+)", line):
            total[{"pass": 0, "fail": 1}.get(match[1], 2)] += int(match[2])
        elif match := re.match(r"Ran (\d+) tests? in", line):
            total[0] += int(match[1])
        elif match := re.match(r"(\d+) public pages, crawl files", line):
            total[0] += int(match[1])
        elif match := re.search(r"skipped=(\d+)", line):
            total[2] += int(match[1])
            total[0] -= int(match[1])
    return total


def self_test(directory):
    tmp = Path(directory)
    for job, item in [("X00", []), ("../", [{}]), ("X00", [{"suite": "invalid"}]),
                      ("X00", [{"suite": "rust", "argv": ["cargo", "publish"], "minimum": 1}])]:
        try:
            select(job, {"id": job, "cases": item})
        except ValueError:
            continue
        raise RuntimeError("An unreviewed check was accepted")
    for i, (script, status) in enumerate([("print('ok')", 0), ("raise SystemExit(1)", 1),
                                           ("import time;time.sleep(3)", 124)]):
        result = run([sys.executable, "-B", "-c", script], tmp, tmp / str(i), 0.5)
        if result != status:
            raise RuntimeError("Incorrect child status")
    if counts("Ran 0 tests in 0.001s") != [0, 0, 0] or counts("ℹ pass 1\nℹ fail 1") != [1, 1, 0]:
        raise RuntimeError("Invalid test discovery")
    print("Runner self-test passed")


def main(job):
    os.umask(0o077)
    directory = Path(tempfile.mkdtemp(prefix="kizunasearch-verify-")).resolve()
    if ROOT in directory.parents:
        raise ValueError("Use a temporary directory outside the repository")
    print("Evidence", directory, flush=True)
    if job == "--self-test":
        self_test(directory)
        return 0
    if not re.fullmatch(r"[A-Z]+[0-9]{2}", job):
        raise ValueError("Invalid job identifier")
    path = CHECKS / (job + ".json")
    if path.resolve() != path or not path.is_file():
        raise ValueError("No reviewed checks for " + job)
    cases = select(job, json.loads(path.read_text()))
    results = []
    for i, item in enumerate(cases):
        name = item["suite"]
        dest = directory / f"{i}-{name}.log"
        status = run(item["argv"], ROOT / "docs" if name == "web" else ROOT, dest, 180)
        with dest.open("rb") as stream:
            passed, failed, skipped = counts(stream.read(MAX_BYTES).decode(errors="replace"))
        unhandled = status != 0 and not failed
        ok = status == 0 and not failed and not skipped and passed >= item["minimum"]
        evidence = dict(suite=name, status=status, passed=passed, failed=failed, skipped=skipped, unhandled=unhandled, ok=ok)
        results.append(evidence)
        print(json.dumps(evidence))
    (directory / "results.json").write_text(json.dumps(results, indent=2))
    return 0 if all(row["ok"] for row in results) else 1


if __name__ == "__main__":
    try:
        sys.exit(main(sys.argv[1] if len(sys.argv) == 2 else ""))
    except (OSError, KeyError, TypeError, ValueError) as error:
        sys.exit(str(error))

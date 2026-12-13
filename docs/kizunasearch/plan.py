"""Validate the KizunaSearch execution plan and print one worker brief. No launcher calls."""

import argparse
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path, PurePosixPath

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
MODEL = "grok-4.7[context=500k,reasoning_effort=xhigh,fast=true]"
REPOSITORY = "kizunasync/kizunasearch"
INSTRUCTIONS = ("AGENTS.md", "CLAUDE.md", "CONVENTIONS.md", "DESIGN.md")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def read(path):
    return path.read_text(encoding="utf-8")


def unique(pairs):
    result = {}
    for key, value in pairs:
        require(key not in result, "Duplicate key " + key)
        result[key] = value
    return result


def data(path):
    return json.loads(read(path), object_pairs_hook=unique)


def inside(root, name):
    p = PurePosixPath(name)
    require(bool(p.parts) and not p.is_absolute() and ".." not in p.parts, "Unsafe path")
    path = root / p
    require(root in path.resolve().parents and path.resolve() == path, "Untrusted path " + name)
    return path


def overlap(a, b):
    x, y = PurePosixPath(a), PurePosixPath(b)
    return x == y or x in y.parents or y in x.parents


def section(job):
    name = job["plan"]
    require(re.fullmatch(r"plans/\d\d-[a-z-]+\.md", name), "Invalid plan name")
    page = read(inside(HERE, name))
    parts = re.split(r"(?m)^## ", page)
    head = job["id"] + " " + job["title"]
    body = [item for item in parts[1:] if item.splitlines()[0] == head]
    require(len(body) == 1, "Missing or repeated section " + head)
    return parts[0].strip(), "## " + body[0].strip()


def validate(manifest):
    require(manifest["version"] == 1 and manifest["project"] == REPOSITORY,
            "Wrong queue format or repository")
    require(manifest["model"] == MODEL and manifest["controller"] == "cursor-developer"
            and manifest["max_concurrent_runs_per_checkout"] == 1, "Unexpected controller policy")
    jobs, ancestors, waves = {}, {}, {}
    for job in manifest["jobs"]:
        key = job["id"]
        require(re.fullmatch("[A-Z]{1,4}[0-9]{2}", key) and key not in jobs, "Invalid ID " + key)
        deps = job["needs"]
        require(len(deps) == len(set(deps)) and all(d in jobs for d in deps),
                key + " has an unknown, repeated or out-of-order dependency")
        require(bool(deps) == (key != "OP01"), "Only OP01 may start the queue")
        parents = set(deps)
        for d in deps:
            parents.update(ancestors[d])
        ancestors[key] = parents
        waves[key] = 1 + max((waves[d] for d in deps), default=0)
        operator = key.startswith("OP")
        require(job["owner"] == ("operator" if operator else "cursor-developer"), key + " owner")
        _, text = section(job)
        require("**Acceptance**" in text and len(text.split("**Acceptance**")[1].strip()) > 30,
                key + " lacks acceptance evidence")
        listed = re.findall(r"`([A-Z]+[0-9]{2})`", text.split("\n\n")[1])
        require(listed == deps, key + " dependency drift")
        if operator:
            require(not job["paths"] and not job["checks"], key + " is operator only")
        else:
            require(job["paths"] and len(set(job["paths"])) == len(job["paths"]), key + " scope")
            expected = "python3 -B tools/verify.py " + ("--self-test" if key == "F01" else key)
            require(job["checks"] == [expected] and "\n" + expected + "\n" in text,
                    key + " verification drift")
            owned = text.split("**Owned paths**\n\n")[-1].split("\n\n")[0]
            require(re.findall(r"`([^`]+)`", owned) == job["paths"], key + " scope drift")
            for path in job["paths"]:
                inside(ROOT, path)
                require(not path.startswith((".git/", ".context/", ".env", "docs/kizunasearch/")),
                        key + " disallowed scope")
                for other, prior in jobs.items():
                    if other not in parents:
                        require(not any(overlap(path, p) for p in prior["paths"]),
                                "Unordered writers " + key + " and " + other + " at " + path)
        jobs[key] = job
    listed = [k for p in sorted((HERE / "plans").glob("*.md"))
              for k in re.findall(r"(?m)^## ([A-Z]+\d\d) ", read(p))]
    require(list(jobs) == listed, "Queue and subplan headings differ")
    require(list(jobs)[-1] == "OP16" and jobs["OP16"]["needs"] == ["OP15"], "Website gates")
    require(set(jobs) - ancestors["OP16"] == {"OP05", "OP16"}, "Unconnected release work")
    return jobs, waves


def fingerprint(jobs):
    files = [ROOT / "PLAN.md", ROOT / "CONVENTIONS.md", HERE / "queue.json", HERE / "plan.py"]
    files += sorted(HERE.glob("*.md"))
    files += sorted({HERE / j["plan"] for j in jobs.values()})
    digest = hashlib.sha256()
    for path in files:
        digest.update(str(path.relative_to(ROOT)).encode() + b"\0")
        digest.update(hashlib.sha256(path.read_bytes()).digest())
    return digest.hexdigest()


def progress(ledger, jobs, revision):
    require(ledger.get("revision") == revision, "Ledger does not match this plan")
    done = ledger["accepted"]
    require(isinstance(done, dict), "Missing acceptance index")
    for key, evidence in done.items():
        require(key in jobs and isinstance(evidence, str) and evidence.strip(),
                "Invalid acceptance record for " + key)
        require(set(jobs[key]["needs"]) <= set(done), "Missing acceptance prerequisite for " + key)
    active = ledger["active"]
    choices = [key for key, j in jobs.items() if key not in done and set(j["needs"]) <= set(done)]
    require(active is None or active in choices, "Invalid active entry")
    return [] if active else choices


def git(*args):
    return subprocess.run(["git", "-C", str(ROOT), *args], check=True, text=True,
                          stdout=subprocess.PIPE, stderr=subprocess.PIPE).stdout.strip()


def bind(ledger, job):
    require(ledger.get("root") == str(ROOT), "Ledger root mismatch")
    require((ROOT / ".git").is_dir() and not (ROOT / ".git").is_symlink(), "Use a main checkout")
    require(git("rev-parse", "--show-toplevel") == str(ROOT), "Different Git root")
    require(not (ROOT / ".gstack").exists() and not (ROOT / "gstack-ship").exists(),
            "Refusing the unrelated staging workspace")
    if git("remote"):
        url = git("remote", "get-url", "origin").removesuffix(".git")
        prefixes = ("https://github.com/", "git@github.com:", "ssh://git@github.com/")
        require(url in {prefix + REPOSITORY for prefix in prefixes}, "Wrong KizunaSearch remote")
    else:
        require(ledger.get("target") == "local:" + REPOSITORY, "Confirm the offline repository")
    require(ledger.get("baseline") == git("rev-parse", "HEAD"), "Recheck the integration baseline")
    folders = {ROOT}
    for path in job["paths"]:
        target = inside(ROOT, path)
        folders.update(p for p in target.parents if p == ROOT or ROOT in p.parents)
        if path.endswith("/"):
            folders.add(target)
            for name in INSTRUCTIONS:
                folders.update(f.parent for f in target.rglob(name))
    refs = []
    for name in INSTRUCTIONS:
        paths = sorted(p / name for p in folders if (p / name).exists())
        if not paths:
            refs.append(name + " is absent in scope.")
        for p in paths:
            rel = str(p.relative_to(ROOT))
            content = read(inside(ROOT, rel))
            require(content.strip() and ledger.get("rules", {}).get(rel) ==
                    hashlib.sha256(p.read_bytes()).hexdigest(), "Review instructions in " + rel)
            refs.append(f"Read {rel}:1-{len(content.splitlines())} before editing.")
    return "\n".join(refs)


def render(job, root, refs):
    require(job["owner"] == "cursor-developer", "Operator checkpoint, no worker brief")
    context, body = section(job)
    return f"""WORKING DIRECTORY
{root}

PROJECT INSTRUCTIONS
{refs}
CONVENTIONS.md:7-23 governs ownership, language, comments and authorization.
CONVENTIONS.md:25-59 governs Rust bounds, errors, safety and quality checks.
CONVENTIONS.md:61-75 governs tests, data access, UI and commit restrictions.
Read PLAN.md, docs/kizunasearch/contracts.md, and docs/kizunasearch/{job['plan']}.
Follow the supplied technical decisions. Report a missing decision verbatim to the orchestrator.

FORBIDDEN
No MCP calls, external research, delegation, credential reads, paid calls or network writes.
No typecheck, deployment, migration application, database reset, teardown, destructive changes,
Git history operations, worktrees, commits or pushes. No changes outside the listed paths.

CONCURRENT EDITORS
Compare git status --short, git diff --stat, untracked files and modification times to the supplied
baseline before editing. Stop on unexpected changes. Only one Cursor run may use this checkout.

OBJECTIVE AND ACCEPTANCE
{context}

{body.split('**Verification**')[0].strip()}

FORMAT AND GATES
Work in English. Use the approved dependency pins and existing formatting. Add behavior and
negative controls in scope. If a feature Markdown path is listed, include its release-specific
reference, example, permissions, expected result and recovery. Register only the reviewed local
tests in the assigned checks file. Keep real target and paid proofs with the operator.

VERIFICATION
{chr(10).join(job['checks'])}

RETURN FORMAT
Return changed paths, commands with exit codes and counts, deviations, exact blockers,
unexpected facts and sanitized failure output. The controller verifies all evidence independently.

CONTROLLER NOTES
Use cursor-developer and the installed cursor-run.sh launcher. CURSOR_MODEL='{MODEL}'.
Do not fall back. Omit RETURN FORMAT and CONTROLLER NOTES from the Cursor prompt.
Retain the private run directory and session. Report usage, retries and effective model evidence."""


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("action", choices=("check", "ready", "preview", "brief"))
    ap.add_argument("job", nargs="?")
    ap.add_argument("--ledger", type=Path)
    args = ap.parse_args()
    jobs, waves = validate(data(HERE / "queue.json"))
    revision = fingerprint(jobs)
    if args.action == "check":
        n = sum(j["owner"] == "cursor-developer" for j in jobs.values())
        print(f"{len(jobs)} jobs, {n} worker briefs, {len(jobs)-n} operator gates, {max(waves.values())} levels")
        print("Plan SHA-256", revision)
        return
    if args.action == "preview":
        require(args.job in jobs, "Choose a worker ID")
        print("PREVIEW ONLY. No execution authorization.\n")
        print(render(jobs[args.job], "Unbound planning preview", "Resolve current instructions at handoff."))
        return
    ledger = data(args.ledger) if args.ledger else {"revision": revision, "accepted": {}, "active": None}
    ready = progress(ledger, jobs, revision)
    if args.action == "ready":
        if ledger["active"]:
            print("In progress", ledger["active"])
        for key in ready:
            print(key, jobs[key]["owner"], jobs[key]["title"])
        return
    require(args.ledger and args.job in ready, "Missing ledger, active run or unmet prerequisite")
    job = jobs[args.job]
    require(job["owner"] == "cursor-developer", "Operator checkpoint, no worker brief")
    print(render(job, str(ROOT), bind(ledger, job)))


if __name__ == "__main__":
    try:
        main()
    except (ValueError, KeyError, OSError, IndexError, TypeError, subprocess.CalledProcessError) as exc:
        print("Plan rejected:", exc, file=sys.stderr)
        sys.exit(2)

# Running a cursor-developer job

Use this guide after the owner authorizes implementation. The [queue](queue.json) contains 80 Cursor jobs and 16 operator checkpoints. An operator checkpoint is never a Cursor prompt. The orchestrator owns product decisions, provider choice, external access, analysis of failures, independent verification and release actions. The worker executes a decided brief in English through the local launcher.

## Establish the correct checkout

The planning workspace started on a gstack baseline. Its project files, unrelated Git history, CI, license and changelog do not belong to KizunaSearch. The local KizunaSearch planning repository is an independent checkout with no remote. Its [history note](history.md) explains the simulated dates. Do not publish the simulated history as upstream development.

For the eventual product checkout, confirm the real root and intended origin with `git rev-parse --show-toplevel`, `git status --short --branch` and a local inspection of the origin. Never print a URL containing credentials. Verify any existing source before transferring files. The approved initial inventory is the root plan, conventions, KizunaSearch documentation and the standalone cmdk source including its lockfile and sample environment template. The review's reference snapshots are test material. Never import build products, node_modules, personal agent configuration, logs or secrets. Preserve the target's own instructions.

Check [the work agreement](../../CONVENTIONS.md#working-agreement). Review every applicable AGENTS.md, CLAUDE.md, CONVENTIONS.md and DESIGN.md including rules nearer to a changed file. Record exact file hashes and line ranges. Read the owner's current writing rules when the task produces human-facing text. Prepare the exact dependency versions, contracts, source examples and approved commands the job needs. If a decision is missing, the orchestrator supplies it before dispatch.

## Verify the installed controller

The installed controller is named `cursor-developer`. Its host is responsible for running `cursor-agent`. The bare executable name `agent` can resolve to another program on this machine. The controller's own model and the Cursor execution model serve different purposes.

| Evidence checked on 12 December 2026 | What to use |
| --- | --- |
| `~/.claude/agents/cursor-developer.md:28-62` | Execution-only authority, no MCP, no delegation, no destructive work or Git worktrees. |
| `~/.claude/agents/cursor-developer.md:74-96` | Parameterized Grok selector, private run directory, headless launcher protocol and one run per repository. |
| `~/.claude/agents/cursor-developer.md:97-116` | Independent verification, same-chat follow-up, stopping conditions and handoff evidence. |
| `~/.claude/scripts/cursor-run.sh:21-56` | Model override, per-run configuration, deny rules, JSON output, workspace and resume. |
| `~/.claude/scripts/cursor-preamble.md:5-26` | Execution limits and the terminal REPORT block. |

The local CLI reported `2026.12.10-bbb5732`. Its model list exposed Grok 4.7 Extra High Fast and its help supports bracketed variants. The launcher supplies the exact selector below. [Cursor parameters](https://cursor.com/docs/cli/reference/parameters), [headless execution](https://cursor.com/docs/cli/headless), [the changelog](https://cursor.com/docs/cli/changelog) and [model availability](https://cursor.com/docs/models-and-pricing) give the vendor context. Verify actual access at execution. No model inference was purchased to prepare this plan.

```sh
cursor-agent --version
cursor-agent --help
cursor-agent models
export CURSOR_MODEL='grok-4.7[context=500k,reasoning_effort=xhigh,fast=true]'
```

This variant requests **Grok 4.7 500K Extra High Fast in Max mode**. Max context is selected through the variant. Do not add an invented Max flag or replace the selector with the shorter model ID. Check the resolved model metadata in the run's private configuration, including the context and Fast selection. Report any mismatch or unavailable evidence. Do not accept an unverified fallback. A 500K window is capacity. Send the specific sources and contracts the job needs.

## Track progress privately

Use `python3 -B docs/kizunasearch/plan.py check` to validate the queue and obtain its SHA-256. Keep a separate UTF-8 JSON ledger outside the repository. The following is a schema example. Empty fields cannot authorize execution.

```json
{
  "revision": "",
  "root": "",
  "target": "",
  "baseline": "",
  "rules": {},
  "accepted": {},
  "active": null
}
```

Set `revision` to the reported plan digest, `root` to the physical checkout and `baseline` to its current Git HEAD. In an approved isolated checkout without an origin, use `local:kizunasync/kizunasearch` for `target`. With a remote, the renderer verifies the GitHub owner and name. Map each applicable instruction path to its reviewed SHA-256 in `rules`. Map each accepted ID to its private evidence path in `accepted`. Do not place credentials or raw transcripts in this file.

For uncommitted work, also capture the current changed and untracked file inventory, sizes, modification times and hashes before each job. HEAD alone cannot identify these changes. A single orchestrator controls the checkout and ledger. The tool validates dependency order and checks for an active run. It cannot grant authorization, authenticate a test result, lock a checkout or reserve budget.

```sh
python3 -B docs/kizunasearch/plan.py ready --ledger "$LEDGER"
python3 -B docs/kizunasearch/plan.py preview F01
python3 -B docs/kizunasearch/plan.py brief F01 --ledger "$LEDGER"
```

After OP01 has actual evidence, generate F01's brief. Read it in full before handing it to the controller. Include the approved pin sheet, relevant local instruction summary, timestamps, scope and any exact copy under PROJECT INSTRUCTIONS. Keep private settings out of the prompt. Record the accepted baseline, reserve the one active slot and set `active` before dispatch. Updating this ledger is a manual orchestration step. Never paste a preview as a runnable brief.

Changes to the plan invalidate the ledger fingerprint. Compare changed inputs and their dependents. Carry forward evidence only for unchanged inputs and checks at the same candidate. Release a slot after the process has ended and the controller has reconciled its output. Mark a job accepted only after independent verification. A blocked job remains unaccepted, with the reason and next evidence recorded separately.

## Controller protocol

The following commands describe what the installed controller does. The operator gives it a complete brief. The controller creates a private run directory and writes only the worker section to `brief.md`. Strip RETURN FORMAT and CONTROLLER NOTES. Preserve all other decisions. Use distinct run directories outside the checkout. The launcher's headless flags rely on local permissions and controller discipline. They do not provide a security boundary. Review the installed launcher, deny rules, environment and allowed test programs before use.

```sh
"$HOME/.claude/scripts/cursor-run.sh" start "$REPO" "$RUN"
"$HOME/.claude/scripts/cursor-run.sh" wait "$RUN" 540
"$HOME/.claude/scripts/cursor-run.sh" result "$RUN"
```

Repeat the wait while the launcher reports running. The controller waits without editing or reading other files. Collect the result after termination. At three hours stop the controller-owned run using its documented stop action and confirm termination. Never stop unrelated processes. Capture status, effective model, duration, token usage and run number privately. Do not infer a price from token counts alone.

A successful attempt requires exit 0, a success subtype, a false error flag and a complete terminal REPORT. The controller checks the actual status, diff, new files and scope. It independently repeats the reviewed verification commands. If there is a failure, send the exact failing case and decision back to the same chat.

```sh
"$HOME/.claude/scripts/cursor-run.sh" resume "$RUN" "$FOLLOWUP"
```

Use the original model and run directory on every resume. Reiterate the relevant scope and rules because follow-ups do not automatically prepend the original contract. Stop after three resumes on the same failure, or earlier for missing authority, instructions, quota or a decision. Keep partial work intact. Do not let the worker fix unrelated findings. Report any web access, MCP use, delegation or out-of-scope edit as a deviation.

## Integrate independent work

On one repository the controller permits only one active job. For authorized parallel work use separate ordinary clones of the same verified baseline. No linked worktrees. Allocate disjoint paths and separate run directories. Keep one dependency installation, one database integration lane and one release assembly at a time. Resource limits can be raised after observing contention. A remote approval can proceed while an unrelated offline job runs.

The integration owner compares base and output hashes before importing only the reviewed files. Include new files in the review. Never auto-resolve an overlap. Re-run shared tests after integration and keep a list of evidence invalidated by later edits. Neither a worker report nor a successful process exit is release acceptance.

## Example of an evidence record

Write the job ID, input digest, target class, checkout identity, physical file inventory, effective model, commands, exit statuses, exact case counts, skipped lanes, raw failure location, reviewer and unresolved decisions. Keep secret-bearing material out of reports. An operator checkpoint also records approval scope and real-world outcomes. The [source review](review.md) demonstrates why a passing prototype can still have release blockers.

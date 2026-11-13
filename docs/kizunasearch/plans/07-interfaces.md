# Give people and agents the same operations

[Execution index](../README.md) · [Shared instructions](../../../CONVENTIONS.md) · [Verification](../verification.md)

One Rust service layer implements the [operation matrix](../../../PLAN.md#shared-operations-and-deployment). Thin transports translate authentication, parameters and results. A successful install from an authorized source needs inspection, preview and approved application. Connection and consent are separate when there is no profile. A provider login is never implied by the presence of a target reference.

Use the KizunaSync terminal pattern for an interactive wizard and returning control panel. Keep Supabase CLI v3's separation of caller, output format and project. The [terminal contract](../../../PLAN.md#terminal-behavior) defines precedence and exit codes. Keep the human path keyboard-operable without colors or a full-screen terminal.

Implement the MCP product code and offline message fixtures as source. The execution controller forbids using MCP tools. The orchestrator conducts the live protocol check. A request to an MCP tool goes through the same authorization and approval logic as an HTTP action.

## I01 Route shared operations and jobs

Assign this work to `cursor-developer`. It depends on `R06`, `A01`, `C05`.

**Owned paths**

`crates/kizunasearch-runtime/src/service/`, `tests/interfaces/service/`, `tools/checks/I01.json`, `docs/content/features/I01.md`.

1. Create the dispatch boundary for the operation catalog. Carry caller, connection, authorization, target, operation and request ID explicitly. Separate draft, preview, approval and job handles. Persist only the minimum plan inputs needed for revalidation.
2. Implement bounded status polling and cancellation. Cancel work before commit when possible. After submission, reconcile and return the observed phase. Do not report cancellation as a rollback.

**Acceptance**

- Replay the same fixtures through in-process commands with read-only, installer and application roles. A repeated request returns the same job. Revoking access before polling denies the next operation.

**Verification**

```sh
python3 -B tools/verify.py I01
```

## I02 Parse explicit targets and choose interaction mode

Assign this work to `cursor-developer`. It depends on `I01`.

**Owned paths**

`crates/kizunasearch-cli/src/args/`, `crates/kizunasearch-cli/src/target/`, `tests/cli/target/`, `tools/checks/I02.json`, `docs/content/features/I02.md`.

1. Use clap for the command tree. Apply workdir, environment and project discovery in the documented order. Resolve local, linked Cloud, explicit reference and self-hosted profile. Treat an explicit remote as separate from a launch address.
2. Derive caller, format, TTY and write authorization independently. A bare unattended invocation shows machine-readable help. Never ask a pipe to confirm. Support the exact flags in the product plan and reject incompatible combinations.

**Acceptance**

- Exercise nested projects, missing config, stale links, ambiguous local versus Cloud, explicit project without a workdir, an agent in a pseudo-terminal, a pipe and CI. No branch silently targets a remote write.

**Verification**

```sh
python3 -B tools/verify.py I02
```

## I03 Produce terminal, JSON and streaming output

Assign this work to `cursor-developer`. It depends on `I02`.

**Owned paths**

`crates/kizunasearch-cli/src/output/`, `tests/cli/output/`, `tools/checks/I03.json`, `docs/content/features/I03.md`.

1. Render text, json and stream-json with stable versioned results. Send diagnostics to stderr. Emit exactly one terminal event after progress. Honor color preferences and refuse interactive prompting in structured output.
2. Use the approved copy and fixed diagnostic links. Mark returned field names and row content as data. Redact secrets before serialization, including nested provider errors. Assign exit 0, 1 or 2 by the terminal contract.

**Acceptance**

- Parse captured stdout byte for byte. Exercise invalid config, failed check, approval required, successful no-op and interrupted verification. No ANSI escapes, duplicate terminal result or implicit success for a skipped required check.

**Verification**

```sh
python3 -B tools/verify.py I03
```

## I04 Implement the setup wizard and control panel

Assign this work to `cursor-developer`. It depends on `I03`.

**Owned paths**

`crates/kizunasearch-cli/src/tui/`, `tests/cli/tty/`, `tools/checks/I04.json`, `docs/content/features/I04.md`.

1. Render the selected target, role and capabilities before any editing. Support table search, multiselect, indexed fields, weights, exposure summary, review, export and explicit apply. Show the SQL and lock implications before confirmation.
2. Use init for a fresh project and configure for a saved one. Restore terminal state on interruption. Keep an unsaved draft in process and ask before replacing a file. A cancelled review performs no write.

**Acceptance**

- Drive a real pseudo-terminal with arrows, Enter, Escape, no color and narrow width. Compare the resulting normalized config to the shop fixture. Reopen a configured project and edit only one weight.

**Verification**

```sh
python3 -B tools/verify.py I04
```

## I05 Connect unattended maintenance and search

Assign this work to `cursor-developer`. It depends on `I04`, `A04`.

**Owned paths**

`crates/kizunasearch-cli/src/main.rs`, `crates/kizunasearch-cli/src/commands/`, `tests/cli/commands/`, `tools/checks/I05.json`, `docs/content/features/I05.md`.

1. Wire the operation matrix into the binary. Include login, inspect, configure, plan, export, migration, apply, status, doctor, lint, search, upgrade, deprovision and disconnect. Provide the config, role, index and search flags from the examples.
2. Require explicit remote choice, authorized actor, reviewed digest and confirmation for mutation. Support dry runs without changes. Keep maintenance actions behind preview. Invoke only the application client for test search.

**Acceptance**

- Replay the documented headless sequence on fake transports. Reject a piped yes, a changed target, expired authorization, a stale digest and unapproved removal. Confirm export has the same SQL as the preview.

**Verification**

```sh
python3 -B tools/verify.py I05
```

## I06 Serve the management API

Assign this work to `cursor-developer`. It depends on `I01`, `A04`.

**Owned paths**

`crates/kizunasearch-api/src/http/`, `crates/kizunasearch-api/src/main.rs`, `contracts/http/`, `tests/interfaces/http/`, `tools/checks/I06.json`, `docs/content/features/I06.md`.

1. Implement the specified relative REST routes with axum, typed input, scoped access checks, bounded payloads, request identifiers and idempotent job receipts. Map errors and statuses through the contract. Keep plan hashes as identifiers only.
2. Generate OpenAPI from operation descriptors. Enforce origin and CSRF protections for browser mutations, per-actor quotas, tenant isolation and secure cookies. Exclude tokens, customer rows and free text from logs.

**Acceptance**

- Exercise wrong-tenant reads, revoked authorization, foreign plan hashes, duplicate submissions, a failed status poll and anonymous test searches. Compare generated paths and verbs with every operation descriptor.

**Verification**

```sh
python3 -B tools/verify.py I06
```

## I07 Implement the MCP adapter and resource index

Assign this work to `cursor-developer`. It depends on `I01`, `C05`.

**Owned paths**

`crates/kizunasearch-mcp/src/`, `contracts/mcp/`, `tests/interfaces/mcp/`, `tools/checks/I07.json`, `docs/content/features/I07.md`.

1. Implement a stdio transport over the approved Rust protocol library. Register tool names and input schemas from the matrix. Return structured results, safe summaries and explicit error codes. Keep subprocess diagnostics off stdout.
2. Add versioned resources for setup, role diagnostics and config. Mark read and write effects accurately. Keep tool descriptions independent of row content. For this job serialize offline fixtures only. Never discover or invoke any MCP service.

**Acceptance**

- Round-trip initialize, list, input validation, cancellation and error messages entirely in memory. A prompt embedded in a fixture row cannot alter a tool description or authorize an apply.

**Verification**

```sh
python3 -B tools/verify.py I07
```

## OP06 Prove parity through live transports

The orchestrator owns this checkpoint. It depends on `I05`, `I06`, `I07`, `OP03`.

1. From an authorized disposable target, call the CLI, HTTP API and MCP tools as an operator. Compare inspect, preview and approved apply to the same baseline. Use independent identical targets for first installs and a shared target for idempotent repeats.
2. Run negative cases for read-only access, wrong target, changed schema, missing consent and a role with no rows. Save sanitized transcript excerpts and compare normalized operations, grants, SQL and results.

**Acceptance**

- Each route binds the same inputs to the same digest on the same target. Across different targets compare normalized SQL and visibility, with distinct target-bound digests. No tool applies an unreviewed revision.

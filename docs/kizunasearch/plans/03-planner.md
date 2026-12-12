# Compile a deterministic, reviewable migration

[Execution index](../README.md) · [Shared instructions](../../../CONVENTIONS.md) · [Verification](../verification.md)

One reviewed change consists of an ordered list of operations, SQL bytes, prerequisites, grants, impacts, recovery instructions and a digest. The backend re-reads live metadata before applying anything. The browser never decides which statements run.

Split generation into pure parts. Resolve names and access first, produce an intermediate representation, lower that representation into versioned statements, then hash the result. New search modes contribute typed fragments through an explicit extension point. The composition owner wires each change into the planner after its unit tests pass. Use the [identity and drift rules](../contracts.md) for every transport.

For the baseline, choose a transactional build with a visible blocking warning and a deadline. A large-table or online path has its own capability probe. If that path is unsupported, require a reviewed maintenance window or export. Never change build strategy silently.

## P01 Resolve object names and expression types

Assign this work to `cursor-developer`. It depends on `C02`.

**Owned paths**

`crates/kizunasearch-core/src/sql/ident/`, `crates/kizunasearch-core/src/sql/value/`, `tests/conformance/identifiers/`, `tools/checks/P01.json`.

1. Represent qualified identifiers as separately validated components. Resolve each component against the snapshot before rendering. Quote identifiers and use typed parameters for request values. Encode constants in generated DDL through one tested renderer.
2. Use a stable name suffix derived from the full identity for internal objects. Validate the server byte bound before creation. Reject collisions with unowned objects, including truncated names.

**Acceptance**

- Test reserved names, quoted mixed case, non-ASCII identifiers near the byte limit, a literal containing a quote and dotted ambiguity. Invalid inputs yield diagnostics without executable output.

**Verification**

```sh
python3 -B tools/verify.py P01
```

## P02 Compute changes and record ownership

Assign this work to `cursor-developer`. It depends on `C04`, `P01`.

**Owned paths**

`crates/kizunasearch-core/src/diff/`, `tests/conformance/diff/`, `tools/checks/P02.json`.

1. Implement desired, installed and observed object sets. Classify create, preserve, change function, rebuild, switch, defer cleanup and conflict. Bind dependencies and before-state checks to every operation.
2. Treat projection and audience changes as exposure changes. Weight-only changes update functions when the physical expression is unchanged. Preserve unknown objects and reject a missing ownership record for a conflicting name.

**Acceptance**

- Compare first install, exact rerun, grant drift, renamed tables, changed tokenizer, a manually replaced function and two indexes sharing one extension. A no-op emits no writes.

**Verification**

```sh
python3 -B tools/verify.py P02
```

## P03 Generate private bookkeeping and privileges

Assign this work to `cursor-developer`. It depends on `P02`.

**Owned paths**

`crates/kizunasearch-core/src/sql/installation/`, `tests/conformance/privileges/`, `tools/checks/P03.json`.

1. Generate the private installation, revision, operation and object inventory. Restrict the metadata schema to the installer. Keep references to customer relations without copying rows or credentials.
2. Emit explicit trusted search paths, qualified calls, SECURITY INVOKER, immediate revocation of unwanted default function execution and explicit grants to the reviewed audience. Refuse an unsafe extension namespace or an unintended inherited grant.

**Acceptance**

- Inspect SQL for atomic create-and-grant behavior, no edits to base policies, no broad table grants and no exposure of the metadata schema. Detect an existing function with unrelated ownership.

**Verification**

```sh
python3 -B tools/verify.py P03
```

## P04 Bind approvals to deterministic bytes

Assign this work to `cursor-developer`. It depends on `P03`, `C05`.

**Owned paths**

`crates/kizunasearch-core/src/plan/`, `tests/conformance/digests/`, `tools/checks/P04.json`.

1. Implement canonical serialization and SHA-256 over the versioned plan body. Include target binding, current revision, applicable policy and grant snapshot, generator identity, logical action and ordered SQL. Exclude the digest field itself and transport telemetry.
2. Make the display diff and export consume the same bytes. Keep the prior and next revision visible. Return PLAN_STALE on any relevant difference and a separate identity mismatch on a changed project.

**Acceptance**

- Permute keys, process locale and iteration order. The digest stays fixed. Change one bound field at a time, including the audience, scope or index statement. Each mutation invalidates the prior digest.

**Verification**

```sh
python3 -B tools/verify.py P04
```

## P05 Compile native and browser previews

Assign this work to `cursor-developer`. It depends on `P04`.

**Owned paths**

`crates/kizunasearch-wasm/src/`, `tests/wasm/`, `tools/wasm/`, `tools/checks/P05.json`.

1. Expose validate and preview through wasm-bindgen using explicit versioned UTF-8 input and output. Return typed diagnostics on limit failures. Keep secrets and database operations outside this boundary.
2. Load the module lazily from a dedicated browser worker. Tag each response with the draft generation. Discard obsolete results and show backend review when the module cannot load.

**Acceptance**

- Compare the native and Chromium bytes for good and bad fixtures, Unicode fields, reversed key order, changed grants, type mismatch and capacity exhaustion. Ensure a delayed old preview never re-enables Apply.

**Verification**

```sh
python3 -B tools/verify.py P05
```

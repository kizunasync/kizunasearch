# Freeze the inputs and observable results

[Execution index](../README.md) · [Shared instructions](../../../CONVENTIONS.md) · [Verification](../verification.md)

The CLI, HTTP, MCP, Studio and SDKs must agree on what a successful request means. Start with [the wire contract](../contracts.md). The Rust types own serialization. Golden JSON represents the decisions, and reviewers check changes to those files. A new default, field, error, capability or operation needs a compatibility case and reference text in the same job.

Keep the SQL row interface useful for direct Supabase calls. A set-returning function has no row on a zero-hit query. The paged interface therefore returns one structured object containing hits, count semantics and facet data. Both call the same authorized predicate and ranking expressions. Implement this choice before a second SDK invents a response shape.

Version each document and each RPC family separately. A change that removes a field, alters units, changes visibility or changes an RPC type requires a compatibility plan. Do not overload RPC names to distinguish versions.

## C01 Parse the project configuration

Assign this work to `cursor-developer`. It depends on `OP02`, `F04`.

**Owned paths**

`crates/kizunasearch-core/src/config/`, `tests/conformance/config/`, `tools/checks/C01.json`, `docs/content/features/C01.md`.

1. Implement ConfigV1, IndexName, FieldWeight and ConfigError. Accept UTF-8 JSON with comments and trailing commas. Reject duplicate keys before normalization. Keep a source map for path, line and column failures.
2. Encode the allowed field sets and structured conjunction of equality row rules. Check key inclusion, role selection, facet and highlight subsets, filter and sort compatibility, finite weights and name length. Reject secret-bearing options.

**Acceptance**

- Pass the shop fixture. Reject two identical keys, two logical index names, a hidden highlight, a quoted SQL rule, invalid UTF-8 and every limit plus one. Comments and spacing produce identical normalized data.

**Verification**

```sh
python3 -B tools/verify.py C01
```

## C02 Model catalog capabilities and access

Assign this work to `cursor-developer`. It depends on `C01`.

**Owned paths**

`crates/kizunasearch-core/src/catalog/`, `tests/conformance/catalog/`, `tools/checks/C02.json`, `docs/content/features/C02.md`.

1. Define CatalogSnapshot, RelationIdentity, ColumnAccess, RoleAccess and Capabilities. Distinguish available, installed, usable, missing and unknown. Resolve exact schema and column identities, including the extension namespace.
2. Infer no extra grants. Compute referenced columns across filters, rules, ordering, matches, grouping, facets, locations and results. Flag role inheritance and unprovable direct visibility. Return a reason for each disabled selection.

**Acceptance**

- Cover identical table names in two schemas, a renamed column, a missing key, a composite key, a revoked table grant with valid column grants, an unsupported extension version and a role inheriting access.

**Verification**

```sh
python3 -B tools/verify.py C02
```

## C03 Specify the search request and response

Assign this work to `cursor-developer`. It depends on `C01`.

**Owned paths**

`crates/kizunasearch-core/src/search/`, `tests/conformance/search/`, `contracts/fixtures/search/`, `tools/checks/C03.json`, `docs/content/features/C03.md`.

1. Add SearchRequestV1, Filter, Sort, Origin, CountScope, MatchSource, HighlightRange, Hit, SearchPage and PageCursor. Use tagged alternatives for lexical, geo, semantic and hybrid modes. Canonicalize surface shortcuts before validation.
2. Record an empty page, one corrected hit, a narrowed facet set, a tied sort page, a semantic hit without spans, a disabled feature and a stale cursor as public examples.

**Acceptance**

- Every example round-trips. Reject a foreign field, nonfinite distance, an unsupported ordering, ambiguous origin, oversized token list, inverted range and inconsistent count scope.

**Verification**

```sh
python3 -B tools/verify.py C03
```

## C04 Define management operations and errors

Assign this work to `cursor-developer`. It depends on `C02`, `C03`.

**Owned paths**

`crates/kizunasearch-core/src/operations/`, `tests/conformance/operations/`, `contracts/fixtures/management/`, `tools/checks/C04.json`, `docs/content/features/C04.md`.

1. Implement Operation, Permission, TargetIdentity, Revision, PlanDigest, JobStatus and Diagnostic. Map every row in the product plan to one operation descriptor. Include stable IDs, minimum scope, side effects, parameter rules, documentation key and confirmation class.
2. Define single-result and streaming event envelopes with explicit termination and redacted error context. Give login, export, read, mutation, retry and disconnect distinct authority requirements.

**Acceptance**

- Golden fixtures cover every action, public error code and status transition. A response containing a credential or arbitrary server-provided next action fails the report test. Unknown versions fail before work begins.

**Verification**

```sh
python3 -B tools/verify.py C04
```

## C05 Publish reviewed machine contracts

Assign this work to `cursor-developer`. It depends on `C04`.

**Owned paths**

`contracts/v1/`, `tools/contracts/`, `tests/conformance/compatibility/`, `crates/kizunasearch-core/src/schema/`, `tools/checks/C05.json`, `docs/content/features/C05.md`.

1. Generate JSON Schema, operation catalog and shared examples from the public types. Attach compatibility metadata, defaults and stable anchors. Emit sorted files with no clock or absolute path.
2. Validate each valid and invalid example with a second schema reader. Compare against the previous reviewed files. Classify breaking changes in the report and preserve the prior version when required.

**Acceptance**

- A second generation has identical bytes. A missing enum value, renamed key, invalid example, stale schema or changed default fails the compatibility test.

**Verification**

```sh
python3 -B tools/verify.py C05
```

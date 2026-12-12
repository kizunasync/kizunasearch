# Shared contracts for implementation

These are engineering decisions for the proposed first release. The [shop configuration](../../PLAN.md#one-configuration-across-interfaces) and the [places request](../../PLAN.md#location-meaning-and-natural-language) are normative fixtures. Generate schemas from the corresponding Rust types. Where this page adds a default, treat it as a design choice to test. It does not describe a measured platform limit.

## Boundaries and dependencies

| Component | Input and output | Authority |
| --- | --- | --- |
| Rust core | Normalized config, snapshot, installed revision and operation produce a plan or typed diagnostics. | Pure computation. It has no secrets, file access or database connection. |
| Runtime | A target-bound principal and reviewed request produce an export, receipt, job or diagnostic. | The runtime owns live checks and access to credential handles. |
| Studio | A metadata snapshot and edits produce a draft and a local preview. | Only a live server plan can reach approval. The target and grant stay visible. |
| Search RPCs | The caller's Supabase session and a typed query produce visible results. | Table and column privileges, RLS, publication conditions and explicit filters all apply. |
| Model route | Approved user text produces a proposal or a compatible vector. | A proposal carries no privileges. A model does not receive SQL, credentials, hidden columns or device coordinates. |

Use Serde for wire types, a JSONC reader preserving duplicate-key locations, ordered collections and SHA-256 for identity. The initial implementation choices are serde_json for JSON, jsonc-parser for syntax trees, schemars for schema generation, sha2 for hashes, thiserror for typed failures, Tokio for bounded runtime tasks, tokio-postgres for direct database access, reqwest for HTTPS, axum for HTTP, clap for CLI parsing, ratatui and crossterm for the terminal, rmcp for protocol encoding, and wasm-bindgen for the preview boundary. Use the existing Vue, Vite, VitePress, React and cmdk stack. Use current Supabase clients in their respective SDKs. These are proposed dependencies. OP01 and OP02 must resolve compatibility, package availability, licenses, TLS support, toolchain pinning and authority to install. Give executors the resulting locked APIs. No SDK needs the installer to serve a query.

## Configuration and limits

The baseline accepts ordinary tables with one non-null integer, UUID or text primary key. Reject composite keys, untrusted views, unresolved relations and conflicting logical names with actionable diagnostics. A single config can define multiple independent indexes. A query addresses one index. Cross-table joins and global cross-index ranking stay outside this release.

Allow simple `schema.table` input and an explicit object carrying separate schema and relation components for quoted names. Logical index names use lowercase ASCII letters, digits and underscores with a leading letter. Preserve quoted database identifiers exactly. Resolve all names against the authorized snapshot. Use the same resolved field order for the PGroonga array and its weights. An owner row rule is a conjunction of typed equality predicates. Reject raw SQL. A request can add filters only on configured fields.

| Item | Starting bound | On overflow |
| --- | --- | --- |
| Configuration | 1 MiB before parsing, depth 32, 32 indexes and 64 assigned fields per index | Reject with a path and measured size. |
| Catalog | Fetch at most 100 relations per page and 1,000 columns per response. Resolve selected objects exactly. | Continue with an explicit cursor. Never plan against silently missing metadata. |
| Search | 256 Unicode code points, 16 tokens, 8 alternatives per token and 32 alternatives overall | Return a typed limit error. The earlier cmdk baseline has a separate 80-character limit. |
| Ranking | Weights 1 through 10, default 1. No fuzzy matching for tokens shorter than four characters or fields marked as identifiers. | Reject invalid settings. The search profile can be stricter. |
| Page | Default 20 hits, maximum 100. Up to 16 filters, 8 facets and 50 buckets per facet. | Reject an excessive request. Mark omitted buckets and count scope explicitly. |
| Reranking | At most 200 candidates per source for bounded hybrid results. | Return the actual scope. Reject exhaustive nearest order if it cannot be computed correctly. |
| Plan and preview | 8 MiB serialized plan, one active browser preview per draft, 30-second management request deadline. | Return a typed diagnostic. Keep an editable draft and any recorded job handle. |
| Model work | One active backfill per index and generation. Lease batches up to 32 records, two concurrent provider requests per project, at most three attempts per record. | Respect a lower owner quota. Pause when no authorized budget remains. |

These settings require normal and boundary fixtures. If the PostgreSQL statement, index build or provider needs more time, use a durable job with a bounded status check. Never extend a timeout by silently restarting work.

## Plan identity and replay

1. Inspect the target's identity, selected objects, extension schemas and versions, ownership, relevant policies, grants, generator version and installed revision. Fail on unknown required privileges. Bind the deployment to an immutable project reference or a verified self-hosted installation identity.
2. Parse config once. Remove comments and presentation differences. Reject duplicate keys, nonfinite numbers and invalid Unicode. Keep exact identifiers. Sort unordered sets by canonical UTF-8 bytes. Preserve order where it changes results. Emit compact JSON in fixed field order, LF line endings and one final newline for SQL.
3. Generate the ordered steps and explicit preconditions. Serialize the versioned input, target, operation, before-state fingerprint, exact SQL and access changes. Use a domain-separated SHA-256 digest over those bytes. Avoid a self-reference by storing the receipt outside the hashed payload. Bind migration guard code to independently computable preconditions.
4. Return a redacted diff, warnings, digest, revision, expiry and available actions. Reauthorize the actor at apply. Reject a different target before checking for replay. A client-supplied digest cannot authorize a write. Only the server reconstructs executable statements.
5. For a repeated actor, target, operation and idempotency key, compare the stored digest. Return the known receipt for identical input after rechecking access. Reject a different digest. For an uncertain outcome, reconcile against the database ledger. Hold the installation lock when checking drift and changing a revision.
6. For transactional steps, update the ledger in the same transaction. Verify index validity, RPC grants, schema visibility and a test call as an application role. Record a committed but unverified revision separately. Retry verification alone when it is the missing step.

A fresh installation cannot trust a caller-provided self-hosted identity. Bind it to the approved connection profile, server identity and database, issue an installation identity at first successful apply and require an explicit relink after cloning. A migration exported for one target is guarded against another. Multi-environment teams generate a reviewed artifact for each target. Reusable schema intentions travel in the configuration.

## The two query shapes

A direct row call such as `search_products(q text)` exposes the typed selected fields, score and ranges. On the nine-row fixture retain `id`, `name`, `brand`, `score` and `name_ranges`. An outer filter on a limited direct result is only a filter on those returned rows. Do not use it to implement the adapter's filtered totals.

Use `search_products_page_v1(request jsonb)` for a complete search page. Its single JSON response carries an empty hit list when no rows qualify. Use the same SQL generator for both functions. Keep named function arguments unambiguous for [PostgREST](https://docs.postgrest.org/en/stable/references/api/functions.html). A changed return type requires a separately reviewed function version under [PostgreSQL function rules](https://www.postgresql.org/docs/current/sql-createfunction.html).

The following request and expected page are a specification for the original nine products. The two Audio rows are IDs 1 and 8. Searching for the literal word `prototype` as an anonymous reader must produce no results.

```json
{
  "request": {
    "version": 1,
    "index": "products",
    "text": "prototype",
    "mode": "lexical",
    "filters": { "brand": "Audio" },
    "facets": ["brand"],
    "limit": 10
  }
}
```

```json
{
  "version": 1,
  "mode": "lexical",
  "hits": [],
  "total": { "value": 0, "scope": "exact" },
  "facets": { "brand": [] },
  "next_cursor": null,
  "warnings": []
}
```

Test the restricted term without the brand filter too. The brand is a separate constraint and could otherwise hide an access failure. Include a contrasting search for `headpones` with the Audio filter. Expect exactly IDs 1 and 8 in the compatibility fixture. These are planned assertions. They still need a deployed test.

Each hit carries `document`, `score`, `highlights`, `matched_by` and optional `distance_m`. Preserve native strings, booleans, nulls, and ordinary safe integers. Encode decimal values and identifiers outside JavaScript's safe integer range as lossless strings under their descriptor. Use half-open code point ranges on original, unescaped strings. A hit for Wireless Headphones with `wirless headph` has separate ranges `[0,8)` and `[9,15)`. The whole corrected word Headphones spans `[9,19)`. Render substrings as text.

For matching, prefer exact title, then exact ordered terms, then last-token prefix, then corrected and explicitly relaxed alternatives. Within a class, prefer complete ordered coverage in one field, shorter span, higher weighted score and the stable key. Treat edit distance as a budget. Start with one edit for four to seven characters and two above that. Test insertions, deletions, substitutions and adjacent swaps against the installed tokenizer. If the underlying fuzzy ratio cannot enforce the budget, verify candidate distance before accepting it. Count and label any bounded approximation. The [PGroonga condition](https://pgroonga.github.io/reference/functions/pgroonga-condition.html), [score](https://pgroonga.github.io/reference/functions/pgroonga-score.html) and [character positions](https://pgroonga.github.io/reference/functions/pgroonga-match-positions-character.html) need separate tests.

Filter equality is the scalar shorthand. Canonical operators are eq, in, gte, lte and is_null. Use AND between fields and OR inside one membership list. Reject incompatible or ambiguous operators. Exclude null facet values unless the selected facet requests a null bucket. Count distinct visible row keys before grouping. Order buckets by descending count then canonical value. A group representative is its best-ranked visible hit. Expose group counts separately from row counts.

Use a versioned cursor with the full last ordering tuple, query fingerprint, index revision and audience fingerprint. Validate each field. Treat it as untrusted positioning data. Never use it for identity or authorization. Keyset pagination is stable on unchanged input. Concurrent edits can move results, so do not promise snapshot pagination across requests.

For hybrid search, join ranks by key using one-based positions. Start with equal weights and sum `weight / (60 + rank)` for each list containing the row. Break ties by lexical rank, vector rank and key, with missing ranks last. Set the scope to `candidates` for a bounded union and name the source limits. Display actual distance. Use `exact` only after evaluating the full eligible set.

## Permissions and recovery messages

| Actor | Read | Change |
| --- | --- | --- |
| Public visitor | The isolated demo catalog and public guides. | No management, provider key or installer access. |
| Application role | Only data allowed by table access, column privileges, RLS and the reviewed row rule. | No configuration changes through search functions. |
| Read-only project member | Authorized metadata, draft preview and permitted exports. | No application, grant changes or backfill. |
| Installer | Reviewed metadata, job status and generated statements for authorized targets. | Only explicitly approved, current operations. Testing data requires an application session. |
| Embedding worker | Only the approved fields of eligible jobs. | Write the matching generation and progress within the project. No authority to broaden search. |

Use `version`, `command`, `target`, `status`, `data` and optional `error` on management responses. Errors carry a code, a message, a next action and a versioned documentation URL. The CLI uses 0 for success, 1 for an execution or required check failure and 2 for invalid input or a missing prerequisite. An accepted HTTP job returns 202 and a poll handle. A status read returns 200 with its actual phase. Keep the following stable wording across the CLI, dashboard and agent tools.

| Code | HTTP | Message and remedy |
| --- | --- | --- |
| TARGET_REQUIRED | 400 | Select a project and environment before continuing. |
| TARGET_MISMATCH | 409 | The selected project changed. Review a plan for the current target. |
| AUTH_REQUIRED | 401 | Sign in again and reopen the saved draft. |
| ACCESS_DENIED | 403 | This role cannot perform that action. Check the project's grants. |
| CONFIG_INVALID | 422 | Correct the indicated field and preview the configuration again. |
| CAPACITY_EXCEEDED | 422 | Reduce the request to the reported limit. |
| CAPABILITY_UNAVAILABLE | 422 | This project lacks a required capability. Review available options. |
| APPROVAL_REQUIRED | 409 | Review the target, SQL and permissions before applying. |
| PLAN_STALE | 409 | The project changed after review. Generate and approve a new plan. |
| REPLAY_CONFLICT | 409 | The request key belongs to a different change. Inspect the previous job. |
| CURSOR_STALE | 409 | Results changed. Restart from the first page. |
| VERIFY_PENDING | 202 | The change was recorded. Check the application role again. |
| OUTCOME_UNKNOWN | 503 | Check the installation record before retrying. |
| PROVIDER_LIMIT | 429 | The model budget is exhausted. Try keyword search. |
| PROVIDER_UNAVAILABLE | 503 | The model is unavailable. Keep the filters and retry or choose keyword search. |

Use **Review setup**, **Export migration**, **Download config**, **Apply reviewed plan**, **Test search**, **Check status** and **Disconnect**. If a warning involves hidden field exposure, list the affected fields and roles before the owner approves. Disconnection leaves existing searches intact. The separate removal flow lists exact owned objects and never silently removes a shared extension.

## Operator-managed embeddings in the local alpha

An operator can reserve an empty vector column for one source field and one pinned local model revision. This is separate from search installation. Existing application-owned vectors keep their current behavior. A model change uses another column, a separate generation and a reviewed search edit after coverage checks.

The shared planner generates SQL for `embeddings setup`, `status`, `backfill`, `retry` and `detach`. The Studio review, the terminal, `preview_index` and `POST /v1/index-plans` may return those drafts. They never read row text or run a model. Only the local operator command `embeddings work` accepts an exported batch. It produces a transaction for review. It cannot apply the transaction or change model configuration.

The queue is a private invoker view over the source, a generation record and an owner-only failure table. A source change clears the managed vector in the same transaction. Eligibility requires nonblank text and, if configured, a true Boolean flag. The job key includes the primary key, source version, input hash, generation and attempt. A completion can change only a still-missing vector from that exact job. A failure records an attempt without retaining the text or provider response. Foreign keys retire failures on row deletion. Operators can inspect, retry and detach without altering application policies. The worker checks the model digest before and after a batch. The database owner reviews and applies all generated SQL.

This path trades background infrastructure for an operator-run batch. It needs an explicit export schedule for continuous processing. The installer never receives a database password, and the model endpoint stays on loopback.

## Terminal, agents and project identity

Use one command parser for scripts, the terminal and agent calls. A bare interactive session can prompt. CI, pipes, agent mode and structured output cannot. `--agent=auto|yes|no` separates caller detection from `--output-format=text|json|stream-json`. The explicit JSON format wraps the result in version, command, target, status and data. The previous `--json` and `--agent=yes` shortcuts retain the alpha's top-level fields and exit codes for existing scripts. Both keep secrets out of diagnostics. The local CLI includes its own `skill display` and versioned guide index.

Resolve explicit workdirs before a project parent, and use a link only after `--remote`. A hosted project reference or an operator-controlled PostgreSQL service name pins the target. No command infers permission to change it. The interactive user still selects and confirms a named project. Scripted writes need explicit confirmation and the digest of a fresh preview against that target. A digest shown for raw SQL remains separate from the target-bound approval. `--dry-run` suppresses file writes. An explicit `--out` still exports a migration in a normal plan.

Record a local receipt before sending a managed change. Store fingerprints, timestamps, target and outcome outside the checkout. Do not store tokens, row values or connection strings. A failed or interrupted request requires a fresh inspection. Recovery compares the live configuration and columns to the intended and original fingerprints. It never replays a mutation.

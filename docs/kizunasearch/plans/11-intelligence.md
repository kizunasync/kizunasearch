# Add semantic search without making it a dependency

[Execution index](../README.md) · [Shared instructions](../../../CONVENTIONS.md) · [Verification](../verification.md)

The first semantic route accepts a compatible existing vector. Then add hybrid ranking, a project-owned refresh worker and optional natural-language interpretation. Tests use deterministic stubs and synthetic inputs until the owner authorizes a named provider and spend limit. The live playground needs a separate quota and a visible degraded state.

RLS and explicit filters apply to every list. A private embedding table behind an invoker function still needs a permission model. Store managed vectors in a non-exposed project schema with explicit, narrow reads and RLS tied to visible source keys. Verify the direct access implications in review. Reject any configuration that would expose a source field to an unauthorized role. Never substitute an owner function to make a denied read succeed.

Use exact distance as the reference. Evaluate approximate indexing separately, under restrictive filters. [pgvector filtering behavior](https://github.com/pgvector/pgvector#filtering) depends on the index and version. The [Supabase hybrid example](https://supabase.com/docs/guides/ai/hybrid-search) motivates reciprocal rank fusion. Treat constants in this plan as testable defaults. A win on the café example alone cannot justify a new default.

## V01 Validate existing embeddings

Assign this work to `cursor-developer`. It depends on `C05`, `L06`.

**Owned paths**

`crates/kizunasearch-core/src/vector/`, `tests/fixtures/vectors/`, `tests/conformance/vector/`, `tools/checks/V01.json`, `docs/content/features/V01.md`.

1. Add an optional vector specification with model identity, revision, dimension, metric, storage kind, field access and freshness policy. Start with cosine distance and reject zero, NaN, infinite, wrong-size or mismatched model inputs.
2. Provide fixed small vectors and versioned text fixture metadata. Make owner-managed freshness an explicit status. Distinguish missing extension, unverified freshness and unavailable provider.

**Acceptance**

- Accept direct vectors without network calls. Detect mixed dimensions, an unknown column, denied visibility, incompatible model revision and disabled semantic capability. Lexical requests make no provider call.

**Verification**

```sh
python3 -B tools/verify.py V01
```

## V02 Compile exact semantic and hybrid ranking

Assign this work to `cursor-developer`. It depends on `V01`, `G02`.

**Owned paths**

`crates/kizunasearch-core/src/sql/vector/`, `crates/kizunasearch-core/src/compose.rs`, `tests/sql/vector/`, `tools/checks/V02.json`, `docs/content/features/V02.md`.

1. Score only eligible, current vectors. Order exact cosine distance with key tie-break. Compute independent lexical and vector ranks, fuse by key and expose match source. Keep lexical-only rows while managed embeddings are pending.
2. Apply geography and filters within both lists. Give a purely semantic hit empty highlights. Mark candidate totals and refuse exact nearest over a truncated candidate union unless an exhaustive eligible query is available.

**Acceptance**

- Compare against an independently calculated fusion table. Check a distant top-ranked row, a restricted nearest row, a stale vector, an absent vector and a term with no lexical hits. Exact lexical requests remain byte-compatible.

**Verification**

```sh
python3 -B tools/verify.py V02
```

## V03 Measure and gate approximate retrieval

Assign this work to `cursor-developer`. It depends on `V02`.

**Owned paths**

`crates/kizunasearch-core/src/sql/ann/`, `tests/bench/vector/`, `tests/sql/ann/`, `tools/checks/V03.json`, `docs/content/features/V03.md`.

1. Offer HNSW only for a supported metric and target. Read version-specific capabilities for scan parameters. Increase the search budget only within configured bounds. Retry exact search when the filtered candidate set falls short and the exact cost is allowed.
2. Return an explicit incomplete result or error when exhaustive matching is required and unavailable. Keep the exact path available per index. Never claim approximate candidate counts are exact totals.

**Acceptance**

- Compare restrictive and broad filters, both tenants, missing dimensions, cold indexes and a small-table scan. Validate recall against exact eligible top-k and record the memory and latency tradeoff.

**Verification**

```sh
python3 -B tools/verify.py V03
```

## V04 Provide a server-side query encoder

Assign this work to `cursor-developer`. It depends on `V01`, `I06`.

**Owned paths**

`crates/kizunasearch-api/src/encode/`, `tests/ai/encoder/`, `contracts/fixtures/providers/`, `tools/checks/V04.json`, `docs/content/features/V04.md`.

1. Define an approved provider interface with fixed model identity, timeout, maximum input bytes and bounded response. Pass only the approved query text. Keep provider credentials, source records and location fields outside model inputs.
2. Route the actual search with the caller's Supabase session. Scope any cache to project, permission context, model revision and text identity. Disable persistent query retention by default. Permit an explicit lexical fallback only when compatible.

**Acceptance**

- Capture a synthetic provider request and verify omitted coordinates, access headers and user identifiers. Exercise timeout, malformed output, model mismatch, rate limit and consent revoked before dispatch.

**Verification**

```sh
python3 -B tools/verify.py V04
```

## V05 Plan managed vector storage and backfill

Assign this work to `cursor-developer`. It depends on `V02`, `R06`.

**Owned paths**

`crates/kizunasearch-core/src/sql/embedding_jobs/`, `crates/kizunasearch-runtime/src/backfill/`, `tests/ai/backfill/`, `tools/checks/V05.json`, `docs/content/features/V05.md`.

1. Generate project-owned metadata, queue and restricted vector storage for opt-in projects. Store a key, generation, source hash and state in the queue. Enqueue changes transactionally without a network call in a write trigger.
2. Preview backfill by row count, selected fields, data destination, estimated units and budget. Use keyset batches with a high-water mark and reconciliation. Keep BYO-vector columns untouched.

**Acceptance**

- Simulate a row edited during enumeration, a deleted row, revoked publication and a repeated batch. No unselected text appears in queued payloads. Denied budget means no enqueue or provider calls.

**Verification**

```sh
python3 -B tools/verify.py V05
```

## V06 Process jobs and change model generations safely

Assign this work to `cursor-developer`. It depends on `V05`, `V04`.

**Owned paths**

`crates/kizunasearch-runtime/src/embedding_worker/`, `crates/kizunasearch-cli/src/worker.rs`, `tests/ai/worker/`, `tools/checks/V06.json`, `docs/content/features/V06.md`.

1. Lease a bounded batch. Re-read source eligibility at claim and publish. Persist only when key, generation, hash and eligibility still match. Deduplicate retries, cap attempts with backoff and expose dead-letter counts.
2. Keep a new model generation separate while backfilling. Cut over only after a reviewed readiness check. Make obsolete and deleted rows unsearchable immediately. Reconcile storage cleanup separately. Expose pause, lag, failure and spend status.

**Acceptance**

- Crash after provider success, retry an expired lease, deliver a late response for edited text and revoke a row mid-flight. No stale publication wins. Reserve budget atomically under concurrent workers and report duplicate billing risk.

**Verification**

```sh
python3 -B tools/verify.py V06
```

## V07 Interpret natural language into reviewable constraints

Assign this work to `cursor-developer`. It depends on `V04`, `G03`.

**Owned paths**

`crates/kizunasearch-api/src/interpret/`, `dashboard/src/interpret/`, `tests/ai/interpret/`, `contracts/fixtures/interpret/`, `tools/checks/V07.json`, `docs/content/features/V07.md`.

1. Run interpretation only on explicit submission. Request a typed proposal containing text, allowed facets, category, radius and sort. Validate with the same request parser and show editable chips and the remaining embedding text before retrieval.
2. Treat explicit filters as immutable until the user edits them. Ask for an origin when needed. Reject unknown keys, unsupported fields and instructions to change authority. Never execute model text as SQL. Keep interpretation distinct from generated answers.

**Acceptance**

- Compare the quiet café request, an ambiguous near-me query, conflicting price filters, unsupported travel time, malformed output and provider failure. Verify no tokens or coordinates leave the approved boundary.

**Verification**

```sh
python3 -B tools/verify.py V07
```

## V08 Integrate optional modes and backfill controls

Assign this work to `cursor-developer`. It depends on `V03`, `V06`, `V07`, `G03`.

**Owned paths**

`dashboard/src/embeddings/`, `crates/kizunasearch-cli/src/commands/embeddings.rs`, `crates/kizunasearch-runtime/src/service/features.rs`, `sdks/typescript/src/semantic.ts`, `tests/interfaces/features/`, `contracts/fixtures/features/`, `tools/checks/V08.json`, `docs/content/features/V08.md`.

1. Use the shared descriptors to add existing vectors, managed embeddings, hybrid mode, provider opt-in, backfill and retry. Display field exposure, model revision, budget, sync lag and degraded behavior in Studio and the CLI.
2. Register the approved modules through the shared service boundary. Update the cross-language cases for all supported modes. Keep semantic services optional for startup, configuration and ordinary search.

**Acceptance**

- Replay matching requests across the client and management surfaces. A disabled provider hides only affected actions. Retrying a failed job never broadens the approved row set. Offline tests make zero external requests.

**Verification**

```sh
python3 -B tools/verify.py V08
```

## OP09 Qualify semantic quality and provider cost

The orchestrator owns this checkpoint. It depends on `V08`, `OP08`.

1. Use an approved synthetic dataset and a budgeted provider or an approved local model. Compare original text, manual filters, interpretation and direct vectors on the same judgments. Run concurrent worker and model-switch tests on an isolated project.
2. Record relevance by language, changes to explicit constraints, recall under filters, job lag, retries, total units and money spent. Exercise quota exhaustion and a provider outage.

**Acceptance**

- No lost constraint, stale visible vector or cross-role exposure is acceptable. Keep the feature opt-in if relevance is inconclusive. An unavailable paid route stays unverified and disabled.

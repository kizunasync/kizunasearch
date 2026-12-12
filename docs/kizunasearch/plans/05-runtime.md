# Install and recover a reviewed revision

[Execution index](../README.md) · [Shared instructions](../../../CONVENTIONS.md) · [Verification](../verification.md)

An installation is complete only when the intended application role can call the new function. Separate the database commit from verification through PostgREST. Recovery after a lost response starts by reading the installation record. It never assumes that the previous write failed.

Use an explicit target profile for direct Postgres, a separate adapter for Supabase Cloud and an export-only route when write access is absent. Keep administrative credentials out of search requests. Give the direct installer one dedicated connection for session-scoped operations. A transaction pool may reassign connections between statements. Reject an unsupported lock or index build strategy before any change.

The private ledger stores the operation identity, before and after revisions, statement fingerprints, ownership, phase and outcome. It contains no access tokens or query text. Hold a transaction-scoped installation lock across the final drift check and compatible changes. Recompute and verify preconditions inside the database for exported migrations and API routes that cannot share the planner session.

## R01 Inspect capabilities without selecting rows

Assign this work to `cursor-developer`. It depends on `C02`, `OP02`.

**Owned paths**

`crates/kizunasearch-runtime/src/inspect/`, `tests/runtime/inspect/`, `tools/checks/R01.json`, `docs/content/features/R01.md`.

1. Implement CatalogReader for direct Postgres and a fixture reader. Read schemas, columns, keys, extension versions and namespaces, exposed API schemas, object ownership, RLS flags and effective permissions. Treat unavailable settings as unknown.
2. Restrict inspection to the selected project. Page large catalogs, bind object IDs and sort the snapshot. Record version-sensitive probes separately from customer metadata. Never sample rows for the picker.

**Acceptance**

- Count executed statements in the fixture transport. No customer relation is selected. A permission error on one table is visible and does not imply that unsupported extensions are absent.

**Verification**

```sh
python3 -B tools/verify.py R01
```

## R02 Export immutable migration artifacts

Assign this work to `cursor-developer`. It depends on `L05`, `R01`.

**Owned paths**

`crates/kizunasearch-runtime/src/export/`, `tests/runtime/export/`, `tools/checks/R02.json`, `docs/content/features/R02.md`.

1. Produce a migration under supabase/migrations using the reviewed body, target guard, preconditions and revision recording. Use a monotonic filename supplied at export time. Never incorporate that timestamp into the approved SQL hash.
2. Write only after an explicit export. Refuse an existing path, a symlink escaping the root, a changed target and a strategy requiring an unsupported transaction. Show pending until the target ledger confirms application.

**Acceptance**

- A plan and a dry run leave the filesystem byte-identical. Repeating an export cannot overwrite a different file. Feed a changed grant and prove that the exported guard fails before DDL.

**Verification**

```sh
python3 -B tools/verify.py R02
```

## R03 Implement apply and idempotent replay

Assign this work to `cursor-developer`. It depends on `R02`, `P04`.

**Owned paths**

`crates/kizunasearch-runtime/src/apply/`, `tests/runtime/apply/`, `tools/checks/R03.json`, `docs/content/features/R03.md`.

1. Implement previewed, approved, applying, committed, verifying, active, failed and uncertain outcomes. Require a current grant, explicit actor approval, exact plan digest and scoped idempotency key. Check a completed receipt before treating a retry as stale.
2. Serialize concurrent edits. Re-read the target and relevant grants under the lock. Bound lock and statement waits and retries. Record an atomic revision with the DDL. Reconcile an ambiguous result against the durable ledger before retrying.

**Acceptance**

- Simulate two distinct edits, duplicate delivery, revoked consent, connection loss before commit and immediately after commit. One reviewed change creates one revision. A conflicting payload for the same key is rejected.

**Verification**

```sh
python3 -B tools/verify.py R03
```

## R04 Verify grants and API visibility

Assign this work to `cursor-developer`. It depends on `R03`, `OP03`.

**Owned paths**

`crates/kizunasearch-runtime/src/verify/`, `tests/runtime/verify/`, `tools/checks/R04.json`, `docs/content/features/R04.md`.

1. Read installed definitions, valid indexes, ownership and grants. Check PostgREST readiness with a bounded deadline and an explicitly supplied application session. Trigger only the supported cache refresh in an approved migration.
2. Differentiate missing grants, cache delay, missing configuration, zero scores, an empty legal result and a failed connection. Record role and redacted diagnostics. A missing application token leaves verification pending.

**Acceptance**

- A committed revision with a stale cache reports pending and resumes verification without reapplying. An owner-only success cannot mark the application check passed. A legitimate zero-row result differs from access denied.

**Verification**

```sh
python3 -B tools/verify.py R04
```

## R05 Rebuild indexes without losing current search

Assign this work to `cursor-developer`. It depends on `R04`, `L06`.

**Owned paths**

`crates/kizunasearch-runtime/src/rebuild/`, `tests/runtime/rebuild/`, `tools/checks/R05.json`, `docs/content/features/R05.md`.

1. Estimate size, lock risk and free capacity before scheduling a replacement. Keep the current function available while a compatible side index builds. Run a concurrent strategy only after a matching extension and route probe outside a transaction.
2. Journal prepared, building, valid, switched and cleanup-pending phases. Verify validity, definition and role plans before switching. Retain the previous owned object until an explicitly reviewed cleanup. Require a fresh plan for a changed strategy.

**Acceptance**

- Inject interruption at every phase, an invalid index and a lock timeout. The old revision stays callable until switch. Re-entry inspects actual objects and never mistakes an existing name for valid ownership.

**Verification**

```sh
python3 -B tools/verify.py R05
```

## R06 Support drift, upgrade, disconnect and removal

Assign this work to `cursor-developer`. It depends on `R04`.

**Owned paths**

`crates/kizunasearch-runtime/src/lifecycle/`, `tests/runtime/lifecycle/`, `tools/checks/R06.json`, `docs/content/features/R06.md`.

1. Implement status, export_config, doctor, lint, upgrade, disconnect and deprovision plans. Compare pending migrations to column dependencies, signatures and object fingerprints. Mark unparseable changes for review.
2. Treat disconnect as management revocation. For removal, show exact owned objects, reverse dependencies, affected callers and retained shared extensions. Preserve source rows, unrelated objects and base policies. Generate destructive steps only as a reviewed preview in this job.

**Acceptance**

- Compare an older generator, renamed column, manually edited function, dependent view and a disconnected project. Reject an unknown object, a cross-target removal and a missing explicit approval. No test performs a destructive operation.

**Verification**

```sh
python3 -B tools/verify.py R06
```

# Measure correctness, security and operating cost

[Execution index](../README.md) · [Shared instructions](../../../CONVENTIONS.md) · [Verification](../verification.md)

Run inexpensive deterministic checks before browser, database, or paid evaluations. Keep an immutable record of the revision, dataset, hardware, versions, settings, result distribution and skipped work. Reserve a judgment set before tuning relevance. Compare against the handwritten PGroonga baseline and a separately configured Typesense benchmark on synthetic public data. A baseline is an evaluation dependency, never a production search dependency.

Use the [acceptance matrix](../verification.md) for thresholds and required artifacts. The developer workers produce harnesses, redacted sample reports and failure controls. An authorized operator supplies any real target, provider and budget. The final reviewer must be able to distinguish a genuine acceptance run from a successful test of the harness.

## Q01 Test the complete permission matrix

Assign this work to `cursor-developer`. It depends on `R04`, `L06`, `I06`, `A03`.

**Owned paths**

`tests/security/roles/`, `tests/security/projections/`, `tests/security/transports/`, `tools/checks/Q01.json`.

1. Create independent expected-row oracles for direct SQL, the Data API, the two search functions, the setup test route and each public representation. Include denied projects, a read-only editor, two tenants, anonymous readers and an authorized installer.
2. Mutate only forbidden fixture rows between equivalent queries. Compare visible ranking, highlights, IDs, groups, counts, pending jobs and errors. Scan output and built examples for credential canaries and disallowed fields.

**Acceptance**

- A missing policy, overbroad audience fixture, exposed restricted facet and leaked provider diagnostic must fail a negative control. Every role sees its own authorized result. Fixtures cannot contact a real customer project.

**Verification**

```sh
python3 -B tools/verify.py Q01
```

## Q02 Create a judged relevance benchmark

Assign this work to `cursor-developer`. It depends on `L06`, `V02`, `F04`.

**Owned paths**

`tests/bench/relevance/`, `tests/fixtures/judgments/`, `docs/operations/relevance.md`, `tools/checks/Q02.json`.

1. Freeze labeled queries by language, category and difficulty. Include prefixes, swaps, joined words, identifiers, misspellings, proper names, negatives, partial matches, location constraints and semantic-only matches. Keep training and holdout IDs distinct.
2. Implement adapters for KizunaSearch, bare PGroonga and a synthetic Typesense index. Export top-k IDs, expected terms, NDCG, reciprocal rank, recall, false corrections and exact span correctness. Keep labelers blind to the engine.

**Acceptance**

- Use hand-calculated miniature rankings and tie cases. Distinguish an empty legal result from a missed relevant hit. No provider, cloud index or external service runs in a worker check.

**Verification**

```sh
python3 -B tools/verify.py Q02
```

## Q03 Build a reproducible load and failure harness

Assign this work to `cursor-developer`. It depends on `F05`, `R05`, `V06`.

**Owned paths**

`tests/bench/load/`, `tests/bench/recovery/`, `docs/operations/performance.md`, `tools/checks/Q03.json`.

1. Generate the 100,000-row fixture and a deterministic arrival schedule. Track offered and completed searches, inserts, edits, visibility changes, tail latency, aborted requests and resource consumption. Include a write-only baseline and cache state.
2. Capture role plans and timing for selective and broad queries. Add safe synthetic failures for lost responses, invalid side indexes, lease expiry, queue pressure and unavailable provider. Record intervention and recovery time.

**Acceptance**

- Check the request schedule and statistics on a small offline dataset. Detect coordinated omissions, an under-driven load generator, a hanging request and a suppressed error. Reject a report with missing counts.

**Verification**

```sh
python3 -B tools/verify.py Q03
```

## Q04 Test browser access, keyboard and failure recovery

Assign this work to `cursor-developer`. It depends on `U05`, `W07`, `S09`.

**Owned paths**

`tests/browser/journeys/`, `tests/browser/accessibility/`, `tests/browser/reporting/`, `tools/checks/Q04.json`.

1. Automate the Studio and public paths in Chromium, WebKit and Firefox where available. Test keyboard-only use, zoom, narrow touch layout, reduced motion, focus return, contrast, status announcements and a manual screen-reader script.
2. Trace the real request and compare visible labels, role-filtered results, snippets, shared states and network isolation. Keep synthetic recordings only. Disable or redact credential entry in traces.

**Acceptance**

- Catch a stale result overwriting newer data, a focus trap, a broken mobile facet drawer, an inaccessible map, a failed login callback and an offline documentation failure. Report automated and manual coverage separately.

**Verification**

```sh
python3 -B tools/verify.py Q04
```

## Q05 Bind packaging, tests and generated files to a revision

Assign this work to `cursor-developer`. It depends on `S09`, `D05`, `Q01`, `Q02`, `Q03`, `Q04`.

**Owned paths**

`.github/workflows/`, `tools/release/`, `packages/cli/src/`, `tests/distribution/`, `docs/operations/release.md`, `tools/checks/Q05.json`.

1. Build locked native binaries for the supported macOS, Linux and Windows CPU matrix. Bundle the matching Studio assets, offline references and release manifest. Make the npm launcher resolve the exact artifact, verify its checksum and preserve args, exit status and signals.
2. Prepare dry-run SDK archives, notices, dependency inventory and provenance. Separate local checks, authorized target tests and release-only jobs. Pin workflow dependencies, keep secrets out of untrusted builds and require generated-content freshness.

**Acceptance**

- Tamper with a fixture checksum, remove a platform binary and change a schema after generation. Reject all three. Test installation from packed artifacts in empty projects. Publish nothing from the verification job.

**Verification**

```sh
python3 -B tools/verify.py Q05
```

## OP11 Run independent integrated acceptance

The orchestrator owns this checkpoint. It depends on `Q05`, `OP07`, `OP08`, `OP09`, `OP10`.

1. Have reviewers who did not author the affected code run the full selected suite on the frozen candidate. Reconcile raw counts, failures outside named tests, skipped tests and manual checks. Run the three benchmark engines on matched inputs.
2. Measure the sustained workload and repeat the trials. Verify docs retrieval, RLS results, browser behavior and offline packages. Re-run affected proofs after fixes. Preserve failures and record any unsupported platforms with reasons.

**Acceptance**

- Every advertised route has evidence for the candidate. No missing result becomes a pass. Publish measured limits and variance. Leave any failed required acceptance row open.

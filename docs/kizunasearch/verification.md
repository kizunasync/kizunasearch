# Acceptance and source review

Keep a record for each requirement, target and revision. Every record includes the owner, inputs, expected result, observed result, exact command, evidence path, counts, unhandled failures and any blocked dependency. Distinguish a harness test, an isolated integration test and a production observation. A passing test of a mock cannot satisfy a live acceptance row.

## Requirement trace

| Requirement | Jobs | Release evidence |
| --- | --- | --- |
| Existing online Supabase projects | R01–R04, A01–A04, OP04, OP07 | A selected Cloud and self-hosted project each reach a confirmed application-role search with no hand-written SQL. Record unsupported combinations. |
| Shared core | C01–C05, P01–P05, L05 | Byte-identical native and browser plans, negative input parity, scope drift and grant drift rejection, immutable exports. |
| Typo tolerance and highlighting | L01–L06, OP03, Q02 | Corrected words, prefixes, multiple scripts, field weight, word order, nulls and identical authorized hit sets. |
| Visibility and leakage | P03, R04, Q01, OP11 | Direct reads, search, counts, groups, score, snippets, provider requests, status, logs and exports preserve the access contract. |
| Same installer for people and agents | I01–I07, U01–U05, OP06, OP07 | The same authorized input yields the same plan on one target. Keyboard navigation, unattended output and retries work. |
| Partner installation | A02, A03, OP05 | Verified signature, consent, project binding and actual listing availability. Keep the external entry hidden until confirmed. |
| All six SDK families | S01–S09, W06 | A clean consumer per platform uses its own session. Compare request bytes, visible IDs, code-point substrings and cancellation behavior. |
| Geo and word proximity | L02, G01–G03, OP08 | Exact distances and authorized membership match the oracle, including global edge cases. No phrase crosses fields. |
| Optional intelligence | V01–V08, OP09 | Compare with exact vectors. Bound costs, test late refresh, preserve explicit constraints, verify provider consent and degraded modes. |
| Website and documentation | W01–W07, D01–D05, OP10 | Real API traces, accessible playback, working snippets, full Markdown coverage and fresh-agent installations. |
| Packaging and release | Q03–Q05, OP11–OP14 | Reproducible packages, signed release evidence where required, clean consumer installation, source and structure review, approved destinations. |
| Website recheck | OP15, OP16 | Launch crawl and later full rendered audit have distinct saved reports, observations, revisions and dispositions. |

## Test matrix

Use fresh, explicitly authorized fixtures for each supported combination. Record the actual PostgreSQL, PGroonga, PostgREST, PostGIS, vector and SDK versions. The existing sample identifies starting candidates. Do not turn a single tested pairing into a support guarantee. Require a minimum and a current supported version for a published range.

| Context | Positive control | Negative control |
| --- | --- | --- |
| Anonymous | The public catalog contains 128 visible products. The command palette returns up to 12 at once. | The prototype never appears, including after a fuzzy match or in a facet. |
| Signed-in tenants A and B | Each sees its own extra eligible fixture. | Editing B's private name cannot change A's public response or exposed diagnostics. |
| Role without EXECUTE | The owner can still inspect the installation. | Application search returns a permission error without privileged retry. |
| Column-restricted role | Authorized fields are searchable with the required grants. | A secret field cannot affect ranking, ordering, filters, generated descriptors or model input. |
| Read-only editor | Metadata and approved preview are available. | An apply, retry, disconnect or removal outside its scope is refused. |
| Authorized installer | One digest creates one revision and receipt. | A stale target, revoked grant, conflicting idempotency key or forged preview cannot write. |
| Search outage | Static guides remain usable and application errors remain explicit. | Empty hits, denied permission, provider failure and an unreadable cache never collapse into one state. |

Run each observable assertion through its actual API layer. Capture SQL plans for the same application roles, with the same search path and request claim settings. Compare a query before and after an authorized fixture insert, update, unpublish and delete. A deployment receipt alone cannot prove readiness.

## Workload and relevance

Use 100,000 seeded records. Run at least three independent 30-minute steady-state trials per candidate and baseline after a separately logged warm-up. Schedule 20 queries and 50 row changes per second. Each trial offers 36,000 searches and 90,000 changes. Log missed arrivals, failures and retries separately from completions. Compare a write-only baseline to isolate search overhead. Preserve data distribution, request schedule, region, compute class, connection pool, concurrency and query mix across trials.

Record in-region lexical p50, p95 and p99, write latency, timeout and error counts, CPU, memory, disk, index build time, lock waits, index size and query plans. The planning target is lexical p95 below 150 ms at the stated load in each supported run. Report the limiter and variation. Do not claim a speedup smaller than that variation. If a test generator cannot sustain the schedule, fix the harness before making a performance claim.

Use immutable relevance judgments split into development and held-out sets. Report NDCG@10, reciprocal rank, recall@10, false corrections on exact identifiers and correct highlighted substrings. Separate strict, typo, split or join, multilingual, geo and semantic cohorts. Compare the same visible documents in Typesense, plain PGroonga and KizunaSearch. Record quality losses alongside wins. Require zero access violations and zero lost explicit constraints. Keep the baseline default unless hybrid improves the held-out result beyond observed variation without a material regression in a supported cohort.

Compare approximate vector recall with exact eligible top-k under both selective and broad predicates. Include model revision, dimensions, overlap, empty-hit rate, queue lag, provider failures, units and cost per batch. Measure quality outside the seeded demonstration queries. Report manual rewrites separately from actual LLM interpretation.

## Failure and recovery drills

| Injected event | Required observation and recovery |
| --- | --- |
| Schema changes after preview | Apply stops. Draft survives. A refreshed diff needs a new decision. |
| Two writes seek the same revision | Only one transition succeeds. The second gets an existing receipt or a conflict. |
| Connection lost after commit | Read the durable receipt before any retry. No duplicate index or billable backfill is created. |
| Cache lags behind migration | Mark verification pending and poll to a deadline with a real application request. |
| Concurrent build fails | The last usable function and index remain active. Explain ownership and provide a separate cleanup preview. |
| App permission is revoked mid-session | The next read obeys the new role. Previously cached snippets and suggestions cannot cross audiences. |
| Provider fails during refresh | Preserve lexical results and reject obsolete publications. Log bounded retry and budget state. |
| Browser request finishes late | Only the latest query generation can change visible results, counts, map pins and examples. |
| Public site rollout fails | Serve the previously verified site artifact and preserve compatible installed RPCs. Do not roll back customer data automatically. |

## Final independent review

Freeze a candidate manifest containing every source path, file digest, generation source, dependency lock and package. Include untracked files intended for delivery. Compare the [original architecture](../../PLAN.md#proposed-repository-layout) with the actual directory and dependency graphs. Classify each mismatch as planned work, an approved change, an unapproved deviation or a release blocker. Explain any extra service, copied data or dependency that changes the operating model.

The independent source reviewer inspects every first-party file. For Rust, follow [the project standard](../../CONVENTIONS.md#rust-review-standard) and the complete rust-best-practices skill. Record the exact line, short quotation, skill heading or C-rule, consequence, correction and focused test. Check public contracts, SQL, RLS, accessibility, error recovery, logs, localization, dependency licenses, package contents and generated documentation. Review the staged changes again after corrections.

A blocker affects authorization, integrity, recoverability or the intended installation. A major issue breaks supported behavior or a promised quality target. Minor issues can remain only with a named owner, documented impact and an explicit disposition. Stop release for missing required evidence. Never silently downgrade a finding or mark an unavailable check successful.

After acceptance, create only owner-authorized commits. Verify the committer address and subject-only format locally. The [final two checkpoints](plans/15-release.md) run against the approved live deployment and remain pending until both reports exist.

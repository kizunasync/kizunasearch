# Local review of KizunaSearch 0.1.1-alpha.1

This report covers the KizunaSearch 0.1.1-alpha.1 release candidate. The [first alpha](alpha-review.md) included a standalone CLI. This release adds JavaScript exports, the Swift package, the Kotlin artifact and an installation path for agents. The database checks ran against disposable instances with synthetic rows.

To add search to a project, start with the [illustrated guide](../site/guide.md). To review the design against the original goals, read [the product plan](../../PLAN.md) and [the engineering conventions](../../CONVENTIONS.md).

## Published package checks

The [registry tests](../../tests/acceptance/README.md#verify-the-public-release) passed for all three packages at version `0.1.1-alpha.1`. We verified the last package on December 13, 2026.

| Package | What we verified |
| --- | --- |
| [npm](https://www.npmjs.com/package/kizunasearch) | JavaScript and TypeScript each passed 63 cases. The CLI generated the migration from the README. A separate check ran both code samples against Postgres and PostgREST with simulated sign-in. Two accounts saw different rows under the same policy. |
| [Swift Package Manager](https://github.com/kizunasync/kizunasearch-swift/tree/0.1.1-alpha.1) | The client resolved the release tag and passed 63 cases, including two calls from the Swift guide. |
| [Maven Central](https://central.sonatype.com/artifact/com.kizunasync/kizunasearch/0.1.1-alpha.1) | All five artifacts, five signatures and 20 checksums matched the submitted bundle. A clean Gradle project resolved the Kotlin library from Central and passed 63 cases, including two calls from its guide. |

The candidate results below describe the earlier source build. The [deployment workflow](https://github.com/kizunasync/kizunasearch/actions/workflows/deploy-website.yml) records each website build separately.

## What a developer can do

| Task | Local evidence | Scope |
| --- | --- | --- |
| Connect a project | Studio accepts table metadata from SQL Editor, a Data API schema or a [paired CLI session](../site/setup/connections.md). The terminal accepts an exported schema, project credentials or a PostgreSQL service. | Choose one table in `public` with a single-column primary key for each migration. The hosted OAuth application still needs registration and a consent test. |
| Configure search | The browser, terminal and agent paths use the same generator. The database tests cover the [16 searchable types](../site/reference/types.md), independent matching and output fields, weights, fixed boolean conditions and partial words. | Test relevance and query cost against the project’s own languages and labels. The optional fragment pass can scan rows. |
| Protect rows | Two tenant roles exercised hits, fields, counts, facets, paging and semantic candidates. The tests included a restricted product, a fixed publication rule and a loss of access between requests. | The owner grants permission to call the function. Table grants and existing row policies determine what the caller can read. A column used only for matching can still reveal information through results. |
| Page through results | Page cursors bind the request and a visible result. In the numeric sort test, inserting a cheaper item before the cursor did not repeat a result. The test rejected a cursor after its anchor became inaccessible. | Each page reads a fresh database state. Changing the query, permissions or sort values can require a new search. |
| Deploy a reviewed change | The CLI saves a plan and exports matching migration bytes. The paired editor showed an installation receipt and the updated table. A separate service test verified that a stale approval fails and a repeated submission is idempotent. | The default MCP and HTTP tools cannot apply changes. The owner can [authorize one plan](../site/agents/approved-change.md). Receipts stay on the operator’s machine. Schedule index builds and plan recovery before changing busy tables. |
| Use proximity, location or meaning | The Postgres fixture exercised word gaps, map bounds, nearest-first ordering beyond the first 100 matches, vector and hybrid ranking, refresh invalidation, retries and stale jobs. | The operator runs the embedding worker. The model, dimensions and revision must agree. Chat-model responses were simulated. |
| Connect an app | Eleven [platform guides](../site/clients/overview.md) show initialization, a Supabase RPC call and an optional KizunaSearch adapter. The examples open on the SDK tab. Readers can switch to a direct RPC call. | Use direct RPC if your platform has no published adapter. The RPC route uses the app’s current Supabase library and session. |

## Source and Rust review

The [core](../../crates/kizunasearch-core/src/lib.rs) validates normalized configurations, projects columns and compares settings. It rejects documents larger than 64 KiB before parsing, bounds identifiers and nesting, and forbids unsafe code. The [Wasm bridge](../../crates/kizunasearch-wasm/src/lib.rs) transfers bytes through bounded buffers. Its unsafe attributes control exported symbols. The bridge avoids raw pointers. The review followed the Rust best-practices skill for validation, fallible conversions, borrowing, error paths, deterministic output and tests.

The [planner](../../packages/cli/planner.mjs) and its JavaScript modules generate SQL. The [Studio source](../.vitepress/theme/Studio.vue) serves the website and the CLI. The app adapters make requests through the app’s Supabase session. Keep management credentials out of these adapters.

The implementation has two Rust crates. The original six-crate design also proposed moving SQL generation and transport responsibilities into Rust. Any future move needs comparison against the same Postgres fixtures and public response contracts. The current generator rebuilds indexes in a transaction. It does not automate online index replacement or rollback.

## Verification

The local Mac ran macOS on Apple silicon with Rust and Cargo 1.99.1, the committed lockfile, workspace defaults and the Wasm target. The minimum declared compiler is 1.85. Tests ran on the installed compiler. The website and package checks ran on Node 26.15.0 and again on Node 24.24.0, matching the CI major version.

- The verification runner passed all 16 suites. It counted 170 test runs and 64 page checks, with zero failures, skipped cases or unhandled errors. The test runs include 41 Rust tests in debug, the same 41 in release and ten native versus Wasm comparisons. Rust formatting and a separate run of 41 optimized tests with debug assertions also passed.
- A clean website staging directory passed 31 tests and a production build. The local smoke check verified 64 HTML and Markdown pairs, 77 assets, the sample catalog and the map. The download of the React command palette passed 19 fixture requests and 19 RPC requests through PostgREST.
- The interactive SQL Editor flow, parameterized CLI and JSON agent command generated identical SQL bytes for the same product fields. The package dry run listed 64 files, including all runtime module imports, four example archives and four skill references.
- The [installed client tests](../../tests/acceptance/README.md) passed 63 cases on each of eight runners. JavaScript, TypeScript, Python, asynchronous Python, Dart, C#, Kotlin and Swift made 494 requests including six calls from the package guides. The 504 scenario results include input rejections. The Swift tests also mounted the SwiftUI example on macOS and passed five unit tests.
- Chromium exercised all five application examples, 24 SDK and direct RPC snippets and four TypeScript cases against PostgREST. The Expo component ran on React Native Web. The tests injected an unavailable response on each screen and verified recovery. They used 45 successful database calls.
- A local MiniLM model through an Ollama-compatible test adapter processed 13 vectors and one changed row at 384 dimensions. All 12 first results agreed with pgvector. The policy excluded the private control. This run used ONNX inference.
- Browser checks covered consent and withdrawal, dark and light appearance, the documentation index, Studio schema import, the search and display controls, the 128-item catalogs, map hovers and mobile layout. Seven axe scans passed. The analytics test intercepted the Google request and did not add events to the production property.
- The skills CLI installed a copy of the skill and all four references in a fresh project. They matched the source files. A clean Grok session used the MCP server to inspect a synthetic music catalog, choose searchable and visible fields and prepare a signed-in search for React. It left the change for review.
- Both application roles passed the grant and row policy checks. The anonymous and authenticated roles could see the 128 published products and 12 public places. Neither could modify a sample table or see its private row. The site gives the server a publishable key only when an operator configures a hosted demo. With no connection, the public examples use the bundled catalog.
- npm reported zero known advisories in the CLI, website, command palette and browser test lockfiles. The source review also covered the command, SQL and credential boundaries. The scope excludes third-party infrastructure and a production penetration test.
- The planning tool validated the 96 entries in the [execution queue](queue.json) and passed 11 tests. These results cover plan structure. Individual release jobs still require their own evidence.

The workspace prohibits typechecks. Clippy and client typechecks did not run. The client fixtures do not cover a physical mobile device, production credentials or a hosted sign-in. Validate hosted consent and revocation, project-specific query plans and model costs separately. Run the [deep scan and follow-up crawl](../../PLAN.md#final-website-validation) after a website release.

## Repeat the checks

Follow the [contributor setup](../site/contributing/development.md) to build the tools first. The database and command palette checks below use disposable containers.

```sh
python3 -B tools/verify.py --self-test
python3 -B tools/verify.py Q05
cargo fmt --all -- --check
cargo test --workspace --locked --offline --profile release-assertions
node packages/cli/test-postgres.mjs
node packages/cli/test-service.mjs
npm --prefix examples/cmdk run verify:demo
python3 -B docs/kizunasearch/plan.py check
python3 -B -m unittest discover -s docs/kizunasearch -p test_plan.py
```

Start `npm --prefix docs run preview:local -- --database` in one terminal. Run `node docs/scripts/smoke.mjs --local` in another. Check that the catalog and map report `postgres` when testing the database path.

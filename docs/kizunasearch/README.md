# KizunaSearch engineering plan

Read the [local alpha review](local-review.md) for implemented features, verification evidence and outstanding work.

The first release lets a developer select search fields, review a migration and search through an existing Supabase session. Postgres maintains the index. The application keeps searching if the dashboard goes offline. Start with [the product requirements](../../PLAN.md), then [bind a checkout](handoff.md) and prove the nine-product case in [OP03](plans/04-search.md#op03-prove-the-first-generated-search).

The plan has **15 subplans, 80 execution briefs and 16 operator checkpoints**. These numbers describe planned work. The [source review](review.md) covers the original prototypes. Read the [alpha review](alpha-review.md) for the published CLI and website. All jobs start pending. The machine-readable [queue](queue.json) and [brief renderer](plan.py) contain no deployment credentials or implicit authorizations.

## Decisions and scope

| Recorded | Decision from the owner | Effect on delivery |
| --- | --- | --- |
| 12 December 2026 | KizunaSearch is an online search product for Supabase projects. | Start with PGroonga in the project. Retain the Typesense comparison as research and a quality benchmark. |
| 12 December 2026 | People and agents should be able to install the same search. | The dashboard, CLI, HTTP API and MCP tools share operations and an approval boundary. |
| 12 December 2026 | Search should feel native in Supabase clients. | Share planning logic in Rust. Keep auth, request cancellation and result mapping native to six client families. |
| 12 December 2026 | Make geo, word proximity, semantic retrieval and model assistance available. | Install optional layers only after capability and data-use checks. Keep a keyword-only route. |
| 12 December 2026 | Publish a real website, cmdk integration, indexed Markdown and a skills.sh skill. | Use `kizunasync/search`, `search.kizunasync.com` and a real demo project. Follow the deep production crawl with a separate full recheck. |
| 12 December 2026 | Prepare work for cursor-developer using Grok 4.7 500K Fast in Max mode. | Keep analysis, live integrations, approvals, source review and commits with the orchestrator. |
| 12 December 2026 | Verify Rust practice and the original project structure before committing. | Require a file-level review against the owner's skill and an explicit structure comparison at the release candidate. |

The public repository now lives at [kizunasync/kizunasearch](https://github.com/kizunasync/kizunasearch). Use that name when you bind a checkout. The table records the original planning decisions. Decisions that still belong to the owner include future SDK namespaces, the hosted service's commercial boundary, model provider, approved destinations and spending limits. Keep private development possible before these answers. Do not claim public availability, partner status or acceptable performance without evidence.

## Engineering choices to verify

The detailed [contracts](contracts.md) specify the defaults and represent the orchestrator's proposed decisions. Use two SQL surfaces so that direct PostgREST calls and pages with counts can coexist. Run a single Rust planner in native and Wasm builds. Make live metadata authoritative at apply. Keep customer rows out of the management store. Use structured examples and one task inventory to produce the [documentation](documentation.md).

A new capability follows the same sequence each time. Define the authorized behavior and expected results, implement it once, connect each surface, then compare observed effects. The [verification matrix](verification.md) identifies evidence for each milestone. Unresolved decisions stop only the affected work.

## Subplans

| Path | Cursor jobs | Operator checkpoints |
| --- | ---: | --- |
| [01. Establish a KizunaSearch workspace](plans/01-foundation.md) | 5 | OP01, OP02 |
| [02. Freeze the inputs and observable results](plans/02-contracts.md) | 5 | None |
| [03. Compile a deterministic, reviewable migration](plans/03-planner.md) | 5 | None |
| [04. Build the lexical search engine in Postgres](plans/04-search.md) | 6 | OP03 |
| [05. Install and recover a reviewed revision](plans/05-runtime.md) | 6 | None |
| [06. Connect Supabase Cloud and self-hosted projects](plans/06-access.md) | 4 | OP04, OP05 |
| [07. Give people and agents the same operations](plans/07-interfaces.md) | 7 | OP06 |
| [08. Ship native Supabase client adapters](plans/08-sdks.md) | 9 | None |
| [09. Configure search in the hosted and loopback dashboard](plans/09-studio.md) | 5 | OP07 |
| [10. Support geographic and text proximity](plans/10-location.md) | 3 | OP08 |
| [11. Add semantic search without making it a dependency](plans/11-intelligence.md) | 8 | OP09 |
| [12. Make the website a working search example](plans/12-website.md) | 7 | None |
| [13. Publish precise Markdown and an installable skill](plans/13-documentation.md) | 5 | OP10 |
| [14. Measure correctness, security and operating cost](plans/14-verification.md) | 5 | OP11 |
| [15. Review the source, release and check the final site](plans/15-release.md) | 0 | OP12, OP13, OP14, OP15, OP16 |

## Delivery order

1. **Local proof.** Finish F01 through F05 and the dependencies of L05. OP03 is the first decision point. Prove that one generated migration replaces the sample function, preserves visibility and highlights the two known misspellings. A failed role test stops claims about the installer.
2. **Usable library.** Deliver R01 through R06, the JavaScript adapter, direct and unattended CLI paths, migration export and the upgraded command palette. Verify interruption recovery before expanding deployment access.
3. **Connected setup.** Validate scoped authorization, application sessions and the same install through hosted Studio, loopback Studio, HTTP and MCP. OP07 compares the interfaces on both deployment models. OP05 separately controls partner claims.
4. **Search extensions.** Add geographic filtering, existing embeddings, hybrid scoring, managed refresh and optional interpretation. Keep the baseline usable during provider outages. Compare advanced results against exact role-specific oracles.
5. **Release candidate.** Finish the remaining native SDKs, real demos, searchable documentation, skill installation and independent verification. Audit the frozen source tree against the initial specification. Commit only reviewed changes with the owner's authorization.
6. **Production.** Publish only after release approval. Run the deep isready.ai check, resolve findings and repeat with rendered-page coverage. Attach both reports to the release record.

## Scheduling and ownership

The table shows earliest dependency levels. Each cell lists jobs whose prerequisites belong to earlier levels. It is a scheduling aid. A slow optional approval must not hold unrelated work. Follow actual dependencies in the queue. One checkout can host only one Cursor run at a time. Parallel work requires independently authorized checkouts and a separate integration owner.

| Level | Candidates | Level | Candidates |
| ---: | --- | ---: | --- |
| 1 | OP01 | 20 | I03, U01, V04, Q01 |
| 2 | F01 | 21 | I04, U02, V06 |
| 3 | F02, F03, F04 | 22 | I05, U03, Q03 |
| 4 | OP02 | 23 | OP06, U04 |
| 5 | F05, C01, W02 | 24 | U05, G03 |
| 6 | C02, C03 | 25 | OP07, OP08, V07, W04, D02 |
| 7 | C04, P01, R01 | 26 | V08 |
| 8 | C05, P02, A01 | 27 | OP09, W05, D03 |
| 9 | P03, A02, G01, D01 | 28 | W06, D04 |
| 10 | P04, L01, A03 | 29 | W07, D05 |
| 11 | P05, L02 | 30 | OP10, Q04 |
| 12 | L03, L04 | 31 | Q05 |
| 13 | L05 | 32 | OP11 |
| 14 | L06, OP03, R02, S01, W01 | 33 | OP12 |
| 15 | R03, S02, S04, S05, S06, S07, S08, G02, V01 | 34 | OP13 |
| 16 | R04, A04, S03, V02, W03 | 35 | OP14 |
| 17 | R05, R06, OP04, S09, V03, Q02 | 36 | OP15 |
| 18 | OP05, I01, V05 | 37 | OP16 |
| 19 | I02, I06, I07 |  |  |

Do not infer a duration from the number of jobs or the simulation dates. Record elapsed time, retries, waiting time and token use on the first five accepted briefs. Forecast remaining work from measured effort by area. Include database, browser and partner lead times separately. Re-estimate after the first end-to-end deployment.

## What the first handoff contains

The operator verifies target identity, source inventory, applicable instructions, tool versions and approved dependencies in OP01. F01 creates the local verification runner. F02, F03 and F04 then own the Rust workspace, package manifests and test catalog. The first backend cycle ends at OP03 with real application results. Keep execution evidence outside the tracked tree.

```sh
python3 -B docs/kizunasearch/plan.py check
python3 -B docs/kizunasearch/plan.py ready
python3 -B docs/kizunasearch/plan.py preview L05
```

These commands inspect the plan. They cannot start Cursor, modify a database or mark work accepted. Run `python3 -B docs/kizunasearch/test_plan.py` to exercise the offline checks. See [controller instructions](handoff.md) for the difference between a planning preview and an executable brief. The [local history note](history.md) explains the dates used for the isolated planning repository.

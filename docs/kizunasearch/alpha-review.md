# KizunaSearch alpha review

This review covers `0.1.0-alpha-1`. The [original review](review.md) records the prototype findings that informed the implementation plan. The [queue](queue.json) tracks the longer product effort. A working alpha leaves those delivery gates open.

## Source and ownership

| Source | Responsibility | Checks |
| --- | --- | --- |
| [Planner](../../packages/cli/planner.mjs) | Map PostgreSQL types, validate identifiers and build SQL. | Reject unsupported types and names, preserve the caller’s permissions and check actual schema types on installation. |
| [CLI](../../packages/cli/cli.mjs) | Read metadata or explicit options and export a plan. | Test JSON, configuration round trips, file permissions and refusal to overwrite an existing file. |
| [Studio](../.vitepress/theme/Studio.vue) | Select columns and review the migration. | Use the same generator as the CLI. Keep metadata in the browser and clear the key after inspection. |
| [Postgres fixture](../../packages/cli/test-postgres.mjs) | Execute migrations on a disposable Supabase database. | Match all 15 catalog types, compare ranges, check spelling and positions, and distinguish a function grant from row visibility. |
| [Public site](../scripts/stage.mjs) | Publish only the website, guides and downloadable example. | Check the build, raw Markdown, sitemap and hashes. Exercise the public endpoint after deployment. |

## Findings and limits

The previous generator accepted only text and varchar. The new mapping uses native comparisons for IDs, numbers and times. Text lists, varchar lists, integer arrays and JSONB have separate matching rules. In the tested PGroonga 3.2.5 image, a native real index failed on existing values. A double precision expression index and the matching widened predicate passed the same case. The table’s column type stays unchanged.

SQL generation can succeed without a live connection. Review the target, required grants, returned fields, index names and lock impact before applying it. The test suite checks a disposable database. It cannot establish the performance or access policies of a customer project. No production performance target has been measured.

The playground handles compact misspellings across words with a catalog matcher. Customer functions use PGroonga and report literal character positions for scalar strings. Compare representative queries against the target language and tokenizer before promising the same corrections in an app.

## Release boundaries

The npm package is `kizunasearch`. It includes the CLI, generator, license and README. The website publishes a separate cmdk example. The GitHub repository controls access to the [agent skill](../../skills/kizunasearch/SKILL.md). Check public listing separately before claiming directory placement.

The [Rust probe](reference/rust-probe) remains a feasibility exercise. No production Rust crate ships in this release. The implementation plan still requires a final Rust best-practices review, a comparison with [the project conventions](../../CONVENTIONS.md), and evidence for each public client before release.

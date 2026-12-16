# Project search settings

A directory may need a strict identifier match, while a product picker can tolerate missing words. Give each table an optional `tuning` object and let callers override individual settings on that installation. Keep the existing indexed path when the object is absent. Treat this as a source change until the package and reviewed migration reach a project.

## 1. Freeze the contract

Start from commit 3245aeb. Preserve the four-argument search and five-argument page RPCs, hit shape, read policies, 16-column cap and grants. An empty tuning object explicitly selects the configurable path. Omission keeps the existing path. Use a v6 ownership marker for configurable functions and indexes, preserve the v2 through v5 readers and protect edit and removal with the old marker. Include the canonical settings in the review digest and cursor fingerprint.

| Key inside tuning | Accepted values | Default |
| --- | --- | --- |
| matching | fill, best, all, drop | drop |
| prefix | true, false, last (string) | last |
| full_tolerance | boolean | false |
| min_len_one_typo, min_len_two_typos | integers from 1 to 80, in nondecreasing order | 4, 7 |
| max_typos | 0, 1, 2 | 2 |
| numeric_typos | boolean | true |
| typo_tokens_threshold | integer from 0 to 100 | 1 |
| drop_tokens_threshold | integer from 0 to 100 | 1 |
| drop_tokens_mode | right_to_left, left_to_right, both_sides | right_to_left |
| split_join | off, fallback, always | fallback |
| punctuation | join, split, keep | join |
| accents | fold, preserve | fold |
| operators | boolean | true |
| highlights | literal, token, off | token |
| tie_break | asc, desc (native primary key) | asc |
| max_candidates | integer from 0 to 100, zero means unlimited | 0 |
| fields | map from searched word fields to overrides for prefix, full_tolerance and max_typos | empty |

Accept the same keys in `options.tuning`. Merge the field map by field and property. The existing request flags `matching`, `prefix` and `typo_tolerance: false` take precedence, with false disabling the feature across fields. Reject unknown settings, nulls, strings posing as numbers, invalid field names and impossible thresholds. Validate defaults in the typed core before rendering SQL and validate request overrides inside the RPC. Keep numeric comparisons and typed filters intact. Never interpolate arbitrary user strings in SQL.

### Upgrade configurable searches to v6

Write v6 markers for newly generated configurable searches. Read v5 markers and accept the old numeric spellings on input. Reject two spellings of one setting in a single object. Compare a v5 owner with the exact previous configuration in its original spelling. Show the new names in exports, instructions and controls.

Keep Full tolerance off in projects unless the table or request enables it. Turn it on initially in the public product demos. Match unquoted terms inside normalized words and mark each non-overlapping occurrence in the original text. If no eligible result survives the normal search, try individual letters and digits. Keep quotes, exclusions, field selection and visibility restrictions in force. Verify both RPCs, switches, offline search and recorded comparisons with the same short queries.

## 2. Work in parallel

Each worker uses a separate local checkout with the same baseline. Review each patch before bringing it into the main checkout.

1. The core worker owns the typed Rust request, semantic checks, comparison and native tests. Verify invalid bounds, unknown fields, per-field types, previous settings and order independence.
2. The interface worker owns CLI setup and edit, command help, MCP, terminal, JavaScript declarations and Studio controls. Use `--tuning JSON` or `--tuning off`. Preserve omitted values on edit. Reload, reset, preview and export every setting. Carry field overrides across the same flow.
3. The homepage compares Supabase with KizunaSearch. Link to a separate section on the comparison page where both columns show KizunaSearch with different settings. Use the same catalog, accessible buttons, visible options and before/after results. Include a text equivalent for the offline guide. Check all sample data against the database.
4. The integration owner wires the planner, SQL, ownership checks, build inputs and runtime tests. A second pass updates the guides, prompts and generated references after behavior is measured.

## 3. Evaluate the query in Postgres

Scope rows by caller, fixed conditions, field selection and filters before counting candidates. Normalize both sides consistently. Preserve original character offsets and source spelling for highlights. Split lists by element. Avoid joining the end of one field or list item to the start of another. Support exact quoted phrases and whole-token exclusions when enabled. Keep only positive terms in missing words. Handle punctuation-only input and empty browse requests separately.

Try exact words and allowed prefixes first. Count distinct qualifying rows before opening corrections. Limit edit distance by typed length and field settings. Try adjacent split and joined words according to the selected policy. Drop terms only when the full query falls short of the chosen threshold and retain the longest qualifying directional subset. Never turn an earlier prefix into a final prefix when dropping a later term. Treat quotes and exclusions as constraints at every stage. Rank by coverage, spelling quality, field weights, exact hits and the native key. Use the same selection before pagination, totals, groups and facets. Keep vector candidate semantics separate.

Use bounded query work (80 characters, ten positive terms, two edits, at most sixteen columns). Use PostgreSQL fuzzystrmatch for bounded edit distance. The configurable matcher may scan the visible text. Document the cost and avoid claiming that the default PGroonga indexes accelerate the token scans. Do not install a new extension for existing configurations.

## 4. Establish the evidence

Use disposable databases and synthetic rows only. Check seven-letter edits at both thresholds, numeric IDs, short prefixes, repeated terms, absent terms, both drop directions, changed page sizes, accents, punctuation, emails, legal forms, quotes, exclusions, missing spaces, weights, descending ties and code point ranges. Include a hidden full match, filters, unreturned fields, typed non-text searches, arrays and invalid overrides. Compare SDK, direct RPC and pages. Replay the existing Typesense 30.2 suite and distinguish intentional differences from agreement.

## 5. Document and ship separately

Update matching, ranking, highlights, page totals, RPC, CLI, Studio, SDK, migration guidance, agent mapping and troubleshooting. Regenerate the skill from its source. Verify the distributable, offline Studio, production site, comparison data, keyboard interaction and mobile layout. Leave release metadata and production untouched. Application permissions and response parsing still need their own review before a cutover.

## Verification results for v5

The local build passed the following checks on December 16, 2026. These runs used disposable fixtures. The release version and application databases were left unchanged.

| Area | Evidence |
| --- | --- |
| Planner | 52 Rust tests passed. Native and WebAssembly results agreed on valid settings, invalid fields, an inverted typo cutoff and an array in place of an object. The original and revised JavaScript planners returned identical results on 18 setup, edit and removal cases without tuning. |
| Public interfaces | 74 Node tests passed, including CLI and MCP agreement on a schema-backed plan. The packed CLI contained the same settings module, JavaScript declarations, skill and four references as the source tree. |
| Database | The Postgres suite verified an upgrade from the indexed function, a fresh catalog read and diagnostics, rejection of a stale removal and a return to the indexed function. The combined Typesense and tuning suites passed 64 checks, including 14 direct comparisons of synthetic result sets with Typesense 30.2. |
| Clients | The packed JavaScript and TypeScript clients each passed 69 runtime cases. The browser examples passed for vanilla JavaScript, React, Vue, Svelte and Expo. |
| Guides and Studio | 48 documentation tests passed and the production build verified 66 pages. Chromium checked settings, export and reset at widths of 390, 1024 and 1440 pixels. The comparison and Studio controls passed targeted accessibility scans in light and dark themes. |
| Catalog | The acceptance test checked 24 queries on 128 visible products, plus 12 pairs of settings. It compares the ordered results and highlights in the settings examples with actual RPC responses. A separate hidden product stayed out of the results. |

## Verification results for v6

The comparison uses 27 queries on the same 128 public products. For each of the four combinations of Full tolerance and partial words, the packaged client checked the total, the first product and its highlight ranges against the recording. A separate check covered the 14 pairs of KizunaSearch settings. The browser tests checked that the homepage links to those settings and that the two sides identify the same engine.

On the disposable catalog, `s` matched 64 products, `es` matched 10 and `reless` matched three. A miss for `qqsqq` recovered the same 64 names by their shared letter. When only an alias allowed Full tolerance, a discarded match on the name originally left a highlight. The regression test checks both RPCs and both token and literal highlights.

### What still needs a project test

For a migration, collect a baseline from every caller and repeat it with each role, filter and page size. Compare IDs in order, totals, exclusions, highlight ranges and the app’s handling of the optional `missing` field. A matching set on the synthetic directory cannot establish parity for a different catalog. The app still owns its response parser and the database owner still controls which rows each role can read.

The configurable matcher scans visible words. On a disposable 2,000-row fixture, two requests for `wireless headphones` with a page size of 10 took 97 and 101 ms after the query selected its fallback once per request. An earlier version of the same matcher took 1,824 and 1,866 ms. These two samples describe a development change. Measure both the original indexed search and the proposed settings under the project’s expected load before rollout.

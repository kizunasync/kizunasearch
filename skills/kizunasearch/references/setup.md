# Set up a table

KizunaSearch 0.1.1-alpha.5

## Check the table

Choose a table in `public` with a single-column primary key and at least one [searchable column](https://search.kizunasync.com/reference/types). The primary key can be an integer, UUID, `text` or `varchar`. No other table can [inherit](https://www.postgresql.org/docs/current/ddl-inherit.html) from it, because PostgreSQL keeps a primary key unique only within each table.

Use lowercase names that start with a letter. The remaining characters can be letters, digits or underscores. Table names can have up to 38 characters and column names up to 48.

Enable [row-level security (RLS)](https://search.kizunasync.com/setup/permissions) and give your app’s database role permission to read the table. Your policies decide which rows each user can see. By default, KizunaSearch grants signed-in users permission to call the search function.

Pick a row your test user can see and one they can’t. You’ll use both to [test access](https://search.kizunasync.com/recipes/testing).

## Check the database

Open **Database → Extensions** in Supabase and look for PGroonga. The migration can enable it in `extensions` if your database role has permission. The current SQL targets Postgres 16 or newer and uses PGroonga’s fuzzy search options. See [database compatibility](https://search.kizunasync.com/reference/compatibility) before installing.

You only need PostGIS and a geography point for [location search](https://search.kizunasync.com/search/geo). For [semantic search](https://search.kizunasync.com/search/hybrid), you’ll need pgvector and embeddings. You can add either feature later.

## Map the columns

To find products by name and display the brand, use these settings for `products`.

| Column | Search | In results | Effect |
| --- | --- | --- | --- |
| `id` | Off | Automatic | The function returns the key as a string in `hit.id`. |
| `name` | On | On | The name can match the query. Read it from `hit.fields.name`. |
| `brand` | Off | On | Read the brand from `hit.fields.brand`. Searching for the brand alone won’t find this row. |
| `published` | Off | Off | Your existing row policy can use it without sending it to the client. |

Make these selections in [Studio](https://search.kizunasync.com/studio) or pass `--table products --key id --search name --return name,brand` to the [CLI](https://search.kizunasync.com/reference/cli). If a brand name should find a product too, use `--search name,brand`. Each of these text fields gets its own PGroonga index.

## Decide what can leave the database

The response includes the primary key in `id` and the columns you select under **In results** in `fields`. Leave internal notes and personal data out of both selections. Even if you hide the value, a match can reveal that a row contains the phrase someone searched for. If the app’s current search already uses one of these fields, note which screen sends it and why you’re leaving it out, and let the owner decide. Leaving it out without a note changes what that screen can find.

Callers need read access to the key and to every column the function uses. [Check table access](https://search.kizunasync.com/setup/permissions) separately, especially for anonymous visitors.

Each migration covers one table with a single-column primary key. For another table, create a separate plan and call its function. When you replace a search the app already runs, plan each collection or index it queries this way, and don’t merge one collection’s fields into another table. If a table is missing, [import its schema from SQL Editor](https://search.kizunasync.com/getting-started/existing-project#use-sql-editor) before changing any grants.

## Check three layers of access

1. Check that the Supabase Data API exposes `public`, the schema that contains the function.
2. Check the caller’s role. It needs `USAGE` on the schema, `EXECUTE` on the function and `SELECT` on the table. The migration grants only `EXECUTE`. If you grant access column by column, test scoring too, since it reads system columns.
3. Check the table’s read policies. The migration requires RLS and leaves your existing policies in place.

The function uses `SECURITY INVOKER`, so two people can run the same query and see different results. Test with your app’s regular accounts. A table owner or a service role can see rows that a customer can’t.

## Apply a fixed filter

A fixed filter limits which rows the search function can return on every request. Choose a boolean column and the value it must have. The app can narrow the results further, but it can’t turn off the fixed filter.

For example, an editor can read draft products, but the store should only show published products. In [Studio](https://search.kizunasync.com/studio), open **Fixed filters** and set `published` to **True**. You can leave **Search** and **In results** unchecked for this column. The caller still needs permission to read it.

To set the same filter in the CLI, add `--where published:true` to the plan. Review and apply the migration to make the filter take effect.

```sh
npx kizunasearch plan --table products --key id --search name --where published:true --out products.sql
```

Rows where `published` is false or null stay out of the results, including counts, facets, browsing and vector searches. To exclude archived products too, use `--where published:true,archived:false`. You can set up to 16 fixed filters. Each row must satisfy all of them.

Use [request filters](https://search.kizunasync.com/search/filters#filter-the-whole-catalog) for choices a shopper can change, such as a brand or price range. Clearing the brand still leaves the store showing only published products.

To remove all fixed filters, edit the search, choose **Clear fixed filters** or pass `--where off`, then review and apply the new migration.

Fixed filters apply only to the generated functions. Use RLS to restrict access throughout the application, including direct reads of the table.

## Map Typesense parameters

Record the effective parameters for each caller, including defaults. Compare them with the [Typesense 30.2 search reference](https://typesense.org/docs/30.2/api/search.html). For a configurable function, put shared settings in [`tuning`](https://search.kizunasync.com/search/matching#customize-a-table) and caller changes in `options.tuning`. An indexed installation without that object only supports the original word matching options. The two engines use different tokenizers and ranking rules. Replay queries and compare the ordered IDs, permissions, totals and highlights before switching a caller.

| Typesense parameter | KizunaSearch setting |
| --- | --- |
| `q` | The `q` argument. For `*`, call the [page function](https://search.kizunasync.com/search/pages#browse-without-a-query) with an empty query, `mode: 'browse'` in `options` and no `search_field`. |
| `query_by` | The **Search** fields, the same list and no others. Select the columns behind a helper field that joins several columns, never the helper field. A call that searches one field passes `search_field`. |
| `query_by_weights` | [Field weights](https://search.kizunasync.com/search/ranking#give-one-column-more-weight) with `--weights`. |
| `drop_tokens_threshold` | Use `matching: 'drop'` and `drop_tokens_threshold`. Zero requires every term. A threshold of one keeps complete matches when any exist. |
| `drop_tokens_mode` | Use `right_to_left`, `left_to_right` or `both_sides`. Compare the subsets on three or more words. Report unsupported variants. |
| `num_typos`, `typo_tokens_threshold` | Set `max_typos` and `typo_tokens_threshold`. Copy the one-edit and two-edit length thresholds into `min_len_one_typo` and `min_len_two_typos`. Set `numeric_typos` for digits in a text value. |
| `split_join_tokens` | Set `split_join` to `fallback`, `always` or `off`. Test adjacent words in the same value. |
| `max_candidates` | Set `max_candidates` to limit expanded spellings. Candidate selection can differ, particularly for short prefixes. |
| `prefix` | Use `"last"` for the last positive term, `true` for every term or `false` for none. Check quotes and exclusions with `operators` enabled. |
| `infix` | For matches inside words, evaluate [Full tolerance](https://search.kizunasync.com/search/matching#full-tolerance) on the specific field. It also tries individual characters after a miss, which can add rows. [Partial words](https://search.kizunasync.com/search/matching#match-partial-words) with `--fragments` recover shortened labels. Verify both behaviors against the caller’s queries before choosing. |
| `filter_by` | [Filters](https://search.kizunasync.com/search/filters) with `--filters`. Each filter column joins **Search**, where typed words also match it in a call without `search_field`, so report a filter column that `query_by` doesn’t list. Location filters use [`--geo`](https://search.kizunasync.com/search/geo). Write an exclusion for an expression the filters guide doesn’t cover. |
| `sort_by`, `facet_by`, `group_by` | `sort_by` (one field), `facets` (up to eight, 50 values each) and `group_by` (one hit per group) in `page`, on **In results** fields. |
| `per_page`, `page` | `limit`, up to 100, and `cursor` in `page`. There is no page number. |
| `highlight_fields` | Inspect `positions` for returned scalar text columns. Choose `highlights` for token spans, literal matches or no marks. |
| `include_fields`, `exclude_fields` | The **In results** fields. |
| `vector_query` | [Vector search](https://search.kizunasync.com/search/hybrid) with `--vector`. |
| Ranking switches such as `prioritize_exact_match` | Use [field weights](https://search.kizunasync.com/search/ranking#give-one-column-more-weight) and `tie_break` for the primary key. Report any ranking rule these settings cannot represent. |
| Cache and time limits such as `use_cache` and `search_cutoff_ms` | No setting. Note them in the report. |
| Synonyms, overrides, `pinned_hits` and `hidden_hits` | No equivalent. Stop and report each call site that relies on them. |

Map per-field values by name in `fields`, for example `{"fields":{"sku":{"max_typos":0,"prefix":false}}}`. Confirm index punctuation and accent handling against examples from each language. A joined email address and a split domain can return different rows even when the query text is identical.

## 1. Save a preview

Set `PROJECT_REF` to the staging project reference. Keep credentials in the operator's environment. Change `products`, `name` and `brand` to match your table.

```sh
npx kizunasearch plan --remote="$PROJECT_REF" --table products \
  --search name --return name,brand --save-plan changes.json \
  --output-format=json
```

The command saves the preview without changing your database. Keep the file private. It contains the table schema, any existing settings, the proposed settings and the SQL. To change an existing search, replace `plan` with `edit`. To remove it, use `delete` and omit the column flags.

A connected [MCP tool](https://search.kizunasync.com/agents/mcp) or [HTTP request](https://search.kizunasync.com/agents/api) can supply the same file. Save the JSON text from the tool or the response body. A project owner still needs to review it.

## 2. Review the change

Compare `target` with the project in Supabase. Check `operation` and `config.table`. Read `sql` to confirm the indexed fields, returned columns, callers and effects on existing objects. Account for the [index build and write locks](https://search.kizunasync.com/setup/deployment) before choosing a time to apply it.

`sqlSha256` identifies the SQL alone. `sha256` also covers the target, table metadata and operation. After approval, set `APPROVED_DIGEST` to the reviewed `sha256` in the operator's terminal. Keep that value separate from the plan file.

## 3. Choose one deployment path

### Export a migration

Use this when your team reviews SQL in a pull request. The command checks the project and writes a timestamped file in the existing `supabase/migrations` directory. To choose another destination, supply `--out products.sql`. An existing file is never overwritten.

```sh
npx kizunasearch migration --plan changes.json --remote="$PROJECT_REF" \
  --sha256 "$APPROVED_DIGEST"
```

Deploy through your usual migration process and skip the remaining installation options. Verify the migration in that system's history.

### Apply from a terminal

An authorized operator can apply the change directly. The CLI regenerates the SQL from the configuration, checks the digest and inspects the table again before submitting it.

```sh
npx kizunasearch apply --plan changes.json --remote="$PROJECT_REF" \
  --sha256 "$APPROVED_DIGEST" --confirm "$PROJECT_REF" --yes \
  --output-format=json
```

Keep `data.operationId` with the deployment record. If the receipt and live settings already match, `data.alreadyApplied` is true and the CLI skips the write.

### Let an agent apply the reviewed change

Start the host in an environment you control. Keep the Supabase management token and host settings out of the agent’s reach. If the agent can run arbitrary shell commands with the same credentials, it can bypass the approval step.

For MCP, start the following process from the host. For the [loopback API](https://search.kizunasync.com/agents/api), replace `mcp` with `serve` and configure the separate API token.

```sh
npx kizunasearch mcp --plan changes.json --remote="$PROJECT_REF" \
  --sha256 "$APPROVED_DIGEST" --confirm "$PROJECT_REF" --yes
```

The host exposes three additional tools. Each takes a single `sha256` string. Give the agent the approved digest. It cannot supply SQL, another plan file or a different project through these tools.

1. Call `get_index_status`. Continue only when the state is `ready`.
2. Use `export_migration` to compare the SQL if needed. Call `apply_index` once for the approved change.
3. Check `get_index_status` again. Look for `state` and `observed` both equal to `verified`. Stop the host when the work is done.

For HTTP, this request checks the plan. To submit the approved change, use `/v1/apply_index` with the same body.

```sh
curl --fail-with-body http://127.0.0.1:64422/v1/get_index_status \
  -H "Authorization: Bearer $KIZUNASEARCH_API_TOKEN" \
  -H "Content-Type: application/json" \
  --data "{\"sha256\":\"$APPROVED_DIGEST\"}"
```

## 4. Check what users can find

Run the [installation checks](https://search.kizunasync.com/reference/diagnostics) and search from the app with two accounts that have different permissions. Pick a row only one account can read. Confirm that only that account gets a match. The deployment check verifies the settings, so you still need this test of your row policies.

If the connection drops, stop and [inspect the receipt](https://search.kizunasync.com/setup/connected-changes#recover-after-an-interruption). When the table changes, get a fresh preview and approval. Never replay a migration just because the first response went missing.

## Change what matches

In Studio, open **Matching mode** and select **Enable custom matching**. Editing other settings keeps the installed defaults for columns that remain in Search. Clearing the checkbox switches back to indexed search when you apply the migration. Update any callers that send `options.tuning` before you switch back.

To enable [custom matching](https://search.kizunasync.com/search/matching#customize-a-table) with the CLI, run `npx kizunasearch edit --catalog latest.json --table products --tuning '{"prefix":"last","matching":"drop"}' --out tune.sql`. Review the migration, including the `fuzzystrmatch` extension, and test the same queries with each role. Refresh the export after applying it.

For [Full tolerance](https://search.kizunasync.com/search/matching#full-tolerance), use a CLI build that generates `KizunaSearch:v6` for custom matching. A v5 installation needs an edit even if you only want request overrides. Regenerate it with the same settings, review the new SQL and apply it before updating callers. Older numeric cutoff names work with the new functions. Send the spelled-out names only after the migration.

Leaving out `--tuning` preserves the installed settings. When you supply the flag, include every setting you want to keep. The object replaces the saved one. Use `--tuning off` in a new edit to restore the indexed function and remove any `options.tuning` overrides in the app. Restart pagination after deploying either change.

If you already display `brand` beside each product name, you can make it searchable too. In Studio, check **Search** for `brand`, keep both columns in results and review the SQL. In the CLI, include both fields in `--search`.

```sh
npx kizunasearch edit --catalog latest.json --table products \
  --search name,brand --return name,brand --out edit.sql
```

The list after `--search` replaces the previous selection, and the list after `--return` works the same way. Omit a flag to keep its current fields. Review the field changes in Studio or add `--json` to inspect the CLI’s `diff`.

| What changes | Added fields | Removed fields |
| --- | --- | --- |
| A query can match the field. | `diff.indexed` | `diff.unindexed` |
| Each hit includes the field in `fields`. | `diff.returnAdded` | `diff.returnRemoved` |
| The field belongs to at least one of the two lists. | `diff.added` | `diff.removed` |

If you keep `brand` in Search and clear **In results**, only `diff.returnRemoved` lists `brand`. A shopper can still find a product by brand, but a screen that reads `hit.fields.brand` loses its label. With an older CLI, compare `config.return` with the installed `return` list yourself.

After you apply the change, search for a word that only appears in a brand, then try a product name that worked before. Use a second account to check that private rows stay private.

## Upgrade an earlier installation

Updating the CLI doesn’t change a search that is already installed. A search installed with a release before 0.1.1-alpha.2 doesn’t match the words of one query across several fields, doesn’t return `missing` and rejects the `matching` and `prefix` [options](https://search.kizunasync.com/search/matching#require-literal-words). Its indexes also don’t match `srl` to `S.R.L.`. The `info` and `inspect` commands mark such a search with `"outdated": true`. To rebuild the search, export the schema again and run `edit` without `--search` or `--return`, which keeps the installed fields.

Version 0.1.1-alpha.5 also marks fragment searches from alpha.2 as outdated. Use the same edit to get the faster [partial-word matching](https://search.kizunasync.com/search/matching#match-partial-words). Review and apply the migration before testing the updated function.

```sh
npx kizunasearch edit --catalog latest.json --table products --out upgrade.sql
```

The migration replaces every generated function and index, even when the field lists stay the same. Because it rebuilds every search index, check [how long the build blocks writes](https://search.kizunasync.com/setup/deployment) on a large table. Until you apply it, [`doctor`](https://search.kizunasync.com/reference/diagnostics#inspect-a-running-project) reports the outdated functions and indexes as failed checks, with a hint to rebuild the search. After you apply it, repeat a few searches from your app and check that each hit includes `missing`.

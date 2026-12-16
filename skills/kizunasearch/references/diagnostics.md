# Diagnose a search

KizunaSearch 0.1.1-alpha.5

## Check a configuration before deployment

Save your configuration from [Studio](https://search.kizunasync.com/studio) as `products.json`. Export the schema from the project you plan to update and save it as `tables.json`. Use a fresh export so you’ll catch column changes since your last test.

```sh
npx kizunasearch lint --config products.json --catalog tables.json
```

`lint` checks the primary key, row security, column names and search types. It also checks any location or vector columns you selected. It reads the exported schema without running migration SQL.

## Inspect a running project

```sh
npx kizunasearch doctor --remote="$PROJECT_REF" --table products --output-format=json
```

Use an [authorized connection](https://search.kizunasync.com/setup/connected-changes). Add `--config products.json` to compare the live settings with your saved configuration. This command reads metadata without running a search or changing permissions.

| Check | If it fails |
| --- | --- |
| `installed` | Compare the function's recorded settings with the configuration. Refresh the export. |
| `extension` | Check PGroonga, `fuzzystrmatch` for custom matching and any requested PostGIS or vector extensions in the `extensions` schema. |
| `index` | Inspect the index name, method, validity and ownership marker. |
| `function` | Check the exact argument types, invoker privileges, search path and configuration marker. |
| `execute` | Compare the anonymous and signed-in roles to the roles in the migration. |
| `select` | Check column grants, including the key, returned values and fields used for ranking. |
| `read_policy` | Check for a permissive read policy for the role or public. Inspect inherited roles separately. |

The `function`, `execute` and `index` checks flag searches installed before 0.1.1-alpha.2 and alpha.2 searches with partial-word matching enabled. The hints link to the [instructions for rebuilding a search](https://search.kizunasync.com/setup/lifecycle#upgrade-an-earlier-installation) with an edit that keeps the installed fields.

When you only have `tables.json`, replace `--remote="$PROJECT_REF"` with `--catalog tables.json`. The report marks the database checks as skipped and exits with code 1. Run the supplied SQL in the project's SQL Editor to see the live results.

## My table is missing

With a publishable key, Studio can only see what the Data API exposes. Try the [SQL Editor method](https://search.kizunasync.com/getting-started/existing-project#use-sql-editor) before changing any grants. Check that the table is in `public` and that it’s an ordinary table. Views won’t appear in this list.

## The migration stopped

Review the first database error. Check the primary key, RLS, column types, [extension schema](https://search.kizunasync.com/setup/pgroonga) and existing index names. The error `Choose a table that no other table inherits from` means another table inherits from the one you chose. A lock timeout means another operation may have held the table. Check [deployment and recovery](https://search.kizunasync.com/setup/deployment) before trying again.

## The app cannot find the function

Confirm the API exposes `public` and that the migration completed in the project your app uses. Pass `q` as a string with the exact argument name. Check that the app role can execute the function. For a permission error on the table, inspect its grants separately. See [roles and row security](https://search.kizunasync.com/setup/permissions).

## Search returns an empty list

Search for a word you can see when signed in as the same user. Check the field name and the 80-character limit. In Studio, make sure you checked **Search** for that field. **In results** alone only displays it. For a range, specify a number or timestamp field. If SQL Editor finds more rows than the app, compare the two sessions’ permissions.

If a call with `options.tuning` returns no matches, inspect `installed.tuning` with [the CLI](https://search.kizunasync.com/setup/lifecycle#read-what-is-installed). An older function does not understand that key. If the function reports `Invalid search tuning`, check the field names and the effective typo lengths after combining request and table settings. A field override must name a searchable text column or text array.

If `reless` misses Wireless, check that the migration contains `KizunaSearch:v6`, then try [Full tolerance](https://search.kizunasync.com/search/matching#full-tolerance) on the name field. Changing the typo length alone won’t enable matches like `es`. If a miss brings back too many rows, turn off Full tolerance on that field. Check both the table and request for field overrides.

## My app loses a result or a highlight

Check the response before the UI renders it. A strict response parser needs to accept `missing` as an array of strings. To highlight the original word after a correction, enable [token highlights](https://search.kizunasync.com/search/highlights#handle-corrected-spellings). With cmdk, disable local filtering to [keep the database order](https://search.kizunasync.com/examples/cmdk#keep-the-database-order). A typo, or a word matched without its inner punctuation such as `srl` in `S.R.L.`, can match a row without returning a literal span. When the response includes [position pairs](https://search.kizunasync.com/search/highlights), the second number tells you how many characters to mark.

## A private row appeared

Stop the rollout. Remove private examples from shared logs and reproduce the request with a test account. Check the connected project, the caller, the table policy, direct table access and any client cache. Repeat the [two-account test](https://search.kizunasync.com/recipes/testing) before reopening search.

## Search from a terminal

`search` calls the installed function through the Data API with your app’s permissions. Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, and add `SUPABASE_USER_JWT` to search as a signed-in user. Add `--field` to search one field. Pass `--options` as a JSON object to test [how words match](https://search.kizunasync.com/search/matching#require-literal-words) for one call, and `--page` as a JSON object to call the [page function](https://search.kizunasync.com/search/pages).

```sh
npx kizunasearch search --table products --query 'wireless headphones' \
  --options '{"matching":"all"}'
```

On a table with a [v6 custom search function](https://search.kizunasync.com/search/matching#customize-a-table), try `--query reless --options '{"tuning":{"full_tolerance":true}}'` to find Wireless. To allow two edits from seven letters, set `min_len_two_typos` to `7` in the same `tuning` object. These overrides apply only to this request. To change the table defaults, use `--tuning` when planning a setup or edit.

The command prints the hits as JSON under `hits`, or the page under `page` when you pass `--page`. Each hit’s `missing` list shows the typed words it didn’t match.

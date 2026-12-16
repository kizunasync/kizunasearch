---
title: "Troubleshooting"
description: "Diagnose missing tables, rejected migrations, empty searches, permission errors and unexpected matches."
---

# Troubleshooting

Start with the function name, the selected fields and the session that made the request. Use staging when a check requires writing data or changing permissions.

For a managed installation, [run the diagnostic checks](/reference/diagnostics) before editing the schema. For an interrupted CLI apply, [read the operation receipt](/setup/connected-changes#recover-after-an-interruption).

## My table is missing

With a publishable key, Studio can only see what the Data API exposes. Try the [SQL Editor method](/getting-started/existing-project#use-sql-editor) before changing any grants. Check that the table is in `public` and that it’s an ordinary table. Views won’t appear in this list.

## The CLI will not start

Run `npx kizunasearch --version` with Node.js 20.12 or newer.

If npm reports `ENOVERSIONS` or `ETARGET`, compare `npm view kizunasearch time` with `npm config get min-release-age`. [npm counts the waiting period in days](https://docs.npmjs.com/cli/v11/using-npm/config/#min-release-age). Pinning a version can still fail while that release is too new. Use [Studio](/studio) to prepare your migration while you wait.

If `--out` fails because a file exists, select a new path and compare the files.

## Search is disabled for one column

Check **Matching** in Studio. If a field says **Display only**, focus or hover over its type to see why. Compare the imported type with the one in SQL Editor. For example, `text[]` supports word search while `varchar[]` matches whole elements. See the [type reference](/reference/types) for alternatives.

## The migration stopped

Review the first database error. Check the primary key, RLS, column types, [extension schema](/setup/pgroonga) and existing index names. The error `Choose a table that no other table inherits from` means another table inherits from the one you chose. A lock timeout means another operation may have held the table. Check [deployment and recovery](/setup/deployment) before trying again.

## The app cannot find the function

Confirm the API exposes `public` and that the migration completed in the project your app uses. Pass `q` as a string with the exact argument name. Check that the app role can execute the function. For a permission error on the table, inspect its grants separately. See [roles and row security](/setup/permissions).

## Search returns an empty list

Search for a word you can see when signed in as the same user. Check the field name and the 80-character limit. In Studio, make sure you checked **Search** for that field. **In results** alone only displays it. For a range, specify a number or timestamp field. If SQL Editor finds more rows than the app, compare the two sessions’ permissions.

If a call with `options.tuning` returns no matches, inspect `installed.tuning` with [the CLI](/setup/lifecycle#read-what-is-installed). An older function does not understand that key. If the function reports `Invalid search tuning`, check the field names and the effective typo lengths after combining request and table settings. A field override must name a searchable text column or text array.

If `reless` misses Wireless, check that the migration contains `KizunaSearch:v6`, then try [Full tolerance](/search/matching#full-tolerance) on the name field. Changing the typo length alone won’t enable matches like `es`. If a miss brings back too many rows, turn off Full tolerance on that field. Check both the table and request for field overrides.

## My app loses a result or a highlight

Check the response before the UI renders it. A strict response parser needs to accept `missing` as an array of strings. To highlight the original word after a correction, enable [token highlights](/search/highlights#handle-corrected-spellings). With cmdk, disable local filtering to [keep the database order](/examples/cmdk#keep-the-database-order). A typo, or a word matched without its inner punctuation such as `srl` in `S.R.L.`, can match a row without returning a literal span. When the response includes [position pairs](/search/highlights), the second number tells you how many characters to mark.

## A private row appeared

Stop the rollout. Remove private examples from shared logs and reproduce the request with a test account. Check the connected project, the caller, the table policy, direct table access and any client cache. Repeat the [two-account test](/recipes/testing) before reopening search.

---
title: "Troubleshooting"
description: "Diagnose missing tables, rejected migrations, empty searches, permission errors and unexpected matches."
---

# Troubleshooting

Start with the function name, the selected fields and the session that made the request. Use staging when a check requires writing data or changing permissions.

For a managed installation, [run the diagnostic checks](/reference/diagnostics) before editing the schema. For an interrupted CLI apply, [read the operation receipt](/setup/connected-changes#recover-after-an-interruption).

## My table is missing

The publishable key sees the schema the Data API chooses to expose. If discovery fails or a table is absent, use the [SQL Editor method](/getting-started/existing-project#use-sql-editor). The alpha lists ordinary tables in `public`. Check the schema and relation type before changing any grants.

## The CLI will not start

Run `npx kizunasearch --version` with Node.js 20.12 or newer. If your package manager says a new version is quarantined, check your organization’s minimum release age. You can use [Studio](/studio) while the waiting period runs. If `--out` fails because a file exists, select a new path and compare the files.

## Search is disabled for one column

Read the Matching column in Studio. A field marked **Display only** has no supported search mapping in the imported metadata. Check its type in SQL Editor against the [type reference](/reference/types). A text array and a varchar array support different matches.

## The migration stopped

Review the first database error. Check the primary key, RLS, column types, [extension schema](/setup/pgroonga) and existing index names. A lock timeout means another operation may have held the table. Check [deployment and recovery](/setup/deployment) before trying again.

## The app cannot find the function

Confirm the API exposes `public` and that the migration completed in the project your app uses. Pass `q` as a string with the exact argument name. Check that the app role can execute the function. For a permission error on the table, inspect its grants separately. See [roles and row security](/setup/permissions).

## Search returns an empty list

Try a known word with the same account that can view the row. Check the 80-character limit, the exact field name and whether you chose Search or only **In results**. Range comparisons require a named number or timestamp field. If SQL Editor returns more results, compare the two sessions’ permissions.

## My app loses a result or a highlight

Inspect the raw response before rendering. Disable cmdk’s local filtering to [keep the database order](/examples/cmdk#keep-the-database-order). A fuzzy result can have no literal highlight. For a literal match, treat the second number in each [position pair](/search/highlights) as the length.

## A private row appeared

Stop the rollout. Remove private examples from shared logs and reproduce the request with a test account. Check the connected project, the caller, the table policy, direct table access and any client cache. Repeat the [two-account test](/recipes/testing) before reopening search.

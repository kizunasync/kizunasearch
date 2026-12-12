# Diagnose a search

KizunaSearch 0.1.1-alpha.1

## Check a configuration before deployment

Save the configuration from [Studio](https://search.kizunasync.com/studio) as `products.json`. Export the schema you plan to deploy to as `tables.json`. To check a proposed database change, use a fresh export from the environment where you tested that change.

```sh
npx kizunasearch lint --config products.json --catalog tables.json
```

`lint` checks the primary key, row security, missing columns and supported search types. It also checks location and vector column types when configured. It reads a schema snapshot. It cannot predict what an arbitrary SQL script will do.

## Inspect a running project

```sh
npx kizunasearch doctor --remote="$PROJECT_REF" --table products --output-format=json
```

Use an [authorized connection](https://search.kizunasync.com/setup/connected-changes). To check against your saved settings, also supply `--config products.json`. The command reads metadata without trying a search or modifying a role. These are the main checks.

| Check | If it fails |
| --- | --- |
| `installed` | Compare the function's recorded settings with the configuration. Refresh the export. |
| `extension` | Check PGroonga and any requested PostGIS or vector extensions in the `extensions` schema. |
| `index` | Inspect the index name, method, validity and ownership marker. |
| `function` | Check the exact argument types, invoker privileges, search path and configuration marker. |
| `execute` | Compare the anonymous and signed-in roles to the roles in the migration. |
| `select` | Check column grants, including the key, returned values and fields used for ranking. |
| `read_policy` | Check for a permissive read policy for the role or public. Inspect inherited roles separately. |

When you only have `tables.json`, replace `--remote="$PROJECT_REF"` with `--catalog tables.json`. The report marks the database checks as skipped and exits with code 1. Run the supplied SQL in the project's SQL Editor to see the live results.

## My table is missing

The publishable key sees the schema the Data API chooses to expose. If discovery fails or a table is absent, use the [SQL Editor method](https://search.kizunasync.com/getting-started/existing-project#use-sql-editor). The alpha lists ordinary tables in `public`. Check the schema and relation type before changing any grants.

## The migration stopped

Review the first database error. Check the primary key, RLS, column types, [extension schema](https://search.kizunasync.com/setup/pgroonga) and existing index names. A lock timeout means another operation may have held the table. Check [deployment and recovery](https://search.kizunasync.com/setup/deployment) before trying again.

## The app cannot find the function

Confirm the API exposes `public` and that the migration completed in the project your app uses. Pass `q` as a string with the exact argument name. Check that the app role can execute the function. For a permission error on the table, inspect its grants separately. See [roles and row security](https://search.kizunasync.com/setup/permissions).

## Search returns an empty list

Try a known word with the same account that can view the row. Check the 80-character limit, the exact field name and whether you chose Search or only **In results**. Range comparisons require a named number or timestamp field. If SQL Editor returns more results, compare the two sessions’ permissions.

## My app loses a result or a highlight

Inspect the raw response before rendering. Disable cmdk’s local filtering to [keep the database order](https://search.kizunasync.com/examples/cmdk#keep-the-database-order). A fuzzy result can have no literal highlight. For a literal match, treat the second number in each [position pair](https://search.kizunasync.com/search/highlights) as the length.

## A private row appeared

Stop the rollout. Remove private examples from shared logs and reproduce the request with a test account. Check the connected project, the caller, the table policy, direct table access and any client cache. Repeat the [two-account test](https://search.kizunasync.com/recipes/testing) before reopening search.

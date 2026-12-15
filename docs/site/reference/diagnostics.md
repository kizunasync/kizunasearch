---
title: "Check an installed search"
description: "Verify your saved configuration, inspect database objects and find out why an app has no matches."
---

# Check an installed search

Check the table your app searches. A schema export can tell you if someone renamed a column. A live check can also tell you whether a role can call the function. To see which rows a person can find, run the search with that person’s permissions.

## Check a configuration before deployment

Save your configuration from [Studio](/studio) as `products.json`. Export the schema from the project you plan to update and save it as `tables.json`. Use a fresh export so you’ll catch column changes since your last test.

::: code-group

```sh [npm]
npx kizunasearch lint --config products.json --catalog tables.json
```

```sh [pnpm]
pnpm dlx kizunasearch lint --config products.json --catalog tables.json
```

```sh [yarn]
yarn dlx kizunasearch lint --config products.json --catalog tables.json
```

```sh [bun]
bunx kizunasearch lint --config products.json --catalog tables.json
```

:::

`lint` checks the primary key, row security, column names and search types. It also checks any location or vector columns you selected. It reads the exported schema without running migration SQL.

## Inspect a running project

::: code-group

```sh [npm]
npx kizunasearch doctor --remote="$PROJECT_REF" --table products --output-format=json
```

```sh [pnpm]
pnpm dlx kizunasearch doctor --remote="$PROJECT_REF" --table products --output-format=json
```

```sh [yarn]
yarn dlx kizunasearch doctor --remote="$PROJECT_REF" --table products --output-format=json
```

```sh [bun]
bunx kizunasearch doctor --remote="$PROJECT_REF" --table products --output-format=json
```

:::

Use an [authorized connection](/setup/connected-changes). Add `--config products.json` to compare the live settings with your saved configuration. This command reads metadata without running a search or changing permissions.

| Check | If it fails |
| --- | --- |
| `installed` | Compare the function's recorded settings with the configuration. Refresh the export. |
| `extension` | Check PGroonga and any requested PostGIS or vector extensions in the `extensions` schema. |
| `index` | Inspect the index name, method, validity and ownership marker. |
| `function` | Check the exact argument types, invoker privileges, search path and configuration marker. |
| `execute` | Compare the anonymous and signed-in roles to the roles in the migration. |
| `select` | Check column grants, including the key, returned values and fields used for ranking. |
| `read_policy` | Check for a permissive read policy for the role or public. Inspect inherited roles separately. |

If a release before 0.1.1-alpha.2 installed the search, every `function`, `execute` and `index` check fails after you update the CLI. The current release records its settings on each function and index in a new format, gives every search function an `options` argument, adds a function for near spellings and indexes text so that `srl` also matches `S.R.L.`. Each of those failed checks has a hint to [rebuild the search](/setup/lifecycle#upgrade-an-earlier-installation) with an edit that keeps the installed fields.

When you only have `tables.json`, replace `--remote="$PROJECT_REF"` with `--catalog tables.json`. The report marks the database checks as skipped and exits with code 1. Run the supplied SQL in the project's SQL Editor to see the live results.

## Recover your installed configuration

::: code-group

```sh [npm]
npx kizunasearch export --catalog tables.json --table products --out installed.json
```

```sh [pnpm]
pnpm dlx kizunasearch export --catalog tables.json --table products --out installed.json
```

```sh [yarn]
yarn dlx kizunasearch export --catalog tables.json --table products --out installed.json
```

```sh [bun]
bunx kizunasearch export --catalog tables.json --table products --out installed.json
```

:::

The file contains the settings for the installed search. Compare them with your app’s configuration before [making changes](/setup/lifecycle). An agent can request the same settings through the [MCP tool](/agents/mcp) `export_config`.

## Check what people can actually find

Use the [two-account test](/recipes/testing). If a search still has an unexpected result, [diagnose the symptom](/reference/troubleshooting) and inspect the request in the [function reference](/reference/rpc).

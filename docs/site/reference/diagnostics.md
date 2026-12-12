---
title: "Check an installed search"
description: "Verify your saved configuration, inspect database objects and find out why an app has no matches."
---

# Check an installed search

Start with the table that your app calls. A schema check can spot a renamed column. A live check can also tell you whether a role may execute the function. Only a request with a real user's session can confirm which rows that person sees.

## Check a configuration before deployment

Save the configuration from [Studio](/studio) as `products.json`. Export the schema you plan to deploy to as `tables.json`. To check a proposed database change, use a fresh export from the environment where you tested that change.

::: code-group

```sh [npm]
npx kizunasearch lint --config products.json --catalog tables.json
```

```sh [pnpm]
pnpm exec kizunasearch lint --config products.json --catalog tables.json
```

```sh [yarn]
yarn kizunasearch lint --config products.json --catalog tables.json
```

```sh [bun]
bunx kizunasearch lint --config products.json --catalog tables.json
```

:::

`lint` checks the primary key, row security, missing columns and supported search types. It also checks location and vector column types when configured. It reads a schema snapshot. It cannot predict what an arbitrary SQL script will do.

## Inspect a running project

::: code-group

```sh [npm]
npx kizunasearch doctor --remote="$PROJECT_REF" --table products --output-format=json
```

```sh [pnpm]
pnpm exec kizunasearch doctor --remote="$PROJECT_REF" --table products --output-format=json
```

```sh [yarn]
yarn kizunasearch doctor --remote="$PROJECT_REF" --table products --output-format=json
```

```sh [bun]
bunx kizunasearch doctor --remote="$PROJECT_REF" --table products --output-format=json
```

:::

Use an [authorized connection](/setup/connected-changes). To check against your saved settings, also supply `--config products.json`. The command reads metadata without trying a search or modifying a role. These are the main checks.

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

## Recover your installed configuration

::: code-group

```sh [npm]
npx kizunasearch export --catalog tables.json --table products --out installed.json
```

```sh [pnpm]
pnpm exec kizunasearch export --catalog tables.json --table products --out installed.json
```

```sh [yarn]
yarn kizunasearch export --catalog tables.json --table products --out installed.json
```

```sh [bun]
bunx kizunasearch export --catalog tables.json --table products --out installed.json
```

:::

The file contains the settings on the managed installation. Compare them to your app's configuration before [changing a search](/setup/lifecycle). You can also request `export_config` through [MCP](/agents/mcp).

## Check what people can actually find

Use the [two-account test](/recipes/testing). If a search still has an unexpected result, [diagnose the symptom](/reference/troubleshooting) and inspect the request in the [function reference](/reference/rpc).

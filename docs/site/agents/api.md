---
title: "Use the local HTTP API"
description: "Give a local process access to schema inspection, migration planning and search through an authenticated loopback server."
---

# Use the local HTTP API

Use the HTTP API from a script or agent on the same computer. You can inspect a schema, prepare SQL and run a search without implementing an [MCP client](/agents/mcp). By default the server can’t install a migration. The owner can [authorize one change](/agents/approved-change) on a connected project.

## Start the server

[Install the CLI](/reference/cli#install-the-cli) and save a fresh [schema export](/getting-started/existing-project) as `tables.json`. Use your secret manager to generate a random token of at least 32 characters. Set `KIZUNASEARCH_API_TOKEN` in both the server and the process that will call it. Never reuse a Supabase key for this token.

::: code-group

```sh [npm]
npx kizunasearch serve --catalog tables.json
```

```sh [pnpm]
pnpm exec kizunasearch serve --catalog tables.json
```

```sh [yarn]
yarn kizunasearch serve --catalog tables.json
```

```sh [bun]
bunx kizunasearch serve --catalog tables.json
```

:::

Send requests to `http://127.0.0.1:64422` from a local client such as curl. The server rejects requests that include an `Origin` header, so you can’t call it from a web page.

## Prepare a call and a migration

In a second terminal with the same token, request a plan. The example assumes the selected table and columns exist in the export.

```sh
curl --fail-with-body http://127.0.0.1:64422/v1/plan \
  -H "Authorization: Bearer $KIZUNASEARCH_API_TOKEN" \
  -H "Content-Type: application/json" \
  --data '{
    "table": "products",
    "key": "id",
    "search": "name",
    "return": "name,brand",
    "platform": "react",
    "client": "supabase"
  }'
```

Check `checkedCatalog` to see whether the server checked your column names against the schema. That check doesn’t compare the plan with the queries your app already sends. When you replace a search the app already runs, [list those queries](/agents/start#replace-a-search-the-app-already-runs) and compare them with `config`. Review `config` and `sql`, then save `sha256` with the SQL. Use `snippets[0].setup` to initialize the client and `snippet` to call search. You can request another plan without changing the database.

## Operations

Send a JSON object in the body of every POST. Empty input is `{}`.

| Route | Input and response |
| --- | --- |
| `/v1/check_project` | Pass `table` for [schema and live checks](/reference/diagnostics). Check `skipped` when using a catalog. |
| `/v1/export_config` | Pass `table` to retrieve the installed configuration. |
| `/v1/schema` | Return the read-only inspection SQL. |
| `/v1/inspect` | Return the host catalog. |
| `/v1/info` | Pass `table` to read columns and installed settings. |
| `/v1/plan` | Pass `table`, `key`, `search` and optional [planning fields](/agents/mcp). |
| `/v1/plan_edit` | Pass `table` and the settings to replace for an installed search. |
| `/v1/plan_remove` | Pass `table` to draft removal for the installed configuration. |
| `/v1/search` | Pass `table` and `query`. The host provides the app credentials. |
| `/v1/docs_search` | Pass `query` to search the packaged manual. To read a full page, use the [CLI](/agents/documentation) or MCP. |

## Use an approved plan

On a host started with `--remote=REF`, you can save the response from `/v1/plan`, `/v1/plan_edit` or `/v1/plan_remove` for review. Add `--output changes.json` to the curl command above. Keep this file private. It contains the selected table's metadata and the proposed SQL.

The [operator's approval steps](/agents/approved-change) enable three more POST routes. Each accepts only the approved `sha256`. A read-only host returns 404 for these routes.

| Route | What it does |
| --- | --- |
| `/v1/get_index_status` | Compare the table with the plan or the existing receipt. |
| `/v1/export_migration` | Regenerate the reviewed SQL while the plan is ready. |
| `/v1/apply_index` | Submit that exact change and check the new installation. |

## Preview a vector refresh

For a table with vector search, `POST /v1/preview_index` and its alias `POST /v1/index-plans` take the same input as the MCP tool `preview_index`. This request prepares a query to export up to 10 failed jobs.

```json
{
  "operation": "retry",
  "table": "products",
  "field": "name",
  "limit": 10
}
```

Review `sql`, `readOnly` and `sha256`. The server does not read the rows or contact a model. The [refresh guide](/search/refresh) covers the operator steps.

## Handle a failed request

Read the `error` string and check the status code.

| Status | What to check |
| --- | --- |
| `400` | Check the JSON fields and confirm that the table exists in the catalog. |
| `401` | Make sure both processes use the same local token. |
| `403` | Use the loopback address and a client that sends no `Origin` header. |
| `404` | Check the route and whether the host has an approved plan. |
| `413` | Reduce the body to 64 KiB or less. |
| `415` | Send a `POST` request with `Content-Type: application/json`. |

Stop the server with Ctrl+C when you finish.

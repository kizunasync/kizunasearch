---
title: "Use the local HTTP API"
description: "Give a local process access to schema inspection, migration planning and search through an authenticated loopback server."
---

# Use the local HTTP API

The HTTP API is for a script or an agent running on the same computer. It exposes the same operations as the [MCP server](/agents/mcp). By default it prepares SQL for review. The owner can also [authorize one change](/agents/approved-change) on a connected project.

## Start the server

[Install the CLI](/reference/cli#install-the-cli). Save a fresh [schema export](/getting-started/existing-project) as `tables.json`. Set `KIZUNASEARCH_API_TOKEN` through your local secret manager to a random secret of at least 32 characters. Supply it to the server and the calling process. Use a different secret from the Supabase keys.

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

The listener is `http://127.0.0.1:64422`. Use a local client such as curl. The server rejects requests with a browser Origin header.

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

Check `checkedCatalog` before trusting schema assumptions. Read `config` and `sql`. For the application, use `snippets[0].setup` and `snippet` together. Record `sha256` with the reviewed SQL. Running this request a second time does not install anything.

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
| `/v1/docs_search` | Pass `query` to search the packaged manual. |

## Use an approved plan

On a host started with `--remote=REF`, you can save the response from `/v1/plan`, `/v1/plan_edit` or `/v1/plan_remove` for review. Add `--output changes.json` to the curl command above. Keep this file private. It contains the selected table's metadata and the proposed SQL.

The [operator's approval steps](/agents/approved-change) enable three more POST routes. Each accepts only the approved `sha256`. A read-only host returns 404 for these routes.

| Route | What it does |
| --- | --- |
| `/v1/get_index_status` | Compare the table with the plan or the existing receipt. |
| `/v1/export_migration` | Regenerate the reviewed SQL while the plan is ready. |
| `/v1/apply_index` | Submit that exact change and check the new installation. |

## Preview a vector refresh

For a table with installed vector search, `POST /v1/index-plans` accepts the same input as the MCP tool `preview_index`. This example asks for SQL to export up to 10 failed jobs.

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

Read the status code and the `error` string. Check the request shape or catalog on 400, the local token on 401, the host and origin on 403 and the route on 404. Limit requests to 64 KiB. Use `POST` with `application/json` to avoid 415. Stop the server with Ctrl+C when finished.

---
title: "Approve one change"
description: "Save a connected preview, check the exact migration and choose who installs it. A CLI, HTTP or MCP host can use the same approval."
---

# Approve one change

You can let an agent install search without giving it a general SQL tool. First, the database owner reviews a plan for a specific table and project. The owner can then export a migration, apply it in the terminal or let a separate MCP or HTTP host accept that one change.

Use [a schema export](/getting-started/existing-project) if you only want a draft. You need a [connected project](/setup/connected-changes) for the approval steps below. These commands require `0.1.1-alpha.1`.

## 1. Save a preview

Set `PROJECT_REF` to the staging project reference. Keep credentials in the operator's environment. Change `products`, `name` and `brand` to match your table.

::: code-group

```sh [npm]
npx kizunasearch plan --remote="$PROJECT_REF" --table products \
  --search name --return name,brand --save-plan changes.json \
  --output-format=json
```

```sh [pnpm]
pnpm exec kizunasearch plan --remote="$PROJECT_REF" --table products \
  --search name --return name,brand --save-plan changes.json \
  --output-format=json
```

```sh [yarn]
yarn kizunasearch plan --remote="$PROJECT_REF" --table products \
  --search name --return name,brand --save-plan changes.json \
  --output-format=json
```

```sh [bun]
bunx kizunasearch plan --remote="$PROJECT_REF" --table products \
  --search name --return name,brand --save-plan changes.json \
  --output-format=json
```

:::

This writes a new file without changing the database. Keep it private. The file contains the selected table's schema, the previous settings if any, the intended settings and the SQL. Use `edit` or `delete` in place of `plan` to review a change to an installed search. For removal, omit the column flags.

A connected [MCP tool](/agents/mcp) or [HTTP request](/agents/api) can supply the same file. Save the JSON text from the tool or the response body. A project owner still needs to review it.

## 2. Review the change

Compare `target` with the project in Supabase. Check `operation` and `config.table`. Read `sql` to confirm the indexed fields, returned columns, callers and effects on existing objects. Account for the [index build and write locks](/setup/deployment) before choosing a time to apply it.

`sqlSha256` identifies the SQL alone. `sha256` also covers the target, table metadata and operation. After approval, set `APPROVED_DIGEST` to the reviewed `sha256` in the operator's terminal. Keep that value separate from the plan file.

## 3. Choose one deployment path

### Export a migration

Use this when your team reviews SQL in a pull request. The command checks the project and writes a timestamped file in the existing `supabase/migrations` directory. To choose another destination, supply `--out products.sql`. An existing file is never overwritten.

::: code-group

```sh [npm]
npx kizunasearch migration --plan changes.json --remote="$PROJECT_REF" \
  --sha256 "$APPROVED_DIGEST"
```

```sh [pnpm]
pnpm exec kizunasearch migration --plan changes.json --remote="$PROJECT_REF" \
  --sha256 "$APPROVED_DIGEST"
```

```sh [yarn]
yarn kizunasearch migration --plan changes.json --remote="$PROJECT_REF" \
  --sha256 "$APPROVED_DIGEST"
```

```sh [bun]
bunx kizunasearch migration --plan changes.json --remote="$PROJECT_REF" \
  --sha256 "$APPROVED_DIGEST"
```

:::

Deploy through your usual migration process and skip the remaining installation options. Verify the migration in that system's history.

### Apply from a terminal

An authorized operator can apply the change directly. The CLI regenerates the SQL from the configuration, checks the digest and inspects the table again before submitting it.

::: code-group

```sh [npm]
npx kizunasearch apply --plan changes.json --remote="$PROJECT_REF" \
  --sha256 "$APPROVED_DIGEST" --confirm "$PROJECT_REF" --yes \
  --output-format=json
```

```sh [pnpm]
pnpm exec kizunasearch apply --plan changes.json --remote="$PROJECT_REF" \
  --sha256 "$APPROVED_DIGEST" --confirm "$PROJECT_REF" --yes \
  --output-format=json
```

```sh [yarn]
yarn kizunasearch apply --plan changes.json --remote="$PROJECT_REF" \
  --sha256 "$APPROVED_DIGEST" --confirm "$PROJECT_REF" --yes \
  --output-format=json
```

```sh [bun]
bunx kizunasearch apply --plan changes.json --remote="$PROJECT_REF" \
  --sha256 "$APPROVED_DIGEST" --confirm "$PROJECT_REF" --yes \
  --output-format=json
```

:::

Keep `data.operationId` with the deployment record. If the receipt and live settings already match, `data.alreadyApplied` is true and the CLI skips the write.

### Let an agent apply the reviewed change

Run the host in an operator-controlled environment. Keep the Supabase management token, host launch settings and approval process out of the agent's control. An agent that can run arbitrary shell commands with the same credentials already has those privileges.

For MCP, start the following process from the host. For the [loopback API](/agents/api), replace `mcp` with `serve` and configure the separate API token.

::: code-group

```sh [npm]
npx kizunasearch mcp --plan changes.json --remote="$PROJECT_REF" \
  --sha256 "$APPROVED_DIGEST" --confirm "$PROJECT_REF" --yes
```

```sh [pnpm]
pnpm exec kizunasearch mcp --plan changes.json --remote="$PROJECT_REF" \
  --sha256 "$APPROVED_DIGEST" --confirm "$PROJECT_REF" --yes
```

```sh [yarn]
yarn kizunasearch mcp --plan changes.json --remote="$PROJECT_REF" \
  --sha256 "$APPROVED_DIGEST" --confirm "$PROJECT_REF" --yes
```

```sh [bun]
bunx kizunasearch mcp --plan changes.json --remote="$PROJECT_REF" \
  --sha256 "$APPROVED_DIGEST" --confirm "$PROJECT_REF" --yes
```

:::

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

Run the [installation checks](/reference/diagnostics) and search from the app as two users with different permissions. Verify a visible result and a restricted result. A successful deployment only confirms the installed configuration.

If the connection drops, stop and [inspect the receipt](/setup/connected-changes#recover-after-an-interruption). When the table changes, get a fresh preview and approval. Never replay a migration just because the first response went missing.

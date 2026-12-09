# Set up a table

KizunaSearch 0.1.1-alpha.1

## Check the table

Choose a table in `public` with a single-column primary key and at least one [supported search column](https://search.kizunasync.com/reference/types). The key can be an integer, UUID, text or varchar. Use lowercase names that start with a letter and contain only letters, digits or underscores. Table names can have up to 38 characters and column names up to 48.

Check that row-level security (RLS) is on. Your app’s database role needs permission to read the table. The table’s policies decide which rows each user can see. KizunaSearch [grants permission to call the search function](https://search.kizunasync.com/setup/permissions) to signed-in users by default.

Pick a row your test user can see and one they can’t. You’ll use both to [test access](https://search.kizunasync.com/recipes/testing).

## Check the database

Open **Database → Extensions** in Supabase and look for PGroonga. The migration can enable it in `extensions` if your database role has permission. The current SQL targets Postgres 16 or newer and uses PGroonga’s fuzzy search options. See [database compatibility](https://search.kizunasync.com/reference/compatibility) before installing.

Location search also needs PostGIS and a geography point. Semantic search needs pgvector and embeddings. Skip these options if you only need text search.

## Map the columns

For a table named `products`, this selection finds products by name and shows the brand beside the match.

| Column | Search | In results | Effect |
| --- | --- | --- | --- |
| `id` | Off | Automatic | The function returns the key as a string in `hit.id`. |
| `name` | On | On | A word in the name can find the row. The label appears in `hit.fields.name`. |
| `brand` | Off | On | The app can show `hit.fields.brand`, but a brand alone cannot find the row. |
| `published` | Off | Off | Your existing row policy can use it without sending it to the client. |

Open [Studio](https://search.kizunasync.com/studio) to make the selection. If you prefer the [CLI](https://search.kizunasync.com/reference/cli), the equivalent arguments are `--table products --key id --search name --return name,brand`. To include brand in matching, pass `--search name,brand` instead. Each search field gets its own PGroonga index.

## Decide what can leave the database

Only the columns you select under **In results** appear in `fields`. The primary key always appears as `id`. Someone who can search a column may still infer a value by trying different queries. Leave private notes, moderation fields and personal data unchecked. A caller needs read access to the key, searched columns and additional result columns. Check [direct table access](https://search.kizunasync.com/setup/permissions) separately.

The first release handles one table per migration and a single primary key. For a second table, create a separate plan and call its own function. If a table does not appear in the list, [import the schema](https://search.kizunasync.com/getting-started/existing-project#use-sql-editor) before changing permissions.

## Check three layers of access

1. Your Data API must expose the function’s schema. The generated function lives in `public`.
2. The application role needs schema usage, function execution and read access to the table. The score expression reads system columns, so test any column-only grants carefully. The migration grants only function execution to the selected roles.
3. The row policies on the table decide which records the current user can read. The migration checks that RLS is enabled and preserves your policies.

The generated function uses `security invoker`. A signed-in customer and a staff member can send exactly the same query and get different results. The database owner and a service credential can see results an ordinary user cannot. Test through your application.

## Keep drafts out of search

An editor might have permission to read drafts while the app’s search box should only show published products. In [Studio](https://search.kizunasync.com/studio), open **Fixed row conditions** and set `published` to **True**. You can leave both **Search** and **In results** unchecked for this column. The caller still needs permission to read it.

```sh
npx kizunasearch plan --table products --key id --search name --where published:true --out products.sql
```

A row with `published = false` or `null` stays out of the results. The condition also applies to counts, facets, browsing and vector searches. If you also have an `archived` column, use `--where published:true,archived:false`. Each condition must hold. You can require up to 16 boolean values.

The app can narrow those results with [filters](https://search.kizunasync.com/search/filters). It cannot turn off a fixed condition in a search request. To change one, edit the installation, review the new SQL and apply the migration. **Clear conditions** or `--where off` removes the extra restriction on the next deployment.

This rule governs only the generated functions. Use RLS to restrict access throughout the application, including direct reads of the table.

## 1. Save a preview

Set `PROJECT_REF` to the staging project reference. Keep credentials in the operator's environment. Change `products`, `name` and `brand` to match your table.

```sh
npx kizunasearch plan --remote="$PROJECT_REF" --table products \
  --search name --return name,brand --save-plan changes.json \
  --output-format=json
```

This writes a new file without changing the database. Keep it private. The file contains the selected table's schema, the previous settings if any, the intended settings and the SQL. Use `edit` or `delete` in place of `plan` to review a change to an installed search. For removal, omit the column flags.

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

Run the host in an operator-controlled environment. Keep the Supabase management token, host launch settings and approval process out of the agent's control. An agent that can run arbitrary shell commands with the same credentials already has those privileges.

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

Run the [installation checks](https://search.kizunasync.com/reference/diagnostics) and search from the app as two users with different permissions. Verify a visible result and a restricted result. A successful deployment only confirms the installed configuration.

If the connection drops, stop and [inspect the receipt](https://search.kizunasync.com/setup/connected-changes#recover-after-an-interruption). When the table changes, get a fresh preview and approval. Never replay a migration just because the first response went missing.

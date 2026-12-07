---
title: "Review a connected change"
description: "Choose a cloud or self-hosted target, approve the exact migration and check the outcome after an interruption."
---

# Review a connected change

You can always [export SQL](/guide) and deploy it through your own migration process. Use this guide when the operator is authorized to apply a change directly from the CLI. Test in staging first. If you prefer to select columns in a browser, configure a target below and [pair Studio with your terminal](/setup/connections#pair-studio-with-your-terminal).

## Choose a project explicitly

For a hosted project, provide `SUPABASE_ACCESS_TOKEN` through your normal credential manager. Set `PROJECT_REF` to its project reference. Confirm the reference in your Supabase dashboard before continuing.

::: code-group

```sh [npm]
npx kizunasearch inspect --remote="$PROJECT_REF"
```

```sh [pnpm]
pnpm exec kizunasearch inspect --remote="$PROJECT_REF"
```

```sh [yarn]
yarn kizunasearch inspect --remote="$PROJECT_REF"
```

```sh [bun]
bunx kizunasearch inspect --remote="$PROJECT_REF"
```

:::

You can also use `--management --project "$PROJECT_REF"`. If a Supabase checkout contains `supabase/.temp/project-ref`, `--remote` by itself reads that link. Without an explicit target selection, the CLI never uses a link to apply a migration.

Use `--workdir PATH` to select the project folder. Otherwise the CLI uses `SUPABASE_WORKDIR`, then the closest parent with a Supabase configuration in `supabase/config.jsonc`, `config.json` or `config.toml`. If none exists it uses the current directory. Relative paths for input and output refer to that folder.

## Use a self-hosted database

If your team uses [PostgreSQL connection services](https://www.postgresql.org/docs/current/libpq-pgservice.html), install `psql` on the operator machine. Configure an authorized service with the host, database, user and connection settings your team requires. Keep credentials outside the checkout.

For a service called `staging`, set `KIZUNASEARCH_SELF_OFFICE_SERVICE=staging` in the operator environment. The profile name in these commands is `office`. Start the profile name with a lowercase letter. You can use up to 41 lowercase letters, digits and underscores. Verify the service mapping before approval.

::: code-group

```sh [npm]
npx kizunasearch inspect --remote=self:office
```

```sh [pnpm]
pnpm exec kizunasearch inspect --remote=self:office
```

```sh [yarn]
yarn kizunasearch inspect --remote=self:office
```

```sh [bun]
bunx kizunasearch inspect --remote=self:office
```

:::

Use `self:office` in place of the cloud reference below. Use your normal Supabase client for searches. For CLI queries, set `KIZUNASEARCH_SELF_OFFICE_URL`, `KIZUNASEARCH_SELF_OFFICE_PUBLISHABLE_KEY` and, for a signed-in user, `KIZUNASEARCH_SELF_OFFICE_USER_JWT`. The CLI keeps these separate from the hosted project variables. You can also work entirely from an [exported schema](/getting-started/existing-project).

If your [self-hosted instance](https://supabase.com/docs/guides/self-hosting/docker) still uses a legacy anonymous key, set `KIZUNASEARCH_SELF_OFFICE_ANON_KEY` in place of `KIZUNASEARCH_SELF_OFFICE_PUBLISHABLE_KEY`. Use only one of these variables. Never use a secret key or a `service_role` token for an app search.

## Preview an installation

::: code-group

```sh [npm]
npx kizunasearch plan --remote="$PROJECT_REF" --table products \
  --search name --return name,brand --output-format=json --dry-run
```

```sh [pnpm]
pnpm exec kizunasearch plan --remote="$PROJECT_REF" --table products \
  --search name --return name,brand --output-format=json --dry-run
```

```sh [yarn]
yarn kizunasearch plan --remote="$PROJECT_REF" --table products \
  --search name --return name,brand --output-format=json --dry-run
```

```sh [bun]
bunx kizunasearch plan --remote="$PROJECT_REF" --table products \
  --search name --return name,brand --output-format=json --dry-run
```

:::

Review `data.sql`, `data.config` and the target with the database owner. The SQL contains an index build that can block writes. [Plan the deployment window](/setup/deployment) before applying it.

- `sqlSha256` identifies the SQL file.
- `sha256` binds the connected plan to the target, inspected table, operation and SQL. Save this second value as `APPROVED_DIGEST` **only after approval**.

A digest from an offline plan cannot authorize a connected change. When the live schema or settings change, generate and review another plan.

If you want to prepare a migration file or give your agent access to one change, [save the plan for review](/agents/approved-change). The steps below let the operator apply the same settings directly.

## Apply once

Only the authorized operator should run this step. It creates the reviewed objects in the selected database.

::: code-group

```sh [npm]
npx kizunasearch setup --remote="$PROJECT_REF" --table products \
  --search name --return name,brand --sha256 "$APPROVED_DIGEST" \
  --confirm "$PROJECT_REF" --yes --apply --output-format=json
```

```sh [pnpm]
pnpm exec kizunasearch setup --remote="$PROJECT_REF" --table products \
  --search name --return name,brand --sha256 "$APPROVED_DIGEST" \
  --confirm "$PROJECT_REF" --yes --apply --output-format=json
```

```sh [yarn]
yarn kizunasearch setup --remote="$PROJECT_REF" --table products \
  --search name --return name,brand --sha256 "$APPROVED_DIGEST" \
  --confirm "$PROJECT_REF" --yes --apply --output-format=json
```

```sh [bun]
bunx kizunasearch setup --remote="$PROJECT_REF" --table products \
  --search name --return name,brand --sha256 "$APPROVED_DIGEST" \
  --confirm "$PROJECT_REF" --yes --apply --output-format=json
```

:::

For an edit or removal, preview `edit` or `delete` with the intended settings first. Keep the operation and flags identical during approval. After a successful change, [check the installed objects](/reference/diagnostics) and make a test request as a real app user.

## Recover after an interruption

The CLI writes a local receipt before submitting SQL. It records fingerprints and timestamps under `~/.kizunasearch/operations`. To keep receipts in another private directory, set `KIZUNASEARCH_STATE_DIR` before starting. The receipt excludes row values, SQL text and credentials.

::: code-group

```sh [npm]
npx kizunasearch status --operation "$APPROVED_DIGEST" --remote="$PROJECT_REF"
```

```sh [pnpm]
pnpm exec kizunasearch status --operation "$APPROVED_DIGEST" --remote="$PROJECT_REF"
```

```sh [yarn]
yarn kizunasearch status --operation "$APPROVED_DIGEST" --remote="$PROJECT_REF"
```

```sh [bun]
bunx kizunasearch status --operation "$APPROVED_DIGEST" --remote="$PROJECT_REF"
```

:::

Omit the remote option to read only the local state. Include it to compare the live table and installed settings to the receipt. This command never reapplies SQL.

| Observation | What to do |
| --- | --- |
| `verified` | The expected settings are present. Run the diagnostics and test a query. |
| `unchanged` | The previous configuration is present. Confirm the original request has ended before reviewing a new attempt. |
| `changed` | Another change affected the table or installation. Inspect the differences with the owner. |
| `started` or `unknown` in the local receipt | The CLI lacks a confirmed response. Check the named project before trying again. |

Keep the receipt until you have verified the result. For a deployment through a migration file, use the migration history of the system that applied it.

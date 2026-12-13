---
title: "Review a connected change"
description: "Choose a cloud or self-hosted target, approve the exact migration and check the outcome after an interruption."
---

# Review a connected change

Use the CLI to preview a change against a specific Supabase project. If you’re authorized to apply it, test the change in staging first. You can also [pair Studio with the terminal](/setup/connections#pair-studio-with-your-terminal) to choose columns in a browser or [export SQL](/guide) for your usual migration process.

## Choose a project explicitly

Copy the project reference from your Supabase dashboard and set `PROJECT_REF` to that value. Supply `SUPABASE_ACCESS_TOKEN` through your credential manager. Before continuing, check that the reference belongs to your staging project.

::: code-group

```sh [npm]
npx kizunasearch inspect --remote="$PROJECT_REF"
```

```sh [pnpm]
pnpm dlx kizunasearch inspect --remote="$PROJECT_REF"
```

```sh [yarn]
yarn dlx kizunasearch inspect --remote="$PROJECT_REF"
```

```sh [bun]
bunx kizunasearch inspect --remote="$PROJECT_REF"
```

:::

You can also pass `--management --project "$PROJECT_REF"`. To use the project linked by the Supabase CLI, pass `--remote` without a value. KizunaSearch then reads `supabase/.temp/project-ref`. A linked project alone never authorizes a change.

Use `--workdir PATH` to choose the project folder. Otherwise the CLI checks `SUPABASE_WORKDIR`, then looks for the nearest parent with `supabase/config.jsonc`, `supabase/config.json` or `supabase/config.toml`. If none exists, it uses the current directory. Input and output paths are relative to that folder.

## Use a self-hosted database

Install `psql` on the computer that runs the CLI. Configure a [PostgreSQL connection service](https://www.postgresql.org/docs/current/libpq-pgservice.html) with the host, database, user and connection settings your team requires. Keep credentials outside your repository.

Suppose your PostgreSQL service is called `staging`. Set `KIZUNASEARCH_SELF_OFFICE_SERVICE=staging` to refer to it as `self:office` in the CLI. Check which database the service points to before you approve a change.

For your own profile, choose a name of up to 41 lowercase letters, digits and underscores, starting with a letter. Use uppercase in the environment variable name.

::: code-group

```sh [npm]
npx kizunasearch inspect --remote=self:office
```

```sh [pnpm]
pnpm dlx kizunasearch inspect --remote=self:office
```

```sh [yarn]
yarn dlx kizunasearch inspect --remote=self:office
```

```sh [bun]
bunx kizunasearch inspect --remote=self:office
```

:::

Replace the hosted project reference in the examples below with `self:office`. Queries from your app still use your regular Supabase client.

For CLI searches, set `KIZUNASEARCH_SELF_OFFICE_URL` and `KIZUNASEARCH_SELF_OFFICE_PUBLISHABLE_KEY`. To search as a signed-in user, also set `KIZUNASEARCH_SELF_OFFICE_USER_JWT`. If you only need migration SQL, [import a schema export](/getting-started/existing-project) instead.

If your [self-hosted instance](https://supabase.com/docs/guides/self-hosting/docker) still uses a legacy anonymous key, set `KIZUNASEARCH_SELF_OFFICE_ANON_KEY` in place of `KIZUNASEARCH_SELF_OFFICE_PUBLISHABLE_KEY`. Use only one of these variables. Never use a secret key or a `service_role` token for an app search.

## Preview an installation

::: code-group

```sh [npm]
npx kizunasearch plan --remote="$PROJECT_REF" --table products \
  --search name --return name,brand --output-format=json --dry-run
```

```sh [pnpm]
pnpm dlx kizunasearch plan --remote="$PROJECT_REF" --table products \
  --search name --return name,brand --output-format=json --dry-run
```

```sh [yarn]
yarn dlx kizunasearch plan --remote="$PROJECT_REF" --table products \
  --search name --return name,brand --output-format=json --dry-run
```

```sh [bun]
bunx kizunasearch plan --remote="$PROJECT_REF" --table products \
  --search name --return name,brand --output-format=json --dry-run
```

:::

Check the target, `data.config` and `data.sql` with the database owner. Building an index can block writes, so [plan when to run it](/setup/deployment). The preview includes two hashes.

- `sqlSha256` identifies the SQL file.
- `sha256` identifies the target, table definition, operation and SQL together. After reviewing and approving the change, save this value as `APPROVED_DIGEST`.

A digest from an offline plan cannot authorize a connected change. When the live schema or settings change, generate and review another plan.

If you want to prepare a migration file or give your agent access to one change, [save the plan for review](/agents/approved-change). The steps below let the operator apply the same settings directly.

## Apply once

Run this command only if you have permission to change the selected project. It applies the settings you approved in the preview.

::: code-group

```sh [npm]
npx kizunasearch setup --remote="$PROJECT_REF" --table products \
  --search name --return name,brand --sha256 "$APPROVED_DIGEST" \
  --confirm "$PROJECT_REF" --yes --apply --output-format=json
```

```sh [pnpm]
pnpm dlx kizunasearch setup --remote="$PROJECT_REF" --table products \
  --search name --return name,brand --sha256 "$APPROVED_DIGEST" \
  --confirm "$PROJECT_REF" --yes --apply --output-format=json
```

```sh [yarn]
yarn dlx kizunasearch setup --remote="$PROJECT_REF" --table products \
  --search name --return name,brand --sha256 "$APPROVED_DIGEST" \
  --confirm "$PROJECT_REF" --yes --apply --output-format=json
```

```sh [bun]
bunx kizunasearch setup --remote="$PROJECT_REF" --table products \
  --search name --return name,brand --sha256 "$APPROVED_DIGEST" \
  --confirm "$PROJECT_REF" --yes --apply --output-format=json
```

:::

To edit or remove search, preview `edit` or `delete` first. Keep the operation, target and field choices the same when you approve it. Afterward, [check the installed objects](/reference/diagnostics) and run a query with an ordinary app account.

## Recover after an interruption

Before the CLI sends SQL, it writes a receipt in `~/.kizunasearch/operations`. The receipt contains fingerprints and timestamps. It leaves out SQL text, row values and credentials. Set `KIZUNASEARCH_STATE_DIR` before you start if you need to keep receipts in another private directory.

::: code-group

```sh [npm]
npx kizunasearch status --operation "$APPROVED_DIGEST" --remote="$PROJECT_REF"
```

```sh [pnpm]
pnpm dlx kizunasearch status --operation "$APPROVED_DIGEST" --remote="$PROJECT_REF"
```

```sh [yarn]
yarn dlx kizunasearch status --operation "$APPROVED_DIGEST" --remote="$PROJECT_REF"
```

```sh [bun]
bunx kizunasearch status --operation "$APPROVED_DIGEST" --remote="$PROJECT_REF"
```

:::

With `--remote`, the CLI checks the current table and search settings against the receipt. Omit it to read the receipt alone. Neither check runs the migration again.

| Observation | What to do |
| --- | --- |
| `verified` | The expected settings are present. Run the diagnostics and test a query. |
| `unchanged` | The previous configuration is present. Confirm the original request has ended before reviewing a new attempt. |
| `changed` | Another change affected the table or installation. Inspect the differences with the owner. |
| `started` or `unknown` in the local receipt | The CLI lacks a confirmed response. Check the named project before trying again. |

Keep the receipt until you have verified the result. For a deployment through a migration file, use the migration history of the system that applied it.

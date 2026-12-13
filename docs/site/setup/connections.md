---
title: "Connect through Supabase"
description: "Connect a hosted or self-hosted Supabase project to Studio, or import a schema from SQL Editor."
---

# Connect through Supabase

You can choose columns in a browser while a terminal handles the connection to Supabase. If you only need a SQL file, [import your schema from SQL Editor](/getting-started/existing-project#use-sql-editor). That option works without a token or an OAuth app.

## Choose a connection method

To pick a hosted project, run the [CLI](/reference/cli), choose **Supabase account** and enter a personal access token. Check the project name and reference before you load the schema. The CLI asks for separate approval before it applies a migration.

If your team manages its own database, use a [PostgreSQL connection service](/setup/connected-changes#use-a-self-hosted-database).

## Pair Studio with your terminal

Once you’ve [selected a project or a PostgreSQL service](/setup/connected-changes#choose-a-project-explicitly), start Studio from the [CLI](/reference/cli#install-the-cli). The CLI reads the schema for your browser and keeps the credentials in the terminal process.

For a hosted project, set `PROJECT_REF` to the reference you see in the Supabase dashboard.

::: code-group

```sh [npm]
npx kizunasearch studio --remote="$PROJECT_REF"
```

```sh [pnpm]
pnpm dlx kizunasearch studio --remote="$PROJECT_REF"
```

```sh [yarn]
yarn dlx kizunasearch studio --remote="$PROJECT_REF"
```

```sh [bun]
bunx kizunasearch studio --remote="$PROJECT_REF"
```

:::

For a self-hosted project, substitute your [service profile](/setup/connected-changes#use-a-self-hosted-database) for `office`.

::: code-group

```sh [npm]
npx kizunasearch studio --remote=self:office
```

```sh [pnpm]
pnpm dlx kizunasearch studio --remote=self:office
```

```sh [yarn]
yarn dlx kizunasearch studio --remote=self:office
```

```sh [bun]
bunx kizunasearch studio --remote=self:office
```

:::

1. Open [Studio on this computer](http://127.0.0.1:64421) and select **Terminal**.
2. Enter the one-time code within five minutes and click **Pair and load tables**. Check the target above the table list.
3. Choose your table, select the columns and click **Review SQL**. Studio reads the schema again. If a column or policy setting changed, reload the table and review your choices.
4. Choose **Download SQL** for your migration workflow or **Save reviewed plan** for [approval through the CLI](/agents/approved-change). A read-only session can do both.

<DocImage src="/images/studio-pair.jpg" alt="The Terminal tab asks for the one-time pairing code from the CLI." />

Keep the terminal open while you use Studio. The session ends after an hour. To disconnect sooner, select **Change project** and then **End terminal session**. Run the command again for a new code.

### Apply from a paired session

When you have permission to change the database, you can start a session with `--allow-apply`. Try this on a staging project first.

::: code-group

```sh [npm]
npx kizunasearch studio --remote="$PROJECT_REF" --allow-apply
```

```sh [pnpm]
pnpm dlx kizunasearch studio --remote="$PROJECT_REF" --allow-apply
```

```sh [yarn]
yarn dlx kizunasearch studio --remote="$PROJECT_REF" --allow-apply
```

```sh [bun]
bunx kizunasearch studio --remote="$PROJECT_REF" --allow-apply
```

:::

Check the SQL, then type the exact target shown in Studio. Your approval covers that migration for ten minutes. **Apply migration** installs the indexes and functions. **Remove search** removes the search objects and keeps the table.

Save the operation ID and reload the table to check the result. If you lose the connection, [check the receipt](/setup/connected-changes#recover-after-an-interruption) before you retry.

## Run Studio locally

::: code-group

```sh [npm]
npx kizunasearch studio
```

```sh [pnpm]
pnpm dlx kizunasearch studio
```

```sh [yarn]
yarn dlx kizunasearch studio
```

```sh [bun]
bunx kizunasearch studio
```

:::

Open [Studio on this computer](http://127.0.0.1:64421). Only programs on this computer can reach the local connection service.

To show the **Account** tab, configure your team’s [Supabase OAuth app](https://supabase.com/docs/guides/integrations/build-a-supabase-integration) with the callback `http://127.0.0.1:64421/connect/callback`. Use your secret manager to supply `KIZUNASEARCH_CLIENT_ID` and `KIZUNASEARCH_CLIENT_SECRET` to the CLI process.

The connection service keeps the access token in memory and checks the OAuth callback with state and PKCE. Choose **Disconnect account** or stop the process to end your local session. To revoke the grant, use Supabase.

## Review before applying

When you use Studio in the browser without a paired terminal, download the migration and [apply the SQL](/setup/deployment) through your normal workflow. After a change, import a fresh schema so Studio can show the installed settings.

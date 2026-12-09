---
title: "Connect through Supabase"
description: "Connect a hosted or self-hosted Supabase project to Studio, or import a schema from SQL Editor."
---

# Connect through Supabase

## Choose a connection method

The [CLI](/reference/cli) lists your projects when you choose **Supabase account** and supply a personal access token. Select a project, review the table name and confirm the project reference. The schema request reads metadata. Applying a reviewed migration requires separate confirmation.

To use a browser without account access, [import the SQL Editor result](/getting-started/existing-project#use-sql-editor). That route works without an OAuth app.

## Pair Studio with your terminal

If you already [configured a cloud project or a PostgreSQL service](/setup/connected-changes#choose-a-project-explicitly), the CLI can read its schema for Studio. Your access token or database password stays in the CLI process. This option needs [0.1.1-alpha.1](/reference/cli#install-the-cli).

For a hosted project, set `PROJECT_REF` to the reference you see in the Supabase dashboard.

::: code-group

```sh [npm]
npx kizunasearch studio --remote="$PROJECT_REF"
```

```sh [pnpm]
pnpm exec kizunasearch studio --remote="$PROJECT_REF"
```

```sh [yarn]
yarn kizunasearch studio --remote="$PROJECT_REF"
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
pnpm exec kizunasearch studio --remote=self:office
```

```sh [yarn]
yarn kizunasearch studio --remote=self:office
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

To disconnect, choose **Change project** and then **End terminal session**. The session expires after an hour. Restart the command to get a new code. Keep the terminal open while using Studio.

### Apply from a paired session

When you have permission to change the database, you can start a session with `--allow-apply`. Try this on a staging project first.

::: code-group

```sh [npm]
npx kizunasearch studio --remote="$PROJECT_REF" --allow-apply
```

```sh [pnpm]
pnpm exec kizunasearch studio --remote="$PROJECT_REF" --allow-apply
```

```sh [yarn]
yarn kizunasearch studio --remote="$PROJECT_REF" --allow-apply
```

```sh [bun]
bunx kizunasearch studio --remote="$PROJECT_REF" --allow-apply
```

:::

Review the SQL and type the exact target shown in Studio. The approval is valid for ten minutes and covers just that migration. **Apply migration** installs the function and indexes. For removal, **Remove search** drops the managed search objects and leaves the table intact. Save the operation ID and reload the table to inspect the result. If the connection drops, [check the receipt](/setup/connected-changes) before you retry.

## Run Studio locally

::: code-group

```sh [npm]
npx kizunasearch studio
```

```sh [pnpm]
pnpm exec kizunasearch studio
```

```sh [yarn]
yarn kizunasearch studio
```

```sh [bun]
bunx kizunasearch studio
```

:::

Open [local Studio](http://127.0.0.1:64421). The bridge listens on loopback. If your team already has a [Supabase OAuth integration](https://supabase.com/docs/guides/integrations/build-a-supabase-integration), configure the callback as `http://127.0.0.1:64421/connect/callback`. Supply `KIZUNASEARCH_CLIENT_ID` and `KIZUNASEARCH_CLIENT_SECRET` to the CLI process through your secret manager. The **Account** tab appears only when both are present.

The bridge keeps the access token in memory, checks the callback state and uses PKCE. Select **Disconnect account** or stop the process to end the local session. You can revoke the grant from Supabase. No hosted partner listing or shared KizunaSync authorization is required for the other connection methods.

## Review before applying

In a browser-only session, download the SQL and apply it through your migration workflow or Supabase SQL Editor. Refresh the schema export after a change. Select the installed table to edit the configuration or prepare removal of its function and indexes.

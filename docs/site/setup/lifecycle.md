---
title: "Edit or remove search"
description: "Inspect the installed configuration, change the visible fields or remove the generated objects while preserving the table."
---

# Edit or remove search

Your app depends on the function name and the shape of each result. Before changing either, check which screens read that data. Test the migration in staging first.

## Read what is installed

Run the [schema query](/getting-started/existing-project#use-sql-editor) again to get the installed settings. A saved export can miss changes to roles or columns.

Open the export in Studio and choose the table. In a terminal, save the export as `latest.json` and run this command with the [CLI](/reference/cli#install-the-cli).

::: code-group

```sh [npm]
npx kizunasearch info --catalog latest.json --table products --json
```

```sh [pnpm]
pnpm dlx kizunasearch info --catalog latest.json --table products --json
```

```sh [yarn]
yarn dlx kizunasearch info --catalog latest.json --table products --json
```

```sh [bun]
bunx kizunasearch info --catalog latest.json --table products --json
```

:::

Look at `installed`, `rls` and `columns`. If the installed selection is missing, check the project, table and export method before planning another installation.

## Change what matches

If you already display `brand` beside each product name, you can make it searchable too. In Studio, check **Search** for `brand`, keep both columns in results and review the SQL. In the CLI, include both fields in `--search`.

::: code-group

```sh [npm]
npx kizunasearch edit --catalog latest.json --table products \
  --search name,brand --return name,brand --out edit.sql
```

```sh [pnpm]
pnpm dlx kizunasearch edit --catalog latest.json --table products \
  --search name,brand --return name,brand --out edit.sql
```

```sh [yarn]
yarn dlx kizunasearch edit --catalog latest.json --table products \
  --search name,brand --return name,brand --out edit.sql
```

```sh [bun]
bunx kizunasearch edit --catalog latest.json --table products \
  --search name,brand --return name,brand --out edit.sql
```

:::

The list after `--search` replaces the previous selection, and the list after `--return` works the same way. Omit a flag to keep its current fields. Before you review the SQL, check that `diff.unindexed` lists only the fields you stopped searching and `diff.removed` only the fields you stopped returning. After you apply the change, search for a word that only appears in a brand, then try a product name that worked before. Use a second account to check that private rows stay private.

## Remove a search

Update the app to stop calling the function first. Import a fresh schema into Studio and choose the removal option for the installed table. If you use the CLI, this command saves the proposed migration for review.

::: code-group

```sh [npm]
npx kizunasearch delete --catalog latest.json --table products --out remove.sql
```

```sh [pnpm]
pnpm dlx kizunasearch delete --catalog latest.json --table products --out remove.sql
```

```sh [yarn]
yarn dlx kizunasearch delete --catalog latest.json --table products --out remove.sql
```

```sh [bun]
bunx kizunasearch delete --catalog latest.json --table products --out remove.sql
```

:::

Check that the SQL removes only the KizunaSearch functions and indexes for that table. Keep the previous migration and configuration. Apply the removal after the database owner approves it. Your table and its rows stay in place.

## Recover safely

If the current installation differs from the draft, reload the schema and generate the change against the current version. If the app still needs a field you removed, [review an edit](/setup/deployment) that restores it. Reapplying an earlier setup over an existing installation can conflict with the current objects.

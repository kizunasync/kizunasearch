---
title: "Edit or remove search"
description: "Inspect the installed configuration, change the visible fields or remove the generated objects while preserving the table."
---

# Edit or remove search

Your app depends on the function name and the shape of each result. Before changing either, check which screens read that data. Test the migration in staging first.

## Read what is installed

Run the [schema query](/getting-started/existing-project#use-sql-editor) again after installing a search. The export includes the current configuration for a managed function. An old file may describe an earlier selection of roles or columns.

Open the export in Studio and choose the table. In a terminal, save the export as `latest.json` and run this command with the [CLI](/reference/cli#install-the-cli).

::: code-group

```sh [npm]
npx kizunasearch info --catalog latest.json --table products --json
```

```sh [pnpm]
pnpm exec kizunasearch info --catalog latest.json --table products --json
```

```sh [yarn]
yarn kizunasearch info --catalog latest.json --table products --json
```

```sh [bun]
bunx kizunasearch info --catalog latest.json --table products --json
```

:::

Look at `installed`, `rls` and `columns`. If the installed selection is missing, check the project, table and export method before planning another installation.

## Change what matches

Suppose the current configuration searches `name` and shows `brand`. After a customer asks to search by brand, you need to index the second field too. In Studio, select **Search** on the brand row, keep both columns in results and review the SQL. The CLI equivalent is below.

::: code-group

```sh [npm]
npx kizunasearch edit --catalog latest.json --table products \
  --search name,brand --return name,brand --out edit.sql
```

```sh [pnpm]
pnpm exec kizunasearch edit --catalog latest.json --table products \
  --search name,brand --return name,brand --out edit.sql
```

```sh [yarn]
yarn kizunasearch edit --catalog latest.json --table products \
  --search name,brand --return name,brand --out edit.sql
```

```sh [bun]
bunx kizunasearch edit --catalog latest.json --table products \
  --search name,brand --return name,brand --out edit.sql
```

:::

Read the proposed changes. The list after `--search` replaces the previous search list. Omitting that flag keeps the current list. Test a word found only in the brand and a word from an existing name. Then check a private record with a second account.

## Remove a search

Remove calls from the app before retiring the function. Get a fresh export and use the installed table's removal option. The following command only writes a migration.

::: code-group

```sh [npm]
npx kizunasearch delete --catalog latest.json --table products --out remove.sql
```

```sh [pnpm]
pnpm exec kizunasearch delete --catalog latest.json --table products --out remove.sql
```

```sh [yarn]
yarn kizunasearch delete --catalog latest.json --table products --out remove.sql
```

```sh [bun]
bunx kizunasearch delete --catalog latest.json --table products --out remove.sql
```

:::

Review the generated SQL. It targets the managed search functions and indexes for that table. Keep the configuration and a copy of the previous migration. Apply removal only after its owner approves the change. Your original table and its rows remain in place.

## Recover safely

If the current installation differs from the draft, reload the schema and generate the change against the current version. If the app still needs a field you removed, [review an edit](/setup/deployment) that restores it. Reapplying an earlier setup over an existing installation can conflict with the current objects.

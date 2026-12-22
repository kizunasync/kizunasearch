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

In Studio, open **Matching mode** and select **Enable custom matching**. Editing other settings keeps the installed defaults for columns that remain in Search. Clearing the checkbox switches back to indexed search when you apply the migration. Update any callers that send `options.tuning` before you switch back.

To enable [custom matching](/search/matching#customize-a-table) with the CLI, run `npx kizunasearch edit --catalog latest.json --table products --tuning '{"prefix":"last","matching":"drop"}' --out tune.sql`. Review the migration, including the `fuzzystrmatch` extension, and test the same queries with each role. Refresh the export after applying it.

For [Full tolerance](/search/matching#full-tolerance), use a CLI build that generates `KizunaSearch:v6` for custom matching. A v5 installation needs an edit even if you only want request overrides. Regenerate it with the same settings, review the new SQL and apply it before updating callers. Older numeric cutoff names work with the new functions. Send the spelled-out names only after the migration.

Leaving out `--tuning` preserves the installed settings. When you supply the flag, include every setting you want to keep. The object replaces the saved one. Use `--tuning off` in a new edit to restore the indexed function and remove any `options.tuning` overrides in the app. Restart pagination after deploying either change.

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

The list after `--search` replaces the previous selection, and the list after `--return` works the same way. Omit a flag to keep its current fields. Review the field changes in Studio or add `--json` to inspect the CLI’s `diff`.

| What changes | Added fields | Removed fields |
| --- | --- | --- |
| A query can match the field. | `diff.indexed` | `diff.unindexed` |
| Each hit includes the field in `fields`. | `diff.returnAdded` | `diff.returnRemoved` |
| The field belongs to at least one of the two lists. | `diff.added` | `diff.removed` |

If you keep `brand` in Search and clear **In results**, only `diff.returnRemoved` lists `brand`. A shopper can still find a product by brand, but a screen that reads `hit.fields.brand` loses its label. With an older CLI, compare `config.return` with the installed `return` list yourself.

After you apply the change, search for a word that only appears in a brand, then try a product name that worked before. Use a second account to check that private rows stay private.

## Upgrade an earlier installation

Updating the CLI doesn’t change a search that is already installed. A search installed with a release before 0.1.1-alpha.2 doesn’t match the words of one query across several fields, doesn’t return `missing` and rejects the `matching` and `prefix` [options](/search/matching#require-literal-words). Its indexes also don’t match `srl` to `S.R.L.`. The `info` and `inspect` commands mark such a search with `"outdated": true`. To rebuild the search, export the schema again and run `edit` without `--search` or `--return`, which keeps the installed fields.

Version 0.1.1-alpha.5 also marks fragment searches from alpha.2 as outdated. Use the same edit to get the faster [partial-word matching](/search/matching#match-partial-words). Review and apply the migration before testing the updated function.

::: code-group

```sh [npm]
npx kizunasearch edit --catalog latest.json --table products --out upgrade.sql
```

```sh [pnpm]
pnpm dlx kizunasearch edit --catalog latest.json --table products --out upgrade.sql
```

```sh [yarn]
yarn dlx kizunasearch edit --catalog latest.json --table products --out upgrade.sql
```

```sh [bun]
bunx kizunasearch edit --catalog latest.json --table products --out upgrade.sql
```

:::

The migration replaces every generated function and index, even when the field lists stay the same. Because it rebuilds every search index, check [how long the build blocks writes](/setup/deployment) on a large table. Until you apply it, [`doctor`](/reference/diagnostics#inspect-a-running-project) reports the outdated functions and indexes as failed checks, with a hint to rebuild the search. After you apply it, repeat a few searches from your app and check that each hit includes `missing`.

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

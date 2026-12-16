---
title: "Use the CLI"
description: "Set up search interactively, prepare a migration from flags or inspect a project from an agent."
---

# Use the CLI

Run `npx kizunasearch` in a terminal to open the interactive menu. Connect to your project, then pick a table. You can set up search, inspect the current settings, change them or prepare a migration to remove search.

## Install the CLI

You can [run the CLI once](#choose-a-package-runner) without adding a dependency. If you also use the JavaScript SDK or want to keep a specific CLI version in your project, install [kizunasearch](https://www.npmjs.com/package/kizunasearch) in your app folder.

::: code-group

```sh [npm]
npm install kizunasearch
```

```sh [pnpm]
pnpm add kizunasearch
```

```sh [yarn]
yarn add kizunasearch
```

```sh [bun]
bun add kizunasearch
```

:::

Check your installed version with `npx kizunasearch --version`. This guide covers `0.1.1-alpha.4`. For a repeatable run, specify the version, for example `npx kizunasearch@0.1.1-alpha.4 --version`.

## Choose a package runner

These commands open the same menu. Use the runner you already have. The Yarn examples here use modern Yarn.

::: code-group

```sh [npm]
npx kizunasearch
```

```sh [pnpm]
pnpm dlx kizunasearch
```

```sh [yarn]
yarn dlx kizunasearch
```

```sh [bun]
bunx kizunasearch
```

:::

If your package manager reports a quarantine, a minimum release age or no eligible version, [check the published version](https://www.npmjs.com/package/kizunasearch) and your team’s install policy. Pinning the version won’t shorten a waiting period. You can [open Studio](/studio) in the meantime.

## Inspect your schema

Choose **SQL Editor**, copy the read-only query and run it in Supabase. Paste the value of the `tables` column into the terminal and press Enter twice. To reuse that export later, save it as `tables.json` and pass `--catalog tables.json`.

With **Project URL**, the CLI reads the Data API using a publishable key. This method can miss tables, policies and settings for an existing installation.

For direct access, select **Supabase account** and enter a personal access token at the masked prompt. You can also set `SUPABASE_ACCESS_TOKEN` in your terminal. Choose your project by name and verify its reference before continuing. Keep tokens out of config files and command arguments.

::: code-group

```sh [npm]
npx kizunasearch inspect --management --project "$PROJECT_REF" --json
```

```sh [pnpm]
pnpm dlx kizunasearch inspect --management --project "$PROJECT_REF" --json
```

```sh [yarn]
yarn dlx kizunasearch inspect --management --project "$PROJECT_REF" --json
```

```sh [bun]
bunx kizunasearch inspect --management --project "$PROJECT_REF" --json
```

:::

## Generate a migration

Use `setup` or `plan` to skip the prompts. This example lets people find a product by name and see both the name and brand. Replace the column names with the ones in your table.

::: code-group

```sh [npm]
npx kizunasearch setup --table products --key id \
  --search name --return name,brand \
  --save-config products.json --out products.sql
```

```sh [pnpm]
pnpm dlx kizunasearch setup --table products --key id \
  --search name --return name,brand \
  --save-config products.json --out products.sql
```

```sh [yarn]
yarn dlx kizunasearch setup --table products --key id \
  --search name --return name,brand \
  --save-config products.json --out products.sql
```

```sh [bun]
bunx kizunasearch setup --table products --key id \
  --search name --return name,brand \
  --save-config products.json --out products.sql
```

:::

Pass `--catalog tables.json` to let the CLI look up the key and column types. Without a catalog, specify the type of every search field other than text, as in `--search name,price:float8`. The CLI creates private files and won’t overwrite an existing one.

## Open Studio from a terminal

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

Choose **SQL Editor** to paste schema metadata or **Project URL** to inspect the Data API. To [pair a single project](/setup/connections#pair-studio-with-your-terminal), pass `--remote="$PROJECT_REF"` or a named service such as `--remote=self:office`. A paired session reads the schema by default. To enable the confirmation form for each migration, start the paired session with `--allow-apply`.

## Reuse a Studio configuration

Select **Save config** in Studio, then run the command below in your download directory. You can review the SQL in your editor and apply it through your team’s migration process.

::: code-group

```sh [npm]
npx kizunasearch plan --config kizunasearch.json --out search.sql
```

```sh [pnpm]
pnpm dlx kizunasearch plan --config kizunasearch.json --out search.sql
```

```sh [yarn]
yarn dlx kizunasearch plan --config kizunasearch.json --out search.sql
```

```sh [bun]
bunx kizunasearch plan --config kizunasearch.json --out search.sql
```

:::

Choose [`--platform`](/examples/platforms#generate-a-call-for-your-own-table) and either `--client sdk` or `--client supabase`. Use `--out` or `--json` to get both the Supabase initialization and a search call for your table. You can also copy a call from the SQL review in Studio.

## Change an installed search

Run the schema query again after installing. Save the result as `latest.json`. The SQL Editor export includes the installation marker that identifies which indexes belong to your search.

```sh
npx kizunasearch info --table products --catalog latest.json
npx kizunasearch edit --table products --catalog latest.json \
  --search name,brand --return name,brand --out edit.sql
```

The `info` and `inspect` commands return `"outdated": true` for a search that an earlier release installed, and the text output of `inspect` adds `(search needs a rebuild)` after the table name. To rebuild it, run `edit` without `--search` and `--return`. [Upgrade an earlier installation](/setup/lifecycle#upgrade-an-earlier-installation) explains what the migration replaces.

For removal, generate a separate migration against the current installation.

::: code-group

```sh [npm]
npx kizunasearch delete --table products --catalog latest.json --out remove.sql
```

```sh [pnpm]
pnpm dlx kizunasearch delete --table products --catalog latest.json --out remove.sql
```

```sh [yarn]
yarn dlx kizunasearch delete --table products --catalog latest.json --out remove.sql
```

```sh [bun]
bunx kizunasearch delete --table products --catalog latest.json --out remove.sql
```

:::

The edit and removal scripts check the installed configuration and index ownership markers before they replace or remove anything. They leave the table, data, extensions and policies in place. Older unmarked functions need a manual migration review.

## Maintain vectors

If your app maintains the embeddings, use [`embed` and `backfill`](/search/embeddings). For a [separate column and refresh queue](/search/refresh), `embeddings setup` prepares a trigger. The `status`, `backfill` and `retry` subcommands generate read queries. Use `embeddings work` to process an exported batch and review the SQL as the table owner. Use `embeddings detach` if another system takes over.

## Search from a terminal

`search` calls the installed function through the Data API with your app’s permissions. Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, and add `SUPABASE_USER_JWT` to search as a signed-in user. Add `--field` to search one field. Pass `--options` as a JSON object to test [how words match](/search/matching#require-literal-words) for one call, and `--page` as a JSON object to call the [page function](/search/pages).

::: code-group

```sh [npm]
npx kizunasearch search --table products --query 'wireless headphones' \
  --options '{"matching":"all"}'
```

```sh [pnpm]
pnpm dlx kizunasearch search --table products --query 'wireless headphones' \
  --options '{"matching":"all"}'
```

```sh [yarn]
yarn dlx kizunasearch search --table products --query 'wireless headphones' \
  --options '{"matching":"all"}'
```

```sh [bun]
bunx kizunasearch search --table products --query 'wireless headphones' \
  --options '{"matching":"all"}'
```

:::

On a table with a [v6 custom search function](/search/matching#customize-a-table), try `--query reless --options '{"tuning":{"full_tolerance":true}}'` to find Wireless. To allow two edits from seven letters, set `min_len_two_typos` to `7` in the same `tuning` object. These overrides apply only to this request. To change the table defaults, use `--tuning` when planning a setup or edit.

The command prints the hits as JSON under `hits`, or the page under `page` when you pass `--page`. Each hit’s `missing` list shows the typed words it didn’t match.

## Check search and save the installed settings

Run [`lint`, `doctor` or `export`](/reference/diagnostics) to compare a schema, check live objects or save the settings. `status --table NAME` shows a table and its search settings. `status --operation DIGEST` reads a local change receipt.

## Apply to a connected project

By default, the CLI prints or saves SQL. After reviewing the plan, reconnect with `--management --project REF`. The interactive panel offers **Apply** and asks you to type the project reference. A scripted change also requires `--apply --confirm REF --yes --sha256 DIGEST` on `setup`, `edit` or `delete`. [Preview a connected change and recover after an interruption](/setup/connected-changes).

## Options for plan

| Flag | What it controls |
| --- | --- |
| `--table`, `--key` | The public table and single primary key. |
| `--where` | Apply [fixed filters](/setup/permissions#apply-a-fixed-filter) to boolean columns before ranking, such as `published:true,archived:false`. Use `off` to remove them during an edit. |
| `--tuning` | Enable [custom search settings](/search/matching#customize-a-table) with a JSON object such as `'{"matching":"drop","prefix":"last"}'`. Use `'{"full_tolerance":true}'` for [matches inside words](/search/matching#full-tolerance). An edit replaces the entire object. Omit the flag to retain it or use `off` to restore indexed defaults. |
| `--weights` | Set [field weights](/search/ranking#give-one-column-more-weight), for example `title:5,body:1`. On edit, `off` restores the default ranking. |
| `--search` | Comma-separated column names with optional [types](/reference/types). On edit, the list replaces the installed one, so include every field you keep. |
| `--return` | The exact values in `fields`. Omit it on setup to show the searched columns, or on edit to keep the installed list. Pass an empty string for IDs only. Include each field used for sorting, grouping or facets. |
| `--roles` | Function access for `authenticated`, `anon` or both. Row policies still apply. |
| `--fragments` | [Match partial words](/search/matching#match-partial-words) in short titles. Use `--no-fragments` to disable this during an edit. |
| `--geo`, `--proximity` | Enable [location filters](/search/geo) or [a maximum gap between words](/search/proximity). |
| `--vector`, `--filters` | Enable [semantic ranking](/search/hybrid) or [request filters on indexed fields](/search/filters). |
| `--sha256 DIGEST` | Compare the approval digest to the reviewed plan. Connected approvals include the target and schema. |
| `--dry-run` | Show a migration without creating files or changing the database. |
| `--remote`, `--workdir` | [Select a linked project, explicit project reference or named service](/setup/connected-changes). |
| `--agent`, `--output-format` | [Control prompting and structured output](/agents/terminal) for humans, agents and CI. |
| `--json` or `--agent=yes` | Machine-readable results without prompts. Errors go to stderr with a nonzero exit code. |

For a connected deployment, `--save-plan changes.json` saves the inspected schema, target, SQL and digest. Use `migration --plan changes.json` to write the reviewed SQL to your migrations directory or `apply --plan changes.json` to install it directly. Both commands recheck the project and require the approved `--sha256`. Direct installation also requires `--confirm` and `--yes`. Follow [the approval guide](/agents/approved-change) for complete commands.

Use [MCP and offline documentation](/agents/mcp) to connect an agent. For the [command palette example](/examples/cmdk), keep the name and brand in the result fields.

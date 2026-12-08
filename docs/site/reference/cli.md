---
title: "Use the CLI"
description: "Set up search interactively, prepare a migration from flags or inspect a project from an agent."
---

# Use the CLI

Run the CLI in a terminal to open the control panel. Choose your connection first, then select a table. You can set up search, view its settings, edit an installed configuration or prepare a removal.

## Install the CLI

In your app folder, install [kizunasearch](https://www.npmjs.com/package/kizunasearch) with the package manager you use for the rest of the project.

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

Run `npx kizunasearch --version` to see your version. This guide covers `0.1.1-alpha.1`. If your installed CLI lacks a command shown here, use `npx kizunasearch@latest` or [open Studio](/studio).

## Choose a package runner

::: code-group

```sh [npm]
npx kizunasearch
```

```sh [pnpm]
pnpm exec kizunasearch
```

```sh [yarn]
yarn kizunasearch
```

```sh [bun]
bunx kizunasearch
```

:::

## Inspect your schema

Select **SQL Editor** to copy a read-only query and paste the result. Press Enter twice after pasting. To reuse the export, save it as `tables.json` and pass `--catalog tables.json`. The interactive **Project URL** option uses a publishable key. The Data API can omit tables, policies and installed search settings.

For direct access, select **Supabase account** and enter a personal access token at the masked prompt. You can also set `SUPABASE_ACCESS_TOKEN` in your terminal. Choose your project by name and verify its reference before continuing. Keep tokens out of config files and command arguments.

::: code-group

```sh [npm]
npx kizunasearch inspect --management --project "$PROJECT_REF" --json
```

```sh [pnpm]
pnpm exec kizunasearch inspect --management --project "$PROJECT_REF" --json
```

```sh [yarn]
yarn kizunasearch inspect --management --project "$PROJECT_REF" --json
```

```sh [bun]
bunx kizunasearch inspect --management --project "$PROJECT_REF" --json
```

:::

## Generate a migration

To skip the prompts, use `setup` or its preview alias `plan`. This example searches a product name and shows the name and brand. Replace both names with columns from your table.

::: code-group

```sh [npm]
npx kizunasearch setup --table products --key id \
  --search name --return name,brand \
  --save-config products.json --out products.sql
```

```sh [pnpm]
pnpm exec kizunasearch setup --table products --key id \
  --search name --return name,brand \
  --save-config products.json --out products.sql
```

```sh [yarn]
yarn kizunasearch setup --table products --key id \
  --search name --return name,brand \
  --save-config products.json --out products.sql
```

```sh [bun]
bunx kizunasearch setup --table products --key id \
  --search name --return name,brand \
  --save-config products.json --out products.sql
```

:::

Use `--catalog tables.json` to detect the key and types. Without a catalog, type each non-text search field explicitly, for example `--search name,price:float8`. SQL and configuration files are private by default. Choose a new filename each time.

## Open Studio from a terminal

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

Choose **SQL Editor** to paste schema metadata or **Project URL** to inspect the Data API. To [pair a single project](/setup/connections#pair-studio-with-your-terminal), pass `--remote="$PROJECT_REF"` or a named service such as `--remote=self:office`. A paired session reads the schema by default. To enable the confirmation form for each migration, start the paired session with `--allow-apply`.

## Reuse a Studio configuration

Select **Save config** in Studio, then run the command below in your download directory. You can review the SQL in your editor and apply it through your team’s migration process.

::: code-group

```sh [npm]
npx kizunasearch plan --config kizunasearch.json --out search.sql
```

```sh [pnpm]
pnpm exec kizunasearch plan --config kizunasearch.json --out search.sql
```

```sh [yarn]
yarn kizunasearch plan --config kizunasearch.json --out search.sql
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

For removal, generate a separate migration against the current installation.

::: code-group

```sh [npm]
npx kizunasearch delete --table products --catalog latest.json --out remove.sql
```

```sh [pnpm]
pnpm exec kizunasearch delete --table products --catalog latest.json --out remove.sql
```

```sh [yarn]
yarn kizunasearch delete --table products --catalog latest.json --out remove.sql
```

```sh [bun]
bunx kizunasearch delete --table products --catalog latest.json --out remove.sql
```

:::

The edit and removal scripts check the installed configuration and index ownership markers before they replace or remove anything. They leave the table, data, extensions and policies in place. Older unmarked functions need a manual migration review.

## Maintain vectors

Use [`embed` and `backfill`](/search/embeddings) for an application-managed column. For a dedicated generation, [`embeddings setup`](/search/refresh) prepares a trigger. Use `embeddings status`, `embeddings backfill` or `embeddings retry` to generate read queries. Only `embeddings work` processes an exported batch. Review the resulting SQL as the table owner. Use `embeddings detach` when another system takes over.

## Check search and save the installed settings

Run [`lint`, `doctor` or `export`](/reference/diagnostics) to compare a schema, check live objects or save the settings. `status --table NAME` shows a table and its search settings. `status --operation DIGEST` reads a local change receipt.

## Apply to a connected project

By default, the CLI prints or saves SQL. After reviewing the plan, reconnect with `--management --project REF`. The interactive panel offers **Apply** and asks you to type the project reference. A scripted change also requires `--apply --confirm REF --yes --sha256 DIGEST` on `setup`, `edit` or `delete`. [Preview a connected change and recover after an interruption](/setup/connected-changes).

## Options for plan

| Flag | What it controls |
| --- | --- |
| `--table`, `--key` | The public table and single primary key. |
| `--where` | Require [fixed boolean conditions](/setup/permissions#keep-drafts-out-of-search) before ranking, such as `published:true,archived:false`. Use `off` to remove them during an edit. |
| `--weights` | Set [field weights](/search/ranking#give-one-column-more-weight), for example `title:5,body:1`. On edit, `off` restores the default ranking. |
| `--search` | Comma-separated column names with optional [types](/reference/types). |
| `--return` | The exact values in `fields`. Omit it on setup to show the searched columns. Pass an empty string for IDs only. |
| `--roles` | Function access for `authenticated`, `anon` or both. Row policies still apply. |
| `--fragments` | [Match partial words](/search/matching#match-partial-words) in short titles. Use `--no-fragments` to disable this during an edit. |
| `--geo`, `--proximity` | [Radius filters and word gaps](/search/geo). |
| `--vector`, `--filters` | [Semantic ranking](/search/hybrid) and exact matches on indexed fields. |
| `--sha256 DIGEST` | Compare the approval digest to the reviewed plan. Connected approvals include the target and schema. |
| `--dry-run` | Show a migration without creating files or changing the database. |
| `--remote`, `--workdir` | [Select a linked project, explicit project reference or named service](/setup/connected-changes). |
| `--agent`, `--output-format` | [Control prompting and structured output](/agents/terminal) for humans, agents and CI. |
| `--json` or `--agent=yes` | Machine-readable results without prompts. Errors go to stderr with a nonzero exit code. |

For a connected deployment, `--save-plan changes.json` saves the inspected schema, target, SQL and digest. Use `migration --plan changes.json` to write the reviewed SQL to your migrations directory or `apply --plan changes.json` to install it directly. Both commands recheck the project and require the approved `--sha256`. Direct installation also requires `--confirm` and `--yes`. Follow [the approval guide](/agents/approved-change) for complete commands.

Use [MCP and offline documentation](/agents/mcp) to connect an agent. For the [command palette example](/examples/cmdk), keep the name and brand in the result fields.

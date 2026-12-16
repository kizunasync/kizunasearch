---
title: "Set up search in the terminal"
description: "Connect to your Supabase project from the CLI, choose a table and save the migration without changing the database."
---

# Set up search in the terminal

Run the CLI to choose a table and save the SQL alongside your app’s migrations. Use the keyboard to explore a project or pass the same choices as flags in a script. [Studio](/getting-started/existing-project) generates the same SQL for the same settings.

## 1. Start the CLI

Open a terminal in your app folder and run one of these commands. With no arguments, KizunaSearch opens a menu. You can try it before adding a dependency to your app.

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

Check `npx kizunasearch --version` if your menu looks different. This guide uses `0.1.1-alpha.5`. If a package manager blocks a recent release or uses an older version, [check the installation instructions](/reference/cli#choose-a-package-runner). You can also [use Studio](/studio) while you wait.

## 2. Choose how to connect

| Choice | What to provide |
| --- | --- |
| SQL Editor | Run the read-only schema query in Supabase, copy the `tables` value and paste it into the terminal. Press Enter twice to finish. |
| Supabase account | Enter a personal access token at the masked prompt. Confirm the project name and reference. |
| Project URL | Use your URL and publishable key. The Data API may expose only part of your schema. |
| Open a saved schema file | Choose a JSON export from the SQL Editor query. |

To edit an existing search, choose **SQL Editor** so the CLI can read the saved configuration. See [account connections](/setup/connections) for the permissions each method needs.

## 3. Choose the table and fields

Select your table and choose **Set up search**. If the schema doesn’t specify a primary key, confirm it when prompted. For `products`, search `name` and include `name` and `brand` in the results. Keep access limited to signed-in users for the first test.

For [Full tolerance](/search/matching#full-tolerance), use `--tuning '{"full_tolerance":true}'` on a new search. To enable it only for names, use `--tuning '{"fields":{"name":{"full_tolerance":true}}}'`.

To [customize matching](/search/matching#customize-a-table), choose the extra settings prompt and enter a JSON object. For example, `{"min_len_two_typos":7,"prefix":"last"}` allows two typos from seven letters and prefixes on the final word. Leave the tuning prompt blank to keep the current behavior.

To skip the prompts, pass the table and column names as flags. This example treats `name` as text. Add `--catalog tables.json` to check names and types against a fresh schema export.

::: code-group

```sh [npm]
npx kizunasearch plan --table products --key id \
  --search name --return name,brand \
  --save-config products.json --out products.sql
```

```sh [pnpm]
pnpm dlx kizunasearch plan --table products --key id \
  --search name --return name,brand \
  --save-config products.json --out products.sql
```

```sh [yarn]
yarn dlx kizunasearch plan --table products --key id \
  --search name --return name,brand \
  --save-config products.json --out products.sql
```

```sh [bun]
bunx kizunasearch plan --table products --key id \
  --search name --return name,brand \
  --save-config products.json --out products.sql
```

:::

The command saves the settings in `products.json` and the migration in `products.sql`. The CLI won’t overwrite either file, so choose new filenames if you run it again.

## 4. Run the migration and verify

Open `products.sql` and review the index, functions and grants. Apply the file once through your normal migration workflow or the [Supabase SQL Editor](/guide#_3-apply-the-migration). Use [your app's existing session](/clients/overview) for the first search.

For a script, you can [generate client code](/examples/platforms#generate-a-call-for-your-own-table) or [request JSON output](/agents/start). Once you’ve installed the migration, use [edit](/setup/lifecycle) with a fresh schema export to change the fields.

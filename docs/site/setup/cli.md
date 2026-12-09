---
title: "Set up search in the terminal"
description: "Connect to your Supabase project from the CLI, choose a table and save the migration without changing the database."
---

# Set up search in the terminal

Use this path if you already keep SQL migrations with your app. You can select fields with the keyboard or pass the same choices as flags. [Studio](/getting-started/existing-project) produces the same migration for the same configuration.

## 1. Start the CLI

[Install the CLI and check its version](/reference/cli#install-the-cli) in your app folder. Then run the command without any arguments in an interactive terminal.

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

## 2. Choose how to connect

| Choice | What to provide |
| --- | --- |
| SQL Editor | Run the read-only schema query in Supabase, copy the `tables` value and paste it into the terminal. Press Enter twice to finish. |
| Supabase account | Enter a personal access token at the masked prompt. Confirm the project name and reference. |
| Project URL | Use your URL and publishable key. The Data API may expose only part of your schema. |
| Open a saved schema file | Choose a JSON export from the SQL Editor query. |

Choose **SQL Editor** if you need to read an existing configuration. [Account connections](/setup/connections) explains what each credential allows.

## 3. Choose the table and fields

Choose your table, select **Set up search** and confirm the primary key if the catalog omits it. For `products`, search `name` and include `name` and `brand` in results. Keep access limited to signed-in users for the first test.

If you already know the names, you can skip the prompts. This command assumes a text column called `name`. Add `--catalog tables.json` with a fresh export to validate the column names and types against your schema.

::: code-group

```sh [npm]
npx kizunasearch plan --table products --key id \
  --search name --return name,brand \
  --save-config products.json --out products.sql
```

```sh [pnpm]
pnpm exec kizunasearch plan --table products --key id \
  --search name --return name,brand \
  --save-config products.json --out products.sql
```

```sh [yarn]
yarn kizunasearch plan --table products --key id \
  --search name --return name,brand \
  --save-config products.json --out products.sql
```

```sh [bun]
bunx kizunasearch plan --table products --key id \
  --search name --return name,brand \
  --save-config products.json --out products.sql
```

:::

You should have a configuration in `products.json` and SQL in `products.sql`. The CLI protects existing files. Choose new file names when you generate a second plan.

## 4. Run the migration and verify

Open `products.sql` and review the index, functions and grants. Apply the file once through your normal migration workflow or the [Supabase SQL Editor](/guide#_3-apply-the-migration). Use [your app's existing session](/clients/overview) for the first search.

For scripts, request [a specific client example](/examples/platforms#generate-a-call-for-your-own-table) or [machine-readable output](/agents/start). When the fields change, use [edit](/setup/lifecycle) with a fresh catalog.

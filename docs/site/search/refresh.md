---
title: "Keep embeddings up to date"
description: "Clear stale vectors on a write, process a private batch, retry failed rows and check coverage."
---

# Keep embeddings up to date

A product called “Bluetooth headphones” becomes “Wired headphones.” Until the new embedding is ready, a search for Bluetooth should stop finding it through the old vector. A refresh trigger clears the vector in the same transaction as the edit. The [text index](/search/matching) still matches the new name.

Skip this guide if your app already maintains embeddings. If you want to fill a few missing values once, use the [one-time backfill](/search/embeddings). This workflow is for a project owner who wants to process changes in batches.

## 1. Reserve an empty column

Use a table you own with row security, a single primary key, an indexed text field and an **empty, nullable** `extensions.vector(n)` column. Pick the dimension `n` that your model returns. Use one model revision per column. Keep an existing vector column for its current model while you prepare the replacement.

The examples use `products.name` as the source and `products.embedding` for the vector. [Select the vector column](/search/hybrid) and save the search configuration as `products.json`. Include an indexed Boolean column such as `published` if you want to process only published products.

## 2. Pin the model

Use [Ollama's list of installed models](https://docs.ollama.com/api/tags) on the machine that will process the batch. Confirm that the model runs locally and can handle the text you intend to export.

```sh
curl --fail --silent --show-error http://127.0.0.1:11434/api/tags
```

Set `EMBED_MODEL` to the full `name`, including its tag, and `EMBED_REVISION` to the 64 hexadecimal characters in `digest`. The CLI checks both before and after a batch. A changed digest stops the run.

## 3. Review the trigger

In [Studio](/studio), select **Review SQL** and expand **Keep embedding up to date**. Select **Start a new generation**. Choose the source text and enter the model name and digest. Save this second SQL file separately from the search migration. You can also use **Manage embedding refresh** in the interactive CLI for an installed search.

::: code-group

```sh [npm]
npx kizunasearch embeddings setup --config products.json --field name \
  --model "$EMBED_MODEL" --revision "$EMBED_REVISION" --out refresh.sql
```

```sh [pnpm]
pnpm exec kizunasearch embeddings setup --config products.json --field name \
  --model "$EMBED_MODEL" --revision "$EMBED_REVISION" --out refresh.sql
```

```sh [yarn]
yarn kizunasearch embeddings setup --config products.json --field name \
  --model "$EMBED_MODEL" --revision "$EMBED_REVISION" --out refresh.sql
```

```sh [bun]
bunx kizunasearch embeddings setup --config products.json --field name \
  --model "$EMBED_MODEL" --revision "$EMBED_REVISION" --out refresh.sql
```

:::

To limit processing to published rows, add `--eligible published`. Otherwise every nonblank name is eligible, including names that app users cannot read. Account for this when deciding which data the operator may process.

Read `refresh.sql`. Run it once as the table owner in your staging project. It creates a private schema, a queue view, a failure table and a trigger. The trigger clears the managed vector on insert and when the source, key or eligibility changes. Only the owner writes completed vectors. Your app continues to use its normal session.

## 4. Export a small batch

::: code-group

```sh [npm]
npx kizunasearch embeddings backfill --config products.json --field name \
  --limit 25 --out pending.sql
```

```sh [pnpm]
pnpm exec kizunasearch embeddings backfill --config products.json --field name \
  --limit 25 --out pending.sql
```

```sh [yarn]
yarn kizunasearch embeddings backfill --config products.json --field name \
  --limit 25 --out pending.sql
```

```sh [bun]
bunx kizunasearch embeddings backfill --config products.json --field name \
  --limit 25 --out pending.sql
```

:::

In Studio, choose **Export pending jobs** and check the source field and batch size. This example uses the `title` field from the sample articles table.

<DocImage src="/images/refresh.jpg" alt="Studio previews the read-only export for up to 25 article titles and offers Copy and Download." />

Run `pending.sql` as the owner. Copy the JSON array in the **jobs** column into a private `jobs.json` file. An empty array means there is nothing pending. Otherwise the file contains up to 25 row IDs, source texts and the metadata needed to reject stale jobs. The largest allowed batch is 100.

Keep the file out of version control, agent prompts and logs. Studio, MCP and the local planning API only generate the query. The operator decides whether to run it and where to store the results.

## 5. Prepare and apply the results

::: code-group

```sh [npm]
npx kizunasearch embeddings work --config products.json --field name \
  --model "$EMBED_MODEL" --revision "$EMBED_REVISION" \
  --catalog jobs.json --out updates.sql --json
```

```sh [pnpm]
pnpm exec kizunasearch embeddings work --config products.json --field name \
  --model "$EMBED_MODEL" --revision "$EMBED_REVISION" \
  --catalog jobs.json --out updates.sql --json
```

```sh [yarn]
yarn kizunasearch embeddings work --config products.json --field name \
  --model "$EMBED_MODEL" --revision "$EMBED_REVISION" \
  --catalog jobs.json --out updates.sql --json
```

```sh [bun]
bunx kizunasearch embeddings work --config products.json --field name \
  --model "$EMBED_MODEL" --revision "$EMBED_REVISION" \
  --catalog jobs.json --out updates.sql --json
```

:::

The worker sends each input to the local model. It prepares SQL for successful and failed rows. Check `planned` and `failed`, review `updates.sql` and run it in the same project. Treat this file as private, too.

A result can update a row only if its key, generation, version, input hash, eligibility and attempt still match. A stale result is skipped. Check status again and export a fresh batch. Repeat this step on a schedule you control. The trigger itself never makes a network request.

## 6. Check coverage and retry

::: code-group

```sh [npm]
npx kizunasearch embeddings status --config products.json --field name --out coverage.sql
```

```sh [pnpm]
pnpm exec kizunasearch embeddings status --config products.json --field name --out coverage.sql
```

```sh [yarn]
yarn kizunasearch embeddings status --config products.json --field name --out coverage.sql
```

```sh [bun]
bunx kizunasearch embeddings status --config products.json --field name --out coverage.sql
```

:::

Run `coverage.sql` and compare the four counts.

| Count | What to do |
| --- | --- |
| `current` | These rows have a vector. Test a [semantic query](/search/hybrid). |
| `pending` | Export another batch with `embeddings backfill`. |
| `failed` | Check the model server and input length, then export a retry batch. |
| `excluded` | The source is blank or the eligibility flag is false. |

::: code-group

```sh [npm]
npx kizunasearch embeddings retry --config products.json --field name \
  --limit 10 --out retry.sql
```

```sh [pnpm]
pnpm exec kizunasearch embeddings retry --config products.json --field name \
  --limit 10 --out retry.sql
```

```sh [yarn]
yarn kizunasearch embeddings retry --config products.json --field name \
  --limit 10 --out retry.sql
```

```sh [bun]
bunx kizunasearch embeddings retry --config products.json --field name \
  --limit 10 --out retry.sql
```

:::

Run `retry.sql` and take its jobs through step 5 using fresh file names. When a row is deleted, its retry entry disappears too.

## Change models or stop refresh

Choose a new, empty vector column with the new dimensions. Save a second configuration and complete steps 2 to 6. Test the new rankings before you [switch the search function](/setup/lifecycle). Keep the old column until you are confident in the switch.

To stop maintaining the old column, use `embeddings detach --config old.json --field name --out detach.sql`. Review it with the database owner. It removes the trigger and private refresh objects, including retry history. It leaves the source table, vectors and search functions in place. From then on, your application owns refresh for that column.

For a database-hosted worker, see the [Supabase guide to automatic embeddings](https://supabase.com/docs/guides/ai/automatic-embeddings). Choose one owner for each vector column.

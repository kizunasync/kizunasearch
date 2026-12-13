---
title: "Keep embeddings up to date"
description: "Refresh an embedding when a product name changes, retry failed updates and check which rows still need a vector."
---

# Keep embeddings up to date

Suppose you rename “Bluetooth headphones” to “Wired headphones”. A search by meaning can still find the product using its old description. A refresh trigger clears that vector in the same transaction as the rename. The [text index](/search/matching) can find the new name immediately.

Use this workflow if you own the table and want to update embeddings in batches. If your app already maintains the vectors, keep that process in place. To fill a few missing values once, use the [one-time backfill](/search/embeddings).

## 1. Reserve an empty column

Choose a table you own with row-level security, a single-column primary key and a searchable text field. Reserve an empty, nullable `extensions.vector(n)` column, where `n` is the number of dimensions your model returns. If you're replacing a model, keep its existing column while you prepare the new one.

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
pnpm dlx kizunasearch embeddings setup --config products.json --field name \
  --model "$EMBED_MODEL" --revision "$EMBED_REVISION" --out refresh.sql
```

```sh [yarn]
yarn dlx kizunasearch embeddings setup --config products.json --field name \
  --model "$EMBED_MODEL" --revision "$EMBED_REVISION" --out refresh.sql
```

```sh [bun]
bunx kizunasearch embeddings setup --config products.json --field name \
  --model "$EMBED_MODEL" --revision "$EMBED_REVISION" --out refresh.sql
```

:::

To process only published rows, add `--eligible published`. If you omit that flag, every nonblank name can enter the queue, including names hidden from app users. Check which text the person running the batch is allowed to see.

Read `refresh.sql`. Run it once as the table owner in your staging project. It creates a private schema, a queue view, a failure table and a trigger. The trigger clears the managed vector on insert and when the source, key or eligibility changes. Only the owner writes completed vectors. Your app continues to use its normal session.

## 4. Export a small batch

::: code-group

```sh [npm]
npx kizunasearch embeddings backfill --config products.json --field name \
  --limit 25 --out pending.sql
```

```sh [pnpm]
pnpm dlx kizunasearch embeddings backfill --config products.json --field name \
  --limit 25 --out pending.sql
```

```sh [yarn]
yarn dlx kizunasearch embeddings backfill --config products.json --field name \
  --limit 25 --out pending.sql
```

```sh [bun]
bunx kizunasearch embeddings backfill --config products.json --field name \
  --limit 25 --out pending.sql
```

:::

In Studio, choose **Export pending jobs** and check the source field and batch size. This example uses the `title` field from the sample articles table.

<DocImage src="/images/refresh.jpg" alt="Studio previews the read-only export for up to 25 article titles and offers Copy and Download." />

Run `pending.sql` as the owner. Save the JSON array from the `jobs` column in a private file named `jobs.json`. An empty array means the queue is clear. This example exports up to 25 jobs. Each includes the row ID, source text and enough information to detect changes before writing the result. The maximum batch size is 100.

Keep the file out of version control, agent prompts and logs. Studio, MCP and the local planning API only generate the query. The operator decides whether to run it and where to store the results.

## 5. Prepare and apply the results

::: code-group

```sh [npm]
npx kizunasearch embeddings work --config products.json --field name \
  --model "$EMBED_MODEL" --revision "$EMBED_REVISION" \
  --catalog jobs.json --out updates.sql --json
```

```sh [pnpm]
pnpm dlx kizunasearch embeddings work --config products.json --field name \
  --model "$EMBED_MODEL" --revision "$EMBED_REVISION" \
  --catalog jobs.json --out updates.sql --json
```

```sh [yarn]
yarn dlx kizunasearch embeddings work --config products.json --field name \
  --model "$EMBED_MODEL" --revision "$EMBED_REVISION" \
  --catalog jobs.json --out updates.sql --json
```

```sh [bun]
bunx kizunasearch embeddings work --config products.json --field name \
  --model "$EMBED_MODEL" --revision "$EMBED_REVISION" \
  --catalog jobs.json --out updates.sql --json
```

:::

The worker sends each input to the local model and prepares SQL for both successful and failed rows. Check `planned` and `failed`, then review `updates.sql` and run it in the same project. Keep the file private.

An update only succeeds if the key, generation, version, input hash, eligibility and attempt still match. If a job is stale, check the status and export a fresh batch. Run the worker as often as your project needs. The trigger itself makes no network requests.

## 6. Check coverage and retry

::: code-group

```sh [npm]
npx kizunasearch embeddings status --config products.json --field name --out coverage.sql
```

```sh [pnpm]
pnpm dlx kizunasearch embeddings status --config products.json --field name --out coverage.sql
```

```sh [yarn]
yarn dlx kizunasearch embeddings status --config products.json --field name --out coverage.sql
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
pnpm dlx kizunasearch embeddings retry --config products.json --field name \
  --limit 10 --out retry.sql
```

```sh [yarn]
yarn dlx kizunasearch embeddings retry --config products.json --field name \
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

To stop refreshing the old column, run `embeddings detach --config old.json --field name --out detach.sql` with the CLI. Review the file with the database owner before applying it. It removes the trigger and private refresh objects, including retry history. It keeps your table, vectors and search functions. Your app will need to handle any further updates to that column.

For a database-hosted worker, see the [Supabase guide to automatic embeddings](https://supabase.com/docs/guides/ai/automatic-embeddings). Choose one owner for each vector column.

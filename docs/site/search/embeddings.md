---
title: "Generate embeddings"
description: "Create vectors from an existing text column and prepare an update that checks the source row before writing."
---

# Generate embeddings

An embedding is a list of numbers representing a piece of text. A [semantic query](/search/hybrid) compares its own vector to the vectors in your table. Use the same embedding model, revision and dimensions on both sides.

## Choose the source and model

Use an indexed text or varchar field and a [pgvector](https://supabase.com/docs/guides/database/extensions/pgvector) column. The examples use `products.name` and `products.embedding`. Choose the vector column in Studio and save the configuration as `products.json`.

Start a local [Ollama embedding model](https://docs.ollama.com/api/embed) and set `EMBED_MODEL` to the name of the installed model. The CLI sends the selected text to `127.0.0.1:11434`. Verify your model runs locally before providing customer text.

::: code-group

```sh [npm]
npx kizunasearch embed --model "$EMBED_MODEL" --text "music on a flight" --json
```

```sh [pnpm]
pnpm exec kizunasearch embed --model "$EMBED_MODEL" --text "music on a flight" --json
```

```sh [yarn]
yarn kizunasearch embed --model "$EMBED_MODEL" --text "music on a flight" --json
```

```sh [bun]
bunx kizunasearch embed --model "$EMBED_MODEL" --text "music on a flight" --json
```

:::

Read the length of the returned `embedding` array and compare it with the dimensions of your column. The CLI accepts a nonzero vector of 1 to 2,000 finite values. An incompatible size will prevent a query from succeeding.

## Fill a batch of missing vectors

Export only the fields you need from approved rows. For this operation, `--catalog` takes an array of row values. Keep it separate from the schema export you use for installation. Each primary key must be a string.

```json
[
  { "id": "1", "name": "Wireless Headphones" },
  { "id": "2", "name": "Studio Headphones" }
]
```

Save between 1 and 100 rows as `rows.json`. Treat that file and the generated migration as private data.

::: code-group

```sh [npm]
npx kizunasearch backfill --model "$EMBED_MODEL" --config products.json \
  --field name --catalog rows.json --out embeddings.sql
```

```sh [pnpm]
pnpm exec kizunasearch backfill --model "$EMBED_MODEL" --config products.json \
  --field name --catalog rows.json --out embeddings.sql
```

```sh [yarn]
yarn kizunasearch backfill --model "$EMBED_MODEL" --config products.json \
  --field name --catalog rows.json --out embeddings.sql
```

```sh [bun]
bunx kizunasearch backfill --model "$EMBED_MODEL" --config products.json \
  --field name --catalog rows.json --out embeddings.sql
```

:::

The command prepares `embeddings.sql` for review. An update only matches the original ID and text when the vector is still empty. If the name changed, export it again. A planned row count is not a count of successful writes.

## Keep search usable while vectors change

Word search works without embeddings. If you want Postgres to clear old vectors on a change, [set up the refresh queue](/search/refresh) **before** filling the column. For an application-managed column, clear or replace the old vector in your write path. Refresh missing vectors in batches. Keep a record of the source field and model revision. When changing models, populate a separate column and test it before switching search to it.

For a project-owned processing pipeline, see [Supabase automatic embeddings](https://supabase.com/docs/guides/ai/automatic-embeddings). For an app query, follow [hybrid ranking](/search/hybrid#combine-two-result-lists).

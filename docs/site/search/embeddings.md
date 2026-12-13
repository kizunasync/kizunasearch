---
title: "Generate embeddings"
description: "Create vectors from an existing text column and prepare an update that checks the source row before writing."
---

# Generate embeddings

An embedding is a list of numbers that represents a piece of text. To [search by meaning](/search/hybrid), compare an embedding of the query with the embeddings of your rows. Use the same model, revision and number of dimensions for both.

## Choose the source and model

Use an indexed text or varchar field and a [pgvector](https://supabase.com/docs/guides/database/extensions/pgvector) column. The examples use `products.name` and `products.embedding`. Choose the vector column in Studio and save the configuration as `products.json`.

Start an [Ollama embedding model](https://docs.ollama.com/api/embed) and set `EMBED_MODEL` to its installed name. The CLI sends the selected text to `127.0.0.1:11434`. Verify that your model runs locally before sending any customer text.

::: code-group

```sh [npm]
npx kizunasearch embed --model "$EMBED_MODEL" --text "music on a flight" --json
```

```sh [pnpm]
pnpm dlx kizunasearch embed --model "$EMBED_MODEL" --text "music on a flight" --json
```

```sh [yarn]
yarn dlx kizunasearch embed --model "$EMBED_MODEL" --text "music on a flight" --json
```

```sh [bun]
bunx kizunasearch embed --model "$EMBED_MODEL" --text "music on a flight" --json
```

:::

Count the numbers in `embedding`. For a `vector(384)` column, you need exactly 384. The CLI accepts vectors of 1 to 2,000 finite numbers, with at least one nonzero value.

## Fill a batch of missing vectors

Export only the fields you need from rows you're allowed to process. For this command, `--catalog` expects an array of row values. Keep that file separate from the schema export you used for setup. Write each primary key as a string.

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
pnpm dlx kizunasearch backfill --model "$EMBED_MODEL" --config products.json \
  --field name --catalog rows.json --out embeddings.sql
```

```sh [yarn]
yarn dlx kizunasearch backfill --model "$EMBED_MODEL" --config products.json \
  --field name --catalog rows.json --out embeddings.sql
```

```sh [bun]
bunx kizunasearch backfill --model "$EMBED_MODEL" --config products.json \
  --field name --catalog rows.json --out embeddings.sql
```

:::

Review `embeddings.sql` before running it. Each update checks that the ID and name still match the export and that the vector is still empty. If someone renamed a product in the meantime, export it again. The planned count tells you how many updates the CLI prepared. Check the database to see how many took effect.

## Keep search usable while vectors change

Keyword search still works while embeddings are missing. If Postgres should clear old vectors when a name changes, [set up the refresh queue](/search/refresh) before filling the column. If your app manages the vectors, clear or replace the old vector when you write the new text.

Record the source field and model revision. When you change models, populate a separate column and check the new search results before switching over.

For a project-owned processing pipeline, see [Supabase automatic embeddings](https://supabase.com/docs/guides/ai/automatic-embeddings). For an app query, follow [hybrid ranking](/search/hybrid#combine-two-result-lists).

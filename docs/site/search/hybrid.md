---
title: "Vector and hybrid search"
description: "Search by meaning, combine vector and keyword results and see how each match affects the final order."
---

# Vector and hybrid search

A customer searches for “music on a flight”. A product called “Noise-cancelling headphones” shares no words with that query. Semantic search can still find it by comparing the meaning of the texts. Hybrid search also looks for matching words, which helps when a customer types a product name or model number.

[Try the café example](/examples/places) with `late night jazz`. Switch between keyword, semantic and hybrid search to see how the order changes.

## Add a vector column to search

Use a pgvector column with the same number of dimensions as your model. For example, `embedding vector(384)` holds 384 numbers per row. In Studio, choose the column under **Partial words, location, vectors and filters**. In the CLI, pass `--vector embedding`. Keep the product name searchable so the keyword query can still find an exact name.

::: code-group

```sh [npm]
npx kizunasearch setup --table products --key id --search name --vector embedding --out search.sql
```

```sh [pnpm]
pnpm dlx kizunasearch setup --table products --key id --search name --vector embedding --out search.sql
```

```sh [yarn]
yarn dlx kizunasearch setup --table products --key id --search name --vector embedding --out search.sql
```

```sh [bun]
bunx kizunasearch setup --table products --key id --search name --vector embedding --out search.sql
```

:::

## Combine two result lists

Set `embedding` to the array of numbers your model returns for the query. Use the same model and revision you used for the rows. If your provider requires a secret, generate the vector on your server.

<ClientSetup platform="vanilla" />

::: code-group

```js [KizunaSearch SDK]
import { withSearch } from 'kizunasearch'

const hits = await withSearch(supabase)
  .from('products')
  .search('headphones for travel', {
    options: { mode: 'hybrid', embedding: queryVector },
  })
```

```js [Supabase RPC]
const { data: hits, error } = await supabase.rpc('kizunasearch_products', {
  q: 'headphones for travel',
  options: { mode: 'hybrid', embedding: queryVector },
})

if (error) throw error
```

:::

Use `semantic` for cosine similarity alone. Omit the options for a keyword search. In `hybrid` mode, the function considers up to 100 matches from each list after applying row policies and filters. The [`matching` option](/search/matching#choose-how-many-words-must-match) shapes only the keyword list, so the semantic list can still add records that share no typed word. Each of those hits lists every typed word in `missing`.

On a [customized table](/search/matching#customize-a-table) with operators enabled, quoted phrases and exclusions also constrain the vector candidates in hybrid mode. A semantic-only request uses the embedding without parsing words.

KizunaSearch combines the lists using reciprocal rank fusion. Each result gets `1 / (60 + rank)` for each list it appears in. For example, a product ranked first by keyword and third by meaning scores `1 / 61 + 1 / 63`.

A missing or zero query vector produces no semantic matches. If the vector has the wrong number of dimensions, Postgres can return an error.

## Prepare the vectors

[Generate embeddings](/search/embeddings) for your records and queries with the same model. [Keep vectors up to date](/search/refresh) when source rows change. If you want to convert a sentence into editable filters, use the separate [natural language guide](/search/language).

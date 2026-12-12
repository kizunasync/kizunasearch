---
title: "Vector and hybrid search"
description: "Use your own embeddings, combine semantic and lexical candidates and review model suggestions before running them."
---

# Vector and hybrid search

A customer looking for “music on a flight” might want noise-cancelling headphones even if neither word appears in the title. Semantic search compares vectors for related meanings. Hybrid search combines those candidates with the ordinary word matches, so exact product terms still have a path to the top.

[Try the café example](/examples/places) to compare the modes.

## Add a vector column to search

Use an existing pgvector column such as `embedding vector(384)`. Match the dimensions to your model. In Studio, choose the column under **Partial words, location, vectors and filters**. The CLI equivalent is `--vector embedding`. Keep the source text indexed so exact names and product codes still match.

::: code-group

```sh [npm]
npx kizunasearch setup --table products --key id --search name --vector embedding --out search.sql
```

```sh [pnpm]
pnpm exec kizunasearch setup --table products --key id --search name --vector embedding --out search.sql
```

```sh [yarn]
yarn kizunasearch setup --table products --key id --search name --vector embedding --out search.sql
```

```sh [bun]
bunx kizunasearch setup --table products --key id --search name --vector embedding --out search.sql
```

:::

## Combine two result lists

Pass an array of numbers from the same model you used for the rows. Never put a model provider’s secret in a browser bundle.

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

Use `semantic` for cosine ranking alone, `hybrid` for both lists or omit options for a word search. Hybrid search uses reciprocal rank fusion over up to 100 candidates from each list. Each position contributes `1 / (60 + rank)`. Row policies and required filters apply before the lists combine. A missing or zero query vector produces no semantic matches. A dimension mismatch can raise a database error.

## Prepare the vectors

[Generate embeddings](/search/embeddings) for your records and queries with the same model. [Keep vectors up to date](/search/refresh) when source rows change. If you want to convert a sentence into editable filters, use the separate [natural language guide](/search/language).

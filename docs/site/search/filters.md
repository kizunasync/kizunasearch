---
title: "Filters and visibility"
description: "Apply a brand or price filter before ranking, or narrow the suggestions your app already has."
---

# Filters and visibility

A shopper searches for headphones and chooses Audio from the brand menu. If you only need to narrow the suggestions already on screen, include `brand` under **In results** in [Studio](/studio) and filter the hits in your app. To search the entire catalog, [filter before ranking](#filter-the-whole-catalog).

<ClientSetup platform="vanilla" />

::: code-group

```js [KizunaSearch SDK]
import { withSearch } from 'kizunasearch'

const hits = await withSearch(supabase).from('products').search('headphones')

const audio = hits.filter((hit) => hit.fields.brand === 'Audio')
```

```js [Supabase RPC]
const { data: hits, error } = await supabase.rpc('kizunasearch_products', {
  q: 'headphones',
})

if (error) throw error

const audio = hits.filter((hit) => hit.fields.brand === 'Audio')
```

:::

If every search must exclude drafts, configure a [fixed condition](/setup/permissions#keep-drafts-out-of-search) when you install the function. Use the filters below for choices each caller can change.

## Filter the whole catalog

The basic function returns up to 20 hits. Filtering those hits in the app can miss an Audio product ranked 21st. To include it, select `name` and `brand` as searchable columns and enable **Exact filters**. In the CLI, use `--search name,brand --filters`. Pass the brand exactly as you store it. An unknown filter key returns no matches.

::: code-group

```js [KizunaSearch SDK]
import { withSearch } from 'kizunasearch'

const hits = await withSearch(supabase)
  .from('products')
  .search('headphones', {
    field: 'name',
    options: { filters: { brand: 'Audio' } },
  })
```

```js [Supabase RPC]
const { data: hits, error } = await supabase.rpc('kizunasearch_products', {
  q: 'headphones',
  search_field: 'name',
  options: { filters: { brand: 'Audio' } },
})

if (error) throw error
```

:::

To search a single field or compare numbers and timestamps, use the [optional arguments](/reference/types). The [catalog](/examples/playground) combines a name query, a brand filter and a price range in one request.

## Limit a numeric field

For a price slider, add `price` to **Search** and **In results** and enable **Exact filters**. This example uses integer prices and sorts by `price`. Both bounds include their endpoints, so products priced at 40 and 120 qualify. Omit either bound if you only need a minimum or a maximum.

::: code-group

```js [KizunaSearch SDK]
import { withSearch } from 'kizunasearch'

const results = await withSearch(supabase)
  .from('products')
  .page('speaker', {
    field: 'name',
    options: { ranges: { price: { gte: 40, lte: 120 } } },
    page: { sort_by: 'price', limit: 8 },
  })
```

```js [Supabase RPC]
const { data: results, error } = await supabase.rpc('kizunasearch_products_page', {
  q: 'speaker',
  search_field: 'name',
  options: { ranges: { price: { gte: 40, lte: 120 } } },
  page: { sort_by: 'price', limit: 8 },
})

if (error) throw error
```

:::

For an integer price, send JSON numbers as shown above. For an exact Postgres `numeric` price, send decimal strings such as `{ gte: '40.00', lte: '120.00' }` to preserve every digit. A missing price never passes a range test. [Try the price filter](/examples/playground) and watch the totals change.

## Protect private rows

A [fixed condition](/setup/permissions#keep-drafts-out-of-search) such as `published:true` applies before ranking and counting, even for an editor who can read drafts. Clearing the brand or price filter leaves this condition in place.

Use row-level security to enforce who may see a product. Hiding an item in the interface still exposes it in the response. The same visibility rules must apply if you add counts, facets or suggestions. Check a restricted product under a second account before making those controls available.

---
title: "Filters and visibility"
description: "Choose between filtering a short result list and adding a database predicate before ranking."
---

# Filters and visibility

Suppose a person searches for headphones and then selects the Audio brand. If the brand only helps refine the first few suggestions, include `brand` as a returned field in [Studio](/studio) and filter those hits in the app.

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

The generated function returns at most 20 results. The snippet above cannot find an Audio product ranked 21st. To filter before ranking, include the brand in `--search name,brand` and enable `--filters`. Pass the exact stored value. Unknown filter keys produce no matches.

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

For a price slider, index the integer `price` field as well as the product name. The example assumes you enabled **Exact filters** and included `price` in the results so it can also be a sort key. Both bounds include their endpoints. You can omit either boundary. For a PostgreSQL `numeric` price, send decimal strings such as `{ gte: '40.00', lte: '120.00' }` to keep every digit.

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

Use JSON numbers for the bounds. A missing price never passes a range test. [Try the filter](/examples/playground) and check how the totals change with the price.

## Protect private rows

If the search box should exclude drafts even for an editor who can read them, [set a fixed condition](/setup/permissions#keep-drafts-out-of-search) such as `published:true`. The function applies it before ranking and counting results. App users cannot remove it by clearing the filters.

Use row-level security to enforce who may see a product. Hiding an item in the interface still exposes it in the response. The same visibility rules must apply if you add counts, facets or suggestions. Check a restricted product under a second account before making those controls available.

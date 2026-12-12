---
title: "Facets, grouping and pagination"
description: "Count visible matches, show filter choices and fetch the next page of search results."
---

# Facets, grouping and pagination

Every new migration installs a second function with the suffix `_page`. Use it when you want counts or more than 20 results. It reads the same table under the caller’s permissions.

[Try the product catalog](/examples/playground) to see how the price slider, brand list and result count change together. Open **Supabase RPC** below the results to see exactly what the app sent.

<DocImage src="/images/product-page.jpg" alt="The product catalog shows a match for wire hdpones with filters, a page count and its Supabase request." />

## Count matching brands

Select `name` for search and include `name` and `brand` in results. To filter by a brand as well, add `brand` to Search. Pass the display field names in `page.facets`. Counts include visible matches across pages, before grouping. The function accepts up to eight facets and lists up to 50 values per facet. Check `truncated` when the rest of a list matters.

<ClientSetup platform="vanilla" />

::: code-group

```ts [KizunaSearch SDK]
import { withSearch } from 'kizunasearch'

async function products(cursor?: string) {
  return withSearch(supabase)
    .from('products')
    .page('headphones', {
      page: {
        limit: 12,
        facets: ['brand'],
        ...(cursor ? { cursor } : {}),
      },
    })
}

const first = await products()
console.log(first.total, first.facets.brand?.values ?? [])

if (first.next_cursor) {
  const next = await products(first.next_cursor)
  console.log(next.hits)
}
```

```ts [Supabase RPC]
async function products(cursor?: string) {
  const { data, error } = await supabase.rpc('kizunasearch_products_page', {
    q: 'headphones',
    page: {
      limit: 12,
      facets: ['brand'],
      ...(cursor ? { cursor } : {}),
    },
  })

  if (error) throw error
  return data
}

const first = await products()
console.log(first.total, first.facets.brand?.values ?? [])

if (first.next_cursor) {
  const next = await products(first.next_cursor)
  console.log(next.hits)
}
```

:::

## Keep a page sequence consistent

Keep the query, page settings, filters and user session unchanged between calls. Start again without a cursor when a user changes a filter or signs out. The cursor marks the last result or group you saw. If someone inserts a cheaper item ahead of a page sorted by price, you can still continue after the same product. The function checks row access on every request. If the last product disappears, its price changes or you lose access, start a new search. Other records can still move as the catalog changes.

| Page option | Behavior |
| --- | --- |
| `limit` | Returns 20 hits by default. Choose 1 to 100. |
| `group_by` | Keeps the first hit from each group, such as one product per brand. |
| `sort_by` | Orders by a field you included in results. Set `descending` to `true` to reverse it. |
| `facets` | Counts values in fields that your app can display. |
| `cursor` | Use the previous `next_cursor`. A null value in the response means you reached the end. |

For [semantic and hybrid search](/search/hybrid), `count_scope` is `candidates`. It describes the combined candidate pool. For lexical search, `count_scope` is `matches` and `total` counts all eligible hits. The `groups` count reflects the optional grouping step.

## Browse without a query

An empty search normally returns no hits. For a catalog view, send an empty `q` with `options.mode` set to `browse` to the page function. Leave `search_field` unset. This explicitly requests all rows the caller can read, subject to the filters.

::: code-group

```js [KizunaSearch SDK]
import { withSearch } from 'kizunasearch'

const results = await withSearch(supabase)
  .from('products')
  .page('', {
    options: { mode: 'browse' },
    page: { limit: 12, sort_by: 'name' },
  })
```

```js [Supabase RPC]
const { data: results, error } = await supabase.rpc('kizunasearch_products_page', {
  q: '',
  options: { mode: 'browse' },
  page: { limit: 12, sort_by: 'name' },
})

if (error) throw error
```

:::

A count across a large catalog may be expensive. [Try the product example](/examples/playground) to compare paging, facets and [price limits](/search/filters).

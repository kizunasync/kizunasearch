---
title: "Facets, grouping and pagination"
description: "Count visible matches, show filter choices and fetch the next page of search results."
---

# Facets, grouping and pagination

Each search migration creates a second function ending in `_page`. Call it when you need more than 20 hits, a total count or a breakdown by brand. It uses the same table permissions as the main search function.

[Open the product catalog](/examples/playground) and move the price slider. Watch the brand counts and the number of matches change. Under **Request**, choose **Supabase RPC** to see how to ask for that page in your app.

<DocImage src="/images/product-page.jpg" alt="The product catalog shows a match for wire hdpones with filters, a page count and its Supabase request." />

## Count matching brands

Select **Search** for `name` and **In results** for `name` and `brand`. To let shoppers filter by brand too, select **Search** for `brand` and enable [filters](/search/filters).

Pass `brand` in `page.facets` to count matching products by brand across pages, before grouping. You can request up to eight facets. The response lists up to 50 values for each one. If `truncated` is true, more values exist.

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

Use `next_cursor` to continue after the last result or group you received. Keep the query, filters, page settings and session the same. If someone changes a filter or signs out, leave out the cursor and start again.

The cursor marks a place in a changing catalog. If someone adds a cheaper product to a list sorted by price, you can still continue after the same product. If the last product disappears, its price changes or you lose access to it, request the first page again.

| Page option | Behavior |
| --- | --- |
| `limit` | Returns 20 hits by default. Choose 1 to 100. |
| `group_by` | Keeps the first hit from each group, such as one product per brand. |
| `sort_by` | Orders by a field you included in results. Set `descending` to `true` to reverse it. |
| `facets` | Counts values in fields that your app can display. |
| `cursor` | Use the previous `next_cursor`. A null value in the response means you reached the end. |

For a keyword search, `count_scope` is `matches` and `total` counts all visible matches. For [semantic or hybrid search](/search/hybrid), `count_scope` is `candidates`, so the count covers only the rows considered for ranking. Use `groups` to show the count after grouping.

The [`matching` option](/search/matching#choose-how-many-words-must-match) decides which records count. With the default `fill`, the function adds groups of partial matches only while the first page has room, and keeps every record of the groups it added. `total` counts all of them. Pass `matching: 'all'` to count only the records that matched every word, and read each hit’s `missing` list to see which words a partial match lacks. The room on the first page is counted in records before `group_by` keeps one hit per value, so a grouped first page can show fewer hits than `limit` when several of the closest records share a value.

On a [customized table](/search/matching#customize-a-table), `matching: 'drop'` uses fixed thresholds. Switching from five to twenty hits per page keeps the same total for an unchanged query, caller and dataset. Start a fresh cursor sequence whenever you change the settings or page size. In `fill` mode, a larger page can admit another group of partial matches and change the total.

## Browse without a query

By default, an empty query returns no hits. To show a catalog before anyone starts typing, pass an empty `q` and set `options.mode` to `browse` on the page function. Leave `search_field` unset. The same row policies and filters apply.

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

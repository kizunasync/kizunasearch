---
title: "Supabase full-text search vs. KizunaSearch"
description: "Compare Supabase full-text search with indexed and custom KizunaSearch. Try 27 queries on 128 products and see which settings change the results."
---

# Supabase full-text search vs. KizunaSearch

Suppose you want shoppers to find a product by name or description, with name matches ranked first. In [Studio](/studio), select both fields, give the name a higher weight and review the SQL. KizunaSearch generates the indexes and search functions. Your app can keep using its Supabase client.

Try `headpones`. KizunaSearch finds **four products** despite the missing letter. [Supabase full-text search](https://supabase.com/docs/guides/database/full-text-search) in English web search mode finds **none**. For `wireless -headphones`, custom matching understands the exclusion and returns Wireless Speaker and Wireless Earbuds.

Supabase’s `textSearch()` handles word stems, quotes and exclusions in one call. KizunaSearch adds control over which spelling variations count, what to try when a search comes up empty and how to rank the results.

## Compare search results

Choose one of 27 recorded queries. Try `reless` with [Full tolerance](/search/matching#full-tolerance) on and off. The Supabase results use English web search. Both KizunaSearch installations use custom matching. The partial words switch chooses the installation and Full tolerance changes the request. [Compare more KizunaSearch settings](#kizunasearch-settings).

<SearchComparison />

## Compare features

New tables start with **indexed search**. The demo uses [custom matching](/search/matching#customize-a-table) with Full tolerance turned on. Select **Custom matching** and open a feature to compare its defaults with an [`options.tuning` example](/sdk/javascript#matching-examples).

<SearchComparison features-only />

## What the SDK adds

**Studio and the CLI** generate the indexes, functions and access grants you review before installation. The indexed function uses PGroonga for text matching. The custom function compares normalized words in SQL and can scan visible rows. Use the CLI to set custom defaults for the whole table.

**The KizunaSearch SDK** lets your application search by table name. It passes options to the function through your Supabase client. With custom matching installed, you can override any of the 17 settings for one request and give individual text fields their own prefix, Full tolerance and typo rules. If you already call RPCs, you can skip the SDK. The two calls return the same ranked rows for the same arguments and session.

**Supabase alone** gives you full control of the text search configuration, query operators and SQL. You can build custom ranking, highlights with [ts_headline](https://www.postgresql.org/docs/current/textsearch-controls.html), or spelling suggestions with [pg_trgm](https://www.postgresql.org/docs/current/pgtrgm.html). Those features take additional work beyond a basic `textSearch()` call.

## KizunaSearch settings

Both columns below use **KizunaSearch** on the same 128 products. Choose one of 14 recorded examples. Try **Either word** to see how `headphones speaker` can return both categories, or **Two typos** to see why `speekir` finds eight speakers when the cutoff moves from eight letters to seven. These examples are independent of the switches above.

<SearchComparison settings-only />

## Repeat the test

The comparison uses `public.products` with an `id` primary key and a text `name`. We searched only `name`, using the same anonymous role on a disposable database. Both paths could see the 128 published products and neither returned the private prototype.

### 1. Prepare the indexed function

Start with the standard indexed function to check the baseline. To reproduce the interactive comparison above, follow [step 4](#_4-reproduce-full-tolerance) before installing any SQL.

For a project of your own, select the table and field in [Studio](/studio) or generate the migration in your terminal. This command grants function access to signed-in users by default. Keep your row policies in place. Sign in with the same account for both calls.

::: code-group

```sh [npm]
npx kizunasearch plan --table products --key id --search name --return name --fragments --out search.sql
```

```sh [pnpm]
pnpm dlx kizunasearch plan --table products --key id --search name --return name --fragments --out search.sql
```

```sh [yarn]
yarn dlx kizunasearch plan --table products --key id --search name --return name --fragments --out search.sql
```

```sh [bun]
bunx kizunasearch plan --table products --key id --search name --return name --fragments --out search.sql
```

:::

[Review and apply the SQL](/setup/deployment) in a staging project. To test the default behavior on a fresh table, leave out `--fragments`. The optional fragment pass helps with shortened product names. It can scan rows, so measure the cost before you enable it on a busy table.

### 2. Run the calls

Use your existing Supabase client. For the SDK tab, install [kizunasearch](/sdk/javascript) in the app. The other tabs only need Supabase. Each example assumes the same `supabase` instance and search term.

<ClientSetup platform="vanilla" />

::: code-group

```js [KizunaSearch SDK]
import { withSearch } from 'kizunasearch'

const hits = await withSearch(supabase)
  .from('products')
  .search('headpones', { field: 'name' })

console.log(hits.map(hit => hit.fields.name))
```

```js [Supabase full-text search]
const { data, error } = await supabase
  .from('products')
  .select('id, name')
  .textSearch('name', 'headpones', {
    config: 'english',
    type: 'websearch',
  })

if (error) throw error
console.log(data.map(row => row.name))
```

```js [Supabase RPC with KizunaSearch]
const { data, error } = await supabase.rpc('kizunasearch_products', {
  q: 'headpones',
  search_field: 'name',
})

if (error) throw error
console.log(data.map(hit => hit.fields.name))
```

:::

An empty array means no visible row matched. A permission error is a separate result. [Check both roles](/setup/permissions) before you draw conclusions about relevance.

### 3. Try a native prefix

The prefix test above uses web search. PostgreSQL also supports explicit prefix queries. This version found all four headphone products in the same catalog.

```js
const { data, error } = await supabase
  .from('products')
  .select('id, name')
  .textSearch('name', 'headph:*', { config: 'english' })

if (error) throw error
console.log(data.length)
```

### 4. Reproduce Full tolerance

On a fresh copy of the sample, add `--tuning '{"full_tolerance":true}'` to the command in step 1. Keep `--fragments` to reproduce the initial view, or omit it for the other recording. Review and apply the migration. Then count matches with the page function.

```js
import { withSearch } from 'kizunasearch'

const products = withSearch(supabase).from('products')
for (const q of ['s', 'es', 'reless', 'wire hdpones']) {
  const result = await products.page(q, { field: 'name', page: { limit: 1 } })
  console.log(q, result.total, result.hits[0]?.positions.name, result.hits[0]?.missing)
}
```

The first three queries return 64, 10 and 3 matches. These totals count the visible products even though the page holds one hit. With Full tolerance on, `wire hdpones` finds one product with partial words enabled. Without partial words it finds three and lists `hdpones` in `missing`. For a direct comparison on this installation, repeat with `options: { tuning: { full_tolerance: false } }`.

### 5. Compare two settings

Use a separate copy of the catalog. In step 1, replace `--fragments` with `--tuning '{}'`, then review and install that migration on the copy. In Studio, the equivalent setting is **Enable custom matching** under **Matching mode**. The app can send `options.tuning` once you install this function.

Run the following request twice. Set `operators` to `false` first and then to `true`. The second search excludes headphones. You can try the other examples by copying either settings object into `options.tuning` and changing the query.

```js
const { data, error } = await supabase.rpc('kizunasearch_products', {
  q: 'wireless -headphones',
  search_field: 'name',
  options: { tuning: { operators: true } },
})

if (error) throw error
console.log(data.map(hit => hit.fields.name))
```

## What we measured

We used the [public product list](/examples/cmdk), the local KizunaSearch build, Supabase JS 2.120.0 and PostgREST 14.18. Two copies of the catalog have standard matching, one with partial words enabled. Two more use custom matching, with and without partial words. The interactive comparison shows these last two copies. We ran all 27 queries on each with Full tolerance on and off. All four use the same visibility policy.

The tests check product IDs, highlight ranges, uppercase `OR`, a native prefix query and an unpublished row. They also compare the SDK response with the direct RPC. Query latency, index size and relevance on your data will depend on the catalog, language, indexes and workload.

The Supabase recordings follow the [full-text search guide](https://supabase.com/docs/guides/database/full-text-search) and [JavaScript textSearch reference](https://supabase.com/docs/reference/javascript/textsearch). Supabase also supports [PostGIS](https://supabase.com/docs/guides/database/extensions/postgis) and [hybrid search](https://supabase.com/docs/guides/ai/hybrid-search). KizunaSearch can generate the SQL that combines these features. A vector search still needs compatible embeddings.

---
title: "Supabase full-text search vs. KizunaSearch"
description: "Compare Supabase textSearch and KizunaSearch on 128 products. Try misspellings, prefixes and exclusions, inspect the calls and review 24 features."
---

# Supabase full-text search vs. KizunaSearch

Suppose you want shoppers to find a product by name or description, with name matches ranked first. In [Studio](/studio), select both fields, give the name a higher weight and review the SQL. KizunaSearch generates the indexes and search functions. Your app can keep using its Supabase client.

A typo shows what changes for the shopper. For `headpones`, KizunaSearch found **4 products** in our catalog. [Supabase full-text search](https://supabase.com/docs/guides/database/full-text-search) in English web search mode found **none**. For `wireless -headphones`, Supabase understood the exclusion and found two products. KizunaSearch has no exclusion syntax, so it ranked Wireless Headphones first and listed five more products that match one of the words.

If you only need to filter one column, Supabase’s `textSearch()` has less setup. It also handles language-specific word stems, quotes and exclusions.

## Compare features

Choose one of 16 recorded queries. Try `wispeker` and switch partial words off to see when that setting helps. Select a feature in the table for setup details and links to the docs.

<SearchComparison />

## What the SDK adds

**Studio and the CLI** generate SQL. You review the indexes, function and access grants before installing them. PGroonga and Postgres do the matching.

**The KizunaSearch SDK** lets your application search by table name. It passes options to the function through your Supabase client. If you already call RPCs, you can skip the SDK. The two calls return the same ranked rows for the same arguments and session.

**Supabase alone** gives you full control of the text search configuration, query operators and SQL. You can build custom ranking, highlights with [ts_headline](https://www.postgresql.org/docs/current/textsearch-controls.html), or spelling suggestions with [pg_trgm](https://www.postgresql.org/docs/current/pgtrgm.html). Those features take additional work beyond a basic `textSearch()` call.

## Repeat the test

The comparison uses `public.products` with an `id` primary key and a text `name`. We searched only `name`, using the same anonymous role on a disposable database. Both paths could see the 128 published products and neither returned the private prototype.

### 1. Prepare the function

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

## What we measured

The examples use the [public product list](/examples/cmdk), KizunaSearch 0.1.1-alpha.2, Supabase JS 2.120.0 and PostgREST 14.18. We recorded matching product IDs and the highlight ranges that KizunaSearch returned. We ran each query with and without partial words on two copies of the same catalog. Both had the same visibility policy. The checks also cover uppercase `OR`, the native prefix operator and an unpublished row. The test also checks that the SDK and the direct RPC return identical data. Query latency, index size and relevance on your data will depend on the catalog, language, indexes and workload.

The Supabase column follows the [full-text search guide](https://supabase.com/docs/guides/database/full-text-search) and [JavaScript textSearch reference](https://supabase.com/docs/reference/javascript/textsearch). Supabase also supports [PostGIS](https://supabase.com/docs/guides/database/extensions/postgis) and [hybrid search](https://supabase.com/docs/guides/ai/hybrid-search). KizunaSearch can generate the SQL that combines these features. A vector search still needs compatible embeddings.

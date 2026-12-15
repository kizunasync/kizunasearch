---
title: "How KizunaSearch works"
description: "Follow a query from a Supabase app to its Postgres index and back to the search box."
---

# How KizunaSearch works

Studio or the CLI writes a SQL migration for your table. Once you apply it, your app calls a Postgres function through Supabase. You can close Studio and the terminal. Search keeps working because the function and indexes live in your database.

<SearchFlow />

## What the migration adds

If you choose `name` on `public.products`, the migration creates a PGroonga index on that column and three functions.

| Object | When to use it |
| --- | --- |
| `kizunasearch_products` | Return up to 20 ranked hits for a search box or command palette. |
| `kizunasearch_products_page` | Return hits, a continuation cursor and optional groups or facet counts for a results page. |
| `ks_typos_products` | Your app doesn’t call it. The two search functions use it to find [near spellings](/search/matching#typos). |

Studio and the CLI check your settings and show what will change. Your app only needs access to the [Supabase Data API](https://supabase.com/docs/guides/api).

## What happens on each search

1. Your app sends the query to a [Postgres function](/reference/rpc) using the current Supabase session. The optional SDK builds that same request for you.
2. Postgres checks whether the caller can run the function and read the selected columns. The function uses the caller’s permissions, so [row-level security](/setup/permissions) limits which rows can appear in the results.
3. The function matches the configured fields and returns visible results in rank order. Your app decides how to display [highlight ranges](/search/highlights).

When someone edits a product, Postgres updates the text index as part of the write. You don't have to forward the change through a webhook. If you also [use vectors](/search/hybrid), your embedding process needs to refresh the vector when its source text changes.

## What leaves the project

When you paste the SQL Editor result into Studio, you share table and column metadata with your browser. A search returns an ID, a score, the fields you chose under [In results](/setup/schema) and any available highlight positions.

A match can reveal information about a field even if the response omits it. For example, a search for an internal label can tell a caller which products have that label. Leave sensitive columns out of both selections.

## When to use another approach

If exact equality is enough, a normal Supabase query may already do the job. If you need to scale search independently or combine several databases in a single index, consider a dedicated search service. KizunaSearch fits when you want [typo tolerance](/search/matching) and [filters](/search/filters) over a table you already protect in Postgres.

[Set up the first table](/guide) or [compare the two client options](/clients/overview).

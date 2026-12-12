---
title: "How KizunaSearch works"
description: "Follow a query from a Supabase app to its Postgres index and back to the search box."
---

# How KizunaSearch works

KizunaSearch has two jobs. During setup it writes the SQL that adds search to your table. When someone searches, the installed Postgres function does the work inside Supabase. You can close Studio and the CLI after setup.

<SearchFlow />

## What the migration adds

For `public.products` with a searchable `name`, you get a PGroonga index on the name and two ways to query the table.

| Object | When to use it |
| --- | --- |
| `kizunasearch_products` | Return up to 20 ranked hits for a search box or command palette. |
| `kizunasearch_products_page` | Return hits, a continuation cursor and optional groups or facet counts for a results page. |

Studio and the CLI share a Rust configuration core compiled to WebAssembly. It checks your choices and compares them with the previous configuration. Your mobile app or website doesn't need that core. It only needs access to the [Supabase Data API](https://supabase.com/docs/guides/api).

## What happens on each search

1. Your app sends the query to a [Postgres function](/reference/rpc) using the current Supabase session. The optional SDK builds that same request for you.
2. Postgres checks that the caller can run the function and read the selected columns. The function runs as the caller. [Row level security](/setup/permissions) determines which rows can contribute to results for an ordinary app role.
3. The function matches the configured fields and returns visible results in rank order. Your app decides how to display [highlight ranges](/search/highlights).

When someone edits a product, Postgres updates the text index as part of the write. You don't have to forward the change through a webhook. If you also [use vectors](/search/hybrid), your embedding process needs to refresh the vector when its source text changes.

## What leaves the project

The SQL Editor connection gives Studio table and column metadata. A search request returns the fields you select, plus an ID, a score and match positions where available. Use **In results** to leave internal values out of the response. Someone can still infer a private value if you let them search it. [Choose fields](/setup/schema) with the same care you use for an API.

## When to use another approach

If exact equality is enough, a normal Supabase query may already do the job. If you need to scale search independently or combine several databases in a single index, consider a dedicated search service. KizunaSearch fits when you want [typo tolerance](/search/matching) and [filters](/search/filters) over a table you already protect in Postgres.

[Set up the first table](/guide) or [compare the two client options](/clients/overview).

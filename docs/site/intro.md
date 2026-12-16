---
title: "What is KizunaSearch?"
description: "Add typo-tolerant search to a Supabase table, keep your existing permissions and call it from your app or coding agent."
---

# What is KizunaSearch?

Supercharge your existing Supabase project with fast full-text search, fuzzy matching and geosearch powered by PGroonga and PostGIS.

Try `headpones` in the [product catalog](/examples/playground?q=headpones). Wireless <mark>Headp</mark>h<mark>ones</mark> comes up even though you left out an h. The highlights show which letters matched. Try `reless` to see [Full tolerance](/search/matching#full-tolerance) find the end of Wireless. On the [café map](/examples/places), set the radius to 500 metres to see which places are nearby.

[Choose the columns in Studio](/guide) or give the prompt below to your coding agent. KizunaSearch writes a SQL migration that adds [PGroonga](https://pgroonga.github.io/) indexes and a search function to your [Supabase](https://supabase.com/) project. [PostGIS](/search/geo) is optional. Enable it if you want to filter or sort by distance. Once you apply the migration, [Postgres updates the indexes](/getting-started/how-it-works) whenever you edit a row.

<AgentPrompt />

<SearchFlow />

If you already use `textSearch()`, [compare the results](/compare) for the same 27 queries. You can see which searches work with Supabase alone, where partial words change the list, and how a tuning object changes a result.

## Choose how to set it up

Choose one way to create the SQL file. You can review it before anything changes in your database.

| How you work | Where to start |
| --- | --- |
| I want to see my tables and click the columns. | [Open Studio](/studio) and follow the [illustrated guide](/getting-started/existing-project). |
| I already manage migrations in my app. | [Open the terminal setup](/setup/cli) and save the SQL in your project. |
| My coding agent can read the app and schema. | Copy the prompt above. [Review what the agent can do](/agents/start). |

## Why keep search in Postgres?

In a [Supabase-to-Typesense setup](https://typesense.org/docs/guide/supabase-full-text-search.html), you copy existing rows to a separate index and forward subsequent changes. That gives search its own infrastructure. KizunaSearch keeps the index in Postgres, so you can use your existing read policies and skip the sync process. Your database handles the extra work of indexing and running queries.

Studio and the CLI generate the indexes, functions and grants from your field choices. You can commit the SQL alongside your other migrations.

## What do I install in my app?

Your existing Supabase client can call the search function through `rpc`. For a table called `products`, the function is `kizunasearch_products`.

The optional KizunaSearch SDK lets you write the table name instead. Both calls use the same Supabase session. Switch tabs to compare the code.

<PlatformExamples platform="vanilla" />

Both calls return the same ranked rows. Each result includes the fields you chose and, where available, the positions of matching text. [Choose your platform](/clients/overview) to check SDK availability and see the full example.

## What can I build?

- Give people a [command palette](/examples/cmdk) with keyboard navigation and [highlighted matches](/search/highlights).
- Let shoppers [filter and page through results](/search/pages) or explore a [nearby café](/examples/places).
- Look up [IDs, numbers, dates and JSON values](/reference/types) alongside names and descriptions.
- Combine text with [vector search](/search/hybrid) when a description and a query use different words.

[Add search to one of your tables](/guide) and try a word from a row your test account can read. If you’re still deciding, the [FAQ](/faq) covers setup, costs and access to your data.

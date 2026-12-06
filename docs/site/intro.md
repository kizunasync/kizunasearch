---
title: "What is KizunaSearch?"
description: "Add typo-tolerant search to a Supabase table, keep your existing permissions and call it from your app or coding agent."
---

# What is KizunaSearch?

KizunaSearch turns a [Supabase](https://supabase.com/) table into a search API. Type `headpones` in [the search box](/examples/playground?q=headpones) and Wireless <mark>Headp</mark>h<mark>ones</mark> still comes up. You can give your own users the same experience without copying their data to another service.

[Choose your columns in Studio](/guide) or give the prompt below to your coding agent. KizunaSearch generates the [PGroonga](https://pgroonga.github.io/) indexes and the function your app calls. Once you approve and run the SQL, Postgres keeps search up to date as you edit rows.

<AgentPrompt />

<SearchFlow />

## Choose how to set it up

You only need one of these paths. Each produces a migration, a SQL file that changes your database.

| How you work | Where to start |
| --- | --- |
| I want to see my tables and click the columns. | [Open Studio](/studio) and follow the [illustrated guide](/getting-started/existing-project). |
| I already manage migrations in my app. | [Open the terminal setup](/setup/cli) and save the SQL in your project. |
| My coding agent can read the app and schema. | Copy the prompt above. [Review what the agent can do](/agents/start). |

## Why keep search in Postgres?

An external index can be a good fit when you want search to run on separate infrastructure. In a [typical Supabase-to-Typesense setup](https://typesense.org/docs/guide/supabase-full-text-search.html), you copy existing rows and forward later changes. With KizunaSearch, Postgres updates its own index when you change a row. Your team has one place to manage read access and pays for the work on the database.

You could write the indexes, functions and grants by hand. Studio and the CLI generate them from your field choices. You keep the SQL, so your team can review it and deploy it with the rest of the schema.

## What do I install in my app?

You already have the client you need if your app uses Supabase. Its `rpc` method calls a Postgres function by name. For a table called `products`, that function is `kizunasearch_products`.

The optional **KizunaSearch SDK** makes the same request by table name. It uses the Supabase client that signs people in. Switch tabs to compare the calls.

<PlatformExamples platform="vanilla" />

In both cases you get ranked rows with the selected fields and the positions of matching text. [Choose your platform](/clients/overview) for installation instructions and a complete example.

## What can I build?

- Give people a [command palette](/examples/cmdk) with keyboard navigation and [highlighted matches](/search/highlights).
- Let shoppers [filter and page through results](/search/pages) or explore a [nearby café](/examples/places).
- Look up [IDs, numbers, dates and JSON values](/reference/types) alongside names and descriptions.
- Combine text with [vector search](/search/hybrid) when a description and a query use different words.

Start with [one table and a word you know](/guide). You can add the other features after you see the first result.

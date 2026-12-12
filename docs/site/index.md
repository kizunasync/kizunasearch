---
title: "Search built for Supabase"
description: "Configure full-text search on your Supabase tables. Try the playground, choose columns in Studio or generate SQL with the KizunaSearch CLI."
home: true
---

## What should your users be able to find?

Start with a search that fails in your app today. Try the same words here, then pick the fields and settings you need in Studio.

| What someone types | What the app should do | How to set it up |
| --- | --- | --- |
| “wire hdpones” | Find Wireless Headphones and highlight the letters the shopper typed. | Turn on [partial words](/search/matching) for short labels. |
| “guitar” with a $100 budget | Hide more expensive products before choosing the first five results. | Add a [price range](/search/filters) and [page the results](/search/pages). |
| “coffee shop” | Find those words next to each other in a place name. | Choose a [maximum word gap](/search/proximity) for the title. |
| “late night jazz” | Suggest a place that stays open late within a kilometre of the visitor. | Try the [café map](/examples/places), then combine [vectors](/search/hybrid) and [distance](/search/geo). |

## Questions about setup

### Where does my data go?

Your rows stay in your Supabase project. PGroonga indexes the columns you choose in Postgres. [Studio](/studio) reads schema metadata and prepares SQL in the browser. You decide when to apply it.

### Do I need another search server?

No. Your application calls a Postgres function through the Supabase Data API. Index builds and queries use your database's resources. [Review the migration](/setup/deployment) before indexing a busy table.

### Can I try the interface before connecting?

Choose **Explore a sample project** in Studio. To try the search box above, type `wispeker`. You’ll see <mark>Wi</mark>reless <mark>Spe</mark>a<mark>ker</mark>. The [playground](/reference/playground) uses 128 products in a sample catalog to demonstrate interactions. Your project uses PGroonga and its own [matching rules](/search/matching).

### How do I add this to an app that already uses Supabase?

Keep the client that signs your users in. In a JavaScript app, install `kizunasearch`, pass the client to `withSearch` and choose your table. If you already call database functions through Supabase, you can also call the generated function directly. The [11 platform examples](/examples/platforms) show both approaches side by side.

### What keeps one customer’s results out of another customer’s search?

The function runs with the caller’s permissions. Postgres checks whether that role can read the table and applies the row policies you’ve set up. Before you ship, [try the same query with two accounts](/recipes/testing) that have different access. Check the counts and suggestions as well as the first page.

### Can an agent configure search?

Copy the setup prompt and paste it into your coding agent. The [agent guide](/agents/start) walks through the schema, the SQL review and a test with your app’s permissions.

<AgentPrompt />

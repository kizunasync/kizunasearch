---
title: "KizunaSearch FAQ"
description: "Find out what KizunaSearch installs, which setup to choose, what your app sends to Supabase and how to check results and permissions."
---

# KizunaSearch FAQ

If you're adding search for the first time, [set up one table](/guide) and try a word from a row you can read. The answers below cover the choices you'll make along the way.

## Setup and costs

### Do I need another search server?

No. KizunaSearch creates indexes and search functions in your Supabase database. When you change a product name, Postgres updates the text index as part of the same write. You can close Studio and your terminal once you've applied the migration. [See how a query runs](/getting-started/how-it-works).

### What does it cost to run?

Keyword searches use your existing Postgres compute and storage. Each index takes disk space and adds work when you change a row. Check the effect on a staging copy before [indexing a busy table](/setup/deployment). If you add semantic search, include the cost of generating and refreshing embeddings.

### Can I try the interface before connecting?

Open [Studio](/studio) and choose **Explore a sample project** to see how to pick columns and review SQL. To try the search itself, open the [product catalog](/examples/playground) and type `wispeker`. The sample uses 128 products. Test your own names and languages once you install the function.

### When should I use Supabase full-text search alone?

Start with `textSearch()` if you want to filter a single column or let people use quoted phrases and exclusions. KizunaSearch helps when you need to search several fields, adjust their weights or return highlights with ranked results. [Compare both approaches](/compare) on the same product names.

### Can I use a self-hosted Supabase project?

Yes, if your database meets the [version and extension requirements](/reference/compatibility). Use the [SQL Editor import](/getting-started/existing-project#use-sql-editor) to share the schema with Studio, or connect the CLI through a [PostgreSQL service](/setup/connections). Your app still needs access to the Supabase Data API.

### What changes when I click Review SQL?

Studio shows the migration. You can read it, save the settings and download the SQL before you change your database. The indexes and functions appear when you run that migration in Supabase or [apply the reviewed change through a connection](/setup/connected-changes).

## Your app

### How do I add this to an app that already uses Supabase?

Keep the Supabase client that signs people in. After you [set up a table](/guide), call the search function through Supabase RPC or pass the same client to the KizunaSearch SDK and search by table name. Both use the current session. [Compare the two calls](/clients/overview) in your language.

### Do I have to install the CLI on my server?

No. You can generate the migration entirely in Studio. If you prefer to work from a terminal, run `npx kizunasearch` and follow the prompts. Your app calls Postgres directly through Supabase after setup. See the [terminal guide](/setup/cli) for the commands you can save in a script.

### Which platforms can I use?

Any Supabase client that can call a Postgres function can use the generated RPC. The [platform examples](/examples/platforms) cover React, Vue, JavaScript, TypeScript, Svelte, Expo, Swift, Kotlin, Flutter, Python and C#. Check [SDK availability](/clients/overview#get-the-adapter) before choosing an adapter.

### Can I use my own search box or a command palette?

Yes. The function returns data, so you control the input, layout and keyboard shortcuts. The [React command palette](/examples/cmdk) keeps the database's result order and marks the matching letters. For an input that updates on each keystroke, [handle slow responses](/recipes/typeahead) so an earlier query can't replace a newer result.

### Does search work offline?

Your app needs a connection to Supabase to run a search. [KizunaSync](https://kizunasync.com/) can keep selected data on a device for offline use. The PGroonga search function still runs on your server.

## Data and access

### Where does my data go?

Your searchable rows and indexes stay in your Supabase project. Studio reads the schema you supply to generate SQL. Your app sends queries to Supabase and receives the matching fields. If you use an external embedding model, review which text you send to that provider. [Read about data handling](/privacy).

### What keeps one customer’s results out of another customer’s search?

The search function runs with the caller's permissions. Postgres checks table access and applies your row-level security policies. [Run the same search with two accounts](/recipes/testing) that can see different products. Check counts and suggestions as well as the first page of results.

### Why does Studio ask who can call the function if my table has RLS?

Postgres checks two permissions. A role needs `EXECUTE` to call the function and `SELECT` to read the table. Row-level security then limits the rows that role can read. The default migration lets signed-in users call the function. For a public catalog, [check anonymous access](/setup/permissions) separately.

### What's the difference between Search and In results?

A **Search** column can make a row match. **In results** controls what your app receives. To find products by name and display a price, search `name` and return both `name` and `price`. Someone can infer a hidden value by searching for it, so [leave private fields out of both selections](/setup/schema).

### Why is my table missing in Studio?

The Data API only lists tables visible to the key you entered. Try importing the [schema from SQL Editor](/getting-started/existing-project) before changing any grants. Check that the table is in `public` and has a single-column primary key. Never paste a secret or service role key into Studio.

### Why does a search work in SQL Editor but return nothing in my app?

The SQL Editor may use a more privileged role. Check the session in the app, then read a known row with the same client. If the user can read the row, check which columns the function searches. A permission error and an empty list need [different fixes](/reference/troubleshooting).

## Matching and ranking

### Why does a typo match without a highlight?

PGroonga can recognize a similar spelling even when none of the typed words occurs literally. For example, `headpones` found four items in the [comparison](/compare) with no literal highlight. Enabling [partial words](/search/matching#match-partial-words) on the product name added ranges for `Headp` and `ones`. The extra work can slow searches on long fields.

### Can I search numbers, IDs or dates?

Yes. A UUID needs a complete ID and a decimal can match an exact value. KizunaSearch uses a Postgres B-tree index for `numeric` and `decimal` so it can compare them without rounding to a floating-point value. [Check how each type matches](/reference/types) before choosing columns.

### How do I make title matches appear first?

Choose at least two search fields and open **Field weights** in Studio. Select **Show Weight column**. In the table, try 5 for `title` and 1 for `description`. [Check the result order](/search/ranking) with one row that matches only the title and another that matches only the description.

### Can I show counts by brand before someone opens the next page?

Yes. Include `brand` in the result fields and request it as a facet in the [page call](/search/pages). The counts cover visible matches across pages. Check the `truncated` flag before you assume the response lists every brand.

### Can I search nearby places and words close together?

They use two different settings. [Geosearch](/search/geo) needs a PostGIS location and uses a radius in meters. [Word proximity](/search/proximity) takes two ordered words and limits how many other words can appear between them. A gap of zero requires adjacent words.

### Do I need an AI model?

Keyword search, spelling tolerance and highlights run in Postgres. To match by meaning, [generate embeddings](/search/embeddings) for the rows and the query with the same model. [Hybrid search](/search/hybrid) combines the keyword and vector rankings. If the source text changes, [refresh its embedding](/search/refresh).

## Maintenance and agents

### Can an agent configure search?

Yes. Give your coding agent the [setup prompt](/agents/start) and a table name. Ask it to show which fields users can search, which values come back and which roles can call the function. Review the migration before you authorize a change, then have the agent test a visible row and a private one.

### Where can my agent find commands and examples?

The [documentation index](/agents/documentation) links to the Markdown pages and the machine-readable catalog. The [MCP guide](/agents/mcp) lists tools for inspecting a project and preparing a migration. For CI, use the [CLI's JSON output](/agents/terminal) so a script can check the plan.

### How do I change or remove search later?

Import the schema again in Studio or use the saved configuration in the CLI. [Review the changes](/setup/lifecycle) before applying them. Update your app before removing a function it still calls. Keep the last working configuration and SQL so you can [recover the previous setup](/setup/deployment).

### How do I contribute a fix?

Follow the [development guide](/contributing/development) for the repository layout and tests. Include a small example with a fictional table, the query you tried and the result you expected. Keep credentials and customer records out of the report.

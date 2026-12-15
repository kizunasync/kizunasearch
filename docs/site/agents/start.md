---
title: "Prepare search with an agent"
description: "Give an agent a schema export and get a migration, a client call and a verification plan for your project."
---

# Prepare search with an agent

Give your agent the table name and tell it what people should be able to find. For example, shoppers might search by product name and see each item’s brand. Specify who can search, and describe one example they should see and one they shouldn’t. If the app already has a search box, the agent first lists every query the app sends, as described in [Replace a search the app already runs](#replace-a-search-the-app-already-runs). Use fictional examples and keep credentials out of the prompt.

<AgentPrompt />

[Choose a prompt for your project](/agents/prompts). If the agent works in a terminal, [install the CLI](/reference/cli#install-the-cli) and follow the steps below. If your editor supports MCP, you can [connect the MCP server](/agents/mcp) instead.

## Replace a search the app already runs

When the app already searches with another engine or with its own queries, the agent takes the field list from the app’s source code before it chooses a table. The request you give the agent usually describes one screen, while the code can send more fields, query more collections and give each role a different scope.

1. Search every package and file type for calls to the search client and for the constants passed to it as query fields. Include server code, stores, pickers and command palettes, and the calls and fields that a permission, a role or a feature flag adds. For each call, record the file, the collection or index, the text fields, the filters and the fields the screen displays.
2. Record each call’s query options as well: sort order, facets, grouping, page size, pagination, highlighted fields, typo or prefix settings, location filters and whether an empty query lists rows. Then read the code that fills the old index, such as a sync job, a trigger or a webhook, and note the table and column behind each field.
3. Use a README, a usage document or a code comment to find places to look, never as the list itself. When one of them disagrees with the source code, the source code wins, even if it says the app doesn’t query a collection. Name each disagreement in the report. Keep searching until the source has no call you haven’t recorded, however many calls you expected.
4. Give each recorded field a column in the plan for the table that serves that caller, or a written exclusion that names the file, the field and the reason. A field that isn’t a column of that table is a missing column, including a field joined from another table or computed while indexing, because the search function can’t join. Exact [filters](/search/filters) only work on **Search** columns, so each filter the app sends needs one.
5. Map each query option to a KizunaSearch setting or write an exclusion. The search function returns up to 20 rows ordered by relevance. The [page function](/search/pages) adds a limit of up to 100, a cursor, sorting, grouping, up to eight facets and browsing with an empty query. It pages with a cursor and has no offset or page number. Sorting, grouping and facets accept only fields in **In results**.
6. Create one plan for each table. A second collection gets its own plan, and another table with similar fields doesn’t replace it.
7. Internal notes and personal data usually stay out of **Search** and **In results**, because a match reveals that the row contains the phrase. If the current search already sends such a field, write the exclusion with the caller and the reason, and let the owner decide.
8. Read the code that issues search keys or checks access, and list the collections and any per-user filter for each role. Every signed-in user calls the function as `authenticated`, so the table’s [row policies](/setup/permissions) decide which rows each role finds. A filter the app sends only narrows the results, so it can’t replace a row policy. Compare those policies with each role’s current scope.
9. Count the columns in **Search** and **In results** together, including the fields that sorting, grouping and facets need. A plan accepts up to 16 distinct columns.

The list is complete when every field and query option in it is selected or excluded in writing. Stop and report the problem instead of preparing SQL when a field is missing from the table, a plan would need more than 16 columns, a query option has no equivalent, or a role would find rows it can’t find today or lose rows it finds today. Don’t trim a list to fit the limit, and don’t leave out a collection because nobody mentioned it.

Ask the owner before you leave any collection on the old engine. If this change moves only some collections, report each collection and call site that stays on the old engine, with its fields and the problems that block it. After the owner applies the change, switch every call site in the list to the new function, or name each one you leave on the old engine. Keep the old engine, its keys and its sync job running while any call site still uses it and until each switched call site passes the [checks for each role](/agents/verification#check-the-installed-function).

## Inspect the schema

Ask the agent to run `npx kizunasearch schema`. Paste the SQL it prints into your project’s SQL Editor and run it. Save the value of the `tables` column as `tables.json`. The agent can inspect this file without connecting to your database. If you add `--json` to the command, copy just the `sql` value from the response.

::: code-group

```sh [npm]
npx kizunasearch inspect --catalog tables.json --agent=yes
```

```sh [pnpm]
pnpm exec kizunasearch inspect --catalog tables.json --agent=yes
```

```sh [yarn]
yarn kizunasearch inspect --catalog tables.json --agent=yes
```

```sh [bun]
bunx kizunasearch inspect --catalog tables.json --agent=yes
```

:::

## Prepare the plan

::: code-group

```sh [npm]
npx kizunasearch plan --catalog tables.json --table products --search name --return name,brand --agent=yes
```

```sh [pnpm]
pnpm exec kizunasearch plan --catalog tables.json --table products --search name --return name,brand --agent=yes
```

```sh [yarn]
yarn kizunasearch plan --catalog tables.json --table products --search name --return name,brand --agent=yes
```

```sh [bun]
bunx kizunasearch plan --catalog tables.json --table products --search name --return name,brand --agent=yes
```

:::

Read `config`, `diff`, `rpc`, `sql`, `sha256` and `snippet` from the JSON response. If the table already has search, inspect it with `info` and use `edit`. The `--search` and `--return` lists replace the installed ones, so pass every field you keep, then check that `diff.unindexed` and `diff.removed` name only the fields the owner asked to remove. Stop when you find missing columns, unsupported types, disabled RLS, an audience the owner did not request, a field from the app’s current search that the plan neither selects nor excludes in writing, or an installed field that an edit drops without the owner’s request.

## Report the proposed change

Show the owner which project and table will change. List the fields people can search, the fields they’ll see and the roles that can call the function. If the app already had search, include the list of its queries, how each query option maps to the new function, each written exclusion and the call sites that will stay on the old engine. Explain when the index build could block writes and [how you’ll test the change](/agents/verification). Save the SQL and wait for approval before applying it.

For a connected project, the owner can [authorize one plan](/agents/approved-change) over MCP or HTTP. The agent can then check its status, apply that change and verify the result. The host decides which plan the agent may use.

For an agent that supports skills, install the [KizunaSearch skill](https://search.kizunasync.com/.well-known/skills/kizunasearch/SKILL.md) with `npx skills add https://search.kizunasync.com --skill kizunasearch`. It includes separate references for setup, search, location and troubleshooting. Once you’ve installed the CLI, `npx kizunasearch skill display references/search.md` prints the search reference offline.

See [MCP and the offline manual](/agents/mcp) for restricted tools and [the CLI reference](/reference/cli) for installation and commands.

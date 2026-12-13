---
title: "Prepare search with an agent"
description: "Give an agent a schema export and get a migration, a client call and a verification plan for your project."
---

# Prepare search with an agent

Give your agent the table name and tell it what people should be able to find. For example, shoppers might search by product name and see each item’s brand. Specify who can search, and describe one example they should see and one they shouldn’t. Use fictional examples and keep credentials out of the prompt.

<AgentPrompt />

[Choose a prompt for your project](/agents/prompts). If the agent works in a terminal, [install the CLI](/reference/cli#install-the-cli) and follow the steps below. If your editor supports MCP, you can [connect the MCP server](/agents/mcp) instead.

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

Read `config`, `diff`, `rpc`, `sql`, `sha256` and `snippet` from the JSON response. If the table already has search, inspect it with `info` and use `edit`. Stop when you find missing columns, unsupported types, disabled RLS or an audience the owner did not request.

## Report the proposed change

Show the owner which project and table will change. List the fields people can search, the fields they’ll see and the roles that can call the function. Explain when the index build could block writes and [how you’ll test the change](/agents/verification). Save the SQL and wait for approval before applying it.

For a connected project, the owner can [authorize one plan](/agents/approved-change) over MCP or HTTP. The agent can then check its status, apply that change and verify the result. The host decides which plan the agent may use.

For an agent that supports skills, install the [KizunaSearch skill](https://search.kizunasync.com/.well-known/skills/kizunasearch/SKILL.md) with `npx skills add https://search.kizunasync.com --skill kizunasearch`. It includes separate references for setup, search, location and troubleshooting. Once you’ve installed the CLI, `npx kizunasearch skill display references/search.md` prints the search reference offline.

See [MCP and the offline manual](/agents/mcp) for restricted tools and [the CLI reference](/reference/cli) for installation and commands.

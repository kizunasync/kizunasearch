---
title: "Prepare search with an agent"
description: "Give an agent a schema export and get a migration, a client call and a verification plan for your project."
---

# Prepare search with an agent

Tell the agent which table to search, which fields should match and which values may appear in results. Name the app roles and a visible and restricted example. Keep personal access tokens, customer data and database passwords out of the prompt.

<AgentPrompt />

[Choose a prompt for an existing project](/agents/prompts) or [start an MCP server](/agents/mcp) if your editor supports tools. Install the [CLI](/reference/cli#install-the-cli) before asking the agent to use this preview.

## Inspect the schema

Ask the agent to print `kizunasearch schema --json`. Run that read-only query in your project’s SQL Editor. Save the result as `tables.json`. The agent can now discover the table, key and types without a connection.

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

Show the owner the project, table, searched fields, displayed values and roles. Describe the expected index build and [verification checks](/agents/verification). Save the SQL for review. An agent that can propose a migration does not automatically have permission to apply it.

For a connected project, the owner can [authorize one plan](/agents/approved-change) over MCP or HTTP. The agent can then check its status, apply that change and verify the result. The host decides which plan the agent may use.

Install the [KizunaSearch skill](https://search.kizunasync.com/.well-known/skills/kizunasearch/SKILL.md) using `npx skills add https://search.kizunasync.com --skill kizunasearch`. Once installed, the skill can open the setup, search, location and diagnostics references separately. In 0.1.1-alpha.1, `npx kizunasearch skill display references/search.md` prints the search reference without calling the website.

See [MCP and the offline manual](/agents/mcp) for restricted tools and [the CLI reference](/reference/cli) for installation and commands.

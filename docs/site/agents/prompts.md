---
title: "Prompts for your coding agent"
description: "Copy a prompt to prepare a migration, review its permissions or add search to an existing screen."
---

# Prompts for your coding agent

Choose a prompt based on whether you already have a migration or a search function. Your agent needs access to the app code and the [CLI](/reference/cli#install-the-cli). Share a schema export that contains only the tables it needs. Keep credentials and customer records out of the conversation.

## Add search to a table

Use this when the app has a Supabase table and no search function. Add the name of the screen, who uses it and a search term you expect to work. The agent can infer field names from code and validate them against a [schema export](/getting-started/existing-project). If the app already searches with another engine, the agent lists every query the app sends before it chooses a table, so the plan keeps or explicitly excludes each field that only one screen or role uses. See [Replace a search the app already runs](/agents/start#replace-a-search-the-app-already-runs).

<AgentPrompt />

For a shop, you could add “Use the products page. Shoppers can search by name and see each brand. They should only find published products. Never include the internal cost in a result.” Ask the agent to show the migration alongside the app changes.

## Review a proposed migration

Before you run SQL, ask the agent to compare the migration with a fresh schema export.

<AgentPrompt kind="review" />

Confirm which user will run the migration, which app roles can search and how you will verify a restricted result. Review [row policies and grants](/setup/permissions) separately.

## Connect an existing function

If the search function already exists, give the agent the platform and screen name. Say whether you prefer the [SDK or a direct call](/clients/overview).

<AgentPrompt kind="app" />

Ask the agent to show a successful search, a query with no matches and an error state. If a tool has no access to your project, it can still prepare the code. Record which checks remain [unverified](/agents/verification).

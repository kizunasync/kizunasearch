---
title: "Prompts for your coding agent"
description: "Copy a prompt to prepare a migration, review its permissions or add search to an existing screen."
---

# Prompts for your coding agent

Choose the prompt that matches what your project already has. Each works with an agent that can read your application and run the [installed CLI](/reference/cli#install-the-cli). Give it a project name and an approved schema export. Keep credentials and real customer data out of the conversation.

## Add search to a table

Use this when the app has a Supabase table and no search function. Add the name of the screen, who uses it and a search term you expect to work. The agent can infer field names from code and validate them against a [schema export](/getting-started/existing-project).

<AgentPrompt />

For example, you could add “Use the products page. Shoppers can search names, see brands and open only published products. An internal cost must never appear in results.” Ask for the migration and the changed app files together.

## Review a proposed migration

Use this before running SQL. Give the agent the migration file and a fresh catalog so it can compare the intended columns with the current schema.

<AgentPrompt kind="review" />

Confirm which user will run the migration, which app roles can search and how you will verify a restricted result. Review [row policies and grants](/setup/permissions) separately.

## Connect an existing function

Use this when your database already has the generated function. Give the agent the platform and screen name. Say whether you prefer the [SDK or a direct call](/clients/overview).

<AgentPrompt kind="app" />

Ask the agent to show a successful search, a query with no matches and an error state. If a tool has no access to your project, it can still prepare the code. Record which checks remain [unverified](/agents/verification).

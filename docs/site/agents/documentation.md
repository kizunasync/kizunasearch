---
title: "Markdown and indexes"
description: "Retrieve an individual guide, discover section links and pin the documentation used for an agent run."
---

# Markdown and indexes

Start at [llms.txt](/llms.txt) when you know the task but need the right page. Every guide has a **Markdown** link. The raw page works without JavaScript and uses absolute links so it stays useful when copied into a different tool.

## Choose a format

| Resource | Use it for |
| --- | --- |
| [Task index](/llms.txt) | Discover the guides grouped by the same topics as the sidebar. |
| [Page and section index](/docs/index.json) | Look up a page by ID, find its heading links and check its content hash. |
| [Complete Markdown](/llms-full.txt) | Read the current alpha in one document. |
| [Agent instructions](/agents/start.md) | Start a test run with a small context window. |
| [Catalog source](/downloads/kizunasearch-catalog.zip) | Inspect the sample products, policies, migration and application calls. |
| [Places source](/downloads/kizunasearch-places.zip) | Inspect the sample locations, vector inputs and map queries. |
| [Client examples](/downloads/kizunasearch-platforms.zip) | Compare the KizunaSearch SDK and direct Supabase calls in 11 languages and frameworks. |

## Fetch only the relevant page

```sh
base=https://search.kizunasync.com
curl -fsS "$base/docs/index.json" | jq '.pages[] | select(.id == "search/highlights")'
curl -fsS "$base/search/highlights.md"
```

The JSON entry includes the HTML URL, Markdown source, section URLs and a SHA-256 digest of the raw Markdown. Save the digest with your test report if a later run needs to identify the exact copy you read. The guide URLs always serve the current deployment.

## Distinguish plans from instructions

Check the release version and [database requirements](/reference/compatibility) before selecting a procedure. Check `npx kizunasearch --help` for the commands in your release. Follow the [agent setup guide](/agents/start) to prepare SQL, verify access and report what remains unapplied.

Read the [agent guide](/agents/start) and inspect the [skill instructions](https://search.kizunasync.com/.well-known/skills/kizunasearch/SKILL.md). Run the following command at the root of your application and choose the coding agents that should use the skill.

```sh
npx skills add https://search.kizunasync.com --skill kizunasearch
```

The skill provides instructions. Your application still uses the KizunaSearch CLI or Studio to prepare a migration.

---
title: "Markdown and indexes"
description: "Retrieve an individual guide, discover section links and pin the documentation used for an agent run."
---

# Markdown and indexes

Open the [task index](/llms.txt) to find a guide or choose **Markdown** on the page you’re reading. The Markdown includes absolute links, so you can paste a section into your editor and still follow its references.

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

Each entry lists the page, the Markdown URL, links to individual sections and the SHA-256 digest of the Markdown. The URLs always serve the current site. To reproduce a run, save the page and its digest with your test report.

## Use the manual for your version

Run `npx kizunasearch --version` and check the [database requirements](/reference/compatibility). If a command on this site differs from the one you installed, use `npx kizunasearch --help` and the [manual bundled with your CLI](/agents/terminal#find-the-exact-instructions-for-your-version).

## Give your agent the setup instructions

Read the [skill instructions](https://search.kizunasync.com/.well-known/skills/kizunasearch/SKILL.md), then run the following command at the root of your application. Choose the agents that should use the skill.

```sh
npx skills add https://search.kizunasync.com --skill kizunasearch
```

The skill walks the agent through the [setup procedure](/agents/start). Installing it leaves your database unchanged.

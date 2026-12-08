---
title: "Compatibility"
description: "Choose the right schema discovery method and check the database features your search uses."
---

# Compatibility

## Choose a setup path

| Project | Connection |
| --- | --- |
| Hosted Supabase with Data API metadata | Use the project URL and publishable key. |
| Private schema metadata, a custom domain or a self-hosted instance | Import [SQL Editor JSON](/getting-started/existing-project#use-sql-editor) or [pair Studio with a PostgreSQL service](/setup/connections#pair-studio-with-your-terminal). |
| Hosted project with an authorized operator | Choose a project in the [CLI](/reference/cli) or configure the [OAuth bridge](/setup/connections). |

## Database coverage

The integration fixture uses Supabase Postgres 17 and PGroonga in `extensions`. The generated SQL uses `pg_input_is_valid`, available from Postgres 16. Check your extension version before relying on fuzzy matching. [Compare PGroonga types and exact decimals](/reference/types).

Optional location searches expect PostGIS geography points in SRID 4326. For semantic search, use fixed-size vectors with 1 to 2,000 dimensions in pgvector. These extensions must also be in `extensions`.

## App integration

Use a Supabase client that supports RPC calls. The CLI runs on Node.js 20.12 or later. The web planner uses WebAssembly. The site’s [sample search](/reference/playground) has its own matching rules. Always evaluate relevance against your installed function and real data.

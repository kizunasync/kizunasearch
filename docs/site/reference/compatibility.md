---
title: "Compatibility"
description: "Choose the right schema discovery method and check the database features your search uses."
---

# Compatibility

Check the database version and extensions first, especially if you run Supabase yourself. The way you connect determines which schema details Studio can read.

## Choose a setup path

| Project | Connection |
| --- | --- |
| Hosted Supabase with Data API metadata | Use the project URL and publishable key. |
| Private schema metadata, a custom domain or a self-hosted instance | Import [SQL Editor JSON](/getting-started/existing-project#use-sql-editor) or [pair Studio with a PostgreSQL service](/setup/connections#pair-studio-with-your-terminal). |
| Hosted project with an authorized operator | Choose a project in the [CLI](/reference/cli) or configure the [OAuth bridge](/setup/connections). |

## Database coverage

Use Postgres 16 or later. The generated SQL calls `pg_input_is_valid`, which Postgres added in version 16. The integration tests run on Supabase Postgres 17 with PGroonga in the `extensions` schema. [Check the extension version](/setup/pgroonga) and [compare supported types](/reference/types) before testing typo tolerance.

[Custom search settings](/search/matching#customize-a-table) require UTF-8 and the PostgreSQL `fuzzystrmatch` extension in `extensions`. The migration enables it if available. An existing indexed search can continue to run without it.

Optional location searches expect PostGIS geography points in SRID 4326. For semantic search, use fixed-size vectors with 1 to 2,000 dimensions in pgvector. These extensions must also be in `extensions`.

## App integration

Use a Supabase client that supports RPC calls. Studio needs a browser with WebAssembly support. The CLI needs Node.js 20.12 or later. The [playground](/reference/playground) uses sample data, so check the ranking against your own table before you ship.

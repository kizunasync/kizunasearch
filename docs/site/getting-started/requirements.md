---
title: "Check your Supabase project"
description: "Check the table, caller permissions and extensions you need before installing search."
---

# Check your Supabase project

You can use [Studio](/studio) from a browser. To use the CLI, you need Node.js 20.12 or newer and a package runner. Your app can keep its current language and Supabase client.

## Check the table

Choose a table in `public` with a single-column primary key and at least one [supported search column](/reference/types). The key can be an integer, UUID, text or varchar. Use lowercase names that start with a letter and contain only letters, digits or underscores. Table names can have up to 38 characters and column names up to 48.

Check that row-level security (RLS) is on. Your app’s database role needs permission to read the table. The table’s policies decide which rows each user can see. KizunaSearch [grants permission to call the search function](/setup/permissions) to signed-in users by default.

Pick a row your test user can see and one they can’t. You’ll use both to [test access](/recipes/testing).

## Check the database

Open **Database → Extensions** in Supabase and look for PGroonga. The migration can enable it in `extensions` if your database role has permission. The current SQL targets Postgres 16 or newer and uses PGroonga’s fuzzy search options. See [database compatibility](/reference/compatibility) before installing.

Location search also needs PostGIS and a geography point. Semantic search needs pgvector and embeddings. Skip these options if you only need text search.

## Decide who applies the SQL

You can prepare a migration with a read-only schema export. The person applying it needs permission to create the function and indexes. You can also [pair Studio with the CLI](/setup/connections#pair-studio-with-your-terminal) to review a project directly. If your team reviews SQL changes, save the migration and configuration and send them through your usual review process.

[Choose a table and run your first search](/guide).

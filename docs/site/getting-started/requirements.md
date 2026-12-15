---
title: "Check your Supabase project"
description: "Check the table, caller permissions and extensions you need before installing search."
---

# Check your Supabase project

To set up search in [Studio](/studio), you need a browser and access to your Supabase project. For the CLI, install Node.js 20.12 or later and use a package runner such as `npx`. Your app can keep its current Supabase client.

## Check the table

Choose a table in `public` with a single-column primary key and at least one [searchable column](/reference/types). The primary key can be an integer, UUID, `text` or `varchar`. No other table can [inherit](https://www.postgresql.org/docs/current/ddl-inherit.html) from it, because PostgreSQL keeps a primary key unique only within each table.

Use lowercase names that start with a letter. The remaining characters can be letters, digits or underscores. Table names can have up to 38 characters and column names up to 48.

Enable [row-level security (RLS)](/setup/permissions) and give your app’s database role permission to read the table. Your policies decide which rows each user can see. By default, KizunaSearch grants signed-in users permission to call the search function.

Pick a row your test user can see and one they can’t. You’ll use both to [test access](/recipes/testing).

## Check the database

Open **Database → Extensions** in Supabase and look for PGroonga. The migration can enable it in `extensions` if your database role has permission. The current SQL targets Postgres 16 or newer and uses PGroonga’s fuzzy search options. See [database compatibility](/reference/compatibility) before installing.

You only need PostGIS and a geography point for [location search](/search/geo). For [semantic search](/search/hybrid), you’ll need pgvector and embeddings. You can add either feature later.

## Decide who applies the SQL

You can prepare a migration with a read-only schema export. The person applying it needs permission to create the function and indexes. You can also [pair Studio with the CLI](/setup/connections#pair-studio-with-your-terminal) to review a project directly. If your team reviews SQL changes, save the migration and configuration and send them through your usual review process.

[Choose a table and run your first search](/guide).

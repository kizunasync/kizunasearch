---
title: "Review and apply the migration"
description: "Check what the migration creates, apply it once in Supabase and verify the result even if your connection drops."
---

# Review and apply the migration

Generate a SQL file in Studio or the CLI, then test it in a staging project with the same schema and permissions as production. Pay particular attention to who can run the function and how long the index build blocks writes.

## Review the plan

For a search on `public.products.name`, look for these changes in the generated SQL.

| Part of the file | What to check |
| --- | --- |
| Transaction and lock timeout | The file uses a three-second wait for locks. Once acquired, a build can still take longer and block writes. |
| Extension and guards | PGroonga must be available in `extensions`. The migration checks that the table has RLS, a compatible primary key and the expected type for every search column. |
| Indexes | Expect a PGroonga index on `name`. If you also search an exact decimal, expect a B-tree index for that field. Check for existing indexes that serve the same purpose. |
| Search functions | `public.kizunasearch_products` returns ranked hits. `public.kizunasearch_products_page` adds pagination and counts. When you search a text field, `public.ks_typos_products` finds near spellings for both. All three run with the caller’s privileges. |
| Execution grants | Check each role and the existing [read policies](/setup/permissions). |

The migration runs in one transaction. Schedule a maintenance window if the table gets frequent writes. For a large table, review the index build with the person who manages your database.

## Apply once

If your team tracks migrations in source control, save the file in your usual migration directory and deploy it through that process. If you use the Supabase dashboard instead, confirm the project, open SQL Editor and run the reviewed SQL once.

Calling `to_regprocedure` returns the function signature if it exists. This example checks the basic search function, which takes the query, the field, the comparison and `options`.

```sql
select to_regprocedure('public.kizunasearch_products(text,text,text,jsonb)');
```

Then call the [function from your app](/sdk/javascript) and verify one visible row and one restricted row.

## Recover from a failed attempt

If the connection drops, Postgres may already have committed the migration. Check the migration history, function signatures and index definitions before you try again. A name conflict can mean an object already exists. Compare its definition with the SQL you reviewed before you change it.

For an application regression, route callers back to their previous search path while you investigate. A configuration edit produces another draft. Use [edit with a new schema export](/reference/cli#change-an-installed-search) to compare the selections and prepare a guarded replacement. The migration checks every generated function and the ownership markers on every index.

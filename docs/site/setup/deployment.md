---
title: "Review and apply the migration"
description: "Bring the generated SQL into your normal Supabase deployment process, check the installed function and handle a partial rollout."
---

# Review and apply the migration

Studio and the CLI generate SQL. The file stays on your computer until you run it in Supabase or submit it through your migration process. Start in staging, where you can test the real schema and permissions.

## Review the plan

Read the file from top to bottom. For `public.products` with `name` selected, expect the following changes.

| Part of the file | What to check |
| --- | --- |
| Transaction and lock timeout | The file uses a three-second wait for locks. Once acquired, a build can still take longer and block writes. |
| Extension and guards | PGroonga must be available in `extensions`. The migration checks that the table has RLS, a compatible primary key and the expected type for every search column. |
| Indexes | One ordinary PGroonga index is created for each search column. Check for an existing index with the same purpose. |
| Search function | `public.kizunasearch_products(q, search_field, comparison)` reads only selected fields under the caller’s privileges. |
| Execution grants | Check each role and the existing [read policies](/setup/permissions). |

Plan a maintenance window for a busy table. Ask the database owner to review a different index-build strategy for very large tables. The alpha uses a single transaction.

## Apply once

In the Supabase dashboard, confirm the project name and environment, open SQL Editor, paste the reviewed file and run it once. Teams that deploy with migrations can save the SQL in their normal migration directory and use their established review process instead. Avoid applying the same change by both routes.

The generator uses create statements. Running the same file again can fail on an existing object. Confirm the result with a signature lookup.

```sql
select to_regprocedure('public.kizunasearch_products(text,text,text)');
```

Then call the [function from your app](/sdk/javascript) and verify one visible row and one restricted row.

## Recover from a failed attempt

A connection loss can hide a successful commit. Inspect the migration history, function signature and index definitions before retrying. If the database reports a name conflict, compare the existing object with the proposed definition. Leave it in place while you reconcile the change.

For an application regression, route callers back to their previous search path while you investigate. A configuration edit produces another draft. Use [edit with a new schema export](/reference/cli#change-an-installed-search) to compare the selections and prepare a guarded replacement. The migration checks both functions and the ownership markers on every index.

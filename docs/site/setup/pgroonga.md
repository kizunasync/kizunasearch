---
title: "PGroonga and your indexes"
description: "Check extension availability, inspect the generated indexes and diagnose a query that matches only exact terms."
---

# PGroonga and your indexes

PGroonga indexes the [columns you selected](/reference/types) inside your Supabase database. Postgres maintains the index as your application writes rows. Your project pays the storage and write cost for each additional index.

## Check the extension

```sql
select name, default_version, installed_version
from pg_available_extensions where name = 'pgroonga';

select extversion, extnamespace::regnamespace as extension_schema
from pg_extension where extname = 'pgroonga';
```

If the first query returns nothing, check your server image or ask your Supabase administrator whether the extension is available. If only the second result is empty, the generated migration will try to enable PGroonga in `extensions`. An installation in another schema requires a separate review. Read [Supabase’s PGroonga guide](https://supabase.com/docs/guides/database/extensions/pgroonga) before changing an existing installation.

## Inspect what was created

For the products example, this read-only query shows the index definition and whether Postgres considers it valid.

```sql
select i.indexrelid::regclass as index_name, i.indisvalid,
       pg_get_indexdef(i.indexrelid) as definition
from pg_index i
where i.indrelid = 'public.products'::regclass;
```

Expect `ss_products_1` for the first search field. A second field gets `ss_products_2`. Compare the actual definitions with your migration. The order of fields in the plan determines the numbers.

## When a typo stops matching

Try an exact word first under the same user session. If that works, check that the generated query still passes the correct index name to `pgroonga_condition` for each full-text column. We found that an unqualified matcher on a small test table could return exact results and miss the corrected spelling. Test with a realistic sample of your own data before changing the [matching rules](/search/matching).

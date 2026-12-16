---
title: "PGroonga and your indexes"
description: "Check extension availability, inspect the generated indexes and diagnose a query that matches only exact terms."
---

# PGroonga and your indexes

Postgres updates each search index as you write to the table. Most [searchable types](/reference/types) use PGroonga. Exact decimals use a B-tree index. Both use disk space and add work to writes, so start with the columns your users search most often.

## Check the extension

```sql
select name, default_version, installed_version
from pg_available_extensions where name = 'pgroonga';

select extversion, extnamespace::regnamespace as extension_schema
from pg_extension where extname = 'pgroonga';
```

If the first query returns no rows, check whether your Postgres installation includes PGroonga. If only the second query returns no rows, the migration tries to enable PGroonga in `extensions`. If it’s already installed in a different schema, read the [Supabase PGroonga guide](https://supabase.com/docs/guides/database/extensions/pgroonga) before you change it.

If you enable [custom search settings](/search/matching#customize-a-table), repeat both checks with `fuzzystrmatch`. The configurable path compares normalized words from rows the caller can read. The PGroonga text indexes alone cannot answer these comparisons. Test response times for misses and common prefixes on a representative table.

## Inspect what was created

For the products example, this read-only query shows the index definition and whether Postgres considers it valid.

```sql
select i.indexrelid::regclass as index_name, i.indisvalid,
       pg_get_indexdef(i.indexrelid) as definition
from pg_index i
where i.indrelid = 'public.products'::regclass;
```

For `products`, the first search field uses `ss_products_1` and the second uses `ss_products_2`. Check the column names against your migration. The numbers follow the order of the fields in your plan.

## When a typo stops matching

Keep the same user session and try the correct spelling. If that works, compare the index names above with the names the function passes to `pgroonga_condition`. A missing index name can leave exact matches working while misspellings disappear. [Test a few real queries](/search/matching) before adjusting your matching rules.

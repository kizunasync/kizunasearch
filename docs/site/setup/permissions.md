---
title: "Roles and row security"
description: "Choose which roles can call the search function and check which rows each user can read."
---

# Roles and row security

Your row-level security (RLS) policies decide which rows a user can see. Postgres also checks whether their role may call the function. The migration grants this permission (`EXECUTE`) to `authenticated` by default.

For visitors who aren’t signed in, open **Advanced · Function access** in Studio and include `anon`. That changes who can call search. Your table grants and RLS policies stay in place.

## Check three layers of access

1. Check that the Supabase Data API exposes `public`, the schema that contains the function.
2. Check the caller’s role. It needs `USAGE` on the schema, `EXECUTE` on the function and `SELECT` on the table. The migration grants only `EXECUTE`. If you grant access column by column, test scoring too, since it reads system columns.
3. Check the table’s read policies. The migration requires RLS and leaves your existing policies in place.

The function uses `SECURITY INVOKER`, so two people can run the same query and see different results. Test with your app’s regular accounts. A table owner or a service role can see rows that a customer can’t.

## Keep drafts out of search

An editor might have permission to read drafts while the app’s search box should only show published products. In [Studio](/studio), open **Fixed row conditions** and set `published` to **True**. You can leave both **Search** and **In results** unchecked for this column. The caller still needs permission to read it.

<DocImage src="/images/studio-conditions.jpg" alt="The fixed condition requires published to be true. The query searches the name and returns the brand." />

::: code-group

```sh [npm]
npx kizunasearch plan --table products --key id --search name --where published:true --out products.sql
```

```sh [pnpm]
pnpm dlx kizunasearch plan --table products --key id --search name --where published:true --out products.sql
```

```sh [yarn]
yarn dlx kizunasearch plan --table products --key id --search name --where published:true --out products.sql
```

```sh [bun]
bunx kizunasearch plan --table products --key id --search name --where published:true --out products.sql
```

:::

Rows with `published = false` or `null` also stay out of counts, facets, browsing and vector searches. To exclude archived products too, use `--where published:true,archived:false`. You can set up to 16 boolean conditions. A row must satisfy all of them.

The app can narrow the results further with [filters](/search/filters). To remove a fixed condition, edit the installation, choose **Clear conditions** or pass `--where off`, then review and apply the new migration.

This rule governs only the generated functions. Use RLS to restrict access throughout the application, including direct reads of the table.

## Inspect existing permissions

Adapt these names to your project after applying the migration.

```sql
select
  has_function_privilege('authenticated',
    'public.kizunasearch_products(text,text,text,jsonb)', 'execute') as may_search,
  has_column_privilege('authenticated',
    'public.products', 'name', 'select') as may_read_name;

select policyname, roles, cmd, qual
from pg_policies
where schemaname = 'public' and tablename = 'products';
```

These checks show grants and policies. To see which rows an actual session can read, [test with two accounts](/recipes/testing).

## Limit the result

Return only the fields your interface needs. Check the table endpoint too. A user with direct access may be able to read a column that search leaves out.

Read [Supabase row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security) and [database functions](https://supabase.com/docs/guides/database/functions) for guidance on adapting your existing access model.

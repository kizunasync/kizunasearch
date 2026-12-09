---
title: "Roles and row security"
description: "Decide who may call the function and verify which rows those callers can actually read."
---

# Roles and row security

Your table’s row-level security (RLS) policies decide which rows a caller can see. PostgreSQL checks a separate permission, `EXECUTE`, before it runs the search function. Studio grants it to `authenticated` by default. Open **Advanced · Function access** to include `anon` for visitors without a session. This leaves your table permissions and RLS policies unchanged.

## Check three layers of access

1. Your Data API must expose the function’s schema. The generated function lives in `public`.
2. The application role needs schema usage, function execution and read access to the table. The score expression reads system columns, so test any column-only grants carefully. The migration grants only function execution to the selected roles.
3. The row policies on the table decide which records the current user can read. The migration checks that RLS is enabled and preserves your policies.

The generated function uses `security invoker`. A signed-in customer and a staff member can send exactly the same query and get different results. The database owner and a service credential can see results an ordinary user cannot. Test through your application.

## Keep drafts out of search

An editor might have permission to read drafts while the app’s search box should only show published products. In [Studio](/studio), open **Fixed row conditions** and set `published` to **True**. You can leave both **Search** and **In results** unchecked for this column. The caller still needs permission to read it.

<DocImage src="/images/studio-conditions.jpg" alt="The sample table requires published to be true. The app searches the name and receives the brand." />

::: code-group

```sh [npm]
npx kizunasearch plan --table products --key id --search name --where published:true --out products.sql
```

```sh [pnpm]
pnpm exec kizunasearch plan --table products --key id --search name --where published:true --out products.sql
```

```sh [yarn]
yarn kizunasearch plan --table products --key id --search name --where published:true --out products.sql
```

```sh [bun]
bunx kizunasearch plan --table products --key id --search name --where published:true --out products.sql
```

:::

A row with `published = false` or `null` stays out of the results. The condition also applies to counts, facets, browsing and vector searches. If you also have an `archived` column, use `--where published:true,archived:false`. Each condition must hold. You can require up to 16 boolean values.

The app can narrow those results with [filters](/search/filters). It cannot turn off a fixed condition in a search request. To change one, edit the installation, review the new SQL and apply the migration. **Clear conditions** or `--where off` removes the extra restriction on the next deployment.

This rule governs only the generated functions. Use RLS to restrict access throughout the application, including direct reads of the table.

## Inspect existing permissions

Adapt these names to your project after applying the migration.

```sql
select
  has_function_privilege('authenticated',
    'public.kizunasearch_products(text,text,text)', 'execute') as may_search,
  has_column_privilege('authenticated',
    'public.products', 'name', 'select') as may_read_name;

select policyname, roles, cmd, qual
from pg_policies
where schemaname = 'public' and tablename = 'products';
```

These checks describe privileges and policies. They cannot tell you which rows a specific user session will see. Follow the [two-account test](/recipes/testing) before rollout.

## Limit the result

Return only the fields your interface needs. A column that you omit from the response may still be accessible directly through a table endpoint. Inspect that route too, particularly if you support anonymous visitors.

Read [Supabase row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security) and [database functions](https://supabase.com/docs/guides/database/functions) for guidance on adapting your existing access model.

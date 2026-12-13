---
title: "Search with TypeScript"
description: "Type the selected fields in your search function, keep IDs as strings and cancel obsolete searches."
---

# Search with TypeScript

Use a typed function when the same search feeds several components. The function below accepts an optional `AbortSignal` and returns the fields your app will render.

The [setup guide](/guide) lets you search `products` by `name` and show the name and brand in each result. If you picked another table, [copy the call for that table](/examples/platforms#generate-a-call-for-your-own-table) from Studio.

## 1. Reuse your Supabase client

Pass the client your app already uses for sign-in. If this is your first Supabase request, install [Supabase for TypeScript](https://supabase.com/docs/reference/javascript/initializing) in your app.

::: code-group

```sh [npm]
npm install @supabase/supabase-js
```

```sh [pnpm]
pnpm add @supabase/supabase-js
```

```sh [yarn]
yarn add @supabase/supabase-js
```

```sh [bun]
bun add @supabase/supabase-js
```

:::

For a browser app built with Vite, set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` from the project’s Connect dialog. Create the client once in a module.

```dotenv
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
```

<ClientSetup platform="typescript" />

Sign in with an account that can read the row. A publishable key by itself uses anonymous access.

## 2. Choose how to call search

The **KizunaSearch SDK** lets you write `withSearch(supabase).from('products')`. To call `kizunasearch_products` directly, skip the installation step and choose [Supabase RPC](https://supabase.com/docs/reference/javascript/rpc) in the examples. Both options use the same session.

### Install the optional SDK

Install [kizunasearch](https://www.npmjs.com/package/kizunasearch) in your app. It exports `withSearch` and includes TypeScript declarations.

::: code-group

```sh [npm]
npm install kizunasearch
```

```sh [pnpm]
pnpm add kizunasearch
```

```sh [yarn]
yarn add kizunasearch
```

```sh [bun]
bun add kizunasearch
```

:::

### Run your first query

In Studio, check **In results** for every column in the type. TypeScript can describe an extra field even if the database never returns it.

<PlatformExamples platform="typescript" />

If you use Supabase’s generated database types, regenerate them after you apply the migration. That adds the function to the list of RPCs your client knows about.

## 3. Return typed product rows

Copy `products.ts` from the tab you chose. Call `searchProducts(supabase, query, signal)` and render the typed rows.

<PlatformExamples full platform="typescript" />

This example expects `name` and `brand` in results. Drop `brand` from the type if the app does not request it. A nullable name can fall back to the string ID. Use `hit.fields.name ?? hit.id` when you render a label.

## 4. Test the integration

Pass `controller.signal` from an `AbortController`. Start a second search and abort the first. Ignore the first response even if it completes just before cancellation. The [typeahead recipe](/recipes/typeahead) shows how to discard stale data.

If you get a permission error, [check the session and grants](/setup/permissions). For a successful call with no matches, [check row visibility and the search field](/reference/troubleshooting).

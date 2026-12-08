---
title: "Search with TypeScript"
description: "Type the selected fields in your search function, keep IDs as strings and cancel obsolete searches."
---

# Search with TypeScript

Use a typed function when the same search feeds several components. The function below accepts an optional `AbortSignal` and returns the fields your app will render.

These calls use a [searchable table](/guide) called `products`. The `name` field is searchable and visible. Include `brand` if you want to show it too. For a different table, copy its [generated call](/examples/platforms#generate-a-call-for-your-own-table) from Studio.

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

Start with [Supabase RPC](https://supabase.com/docs/reference/javascript/rpc). Your Supabase client can call `kizunasearch_products` directly. The **KizunaSearch SDK** tab uses `withSearch` from [the optional JavaScript package](#install-the-optional-sdk). Both tabs use the same session.

### Run your first query

The type describes the fields you chose in Studio. It does not grant access to them. Only add fields here after including them in the migration.

<PlatformExamples platform="typescript" />

If you use Supabase database types, regenerate them after applying the migration so the new RPC exists in your generated function list. A field declaration alone cannot validate a response at runtime.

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

## 3. Return typed product rows

Copy `products.ts` from the tab you chose. Call `searchProducts(supabase, query, signal)` and render the typed rows.

<PlatformExamples full platform="typescript" />

This example expects `name` and `brand` in results. Drop `brand` from the type if the app does not request it. A nullable name can fall back to the string ID. Use `hit.fields.name ?? hit.id` when you render a label.

## 4. Test the integration

Pass `controller.signal` from an `AbortController`. Start a second search and abort the first. Ignore the first response even if it completes just before cancellation. The [typeahead recipe](/recipes/typeahead) shows how to discard stale data.

If you get a permission error, [check the session and grants](/setup/permissions). For a successful call with no matches, [check row visibility and the search field](/reference/troubleshooting).

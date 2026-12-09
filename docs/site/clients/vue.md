---
title: "Search with Vue"
description: "Search a Supabase table from a Vue 3 single-file component and show matches with stable keys."
---

# Search with Vue

Add a product search to a Vue 3 page. The form binds the query with `v-model` and keeps a failed request separate from a successful empty result.

These calls use a [searchable table](/guide) called `products`. The `name` field is searchable and visible. Include `brand` if you want to show it too. For a different table, copy its [generated call](/examples/platforms#generate-a-call-for-your-own-table) from Studio.

## 1. Reuse your Supabase client

Pass the client your app already uses for sign-in. If this is your first Supabase request, install [Supabase for Vue](https://supabase.com/docs/guides/getting-started/quickstarts/vue) in your app.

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

<ClientSetup platform="vue" />

Sign in with an account that can read the row. A publishable key by itself uses anonymous access.

## 2. Choose how to call search

Start with [Supabase RPC](https://supabase.com/docs/reference/javascript/rpc). Your Supabase client can call `kizunasearch_products` directly. The **KizunaSearch SDK** tab uses `withSearch` from [the optional JavaScript package](#install-the-optional-sdk). Both tabs use the same session.

### Run your first query

Use the code inside `<script setup>` with the client available as `supabase`. Call `search()` from a submit handler, catch failures there and read `results.value` from script or `results` from the template.

<PlatformExamples platform="vue" />

The direct call checks the Supabase error object. The SDK throws on the same failure. In both cases the view receives an array only after a successful call.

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

## 3. Render the single-file component

Copy `Products.vue` from the tab you chose. Bind the client with `<Products :supabase="supabase" />`.

<PlatformExamples full platform="vue" />

The component takes `supabase` as a required prop. The submit handler uses `@submit.prevent` to keep the browser on the page. Vue unwraps refs in templates, so the list can iterate over `hits` without writing `.value`.

## 4. Test the integration

Use a phrase from a visible record. Submit a second term with no matches and confirm the old labels disappear. If you move to a watcher for [live search](/recipes/typeahead), cancel its previous request whenever the query changes.

If you get a permission error, [check the session and grants](/setup/permissions). For a successful call with no matches, [check row visibility and the search field](/reference/troubleshooting).

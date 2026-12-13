---
title: "Search with vanilla JavaScript"
description: "Mount a plain JavaScript search box, call Supabase and render database values as text."
---

# Search with vanilla JavaScript

Add a search box to a page with an empty `<section>` for the results. This example uses a bundler such as Vite and renders the form with browser APIs.

The [setup guide](/guide) lets you search `products` by `name` and show the name and brand in each result. If you picked another table, [copy the call for that table](/examples/platforms#generate-a-call-for-your-own-table) from Studio.

## 1. Reuse your Supabase client

Use the client that signs users in. If you’re [connecting to Supabase](https://supabase.com/docs/reference/javascript/initializing) for the first time, install the JavaScript client in your app.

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

<ClientSetup platform="vanilla" />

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

Run the following call inside an async function or at the top level of an ES module. Replace `headphones` with a word in the table.

<PlatformExamples platform="vanilla" />

If `hits.length` is greater than zero, `hits[0].fields.name` is the first product’s name. Wrap the call in `try…catch` so you can show a message if the request fails.

## 3. Mount the search box

Copy `products.js` from the tab you chose. Call `mountProducts(element, supabase)` after the page loads.

<PlatformExamples full platform="vanilla" />

Add `<section id="search"></section>` to your page. Once the element exists, call `mountProducts(document.getElementById("search"), supabase)`. The function uses `textContent`, so a name containing HTML characters stays plain text. For styled matches, [create mark elements](/search/highlights).

## 4. Test the integration

Search with Enter, then confirm that focus returns to the input. Check a row with an ampersand or angle bracket in the label. If the browser cannot resolve a package name, use your bundler’s module entry point.

If you get a permission error, [check the session and grants](/setup/permissions). For a successful call with no matches, [check row visibility and the search field](/reference/troubleshooting).

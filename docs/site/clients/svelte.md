---
title: "Search with Svelte"
description: "Connect a Svelte 5 component to Supabase and keep query state, results and failures separate."
---

# Search with Svelte

Add a search form to Svelte or SvelteKit. The component uses Svelte 5 runes and waits for the user to submit a query.

These calls use a [searchable table](/guide) called `products`. The `name` field is searchable and visible. Include `brand` if you want to show it too. For a different table, copy its [generated call](/examples/platforms#generate-a-call-for-your-own-table) from Studio.

## 1. Reuse your Supabase client

Pass the client your app already uses for sign-in. If this is your first Supabase request, install [Supabase for Svelte](https://supabase.com/docs/guides/getting-started/quickstarts/sveltekit) in your app.

::: code-group

```sh [npm]
npm install @supabase/supabase-js @supabase/ssr
```

```sh [pnpm]
pnpm add @supabase/supabase-js @supabase/ssr
```

```sh [yarn]
yarn add @supabase/supabase-js @supabase/ssr
```

```sh [bun]
bun add @supabase/supabase-js @supabase/ssr
```

:::

In SvelteKit, set the public variables in your environment. This setup runs in the browser. For apps that also render on the server, follow [Supabase’s SvelteKit session guide](https://supabase.com/docs/guides/getting-started/tutorials/with-sveltekit) and use the client your layout returns.

```dotenv
PUBLIC_SUPABASE_URL=https://your-project.supabase.co
PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
```

<ClientSetup platform="svelte" />

Sign in with an account that can read the row. A publishable key by itself uses anonymous access.

## 2. Choose how to call search

Start with [Supabase RPC](https://supabase.com/docs/reference/javascript/rpc). Your Supabase client can call `kizunasearch_products` directly. The **KizunaSearch SDK** tab uses `withSearch` from [the optional JavaScript package](#install-the-optional-sdk). Both tabs use the same session.

### Run your first query

Place the code inside the component’s `<script>` block. Pass `supabase` as a prop with `let { supabase } = $props()`. Call `search()` from a submit handler that catches errors.

<PlatformExamples platform="svelte" />

A successful call replaces the entire `results` array. For a list that can reorder after a search, use a keyed `{#each}` block so each item follows the same row.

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

## 3. Render the results

Copy `Products.svelte` from the tab you chose. Pass the client to `<Products {supabase} />` in Svelte 5.

<PlatformExamples full platform="svelte" />

The component reads the latest input through `bind:value`. It calls `event.preventDefault()` before the first await to keep the form from navigating away. Display names with Svelte’s normal text binding so they remain plain text.

## 4. Test the integration

Try a visible word, then submit an empty input. Check that selecting a new row never opens the page for the previous result. For a search box that updates while typing, [cancel stale calls](/recipes/typeahead).

If you get a permission error, [check the session and grants](/setup/permissions). For a successful call with no matches, [check row visibility and the search field](/reference/troubleshooting).

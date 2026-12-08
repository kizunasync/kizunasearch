---
title: "Use your Supabase client"
description: "Make a search request with supabase-js and display only results from the active session."
---

# Use your Supabase client

After [installing your function](/guide), reuse the Supabase client that handles sign-in. This example assumes you selected Search for `name` and **In results** for `name` and `brand` on `public.products`.

## Install the client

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

## Request the results

<ClientSetup platform="vanilla" />

```js
import { withSearch } from 'kizunasearch'

const products = withSearch(supabase).from('products')
const hits = await products.search('headphones', { field: 'name' })
```

Use your existing [Supabase client](https://supabase.com/docs/reference/javascript/initializing). The search request carries its current session. Replace `products` with the table you picked in Studio. To query a price or a timestamp, supply a [field and comparison](/reference/types). You can also call the [Postgres function](/reference/rpc) directly.

## Show a result

```js
for (const hit of hits) {
  const row = document.createElement('li')
  row.dataset.id = hit.id
  row.textContent = [hit.fields.name, hit.fields.brand].filter(Boolean).join(' · ')
  document.querySelector('#results').append(row)
}
```

Treat the ID as a string. Use [character positions](/search/highlights) to mark literal matches and render the ordinary label if positions are empty. The [result reference](/reference/rpc#result-fields) explains every field.

## Handle session changes

Clear existing rows when the active user or organization changes. Cancel outstanding requests and ignore late responses from the previous session. Never retry a permission failure with a service key. Check [access](/setup/permissions) from the affected account.

For an input that updates on every keystroke, follow [Search as you type](/recipes/typeahead). For a keyboard-driven picker, use the [cmdk example](/examples/cmdk).

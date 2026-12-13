---
title: "Use your Supabase client"
description: "Make a search request with supabase-js and display only results from the active session."
---

# Use your Supabase client

[Add search to `public.products`](/guide) and reuse the Supabase client that signs users in. This example searches `name` and displays `name` and `brand`.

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

Replace `products` with the table you chose in Studio. The [Supabase client](https://supabase.com/docs/reference/javascript/initializing) sends the user’s current session with the search. To search a price or a timestamp, specify a [field and comparison](/reference/types). If you only need one call, you can also [use Supabase RPC directly](/reference/rpc).

## Show a result

```js
for (const hit of hits) {
  const row = document.createElement('li')
  row.dataset.id = hit.id
  row.textContent = [hit.fields.name, hit.fields.brand].filter(Boolean).join(' · ')
  document.querySelector('#results').append(row)
}
```

Keep the ID as a string. Use [character positions](/search/highlights) to mark the matching letters. If the array is empty, show the label as it is. See the [result reference](/reference/rpc#result-fields) for the other fields.

## Handle session changes

Clear existing rows when the active user or organization changes. Cancel outstanding requests and ignore late responses from the previous session. Never retry a permission failure with a service key. Check [access](/setup/permissions) from the affected account.

For an input that updates on every keystroke, follow [Search as you type](/recipes/typeahead). For a keyboard-driven picker, use the [cmdk example](/examples/cmdk).

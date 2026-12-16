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

## Choose how words match

Each call can set its own matching rules in `options`. A command palette can use `fill` to include the closest partial matches, while a form that looks up one record can require every word.

```js
const exact = await products.search('wireless headphones', {
  field: 'name',
  options: { matching: 'all', typo_tolerance: false },
})
```

Each hit’s `missing` array lists the typed words it didn’t match. The [matching guide](/search/matching#require-literal-words) describes `matching`, `typo_tolerance` and `prefix`.

If the table has [custom matching](/search/matching#customize-a-table), send a `SearchTuning` object under `options.tuning`. For example, [Full tolerance](/search/matching#full-tolerance) finds `reless` inside Wireless. Both `search` and `page` accept the same settings.

```js
const hits = await products.search('reless', {
  field: 'name',
  options: { tuning: { full_tolerance: true } },
})
```

This picker requires all words and lets only the last word be unfinished.

```js
const matches = await products.page('wireless head', {
  options: { tuning: { matching: 'all', prefix: 'last', max_typos: 0 } },
  page: { limit: 5 },
})
```

### Matching examples

In [Studio](/studio), open **Matching mode** and select **Enable custom matching**. Review and apply the SQL once. Then pass the settings your screen needs in `options.tuning`. For example, a product picker can find `es` inside Wireless while keeping spelling corrections off for product codes.

```js
const hits = await products.search('es', {
  options: {
    tuning: {
      fields: {
        name: { full_tolerance: true },
        sku: { full_tolerance: false, prefix: false, max_typos: 0 },
      },
    },
  },
})
```

Both fields must be searchable text columns. Use [an equality filter](/search/filters#filter-the-whole-catalog) when a code must match the entire stored value.

Each row below shows what to put inside `options.tuning` for one call. The examples assume the other settings use the [custom matching defaults](/search/matching#customize-a-table).

| Request setting | What changes |
| --- | --- |
| `matching: 'all'` | `wireless zzzzz` returns nothing when no product contains both words. |
| `prefix: true` | `wir spe` can match Wireless Speaker because both words can be prefixes. |
| `full_tolerance: true` | `reless` finds Wireless. If no row matches, the function tries individual letters and digits. |
| `min_len_one_typo: 5` | A four-letter query like `cafe` is too short for a correction to Cake. |
| `min_len_two_typos: 8` | `speekir` can no longer reach Speaker with two edits because it has seven letters. |
| `max_typos: 0` | The function skips spelling corrections for queries such as `headpones`. |
| `numeric_typos: false` | A text code like `4321` cannot match `4322` through a correction. |
| `typo_tokens_threshold: 2` | If only one row matches `cake`, the function also tries nearby spellings such as cafe. |
| `drop_tokens_threshold: 0` | In Drop mode, `wireless zzzzz` keeps both terms even when the second one matches nothing. |
| `drop_tokens_mode: 'left_to_right'` | If `red shoes` misses, the function tries shoes next. |
| `split_join: 'off'` | `wirelessheadphones` no longer matches Wireless Headphones by joining the two words. |
| `punctuation: 'split'` | `S.A.S.` becomes three letters separated by spaces. |
| `accents: 'preserve'` | `cafe` and Café are distinct spellings. Set `max_typos: 0` too if a missing accent should rule out a match. |
| `operators: true` | `wireless -headphones` keeps Wireless Speaker and excludes Wireless Headphones. |
| `highlights: 'literal'` | A correction can find Headphones for `headpones` while leaving the word unmarked. |
| `tie_break: 'desc'` | If numeric IDs 2 and 10 have the same rank, 10 comes first. |
| `max_candidates: 2` | The prefix `ca` can expand to two spellings, such as cake and cafe. Each spelling can match many rows. |

## Handle session changes

Clear existing rows when the active user or organization changes. Cancel outstanding requests and ignore late responses from the previous session. Never retry a permission failure with a service key. Check [access](/setup/permissions) from the affected account.

For an input that updates on every keystroke, follow [Search as you type](/recipes/typeahead). For a keyboard-driven picker, use the [cmdk example](/examples/cmdk).

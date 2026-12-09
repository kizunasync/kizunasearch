---
title: "Search for nearby words"
description: "Require two words to appear in order in the same column, then adjust the number of words allowed between them."
---

# Search for nearby words

A search for `coffee shop` might need to match “coffee and music shop” while excluding a paragraph that mentions coffee and a shop in different sentences. A word gap gives you control over that distance. To find nearby places on a map, use [geosearch](/search/geo).

## Enable word proximity

In Studio, select a text or varchar column under **Search**, open **Partial words, location, vectors and filters** and choose **Word proximity**. Review and install the migration. For an existing search, [edit its settings](/setup/lifecycle).

The equivalent flag for a new table is `--proximity`.

::: code-group

```sh [npm]
npx kizunasearch plan --table places --key id --search title --proximity --out places.sql
```

```sh [pnpm]
pnpm exec kizunasearch plan --table places --key id --search title --proximity --out places.sql
```

```sh [yarn]
yarn kizunasearch plan --table places --key id --search title --proximity --out places.sql
```

```sh [bun]
bunx kizunasearch plan --table places --key id --search title --proximity --out places.sql
```

:::

## Compare gaps

Send exactly two words and a whole number from 0 to 32 in `options.max_gap`. The words must occur in order in the same field.

| Title | `max_gap: 0` | `max_gap: 2` |
| --- | --- | --- |
| Coffee shop | Matches | Matches |
| Coffee and music shop | No match | Matches |
| Shop for coffee | No match | No match |

<ClientSetup platform="vanilla" />

::: code-group

```js [KizunaSearch SDK]
import { withSearch } from 'kizunasearch'

const hits = await withSearch(supabase)
  .from('places')
  .search('coffee shop', {
    field: 'title',
    options: { max_gap: 2 },
  })
```

```js [Supabase RPC]
const { data: hits, error } = await supabase.rpc('kizunasearch_places', {
  q: 'coffee shop',
  search_field: 'title',
  options: { max_gap: 2 },
})

if (error) throw error
```

:::

Omit `max_gap` for ordinary word matching. Try titles from your own language before choosing a default. [Check how word matching works](/search/matching).

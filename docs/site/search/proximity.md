---
title: "Search for nearby words"
description: "Require two words to appear in order in the same column, then adjust the number of words allowed between them."
---

# Search for nearby words

To find “coffee shop” and “coffee and music shop”, allow up to two words between `coffee` and `shop`. A smaller gap makes the match stricter. If you're looking for places near a point on a map, use [geosearch](/search/geo).

## Enable word proximity

In Studio, select **Search** for a `text` or `varchar` column. Open **Partial words, location, vectors and filters** and select **Word proximity**. Review and apply the migration. If you already have search on this table, [edit its settings](/setup/lifecycle).

The equivalent flag for a new table is `--proximity`.

::: code-group

```sh [npm]
npx kizunasearch plan --table places --key id --search title --proximity --out places.sql
```

```sh [pnpm]
pnpm dlx kizunasearch plan --table places --key id --search title --proximity --out places.sql
```

```sh [yarn]
yarn dlx kizunasearch plan --table places --key id --search title --proximity --out places.sql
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

Leave out `max_gap` to go back to [ordinary word matching](/search/matching). Try both settings on titles in the languages your readers use.

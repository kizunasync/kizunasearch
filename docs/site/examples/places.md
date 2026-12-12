---
title: "Search nearby cafés"
description: "Compare distance and semantic order in a small interactive example, then add both to a Supabase table."
---

# Search nearby cafés

Compare keywords, meaning and distance across 12 fictional cafés. For **late night jazz**, the jazz club ranks first. Reduce the radius to 500 m and the club disappears. Select a pin to find its name in the list, or change the order to see which place is closest.

Choose your platform under **Request** to copy the call with the current coordinates and search mode. Open **Response** for the ranked rows or **Config** for the table settings.

<PlacesDemo />

The map uses an example starting point. It never asks for your location. Drag the origin, click a point or focus the move button and press an arrow key. **Search this area** narrows the map around that origin. It adds a [bounding box](/search/geo#filter-the-visible-map) alongside the radius.

For semantic and hybrid searches, pass a list of numbers in `queryVector` (`query_vector` in Python). It represents the embedding of the current phrase. [Download the sample table, query vectors and migration](/downloads/kizunasearch-places.zip) to run the examples in an empty project.

## What changed the order

The radius limits which places qualify. The sort order determines whether a nearby café or a better match for your words comes first. Try **coffee before the train** and switch between the two orders.

**Keyword** looks for words in the title and category. **Semantic** compares vectors from the [quantized MiniLM model](https://huggingface.co/Xenova/all-MiniLM-L6-v2). **Hybrid** [combines both rankings](/search/hybrid#combine-two-result-lists). Try `jazz` in all three modes. The exact term gives you a small set of results. An embedding can also match a music venue.

The Supabase Postgres example runs the search function with PostGIS and pgvector. The offline sample uses 144 recorded similarity values for 12 presets and a local word comparison. Custom phrases fall back to keywords when no encoder is available. Distances are illustrative.

These are cosine similarities for the original starting point. The search function returns a ranking score, which has a different scale.

| Search phrase | Highest similarity within 1 km | Score |
| --- | --- | ---: |
| late night jazz | Jazz club open until midnight | 0.787 |
| coffee before the train | Station espresso bar | 0.762 |
| weekend brunch | Sunday brunch garden | 0.822 |

A high score tells you how closely the words relate. It can’t tell you whether the club is open right now. For that, filter on opening hours in your database.

## Interpret a sentence

Open **Interpret a query** and try `late night jazz within 500 m`. Review the phrase and radius, adjust either value and apply the filters. Select **Restore previous search** to compare. The demo recognizes a written distance with a rule. A [language model](/search/language) can suggest values for less structured requests.

## Try this on your own places

In [Studio](/studio), select the title and category for search. Include the title in results, enable **Exact filters** and select a geography point and a vector column. Use [your own embeddings](/search/hybrid) and a location the user has agreed to share.

<ClientSetup platform="vanilla" />

::: code-group

```js [KizunaSearch SDK]
import { withSearch } from 'kizunasearch'

const hits = await withSearch(supabase)
  .from('places')
  .search('quiet place to work', {
    options: {
      mode: 'semantic',
      embedding: queryVector,
      filters: { category: 'cafe' },
      lat: origin.latitude,
      lng: origin.longitude,
      radius_m: 1000,
    },
  })
```

```js [Supabase RPC]
const { data: hits, error } = await supabase.rpc('kizunasearch_places', {
  q: 'quiet place to work',
  options: {
    mode: 'semantic',
    embedding: queryVector,
    filters: { category: 'cafe' },
    lat: origin.latitude,
    lng: origin.longitude,
    radius_m: 1000,
  },
})

if (error) throw error
```

:::

Use `sort: 'distance'` to put the nearest eligible candidate first. The [location guide](/search/geo) also shows how to filter by map bounds.

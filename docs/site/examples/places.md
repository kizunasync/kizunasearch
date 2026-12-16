---
title: "Search nearby cafés"
description: "Compare distance and semantic order in a small interactive example, then add both to a Supabase table."
---

# Search nearby cafés

Search for **late night jazz** from the starting point. The jazz club ranks first. Shrink the radius to 500 m and the club drops out of the list. Hover over a pin to find the café in the list, or hover over a name to find its pin.

Choose your platform under **Request** to copy the call with the current coordinates and search mode. Open **Response** for the ranked rows or **Config** for the table settings.

<PlacesDemo />

The map shows 12 fictional cafés and never asks for your location. Drag the starting point, click the map or focus the move button and press an arrow key. Choose **Search this area** to limit results to the [visible part of the map](/search/geo#filter-the-visible-map). The radius still applies.

For semantic and hybrid searches, pass a list of numbers in `queryVector` (`query_vector` in Python). It represents the embedding of the current phrase. [Download the sample table, query vectors and migration](/downloads/kizunasearch-places.zip) to run the examples in an empty project.

## What changed the order

The radius limits which places qualify. The sort order determines whether a nearby café or a better match for your words comes first. Try **coffee before the train** and switch between the two orders.

**Keyword** looks for words in the title and category. **Semantic** compares vectors from the [quantized MiniLM model](https://huggingface.co/Xenova/all-MiniLM-L6-v2). **Hybrid** [combines both rankings](/search/hybrid#combine-two-result-lists). Try `jazz` in all three modes. The exact term gives you a small set of results. An embedding can also match a music venue.

Look at the label below the results. **Supabase Postgres** runs the function with PostGIS and pgvector. **Recorded sample** and **Offline sample** use 144 saved similarity scores for 12 example phrases and compare words locally. If there’s no encoder for a custom phrase, the example falls back to keywords. Distances are approximate.

The table shows cosine similarity at the original starting point. The function returns a ranking score on a different scale, so its numbers won’t match this table.

| Search phrase | Highest similarity within 1 km | Score |
| --- | --- | ---: |
| late night jazz | Jazz club open until midnight | 0.787 |
| coffee before the train | Station espresso bar | 0.762 |
| weekend brunch | Sunday brunch garden | 0.822 |

A high score tells you how closely the words relate. It can’t tell you whether the club is open right now. For that, filter on opening hours in your database.

## Interpret a sentence

Open **Interpret a query** and try `late night jazz within 500 m`. Review the phrase and radius, adjust either value and apply the filters. Select **Restore previous search** to compare. The demo recognizes a written distance with a rule. A [language model](/search/language) can suggest values for less structured requests.

## Try this on your own places

In [Studio](/studio), select the title and category for search. Include the title in results, enable **Request filters** and select a geography point and a vector column. Use [your own embeddings](/search/hybrid) and a location the user has agreed to share.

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

---
title: "Postgres function"
description: "Call the generated Supabase function, narrow the search to one field and read the returned rows and highlights."
---

# Postgres function

The migration for `public.products` creates `public.kizunasearch_products`. To search a different table, use the function name from your SQL preview. Send named arguments through the Supabase client your app already uses.

<ClientSetup platform="vanilla" />

```js
const { data, error } = await supabase.rpc('kizunasearch_products', {
  q: 'headphones',
  search_field: 'name',
})

if (error) throw error
```

## Arguments

| Argument | Type | Behavior |
| --- | --- | --- |
| `q` | text, required | Pass 1 to 80 characters after trimming surrounding spaces. Null, blank and overlong queries return an empty list. |
| `search_field` | text, optional | Defaults to all indexed fields. Supply a column name to target it. |
| `comparison` | text, optional | Defaults to `match`. For a specific numeric or timestamp field, use `lt`, `lte`, `gt` or `gte` for a range. |

An unknown field, incompatible comparison or value that cannot be parsed for the requested field returns no matches. Check the [type table](/reference/types) for array, UUID and JSON inputs.

If you enabled [geosearch](/search/geo), [vector search](/search/hybrid), [exact filters](/search/filters) or [word proximity](/search/proximity), pass those settings in `options` as a JSON object. Semantic search also accepts an empty `q` if you supply a nonzero query vector. The separate [page function](/search/pages) accepts `options` and `page` even for a basic text search.

## Result fields

Each call returns up to 20 matches. Here’s one result for `headphones` when the app displays the name and brand.

```json
{
  "id": "1",
  "fields": { "name": "Wireless Headphones", "brand": "Audio" },
  "score": 0,
  "positions": { "name": [[9, 10]] }
}
```

| Field | Meaning |
| --- | --- |
| `id` | The primary key as text. Use this for navigation and list keys. |
| `fields` | The fields you chose under **In results** or passed to `--return`. A database null appears as JSON null. |
| `score` | A basic search uses PGroonga’s score, which can be zero. [Field weights](/search/ranking) and [reciprocal ranks](/search/hybrid#combine-two-result-lists) change the scale. |
| `positions` | Each pair gives a zero-based character offset and a length for a displayed `text` or `varchar` field. A typo can match without a literal span. [Partial words](/search/matching#match-partial-words) can produce several spans in one name. |
| `distance_m` | Functions that accept `options` also return this field. It’s the distance in meters when the request uses a location, or `null` when there’s no distance to report. |

By default, higher scores come first. The primary key breaks ties. For [nearby results](/search/geo), you can sort by distance instead. The function runs with the caller’s [existing permissions](/setup/permissions). Handle an error separately from an empty array, which means the search ran and found no visible matches.

## Check the database directly

After applying the reviewed SQL, you can check that the function resolves in SQL Editor.

```sql
select id, fields, score, positions
from public.kizunasearch_products('headphones', 'name');
```

Repeat the search through a real app session. The SQL Editor role may bypass your table policies. The [website playground](/reference/playground) uses a separate sample endpoint with a different response shape.

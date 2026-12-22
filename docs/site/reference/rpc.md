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
| `options` | jsonb, optional | Defaults to `{}`. Set `matching`, `typo_tolerance` and `prefix` to [choose how words match](/search/matching#require-literal-words) for this call. On a [customized installation](/search/matching#customize-a-table), `options.tuning` overrides the table settings. For [Full tolerance](/search/matching#full-tolerance), send `{"tuning":{"full_tolerance":true}}` as `options` to a v6 function. Unknown top-level keys return no matches. Invalid tuning keys or values on that installation raise SQLSTATE `22023`. |

An unknown field, incompatible comparison or value that cannot be parsed for the requested field returns no matches. Check the [type table](/reference/types) for array, UUID and JSON inputs.

If you enabled [geosearch](/search/geo), [vector search](/search/hybrid), [request filters](/search/filters) or [word proximity](/search/proximity), pass those settings in `options` too. Semantic search also accepts an empty `q` if you supply a nonzero query vector. The separate [page function](/search/pages) takes the same `options` plus `page`.

## Result fields

Each call returns up to 20 matches. With the indexed default `matching: 'fill'`, the records that matched every word come first, followed by the closest partial matches. Here’s one result for `headphones` when the app displays the name and brand.

```json
{
  "id": "1",
  "fields": { "name": "Wireless Headphones", "brand": "Audio" },
  "score": 5000005.75,
  "positions": { "name": [[9, 10]] },
  "missing": []
}
```

| Field | Meaning |
| --- | --- |
| `id` | The primary key as text. Use this for navigation and list keys. |
| `fields` | The fields you chose under **In results** or passed to `--return`. A database null appears as JSON null. |
| `score` | A number that follows the [ranked order](/search/ranking#how-results-are-ordered). Compare it only within one response. The page function and the functions with location, vector, filter or proximity settings return a [reciprocal rank](/search/hybrid#combine-two-result-lists) instead. |
| `positions` | Each pair gives a zero-based character offset and a length for a displayed `text` or `varchar` field. A correction can lack a literal span. With `tuning.highlights` set to `token`, the function marks the matching token in the original text. Full tolerance marks each matching substring or fallback character. [Partial words](/search/matching#match-partial-words) can produce several spans in one name. |
| `distance_m` | Functions with location, vector, filter or proximity settings also return this field. It’s the distance in meters when the request uses a location, or `null` when there’s no distance to report. |
| `missing` | The typed words this hit didn’t match, in the order they were typed. It’s empty when the hit matched every word and in browse mode. See [the words a hit missed](/search/matching#read-the-words-a-hit-missed). |

Hits arrive in [ranked order](/search/ranking#how-results-are-ordered), and the primary key breaks ties. For [nearby results](/search/geo), you can sort by distance instead. The function runs with the caller’s [existing permissions](/setup/permissions). Handle an error separately from an empty array, which means the search ran and found no visible matches.

The JavaScript client on `main` rejects hits with a missing score or highlight positions outside the returned text. The client published as `0.1.1-alpha.5` can accept both, so check those fields before rendering results if you use that version.

If you mock a [page](/search/pages) in a test, include `hits`, `total`, `groups`, `count_scope`, `facets` and `next_cursor`. Use `null` for the last page’s cursor.

## Check the database directly

After applying the reviewed SQL, you can check that the function resolves in SQL Editor.

```sql
select id, fields, score, positions, missing
from public.kizunasearch_products('headphones', 'name');
```

Repeat the search through a real app session. The SQL Editor role may bypass your table policies. The [website playground](/reference/playground) uses a separate sample endpoint with a different response shape.

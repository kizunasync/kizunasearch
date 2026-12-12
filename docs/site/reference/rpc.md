---
title: "Postgres function"
description: "Call the generated Supabase function, narrow the search to one field and read the returned rows and highlights."
---

# Postgres function

For `public.products` the migration creates `public.kizunasearch_products`. Substitute the name shown in your SQL review. Send named arguments with your application's existing client.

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

If you selected location, embeddings, exact filters or word proximity, the function also accepts `options jsonb`. See [geography](/search/geo), [semantic queries](/search/hybrid) and [exact filters](/search/filters). In semantic mode you may pass an empty `q` with a nonzero query vector. The separate [page function](/search/pages) accepts `options` and `page` even with a basic text configuration.

## Result fields

Each call returns up to 20 matching rows. With `name` searchable and both `name` and `brand` included in results, a hit can look like this.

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
| `score` | PGroonga’s score for basic search. It can be zero for a valid match. Advanced searches use reciprocal rank scores. |
| `positions` | Matches in displayed text and varchar fields as zero-based character offsets and lengths. A fuzzy hit may have no literal span. [Partial word matching](/search/matching#match-partial-words) also reports runs of matched letters. |

Results sort by descending score, then by the underlying primary key. The function runs with the caller’s [existing permissions](/setup/permissions). Treat an error as a failed request and an empty array as a completed search with no visible matches.

## Check the database directly

After applying the reviewed SQL, you can check that the function resolves in SQL Editor.

```sql
select id, fields, score, positions
from public.kizunasearch_products('headphones', 'name');
```

Repeat the search through a real app session. The SQL Editor role may bypass your table policies. The [website playground](/reference/playground) uses a separate sample endpoint with a different response shape.

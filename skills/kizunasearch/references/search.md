# Query and rank results

KizunaSearch 0.1.1-alpha.1

## Arguments

| Argument | Type | Behavior |
| --- | --- | --- |
| `q` | text, required | Pass 1 to 80 characters after trimming surrounding spaces. Null, blank and overlong queries return an empty list. |
| `search_field` | text, optional | Defaults to all indexed fields. Supply a column name to target it. |
| `comparison` | text, optional | Defaults to `match`. For a specific numeric or timestamp field, use `lt`, `lte`, `gt` or `gte` for a range. |

An unknown field, incompatible comparison or value that cannot be parsed for the requested field returns no matches. Check the [type table](https://search.kizunasync.com/reference/types) for array, UUID and JSON inputs.

If you selected location, embeddings, exact filters or word proximity, the function also accepts `options jsonb`. See [geography](https://search.kizunasync.com/search/geo), [semantic queries](https://search.kizunasync.com/search/hybrid) and [exact filters](https://search.kizunasync.com/search/filters). In semantic mode you may pass an empty `q` with a nonzero query vector. The separate [page function](https://search.kizunasync.com/search/pages) accepts `options` and `page` even with a basic text configuration.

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
| `positions` | Matches in displayed text and varchar fields as zero-based character offsets and lengths. A fuzzy hit may have no literal span. [Partial word matching](https://search.kizunasync.com/search/matching#match-partial-words) also reports runs of matched letters. |

Results sort by descending score, then by the underlying primary key. The function runs with the caller’s [existing permissions](https://search.kizunasync.com/setup/permissions). Treat an error as a failed request and an empty array as a completed search with no visible matches.

## Match partial words

For short titles and labels, open **Partial words, location, vectors and filters** in Studio and enable **Match partial words on short labels**. In the CLI use `--fragments`. This adds a function that can match shortened words and common omissions when a PGroonga match alone would miss them.

| What someone types | Matched letters |
| --- | --- |
| `hdpones` | <mark>H</mark>ea<mark>dp</mark>h<mark>ones</mark> |
| `wire hdpones` | <mark>Wire</mark>less <mark>H</mark>ea<mark>dp</mark>h<mark>ones</mark> |
| `wir less` | <mark>Wir</mark>e<mark>less</mark> |
| `wir phones` | <mark>Wir</mark>eless Head<mark>phones</mark> |
| `wispeker` | <mark>Wi</mark>reless <mark>Spe</mark>a<mark>ker</mark> |

The extra pass examines the first 256 characters of a label with up to 32 words. It can scan rows, so measure response times on a staging copy of your catalog before enabling it. For long articles, start with PGroonga alone. Keep the field in results to receive [highlight positions](https://search.kizunasync.com/search/highlights).

## Handle corrected spellings

[PGroonga’s position function](https://pgroonga.github.io/reference/functions/pgroonga-match-positions-character.html) locates literal keywords. A fuzzy match can return an empty position array. Show the original label in that case. Test names containing emoji and combining characters before shipping a multilingual interface.

## Give one column more weight

A reader who searches for `winter` probably wants the story with Winter in its title ahead of a story that mentions winter once in the body.

In [Studio](https://search.kizunasync.com/studio), check **Search** for `title` and `body`. Open **Field weights** and set `title` to `5`. Leave `body` at `1`.

In the CLI, you can make the same choice at the prompts or include `--weights` in the plan.

```sh
npx kizunasearch plan --table articles --key id --search title,body --weights title:5,body:1 --out articles.sql
```

Here’s how that changes the order for `winter`.

| Title | Body | Points from matching fields |
| --- | --- | --- |
| A <mark>Winter</mark> Walk | The first day of <mark>winter</mark> | 6 |
| <mark>Winter</mark> | Notes from the trail | 5 |
| An Essay | How foxes survive <mark>winter</mark> | 1 |

A matching column contributes its weight once. PGroonga’s score breaks ties, then the primary key settles any remaining ties. The table shows field points, which are only part of the final score. In hybrid search, the weights change the order of the keyword list before it combines with the vector list. They have no effect on a vector-only query.

Use whole numbers from 1 through 100. Unlisted fields have weight 1. Leave every field at 1 for the default PGroonga ranking. To go back to that ranking on an existing table, select **Reset weights** or [edit the search](https://search.kizunasync.com/setup/lifecycle) with `--weights off`. Review and apply the migration before comparing the results.

## Keep a page sequence consistent

Keep the query, page settings, filters and user session unchanged between calls. Start again without a cursor when a user changes a filter or signs out. The cursor marks the last result or group you saw. If someone inserts a cheaper item ahead of a page sorted by price, you can still continue after the same product. The function checks row access on every request. If the last product disappears, its price changes or you lose access, start a new search. Other records can still move as the catalog changes.

| Page option | Behavior |
| --- | --- |
| `limit` | Returns 20 hits by default. Choose 1 to 100. |
| `group_by` | Keeps the first hit from each group, such as one product per brand. |
| `sort_by` | Orders by a field you included in results. Set `descending` to `true` to reverse it. |
| `facets` | Counts values in fields that your app can display. |
| `cursor` | Use the previous `next_cursor`. A null value in the response means you reached the end. |

For [semantic and hybrid search](https://search.kizunasync.com/search/hybrid), `count_scope` is `candidates`. It describes the combined candidate pool. For lexical search, `count_scope` is `matches` and `total` counts all eligible hits. The `groups` count reflects the optional grouping step.

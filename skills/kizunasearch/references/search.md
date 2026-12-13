# Query and rank results

KizunaSearch 0.1.1-alpha.1

## Arguments

| Argument | Type | Behavior |
| --- | --- | --- |
| `q` | text, required | Pass 1 to 80 characters after trimming surrounding spaces. Null, blank and overlong queries return an empty list. |
| `search_field` | text, optional | Defaults to all indexed fields. Supply a column name to target it. |
| `comparison` | text, optional | Defaults to `match`. For a specific numeric or timestamp field, use `lt`, `lte`, `gt` or `gte` for a range. |

An unknown field, incompatible comparison or value that cannot be parsed for the requested field returns no matches. Check the [type table](https://search.kizunasync.com/reference/types) for array, UUID and JSON inputs.

If you enabled [geosearch](https://search.kizunasync.com/search/geo), [vector search](https://search.kizunasync.com/search/hybrid), [exact filters](https://search.kizunasync.com/search/filters) or [word proximity](https://search.kizunasync.com/search/proximity), pass those settings in `options` as a JSON object. Semantic search also accepts an empty `q` if you supply a nonzero query vector. The separate [page function](https://search.kizunasync.com/search/pages) accepts `options` and `page` even for a basic text search.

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
| `score` | A basic search uses PGroonga’s score, which can be zero. [Field weights](https://search.kizunasync.com/search/ranking) and [reciprocal ranks](https://search.kizunasync.com/search/hybrid#combine-two-result-lists) change the scale. |
| `positions` | Each pair gives a zero-based character offset and a length for a displayed `text` or `varchar` field. A typo can match without a literal span. [Partial words](https://search.kizunasync.com/search/matching#match-partial-words) can produce several spans in one name. |
| `distance_m` | Functions that accept `options` also return this field. It’s the distance in meters when the request uses a location, or `null` when there’s no distance to report. |

By default, higher scores come first. The primary key breaks ties. For [nearby results](https://search.kizunasync.com/search/geo), you can sort by distance instead. The function runs with the caller’s [existing permissions](https://search.kizunasync.com/setup/permissions). Handle an error separately from an empty array, which means the search ran and found no visible matches.

## Match partial words

If people shorten names or add spaces in the middle of a word, open **Partial words, location, vectors and filters** in Studio. Turn on **Match partial words on short labels** or pass `--fragments` in the CLI. You can [compare these searches with the setting on and off](https://search.kizunasync.com/compare).

| What someone types | Matched letters |
| --- | --- |
| `hdpones` | <mark>H</mark>ea<mark>dp</mark>h<mark>ones</mark> |
| `wire hdpones` | <mark>Wire</mark>less <mark>H</mark>ea<mark>dp</mark>h<mark>ones</mark> |
| `wir less` | <mark>Wir</mark>e<mark>less</mark> |
| `wir phones` | <mark>Wir</mark>eless Head<mark>phones</mark> |
| `wispeker` | <mark>Wi</mark>reless <mark>Spe</mark>a<mark>ker</mark> |

Use this option for short labels. The extra check looks at the first 256 characters and skips labels that split into more than 32 parts in that span. It handles queries of 4 to 80 characters with letters, digits and spaces, up to four terms.

This check can scan rows. Measure response times on a staging copy of your catalog before you enable it. For long articles, start with PGroonga alone. Select **In results** for the field if you want [highlight positions](https://search.kizunasync.com/search/highlights).

## Handle corrected spellings

[PGroonga’s position function](https://pgroonga.github.io/reference/functions/pgroonga-match-positions-character.html) looks for literal keywords. A corrected spelling can match a row and still give you an empty list of positions. Show the original label in that case. For short names, [partial words](https://search.kizunasync.com/search/matching#match-partial-words) can recover the letters the user typed.

## Give one column more weight

Suppose you want an article titled “Winter” to appear above one that mentions winter only in the body.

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

Each matching field contributes its weight once. PGroonga’s score breaks ties, followed by the primary key. The table shows the points from the fields. Your final score also accounts for the PGroonga match.

In hybrid search, the weights affect the keyword order before the two lists combine. They have no effect on a vector-only query.

Use whole numbers from 1 through 100. Unlisted fields have weight 1. Leave every field at 1 for the default PGroonga ranking. To go back to that ranking on an existing table, select **Reset weights** or [edit the search](https://search.kizunasync.com/setup/lifecycle) with `--weights off`. Review and apply the migration before comparing the results.

## Keep a page sequence consistent

Use `next_cursor` to continue after the last result or group you received. Keep the query, filters, page settings and session the same. If someone changes a filter or signs out, leave out the cursor and start again.

The cursor marks a place in a changing catalog. If someone adds a cheaper product to a list sorted by price, you can still continue after the same product. If the last product disappears, its price changes or you lose access to it, request the first page again.

| Page option | Behavior |
| --- | --- |
| `limit` | Returns 20 hits by default. Choose 1 to 100. |
| `group_by` | Keeps the first hit from each group, such as one product per brand. |
| `sort_by` | Orders by a field you included in results. Set `descending` to `true` to reverse it. |
| `facets` | Counts values in fields that your app can display. |
| `cursor` | Use the previous `next_cursor`. A null value in the response means you reached the end. |

For a keyword search, `count_scope` is `matches` and `total` counts all visible matches. For [semantic or hybrid search](https://search.kizunasync.com/search/hybrid), `count_scope` is `candidates`, so the count covers only the rows considered for ranking. Use `groups` to show the count after grouping.

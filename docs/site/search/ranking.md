---
title: "Ranking and limits"
description: "Give a title more weight than a description, break ties and choose when to request a second page."
---

# Ranking and limits

The basic search function returns up to 20 results. Records that matched more of the typed words come first, then the closer matches, in the order described below. Keep the ID of each hit so users can choose between products with identical names.

For counts, custom sorting or a longer list, use [the page function](/search/pages). Advanced search uses each match’s position in the ranked list to compute a score. See [how hybrid ranking works](/search/hybrid#combine-two-result-lists).

## How results are ordered

The default indexed function sorts the matching records by these criteria, in order.

1. The number of typed words the record matched, in any field. More words come first.
2. How closely the words matched. A record whose words all matched as typed ranks first, and the last word may be the start of a longer word. Next comes a record that needed the start of an earlier word, then one that needed a [near spelling](/search/matching#typos).
3. The [weights](#give-one-column-more-weight) of the fields that matched, when at least one field has a weight other than 1.
4. The number of words that matched a whole word rather than only its start.
5. PGroonga’s score.
6. The primary key.

The basic function reports this order in `score`. A higher score means an earlier position, and the number only compares hits within one response. The page function and the functions with location, vector, filter or proximity settings return a reciprocal rank instead, as [hybrid ranking](/search/hybrid#combine-two-result-lists) explains. To keep only the records that matched every word, pass `matching: 'all'` in [the options](/search/matching#choose-how-many-words-must-match).

On a [customized table](/search/matching#customize-a-table), the lexical order starts with coverage, then the edits required, field weights and the number of exact words. The primary key breaks ties directly. Choose `tie_break: 'desc'` to put higher keys first. For example, three equally ranked Wireless products switch from Headphones first to Earbuds first in the [comparison](/compare). A page sort by a returned field still takes priority.

[Full tolerance](/search/matching#full-tolerance) counts a substring as a direct match. A whole word wins an otherwise equal tie. If only shared letters or digits match, results favor more covered terms, then field weights, then more distinct shared characters and finally the primary key.

## Give one column more weight

Suppose you want an article titled “Winter” to appear above one that mentions winter only in the body.

In [Studio](/studio), check **Search** for `title` and `body`. Open **Field weights** and select **Show Weight column**. In the table above, set the weight for `title` to `5` and leave `body` at `1`. Hiding the column keeps your weights. **Reset weights** sets them all back to `1`.

<DocImage src="/images/studio-weights.jpg" alt="The Weight column in the articles table shows 5 for title and 1 for body." />

In the CLI, you can make the same choice at the prompts or include `--weights` in the plan.

::: code-group

```sh [npm]
npx kizunasearch plan --table articles --key id --search title,body --weights title:5,body:1 --out articles.sql
```

```sh [pnpm]
pnpm dlx kizunasearch plan --table articles --key id --search title,body --weights title:5,body:1 --out articles.sql
```

```sh [yarn]
yarn dlx kizunasearch plan --table articles --key id --search title,body --weights title:5,body:1 --out articles.sql
```

```sh [bun]
bunx kizunasearch plan --table articles --key id --search title,body --weights title:5,body:1 --out articles.sql
```

:::

Here’s how that changes the order for `winter`.

| Title | Body | Points from matching fields |
| --- | --- | --- |
| A <mark>Winter</mark> Walk | The first day of <mark>winter</mark> | 6 |
| <mark>Winter</mark> | Notes from the trail | 5 |
| An Essay | How foxes survive <mark>winter</mark> | 1 |

When every field has weight 1, the order doesn’t depend on which fields matched. Once any field has another weight, each matching field adds its weight once, and every field without a weight adds 1. Weights reorder records that matched the same number of words equally closely, so a record that matched more words still comes first. Words matched whole, PGroonga’s score and the primary key break the remaining ties.

In hybrid search, the weights affect the keyword order before the two lists combine. They have no effect on a vector-only query.

Use whole numbers from 1 through 100. Unlisted fields have weight 1. Leave every field at 1 for the default ranking. To go back to that ranking on an existing table, select **Reset weights** or [edit the search](/setup/lifecycle) with `--weights off`. Review and apply the migration before comparing the results.

## Preserve ordering

If you want the five highest scores in a product search, you can ask Supabase to order and limit the response.

<ClientSetup platform="vanilla" />

```js
const { data, error } = await supabase
  .rpc('kizunasearch_products', { q: 'studio' })
  .order('score', { ascending: false })
  .order('id')
  .limit(5)

if (error) throw error
```

The function breaks ties using the original primary key type before it limits the results. This example sorts those hits again using the returned `id`, which is text. For equal scores, `10` can therefore appear before `2`. If you want to keep the database’s original order, take the first five hits in your app.

## Evaluate a change

Compare the first few results with the products you expect people to find. A score that works as a cutoff for one query may hide good matches for another. To drop partial matches, use `matching: 'all'` instead of a score cutoff.

The basic function returns up to 20 results. For a longer list, [request a page](/search/pages) with a limit of up to 100. Apply [filters](/search/filters) before counting or sorting.

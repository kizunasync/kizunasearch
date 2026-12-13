---
title: "Ranking and limits"
description: "Give a title more weight than a description, break ties and choose when to request a second page."
---

# Ranking and limits

The basic search function returns up to 20 results, highest PGroonga score first. If two rows tie, the primary key decides their order. Keep the ID of each hit so users can choose between products with identical names.

For counts, custom sorting or a longer list, use [the page function](/search/pages). Advanced search uses each match’s position in the ranked list to compute a score. See [how hybrid ranking works](/search/hybrid#combine-two-result-lists).

## Give one column more weight

Suppose you want an article titled “Winter” to appear above one that mentions winter only in the body.

In [Studio](/studio), check **Search** for `title` and `body`. Open **Field weights** and set `title` to `5`. Leave `body` at `1`.

<DocImage src="/images/studio-weights.jpg" alt="The articles table gives a title match five points and a body match one point." />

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

Each matching field contributes its weight once. PGroonga’s score breaks ties, followed by the primary key. The table shows the points from the fields. Your final score also accounts for the PGroonga match.

In hybrid search, the weights affect the keyword order before the two lists combine. They have no effect on a vector-only query.

Use whole numbers from 1 through 100. Unlisted fields have weight 1. Leave every field at 1 for the default PGroonga ranking. To go back to that ranking on an existing table, select **Reset weights** or [edit the search](/setup/lifecycle) with `--weights off`. Review and apply the migration before comparing the results.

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

Compare the first few results with the products you expect people to find. A score that works as a cutoff for one query may hide good matches for another.

The basic function returns up to 20 results. For a longer list, [request a page](/search/pages) with a limit of up to 100. Apply [filters](/search/filters) before counting or sorting.

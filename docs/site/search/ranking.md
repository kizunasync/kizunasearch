---
title: "Ranking and limits"
description: "Give a title more weight than a description, break ties and choose when to request a second page."
---

# Ranking and limits

Your function asks PGroonga to score the matching rows. It sorts by descending score and uses the table’s primary key for ties before returning at most 20 hits. When two products share a name, keep both IDs so a person can select the right one.

If your interface needs counts, sorting or a second page, use [facets and pagination](/search/pages). With advanced options, the function scores the position of each match in its candidate list. [Read how hybrid ranking works](/search/hybrid#combine-two-result-lists).

## Give one column more weight

A reader who searches for `winter` probably wants the story with Winter in its title ahead of a story that mentions winter once in the body.

In [Studio](/studio), check **Search** for `title` and `body`. Open **Field weights** and set `title` to `5`. Leave `body` at `1`.

<DocImage src="/images/studio-weights.jpg" alt="The articles table gives a title match five points and a body match one point." />

In the CLI, you can make the same choice at the prompts or include `--weights` in the plan.

::: code-group

```sh [npm]
npx kizunasearch plan --table articles --key id --search title,body --weights title:5,body:1 --out articles.sql
```

```sh [pnpm]
pnpm exec kizunasearch plan --table articles --key id --search title,body --weights title:5,body:1 --out articles.sql
```

```sh [yarn]
yarn kizunasearch plan --table articles --key id --search title,body --weights title:5,body:1 --out articles.sql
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

A matching column contributes its weight once. PGroonga’s score breaks ties, then the primary key settles any remaining ties. The table shows field points, which are only part of the final score. In hybrid search, the weights change the order of the keyword list before it combines with the vector list. They have no effect on a vector-only query.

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

The returned ID is text. Lexical ordering can place `10` before `2` when scores tie. The function itself breaks ties with the original key type before its limit. Decide which ordering you need when adapting this example.

## Evaluate a change

A relevance score is specific to the query and index. Compare the top results against a list of expected products. Avoid using a single score as a threshold across unrelated searches.

The basic function returns up to 20 results. For a longer list, [request a page](/search/pages) with a limit of up to 100. Apply [filters](/search/filters) before counting or sorting.

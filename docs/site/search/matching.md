---
title: "Typos and prefixes"
description: "Tune your test queries to the columns you chose and understand where PGroonga differs from the browser demonstration."
---

# Typos and prefixes

Start with a visible row in your own project. If its name is Wireless Headphones, first confirm that `headphones` finds it. Try `headpones` next. With both terms under the same session, you can tell a spelling problem from a visibility problem.

## How your function matches

The generated function trims surrounding spaces, escapes PGroonga query syntax and evaluates each selected full-text field (`text`, `varchar` or `text[]`) with a full query and a final prefix query. The prefix path lets a person start typing a word and see matches before they finish it. A term such as `headph` can find Headphones.

A row qualifies if a searched field matches. [Other types](/reference/types) use typed comparisons, JSON searches or array matches. For a multiword query, one field needs to satisfy the query. Words split across different columns can produce different results from words that appear together in a single field.

The migration passes a fuzzy distance ratio of `0.25` and an explicit index name to [pgroonga_condition](https://pgroonga.github.io/reference/functions/pgroonga-condition.html). Token length, script and tokenizer affect the outcome. A returned row may have no literal [highlight position](/search/highlights) when the match came from a correction.

If the right rows show up in the wrong order, [give the most important field more weight](/search/ranking#give-one-column-more-weight).

## Test the search people actually use

Collect a small set of exact names, misspellings, abbreviations and queries that should return nothing. Test signed-in and anonymous users separately if you support both. If an important term fails, check which field contains it and whether the caller can read that row. Inspect the [index definition](/setup/pgroonga) before changing the threshold.

## Match partial words

For short titles and labels, open **Partial words, location, vectors and filters** in Studio and enable **Match partial words on short labels**. In the CLI use `--fragments`. This adds a function that can match shortened words and common omissions when a PGroonga match alone would miss them.

| What someone types | Matched letters |
| --- | --- |
| `hdpones` | <mark>H</mark>ea<mark>dp</mark>h<mark>ones</mark> |
| `wire hdpones` | <mark>Wire</mark>less <mark>H</mark>ea<mark>dp</mark>h<mark>ones</mark> |
| `wir less` | <mark>Wir</mark>e<mark>less</mark> |
| `wir phones` | <mark>Wir</mark>eless Head<mark>phones</mark> |
| `wispeker` | <mark>Wi</mark>reless <mark>Spe</mark>a<mark>ker</mark> |

The extra pass examines the first 256 characters of a label with up to 32 words. It can scan rows, so measure response times on a staging copy of your catalog before enabling it. For long articles, start with PGroonga alone. Keep the field in results to receive [highlight positions](/search/highlights).

## Compare the playground

Try `head phones`, `headpphones` or `heapones` on the [homepage](/). Each finds four products with typo tolerance enabled. Try `wispeker` to see <mark>Wi</mark>reless <mark>Spe</mark>a<mark>ker</mark>. The homepage uses [an in-memory catalog](/reference/playground). In the [product example](/examples/playground), look for **Supabase Postgres** to see how the installed function handles the same request. Check your own names, spellings and row policies before rolling it out.

## Require literal words

On the page function, pass `options: { typo_tolerance: false }` for a literal search on text or varchar fields. Every word must match in the same field. The final word may be a prefix, so `wireless spe` can match <mark>Wireless</mark> <mark>Spe</mark>aker. This mode uses a word comparison and can cost more than an indexed lookup. Measure it against your own data. The regular search function also accepts this option when you enabled [advanced filters](/search/filters).

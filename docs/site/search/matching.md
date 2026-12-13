---
title: "Typos and prefixes"
description: "Check how a search handles typing errors, unfinished words and shortened names. See when partial matching helps."
---

# Typos and prefixes

Search for `headphones`, then try `headpones` with the same account. If the correct spelling finds Wireless Headphones, you know the row is visible. Now you can test how the search handles the missing h.

## How your function matches

For a `text`, `varchar` or `text[]` field, KizunaSearch checks the whole query and also treats the last term as a prefix. A shopper can find Headphones while they're still typing `headph`. The function trims spaces at the edges and escapes special punctuation with `pgroonga_query_escape`.

Supabase web search and PGroonga interpret some queries differently. In the [product comparison](/compare), both found the same 12 products for `headphones OR speaker`. Only Supabase web search treated the minus sign in `wireless -headphones` as an exclusion.

The function checks each field separately. For a query that requires two words, a product with one word in its name and the other in its description can be missing from the results. [Numbers, IDs, JSON and arrays](/reference/types) each have their own matching rules.

The migration passes a fuzzy distance ratio of `0.25` and an explicit index name to [pgroonga_condition](https://pgroonga.github.io/reference/functions/pgroonga-condition.html). Token length, script and tokenizer affect the outcome. A returned row may have no literal [highlight position](/search/highlights) when the match came from a correction.

If the right rows show up in the wrong order, [give the most important field more weight](/search/ranking#give-one-column-more-weight).

## Test the search people actually use

Try names people search for, common misspellings and a query you expect to return nothing. If you allow visitors to search, try each query before and after signing in. When a word goes missing, check the field it appears in, the user's read permissions and the [index definition](/setup/pgroonga).

## Match partial words

If people shorten names or add spaces in the middle of a word, open **Partial words, location, vectors and filters** in Studio. Turn on **Match partial words on short labels** or pass `--fragments` in the CLI. You can [compare these searches with the setting on and off](/compare).

| What someone types | Matched letters |
| --- | --- |
| `hdpones` | <mark>H</mark>ea<mark>dp</mark>h<mark>ones</mark> |
| `wire hdpones` | <mark>Wire</mark>less <mark>H</mark>ea<mark>dp</mark>h<mark>ones</mark> |
| `wir less` | <mark>Wir</mark>e<mark>less</mark> |
| `wir phones` | <mark>Wir</mark>eless Head<mark>phones</mark> |
| `wispeker` | <mark>Wi</mark>reless <mark>Spe</mark>a<mark>ker</mark> |

Use this option for short labels. The extra check looks at the first 256 characters and skips labels that split into more than 32 parts in that span. It handles queries of 4 to 80 characters with letters, digits and spaces, up to four terms.

This check can scan rows. Measure response times on a staging copy of your catalog before you enable it. For long articles, start with PGroonga alone. Select **In results** for the field if you want [highlight positions](/search/highlights).

## Compare the playground

Try `head phones`, `headpphones` or `heapones` on the [homepage](/). Each finds four products with typo tolerance on. Try `wispeker` to see <mark>Wi</mark>reless <mark>Spe</mark>a<mark>ker</mark>.

The homepage searches a [sample catalog](/reference/playground). The [product example](/examples/playground) labels the source of each response. For results from your own database, [test the installed function](/recipes/testing) with your data and permissions.

## Require literal words

On the page function, pass `options: { typo_tolerance: false }` for a literal search on text or varchar fields. Every word must match in the same field. The final word may be a prefix, so `wireless spe` can match <mark>Wireless</mark> <mark>Spe</mark>aker. This mode uses a word comparison and can cost more than an indexed lookup. Measure it against your own data. The regular search function also accepts this option when you enabled [advanced filters](/search/filters).

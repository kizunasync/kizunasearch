---
title: "Typos and prefixes"
description: "See how a search matches several words across fields, unfinished words, typos and dotted abbreviations, and how to make one call stricter."
---

# Typos and prefixes

Search for `headphones`, then try `headpones` with the same account. If the correct spelling finds Wireless Headphones, you know the row is visible. Now you can test how the search handles the missing h.

## How your function matches

The function splits the query at spaces and looks for each word in every field you selected under **Search**. A record that contains all the words comes first, even when they sit in different fields. In a contacts table that searches `first_name`, `last_name`, `company` and `office`, `ada neri sart` puts Ada Neri of Sartori SpA at the top, because `ada` matches the first name, `neri` the last name and `sart` the start of the company name.

A word can match a `text`, `varchar` or `text[]` field in three ways. The table lists them from the strongest to the weakest.

| How the word matches | Example |
| --- | --- |
| As typed. The last word of the query also counts as typed when it’s the start of a longer word, because people are usually still typing it. | `headph` finds Headphones. |
| As the start of a longer word, for any other word of the query | `liv morandini` finds Livia Morandini through `liv`. |
| As a near spelling | `mancino` finds Mancini. |

Text fields also match without their punctuation, so `srl` finds Acme S.R.L., Acme S.r.l., Acme SRL and Acme srl. In the same way, `damico` finds D'Amico and `annamaria` finds Anna-Maria. A word that mixes letters and digits, such as `AB12`, also matches a field that holds its letters and its digits as separate words, such as `AB warehouse 12`. Only a field that contains `AB12` itself counts as a [whole-word match](/search/ranking#how-results-are-ordered).

The query can have 1 to 80 characters after the function trims the spaces at its edges. The function skips words made only of punctuation and any word typed again, even in a different letter case, then reads the first 10 words that remain. Quotes, a leading minus sign and `OR` have no special meaning, so `wireless -headphones` still finds Wireless Headphones and `OR` counts as one more word to match. [Numbers, IDs, JSON and arrays](/reference/types) match the whole query by the rules of their type, and a match in one of those fields counts for every word.

If the right rows show up in the wrong order, check [how results are ordered](/search/ranking#how-results-are-ordered) and [give the most important field more weight](/search/ranking#give-one-column-more-weight).

## Typos

PGroonga can match a near spelling of a word with 4 or more characters. It allows one typo in a word of 4 to 7 characters and two typos in a longer word.

The function tries near spellings only when fewer records match every word as typed or as a start than the list can hold. The basic function holds 20 rows and the [page function](/search/pages) holds its `limit`. Within a field, PGroonga only looks for near spellings of a word that no row contains as typed. That keeps exact names at the top, so `rossi` finds Rossi and Rossini but never adds Rosso.

When no record matches every word, the last word gets one more chance if it’s made of 4 to 16 letters, or of 4 to 16 digits. It can then match the start of a longer word with one typo, which is how `sart` finds the office Santa Lucia Vecchia.

The migration adds a helper function, `ks_typos_products` for the `products` table, that passes each word’s distance ratio and the index name to [pgroonga_condition](https://pgroonga.github.io/reference/functions/pgroonga-condition.html). Token length, script and tokenizer affect the outcome, so test the misspellings your users actually type. A word matched through a typo or without its punctuation has no literal [highlight position](/search/highlights).

## Choose how many words must match

By default, `matching` is `fill`. The function first returns the records that matched every word. If there are fewer of them than the list can hold, it adds the records that matched fewer words, or matched them less closely, one group at a time while the list has room. Someone who misremembers one word still finds the right person near the top.

| `matching` | What the function returns |
| --- | --- |
| `fill` | The records that matched every word, then the closest partial matches until the list is full. This is the default. |
| `best` | Only the records tied with the best match. |
| `all` | Only the records that matched every word, in any field and at any level. |

In a [hybrid search](/search/hybrid), `matching` decides only which keyword matches count. The search by meaning can still add records that share no typed word with the query.

Pass the setting in `options`. The [JavaScript SDK](/sdk/javascript) and the other clients send the same object, so each screen of your app can choose its own setting.

<ClientSetup platform="vanilla" />

```js
const { data, error } = await supabase.rpc('kizunasearch_contacts', {
  q: 'livia moran sart',
  options: { matching: 'all' },
})

if (error) throw error
```

## Read the words a hit missed

Every hit includes `missing`, the list of typed words it didn’t match, in the order they were typed. The list is empty when the hit matched every word. For `livia moran sart`, Livia Morandini comes first with an empty list, and Livia Fiore follows with `["moran", "sart"]`. Show the list next to a partial match so people can tell why it appeared.

In browse and semantic mode the list is empty. In a [hybrid search](/search/hybrid), a hit found only by meaning lists every typed word.

## Choose the fields to search

Search the fields people expect a query to match, and no others. When you replace another search engine, copy the fields it queries, such as the `query_by` list of a Typesense search, from the app’s source code. Leave out helper columns that join several fields into one string, such as a `search_text` column built for the old engine. The function already matches each word in any searched field, and a joined column can add hits through a field the old search never queried, like a note or an internal code.

## Test the search people actually use

Try names people search for, common misspellings and a query you expect to return nothing. If you allow visitors to search, try each query before and after signing in. When a word goes missing, check the field it appears in, the user’s read permissions and the [index definition](/setup/pgroonga).

## Match partial words

If people shorten names or add spaces in the middle of a word, open **Partial words, location, vectors and filters** in Studio. Turn on **Match partial words on short labels** or pass `--fragments` in the CLI. You can [compare these searches with the setting on and off](/compare).

| What someone types | Matched letters |
| --- | --- |
| `hdpones` | <mark>H</mark>ea<mark>dp</mark>h<mark>ones</mark> |
| `wire hdpones` | <mark>Wire</mark>less <mark>H</mark>ea<mark>dp</mark>h<mark>ones</mark> |
| `wir less` | <mark>Wir</mark>e<mark>less</mark> |
| `wir phones` | <mark>Wir</mark>eless Head<mark>phones</mark> |
| `wispeker` | <mark>Wi</mark>reless <mark>Spe</mark>a<mark>ker</mark> |

Use this option for short labels. The function tries partial words only when no record matches every word as typed or as a start, and only while typo tolerance and prefixes are on. The extra check looks at the first 256 characters and skips labels that split into more than 32 parts in that span. It handles queries of 4 to 80 characters with letters, digits and spaces, up to four terms.

When nothing else matches, this check can scan rows. Measure response times on a staging copy of your catalog before you enable it. For long articles, start with PGroonga alone. Select **In results** for the field if you want [highlight positions](/search/highlights).

## Compare the playground

Try `head phones`, `headpphones` or `heapones` on the [homepage](/). Each finds four products with typo tolerance on. Try `wispeker` to see <mark>Wi</mark>reless <mark>Spe</mark>a<mark>ker</mark>.

The homepage searches a [sample catalog](/reference/playground) with a small model of the generated function. The model requires every word in the product name, so it leaves out the partial matches that `fill` adds. The [product example](/examples/playground) labels the source of each response. For results from your own database, [test the installed function](/recipes/testing) with your data and permissions.

## Require literal words

Pass `typo_tolerance: false` in `options` to turn off near spellings and partial words for one call. Words still match as typed or as the start of a longer word, so `wireless spe` finds <mark>Wireless</mark> <mark>Spe</mark>aker. Add `prefix: false` to require whole words, and `matching: 'all'` to drop the records that miss a word. Every generated function accepts these options, the basic function included.

| Option | Default | Effect |
| --- | --- | --- |
| `matching` | `fill` | Use `fill`, `best` or `all`, as described in [Choose how many words must match](#choose-how-many-words-must-match). |
| `typo_tolerance` | `true` | With `false`, a word matches only as typed or as the start of a longer word. |
| `prefix` | `true` | With `false`, every word must match a whole word, as typed or through a typo. |

Any other value, or a key the function doesn’t know, returns no rows. A search installed with a release before 0.1.1-alpha.2 rejects `matching` and `prefix` until you [rebuild it](/setup/lifecycle#upgrade-an-earlier-installation).

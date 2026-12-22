# Query and rank results

KizunaSearch 0.1.1-alpha.5

## Arguments

| Argument | Type | Behavior |
| --- | --- | --- |
| `q` | text, required | Pass 1 to 80 characters after trimming surrounding spaces. Null, blank and overlong queries return an empty list. |
| `search_field` | text, optional | Defaults to all indexed fields. Supply a column name to target it. |
| `comparison` | text, optional | Defaults to `match`. For a specific numeric or timestamp field, use `lt`, `lte`, `gt` or `gte` for a range. |
| `options` | jsonb, optional | Defaults to `{}`. Set `matching`, `typo_tolerance` and `prefix` to [choose how words match](https://search.kizunasync.com/search/matching#require-literal-words) for this call. On a [customized installation](https://search.kizunasync.com/search/matching#customize-a-table), `options.tuning` overrides the table settings. For [Full tolerance](https://search.kizunasync.com/search/matching#full-tolerance), send `{"tuning":{"full_tolerance":true}}` as `options` to a v6 function. Unknown top-level keys return no matches. Invalid tuning keys or values on that installation raise SQLSTATE `22023`. |

An unknown field, incompatible comparison or value that cannot be parsed for the requested field returns no matches. Check the [type table](https://search.kizunasync.com/reference/types) for array, UUID and JSON inputs.

If you enabled [geosearch](https://search.kizunasync.com/search/geo), [vector search](https://search.kizunasync.com/search/hybrid), [request filters](https://search.kizunasync.com/search/filters) or [word proximity](https://search.kizunasync.com/search/proximity), pass those settings in `options` too. Semantic search also accepts an empty `q` if you supply a nonzero query vector. The separate [page function](https://search.kizunasync.com/search/pages) takes the same `options` plus `page`.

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
| `score` | A number that follows the [ranked order](https://search.kizunasync.com/search/ranking#how-results-are-ordered). Compare it only within one response. The page function and the functions with location, vector, filter or proximity settings return a [reciprocal rank](https://search.kizunasync.com/search/hybrid#combine-two-result-lists) instead. |
| `positions` | Each pair gives a zero-based character offset and a length for a displayed `text` or `varchar` field. A correction can lack a literal span. With `tuning.highlights` set to `token`, the function marks the matching token in the original text. Full tolerance marks each matching substring or fallback character. [Partial words](https://search.kizunasync.com/search/matching#match-partial-words) can produce several spans in one name. |
| `distance_m` | Functions with location, vector, filter or proximity settings also return this field. It’s the distance in meters when the request uses a location, or `null` when there’s no distance to report. |
| `missing` | The typed words this hit didn’t match, in the order they were typed. It’s empty when the hit matched every word and in browse mode. See [the words a hit missed](https://search.kizunasync.com/search/matching#read-the-words-a-hit-missed). |

Hits arrive in [ranked order](https://search.kizunasync.com/search/ranking#how-results-are-ordered), and the primary key breaks ties. For [nearby results](https://search.kizunasync.com/search/geo), you can sort by distance instead. The function runs with the caller’s [existing permissions](https://search.kizunasync.com/setup/permissions). Handle an error separately from an empty array, which means the search ran and found no visible matches.

The JavaScript client on `main` rejects hits with a missing score or highlight positions outside the returned text. The client published as `0.1.1-alpha.5` can accept both, so check those fields before rendering results if you use that version.

If you mock a [page](https://search.kizunasync.com/search/pages) in a test, include `hits`, `total`, `groups`, `count_scope`, `facets` and `next_cursor`. Use `null` for the last page’s cursor.

## Customize a table

In [Studio](https://search.kizunasync.com/studio), open **Matching mode** and select **Enable custom matching**. Review and apply the migration. Your app can then pass any of the settings below in [`options.tuning`](#override-one-request) for a single search or page. On a new table, the Studio switch is equivalent to `--tuning '{}'`.

To change the defaults for every caller, use the CLI or a saved configuration. Studio keeps installed defaults for the columns you leave in Search. For an existing installation, [edit its saved configuration](https://search.kizunasync.com/setup/lifecycle#change-what-matches) and review the migration.

This example lets shoppers finish typing the last word. It allows two edits in a word of seven letters, disables prefixes and typos on the SKU and drops a trailing word only when the full query finds nothing.

```sh
npx kizunasearch plan --table products --key id --search name,sku --return name,sku \
  --tuning '{"prefix":"last","min_len_two_typos":7,"matching":"drop","fields":{"sku":{"prefix":false,"max_typos":0}}}' \
  --out search.sql
```

Use the same object for `tuning` in a saved configuration. Pass `{}` to select the defaults in this table. Omitting `tuning` on a new installation keeps the [indexed behavior](#how-your-function-matches). The configurable function compares normalized tokens across visible text and can scan rows. It requires UTF-8 and [fuzzystrmatch](https://www.postgresql.org/docs/17/fuzzystrmatch.html) in the `extensions` schema. Measure common queries, misses and broad prefixes on a staging copy before rollout.

| Setting | Default with tuning enabled | Effect |
| --- | --- | --- |
| `matching` | `"drop"` | Try a shorter query when too few rows match. Choose `"all"` for every word, `"best"` for the strongest group or `"fill"` to add partial groups while the first page has room. |
| `prefix` | `"last"` | Accept the start of the last positive word. Use `true` for every word or `false` for whole words. |
| `full_tolerance` | `false` | [Match inside words](#full-tolerance) and try individual letters or digits if no row matches. |
| `min_len_one_typo`, `min_len_two_typos` | `4`, `7` | Minimum normalized lengths for one and two edits. Both accept integers from 1 to 80. The first cannot exceed the second. |
| `max_typos` | `2` | Cap the number of insertions, deletions or substitutions at 0, 1 or 2 per word. An adjacent swap costs two edits. |
| `numeric_typos` | `true` | Set to `false` for exact digits in text. A separate prefix rule still applies. Typed numeric columns keep their [comparison rules](https://search.kizunasync.com/reference/types). |
| `typo_tokens_threshold` | `1` | If fewer rows cover the query, allow one edit, then two if still needed. Use 0 to disable correction. |
| `drop_tokens_threshold` | `1` | Stop shortening the query when it reaches this many rows. Use 0 to require all words in `drop` mode. |
| `drop_tokens_mode` | `"right_to_left"` | Remove trailing terms first. `"left_to_right"` removes leading terms. `"both_sides"` combines the prefix and suffix of each length. |
| `split_join` | `"fallback"` | Compare a word with two adjacent words in the same value, or two typed words with one stored word, after a miss. Use `"always"` or `"off"` to change when this runs. |
| `punctuation` | `"join"` | Remove punctuation inside each word. `"split"` treats it as a boundary and `"keep"` keeps it in the token. |
| `accents` | `"fold"` | Ignore combining accents in the U+0300–U+036F range after decomposition. Use `"preserve"` to distinguish them. Both modes ignore case. |
| `operators` | `true` | Require a quoted word or adjacent phrase and exclude an exact word or phrase after `-`. Set to `false` to process these characters as ordinary punctuation. |
| `highlights` | `"token"` | Mark whole matching tokens, or the matched letters for Full tolerance. `"literal"` looks for the typed spelling. `"off"` returns empty ranges. |
| `tie_break` | `"asc"` | Use `"desc"` to reverse the primary key order among equally ranked lexical hits. |
| `max_candidates` | `0` | Limit the distinct prefix and corrected spellings per term. Zero keeps them all. Exact spellings remain eligible. |
| `fields` | `{}` | Override `prefix`, `full_tolerance` and `max_typos` by searched `text`, `varchar` or `text[]` column name. |

Both thresholds and `max_candidates` accept integers from 0 to 100. They count visible matches or spellings before pagination. Candidate selection favors fewer edits, then spellings found in more rows and finally the spelling itself. If no shorter query reaches the drop threshold, the largest nonempty result wins, with the longer query winning ties.

New configurations use `min_len_one_typo` and `min_len_two_typos`. The CLI and updated functions also accept `min_len_1typo` and `min_len_2typo` from older callers. Use only one spelling per cutoff in each object, even when both values would agree. The engine supports up to two edits.

### Choose settings for a project

Start with the words users actually type. Keep a few examples where the correct result is an empty list.

| Project | Starting settings | What to verify |
| --- | --- | --- |
| Company directory | `{"punctuation":"join","accents":"fold","min_len_two_typos":7,"matching":"drop"}` | `sas` finds `S.A.S.` and an unknown last word does not remove a good company match. |
| Email lookup | `{"punctuation":"split","max_typos":0,"split_join":"off"}` | A domain can match by itself. If that exposes information your users should not discover, exclude the email column. |
| Product picker | `{"matching":"all","prefix":"last","fields":{"sku":{"prefix":false,"max_typos":0}}}` | A name can be unfinished while the SKU must match a whole token. Use a typed equality filter for exact column equality. |
| Name search | `{"fields":{"name":{"full_tolerance":true}}}` | `reless` finds Wireless in `name`. Other fields keep their usual rules. |
| Command palette | `{"matching":"fill","prefix":true,"highlights":"token"}` | A partial hit lists the missing terms and marks the matched word. Check how the total changes with the page size. |

Callers can change these search preferences. Keep access restrictions in [row policies and grants](https://search.kizunasync.com/setup/permissions).

## Full tolerance

Type `reless` in the [product example](https://search.kizunasync.com/examples/playground?q=reless). You’ll see Wireless Headphones, Wireless Speaker and Wireless Earbuds. Full tolerance finds the six letters inside Wireless even with spelling correction off.

The public product demos start with Full tolerance on. **Your tables start with it off.** The function needs custom matching with a `KizunaSearch:v6` marker. For an older function, [regenerate and review the migration](https://search.kizunasync.com/setup/lifecycle#change-what-matches) before sending the new settings.

### Enable it for a table

If you used [Studio](https://search.kizunasync.com/studio) to install custom matching, you can [turn on Full tolerance in the app](#enable-it-for-one-query) without another migration. To make it the default for every caller on a new table, use the CLI.

```sh
npx kizunasearch plan --table products --key id --search name --return name \
  --tuning '{"full_tolerance":true}' --out search.sql
```

[Review and apply the migration](https://search.kizunasync.com/setup/deployment) before testing. If only one screen needs Full tolerance, install with `--tuning '{}'` and enable it in that request. An existing table can keep its other custom settings.

### Enable it for one query

```js
const options = { tuning: { full_tolerance: true } }
const hits = await products.search('reless', { field: 'name', options })
const results = await products.page('es', { field: 'name', options, page: { limit: 5 } })
```

For a direct Supabase call, pass the same `options` to `kizunasearch_products` or `kizunasearch_products_page`. Set `full_tolerance` to `false` to turn it off for this request. A field override takes priority over the table setting. If the table already enables it for `name`, send `{ tuning: { fields: { name: { full_tolerance: false } } } }` as the options to disable it there.

### What counts as a match

| Query | What you see in the sample catalog |
| --- | --- |
| `s` | 64 product names match. The first is Wirele<mark>s</mark><mark>s</mark> Headphone<mark>s</mark>. |
| `es` | 10 match, including Wirel<mark>es</mark>s Headphon<mark>es</mark>. |
| `reless` | 3 match. The first name starts with Wi<mark>reless</mark>. |
| `qqsqq` | No word matches. The function tries the individual letters and finds names containing s. |

Full tolerance searches inside each normalized word. The punctuation and accent settings still apply. It works independently of `prefix`, `max_typos` and `typo_tolerance`. A matching substring counts as a direct match. The spelling limit `max_candidates` does not cap these matches.

After the configured spelling, split, fragment and word dropping rules run, the function tries shared letters or digits **only if no eligible row matched**. Filters and row policies apply before this decision. The fallback uses only fields with Full tolerance enabled. A row must share a character with each term for `matching: 'all'` or `matching: 'drop'` with a zero drop threshold. Other modes allow a shared character from any positive term. The fallback skips queries with a required quoted phrase. Excluded words still rule out rows. No shared letters or digits means the list can still be empty.

Use this for discovery on short names. For an exact identifier, use an [equality filter](https://search.kizunasync.com/search/filters). Matching on a single letter can return most of a table. Measure a common letter, a miss and a filtered search with each role. Use [pages](https://search.kizunasync.com/search/pages) to see the total and restart at page one after changing a setting.

## Override one request

After installing custom matching, pass only the settings this screen changes to `search` or `page`. See [SDK examples for each setting](https://search.kizunasync.com/sdk/javascript#matching-examples). The function merges `options.tuning` into the installed defaults, including individual properties inside `fields`. An explicit top-level `options.prefix` applies across all fields. Top-level `options.matching` overrides the nested mode, and `options.typo_tolerance: false` disables spelling correction and the optional fragment pass.

```js
const options = {
  tuning: { matching: 'all', prefix: false, full_tolerance: false, max_typos: 0, split_join: 'off' },
}
const result = await products.page('wireless headphones', {
  field: 'name', options, page: { limit: 5 },
})
```

For a direct RPC, send that same `options` object. Invalid nested settings raise `Invalid search tuning`. Check the installed configuration first. An older function can return an empty list for an unknown option.

## What changes in the results

With `drop`, `wireless headphones` returns the one product that matches both words in the [example catalog](https://search.kizunasync.com/compare). With `fill`, the same request returns six. For `wireless zzzzz`, dropping the last word leaves three products. The earlier word keeps its original prefix rule. A value such as `SMART SQUAD` can match `smartsquad` when joining is enabled. Two fields or separate elements of an array never form a joined token.

With `join`, `S.A.S.` becomes `sas` and `hello@sample.invalid` becomes one token. A search for `sample` misses that address. Choose `split` if the domain should match. For accent-sensitive searches, disable typo correction too if a missing accent should rule out a hit.

Quotes require a complete normalized phrase in one field. `wireless -headphones` excludes Headphones even after fallback. An exclusion alone returns no lexical hits. The configurable path accepts up to ten distinct positive terms, counting a quoted phrase as one. Longer queries return no matches. It keeps the 80-character input limit.

## How your function matches

The following sections describe an installation without `tuning`.

The function splits the query at spaces and looks for each word in every field you selected under **Search**. A record that contains all the words comes first, even when they sit in different fields. In a contacts table that searches `first_name`, `last_name`, `company` and `office`, `ada neri sart` puts Ada Neri of Sartori SpA at the top, because `ada` matches the first name, `neri` the last name and `sart` the start of the company name.

A word can match a `text`, `varchar` or `text[]` field in three ways. The table lists them from the strongest to the weakest.

| How the word matches | Example |
| --- | --- |
| As typed. The last word of the query also counts as typed when it’s the start of a longer word, because people are usually still typing it. | `headph` finds Headphones. |
| As the start of a longer word, for any other word of the query | `liv morandini` finds Livia Morandini through `liv`. |
| As a near spelling | `mancino` finds Mancini. |

Text fields also match without their punctuation, so `srl` finds Acme S.R.L., Acme S.r.l., Acme SRL and Acme srl. In the same way, `damico` finds D'Amico and `annamaria` finds Anna-Maria. A word that mixes letters and digits, such as `AB12`, also matches a field that holds its letters and its digits as separate words, such as `AB warehouse 12`. Only a field that contains `AB12` itself counts as a [whole-word match](https://search.kizunasync.com/search/ranking#how-results-are-ordered).

The query can have 1 to 80 characters after the function trims the spaces at its edges. The function skips words made only of punctuation and any word typed again, even in a different letter case, then reads the first 10 words that remain. Quotes, a leading minus sign and `OR` have no special meaning, so `wireless -headphones` still finds Wireless Headphones and `OR` counts as one more word to match. [Numbers, IDs, JSON and arrays](https://search.kizunasync.com/reference/types) match the whole query by the rules of their type, and a match in one of those fields counts for every word.

If the right rows show up in the wrong order, check [how results are ordered](https://search.kizunasync.com/search/ranking#how-results-are-ordered) and [give the most important field more weight](https://search.kizunasync.com/search/ranking#give-one-column-more-weight).

## Typos

PGroonga can match a near spelling of a word with 4 or more characters. It allows one typo in a word of 4 to 7 characters and two typos in a longer word.

The function tries near spellings only when fewer records match every word as typed or as a start than the list can hold. The basic function holds 20 rows and the [page function](https://search.kizunasync.com/search/pages) holds its `limit`. Within a field, PGroonga only looks for near spellings of a word that no row contains as typed. That keeps exact names at the top, so `rossi` finds Rossi and Rossini but never adds Rosso.

When no record matches every word, the last word gets one more chance if it’s made of 4 to 16 letters, or of 4 to 16 digits. It can then match the start of a longer word with one typo, which is how `sart` finds the office Santa Lucia Vecchia.

The migration adds a helper function, `ks_typos_products` for the `products` table, that passes each word’s distance ratio and the index name to [pgroonga_condition](https://pgroonga.github.io/reference/functions/pgroonga-condition.html). Token length, script and tokenizer affect the outcome, so test the misspellings your users actually type. A word matched through a typo or without its punctuation has no literal [highlight position](https://search.kizunasync.com/search/highlights).

## Choose how many words must match

On the standard installation, `matching` defaults to `fill`. [Custom matching](#customize-a-table) defaults to `drop`. The function first returns the records that matched every word. If there are fewer of them than the list can hold, it adds the records that matched fewer words, or matched them less closely, one group at a time while the list has room. Someone who misremembers one word still finds the right person near the top.

| `matching` | What the function returns |
| --- | --- |
| `fill` | The records that matched every word, then the closest partial matches until the list is full. |
| `best` | Only the records tied with the best match. |
| `drop` | On a customized table, shorten the query until enough rows match. The page size does not affect that decision. |
| `all` | Only the records that matched every word, in any field and at any level. |

In a [hybrid search](https://search.kizunasync.com/search/hybrid), `matching` decides only which keyword matches count. The search by meaning can still add records that share no typed word with the query.

Pass the setting in `options`. The [JavaScript SDK](https://search.kizunasync.com/sdk/javascript) and the other clients send the same object, so each screen of your app can choose its own setting.

**Initialize Supabase in supabase.js**

In a Vite app, set both variables in .env.local using your project’s Connect dialog. Create this client once in a module.

```js
import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!url || !key) {
  throw new Error('Set the Supabase URL and publishable key.')
}

export const supabase = createClient(url, key)
```

```js
const { data, error } = await supabase.rpc('kizunasearch_contacts', {
  q: 'livia moran sart',
  options: { matching: 'all' },
})

if (error) throw error
```

## Read the words a hit missed

Every hit includes `missing`, the list of typed words it didn’t match, in the order they were typed. The list is empty when the hit matched every word. For `livia moran sart`, Livia Morandini comes first with an empty list, and Livia Fiore follows with `["moran", "sart"]`. Show the list next to a partial match so people can tell why it appeared.

In browse and semantic mode the list is empty. In a [hybrid search](https://search.kizunasync.com/search/hybrid), a hit found only by meaning lists every typed word.

## Choose the fields to search

Search the fields people expect a query to match, and no others. When you replace another search engine, copy the fields it queries, such as the `query_by` list of a Typesense search, from the app’s source code. Leave out helper columns that join several fields into one string, such as a `search_text` column built for the old engine. The function already matches each word in any searched field, and a joined column can add hits through a field the old search never queried, like a note or an internal code.

## Match partial words

If people shorten names or add spaces in the middle of a word, open **Partial words, location, vectors and filters** in Studio. Turn on **Match partial words on short labels** or pass `--fragments` in the CLI. You can [compare these searches with the setting on and off](https://search.kizunasync.com/compare).

| What someone types | Matched letters |
| --- | --- |
| `hdpones` | <mark>H</mark>ea<mark>dp</mark>h<mark>ones</mark> |
| `wire hdpones` | <mark>Wire</mark>less <mark>H</mark>ea<mark>dp</mark>h<mark>ones</mark> |
| `wir less` | <mark>Wir</mark>e<mark>less</mark> |
| `wir phones` | <mark>Wir</mark>eless Head<mark>phones</mark> |
| `wispeker` | <mark>Wi</mark>reless <mark>Spe</mark>a<mark>ker</mark> |

Use this option for short labels. The function tries partial words only when no record matches every word as typed or as a start, and only while typo tolerance and prefixes are on. The extra check looks at the first 256 characters and skips labels that split into more than 32 parts in that span. It handles queries of 4 to 80 characters with letters, digits and spaces, up to four terms.

When nothing else matches, this check can scan rows. Measure response times on a staging copy of your catalog before you enable it. For long articles, start with PGroonga alone. Select **In results** for the field if you want [highlight positions](https://search.kizunasync.com/search/highlights).

## Require literal words

Pass `typo_tolerance: false` in `options` to turn off near spellings and partial words for one call. Words still match as typed or as the start of a longer word, so `wireless spe` finds <mark>Wireless</mark> <mark>Spe</mark>aker. Add `prefix: false` to require whole words, and `matching: 'all'` to drop the records that miss a word. Every generated function accepts these options, the basic function included.

| Option | Default | Effect |
| --- | --- | --- |
| `matching` | `fill` | Use `fill`, `best` or `all`, as described in [Choose how many words must match](#choose-how-many-words-must-match). |
| `typo_tolerance` | `true` | With `false`, a word matches only as typed or as the start of a longer word. |
| `prefix` | `true` | With `false`, every word must match a whole word, as typed or through a typo. |

Any other value, or a key the function doesn’t know, returns no rows. A search installed with a release before 0.1.1-alpha.2 rejects `matching` and `prefix` until you [rebuild it](https://search.kizunasync.com/setup/lifecycle#upgrade-an-earlier-installation).

## Handle corrected spellings

[PGroonga’s position function](https://pgroonga.github.io/reference/functions/pgroonga-match-positions-character.html) looks for literal keywords. A corrected spelling can match a row and still give you an empty list of positions, and so can a word matched without its inner punctuation, such as `srl` in `S.R.L.`. Show the original label in that case. Quotes and other punctuation around a typed word don’t affect its positions, so `"wireless headphones"` still marks both words. For short names, [partial words](https://search.kizunasync.com/search/matching#match-partial-words) can recover the letters the user typed.

With [search settings enabled](https://search.kizunasync.com/search/matching#customize-a-table), `highlights: 'token'` marks the entire source token, including a matched prefix or a corrected spelling. For `headpones` in Wireless Headphones, the range is `[9, 10]`. A joined match for `wirelessheadphones` spans both words and the space. Choose `'literal'` for typed spelling only or `'off'` for empty ranges. The function only returns positions for searchable scalar text fields you also return.

With [Full tolerance](https://search.kizunasync.com/search/matching#full-tolerance) and `highlights: 'token'`, a match inside a word marks just the matching letters. For `s` in Wireless Headphones, keep the adjacent spans in `[[6, 1], [7, 1], [18, 1]]`. For `es`, use `[[5, 2], [17, 2]]`. A fallback can mark single letters even when the typed word is absent. Literal highlighting can leave that fallback unmarked.

## How results are ordered

The default indexed function sorts the matching records by these criteria, in order.

1. The number of typed words the record matched, in any field. More words come first.
2. How closely the words matched. A record whose words all matched as typed ranks first, and the last word may be the start of a longer word. Next comes a record that needed the start of an earlier word, then one that needed a [near spelling](https://search.kizunasync.com/search/matching#typos).
3. The [weights](#give-one-column-more-weight) of the fields that matched, when at least one field has a weight other than 1.
4. The number of words that matched a whole word rather than only its start.
5. PGroonga’s score.
6. The primary key.

The basic function reports this order in `score`. A higher score means an earlier position, and the number only compares hits within one response. The page function and the functions with location, vector, filter or proximity settings return a reciprocal rank instead, as [hybrid ranking](https://search.kizunasync.com/search/hybrid#combine-two-result-lists) explains. To keep only the records that matched every word, pass `matching: 'all'` in [the options](https://search.kizunasync.com/search/matching#choose-how-many-words-must-match).

On a [customized table](https://search.kizunasync.com/search/matching#customize-a-table), the lexical order starts with coverage, then the edits required, field weights and the number of exact words. The primary key breaks ties directly. Choose `tie_break: 'desc'` to put higher keys first. For example, three equally ranked Wireless products switch from Headphones first to Earbuds first in the [comparison](https://search.kizunasync.com/compare). A page sort by a returned field still takes priority.

[Full tolerance](https://search.kizunasync.com/search/matching#full-tolerance) counts a substring as a direct match. A whole word wins an otherwise equal tie. If only shared letters or digits match, results favor more covered terms, then field weights, then more distinct shared characters and finally the primary key.

## Give one column more weight

Suppose you want an article titled “Winter” to appear above one that mentions winter only in the body.

In [Studio](https://search.kizunasync.com/studio), check **Search** for `title` and `body`. Open **Field weights** and select **Show Weight column**. In the table above, set the weight for `title` to `5` and leave `body` at `1`. Hiding the column keeps your weights. **Reset weights** sets them all back to `1`.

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

When every field has weight 1, the order doesn’t depend on which fields matched. Once any field has another weight, each matching field adds its weight once, and every field without a weight adds 1. Weights reorder records that matched the same number of words equally closely, so a record that matched more words still comes first. Words matched whole, PGroonga’s score and the primary key break the remaining ties.

In hybrid search, the weights affect the keyword order before the two lists combine. They have no effect on a vector-only query.

Use whole numbers from 1 through 100. Unlisted fields have weight 1. Leave every field at 1 for the default ranking. To go back to that ranking on an existing table, select **Reset weights** or [edit the search](https://search.kizunasync.com/setup/lifecycle) with `--weights off`. Review and apply the migration before comparing the results.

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

The [`matching` option](https://search.kizunasync.com/search/matching#choose-how-many-words-must-match) decides which records count. With the default `fill`, the function adds groups of partial matches only while the first page has room, and keeps every record of the groups it added. `total` counts all of them. Pass `matching: 'all'` to count only the records that matched every word, and read each hit’s `missing` list to see which words a partial match lacks. The room on the first page is counted in records before `group_by` keeps one hit per value, so a grouped first page can show fewer hits than `limit` when several of the closest records share a value.

On a [customized table](https://search.kizunasync.com/search/matching#customize-a-table), `matching: 'drop'` uses fixed thresholds. Switching from five to twenty hits per page keeps the same total for an unchanged query, caller and dataset. Start a fresh cursor sequence whenever you change the settings or page size. In `fill` mode, a larger page can admit another group of partial matches and change the total.

---
title: "Render highlights"
description: "Convert the positions returned by your KizunaSearch function into safe, visible highlights in the original text."
---

# Render highlights

Search for `headphones` in Wireless <mark>Headphones</mark>. The pair `[9, 10]` in `hit.positions.name` tells you to skip nine Unicode code points and mark the next ten. The second number is the length of the match.

## Render a field

Pair each value with its own positions. For a product name, pass `hit.fields.name` and `hit.positions.name` to `segments`. It splits the original string into matched and unmatched pieces, including text that contains emoji.

```js
import { segments } from 'kizunasearch'

function renderMatches(element, text, positions = []) {
  const nodes = segments(text ?? '', positions).map(({ text, matched }) => {
    if (!matched) return document.createTextNode(text)
    const mark = document.createElement('mark')
    mark.textContent = text
    return mark
  })
  element.replaceChildren(...nodes)
}
```

Call `renderMatches(label, hit.fields.name, hit.positions.name)` with a DOM element you own. Text nodes preserve characters such as angle brackets without treating a product label as markup.

## Handle corrected spellings

[PGroonga’s position function](https://pgroonga.github.io/reference/functions/pgroonga-match-positions-character.html) looks for literal keywords. A corrected spelling can match a row and still give you an empty list of positions, and so can a word matched without its inner punctuation, such as `srl` in `S.R.L.`. Show the original label in that case. Quotes and other punctuation around a typed word don’t affect its positions, so `"wireless headphones"` still marks both words. For short names, [partial words](/search/matching#match-partial-words) can recover the letters the user typed.

With [search settings enabled](/search/matching#customize-a-table), `highlights: 'token'` marks the entire source token, including a matched prefix or a corrected spelling. For `headpones` in Wireless Headphones, the range is `[9, 10]`. A joined match for `wirelessheadphones` spans both words and the space. Choose `'literal'` for typed spelling only or `'off'` for empty ranges. The function only returns positions for searchable scalar text fields you also return.

With [Full tolerance](/search/matching#full-tolerance) and `highlights: 'token'`, a match inside a word marks just the matching letters. For `s` in Wireless Headphones, keep the adjacent spans in `[[6, 1], [7, 1], [18, 1]]`. For `es`, use `[[5, 2], [17, 2]]`. A fallback can mark single letters even when the typed word is absent. Literal highlighting can leave that fallback unmarked.

## Follow a match across words

With `--fragments` enabled, a search for `wispeker` returns `[[0, 2], [9, 3], [13, 3]]` for <mark>Wi</mark>reless <mark>Spe</mark>a<mark>ker</mark>. Keep the full label and highlight only those three ranges.

The [playground API](/reference/playground) uses a different format. In `name_ranges` the second number is the exclusive end, so the same highlights use `[[0, 2], [9, 12], [13, 16]]`. To reuse that renderer with a database result, add each length to its starting position first.

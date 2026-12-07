---
title: "Render highlights"
description: "Convert the positions returned by your KizunaSearch function into safe, visible highlights in the original text."
---

# Render highlights

For a row named Wireless Headphones, search for `headphones`. The generated function returns `hit.positions.name` with the pair `[9, 10]`. The first number is the starting position and the second is the **length** in characters. Adding them gives the exclusive end at 19.

## Render a field

Use the positions belonging to the field you display. For `headphones`, the label should read Wireless <mark>Headphones</mark>. Work in Unicode code points and keep the string unchanged until you have split it into parts.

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

[PGroonga’s position function](https://pgroonga.github.io/reference/functions/pgroonga-match-positions-character.html) locates literal keywords. A fuzzy match can return an empty position array. Show the original label in that case. Test names containing emoji and combining characters before shipping a multilingual interface.

## Follow a match across words

With `--fragments` enabled, `wispeker` returns `[[0, 2], [9, 3], [13, 3]]` for <mark>Wi</mark>reless <mark>Spe</mark>a<mark>ker</mark> in Postgres. Skip the missing letters when you render the label.

The separate [playground API](/reference/playground) returns `name_ranges` as start and exclusive end. For `wispeker`, it marks <mark>Wi</mark>reless <mark>Spe</mark>a<mark>ker</mark> with `[[0, 2], [9, 12], [13, 16]]`. When adapting playground code for your project, convert the second value from the generated function’s length to an end before slicing.

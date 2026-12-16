---
title: "Verify your search"
description: "Check the installed function with real application sessions and make sure a private result stays private."
---

# Verify your search

Choose a staging project with two test accounts. Find a word unique to a row that account A can read and account B cannot. Choose a second word from a row both accounts can read. Keep the terms and results in your test environment.

## Check permissions first

Sign in as each account in a separate browser profile. Run the same two queries through [your application client](/sdk/javascript). Check the IDs as well as the visible labels.

| Query | Account A | Account B |
| --- | --- | --- |
| Shared word | Includes the shared row | Includes the shared row |
| Restricted word | Includes A’s row | Omits A’s row |

Sign out and repeat both searches. By default, visitors can’t call the function, so expect a permissions error. If you granted `anon` access, check which rows its read policies allow. An empty list means the call succeeded and found no visible matches.

## Check matching and updates

1. Try a full word in a selected text field, then a prefix and a misspelling. Record the actual matches and [positions](/search/highlights).
2. Search for a word that appears only in a field you included for display. That word alone shouldn’t bring up the row.
3. For an ID, number or time, supply `search_field` and a [typed value](/reference/types). Check a boundary value before and after changing `lte` to `lt`.
4. In a disposable test record you control, edit the searchable value through the application. Once the write commits, search for the new term. Verify that a second account still sees only permitted rows.

## Compare search settings

Start with an unchanged query and session. Record the ordered IDs, total, `positions` and `missing`. Change one [setting](/search/matching#customize-a-table) at a time. The [catalog comparison](/compare#compare-search-results) gives you examples to repeat with your own labels.

| Try this | What to check |
| --- | --- |
| `s`, `es` and `reless` in Wireless | Enable [Full tolerance](/search/matching#full-tolerance). Check the two adjacent s highlights, the pair and the six-letter suffix. Disable it and repeat. |
| A miss with one shared letter | Try `qqsqq` and a query with no shared characters. A hidden or filtered exact match must never suppress fallback for a visible row. Check totals with two page sizes. |
| Two substitutions in a seven-letter word | Moving `min_len_two_typos` from eight to seven admits the correction when the first pass misses. |
| A dotted abbreviation and a domain inside an email address | Compare `join`, `keep` and `split` with typo correction disabled. |
| One full match plus many partial matches | Check totals at page sizes 5 and 20. With `drop` and threshold 1, only the full match should remain. |
| A hidden exact result and a visible typo | The hidden row must never suppress the correction for a caller who cannot see it. |
| A quoted phrase and a word preceded by a minus sign | With operators enabled, even a fallback hit must contain the phrase and omit the excluded word. |

Measure the time to handle common prefixes and queries with no results, using the same filters, roles and data volume as the app. Keep the indexed defaults if the extra work exceeds your latency budget.

## Repeat the UI checks

Enter two queries quickly. Check that the list shows the latest matches even when the first response arrives last. Press Enter on the second of two rows with the same label and confirm the selected ID. Try a blank input, no results and a failed request. Sign out and check that the results disappear before anyone else can select them.

## Record what passed

Save the CLI version, function name, selected fields, roles and outcomes. Remove private search terms, row contents and credentials from the report. Repeat these checks in your own project because the [website example](/reference/playground) uses its own access rules.

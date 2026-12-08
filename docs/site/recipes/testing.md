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

Repeat after signing out. With default function access, a visitor without a session should receive a permission or function access error. If you granted `anon` access, verify the result against that role’s read policies. Treat a missing grant and zero matching rows as distinct outcomes.

## Check matching and updates

1. Try a full word in a selected text field, then a prefix and a misspelling. Record the actual matches and [positions](/search/highlights).
2. Search for a word found only in a display-only field. Confirm that this word alone cannot surface the row.
3. For an ID, number or time, supply `search_field` and a [typed value](/reference/types). Check a boundary value before and after changing `lte` to `lt`.
4. In a disposable test record you control, edit the searchable value through the application. Once the write commits, search for the new term. Verify that a second account still sees only permitted rows.

## Repeat the UI checks

Enter two queries quickly. The newest query owns the list even if the first response arrives last. Press Enter on the second of two rows with the same label and confirm the ID. Test a blank input, no results and a failed request. On sign-out, check that results disappear before another user can interact with them.

## Record what passed

Save the CLI version, function name, selected fields, roles and outcomes. Redact private terms, row contents and credentials. A successful run of the [website example](/reference/playground) tells you nothing about access in your own database.

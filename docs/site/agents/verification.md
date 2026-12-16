---
title: "Verify an agent-assisted install"
description: "Check the proposed SQL, confirm the migration ran and test what each user can find."
---

# Verify an agent-assisted install

Use [the setup procedure](/agents/start) to prepare the SQL. Record which project and environment an authorized operator selected. Keep credentials and row contents out of the report.

## Check the plan

Read the CLI’s `version` and `config`. Confirm that every indexed field and every returned field was approved. If the app already had search, compare `config` with the agent’s list of the queries the app sends. The plan fails this check when a field from that list is missing from `config` and has no written exclusion that names its file and reason. For an edit, the plan also fails when `diff.unindexed` or `diff.removed` names a field the owner didn’t ask to remove, or when `config.return` leaves out an installed returned field without the owner’s request. `diff.removed` doesn’t list a returned field that stays searched. Compare the field types to the current schema. Check for existing indexes and function names, an explicit `security invoker` clause and a restricted execution grant. Default access should include `authenticated` only.

## Check the installed function

After deployment, check the [function signature and indexes](/setup/deployment). Search with two accounts. Both should find a shared row, and only one should find a private row. If the old search gave roles different collections, search with one account for each of those roles and compare the results with what that role could find before. Repeat the search from each call site the agent switched, and list the call sites that still use the old engine. Then sign out and check what a visitor can see. Run at least one query for each indexed type. Also search for words that sit in different fields of one record, a misspelled word, the start of a word and an abbreviation typed without its punctuation, such as `srl` for S.R.L. A record that matched only some of the words lists the others in `missing`. If the app replaced another search, run the same queries on the old engine with the same account and write each difference in the report.

For a [customized function](/search/matching#customize-a-table), compare the installed defaults with each screen’s overrides. Test a word just below and at each typo threshold, a prefix in the first and last position, an unknown trailing word and a quoted exclusion. Compare ordered IDs, totals at two page sizes, highlights and `missing` with the previous search. Record any differences even when the first result agrees.

Run [the keyboard checks](/recipes/testing#repeat-the-ui-checks) if the application includes a picker. Check that old results disappear on sign-out.

## Report the outcome

Record the CLI version, migration, environment and test results. Include any failures and skipped checks. If the agent only generated SQL, say that the migration still needs to run. A result from the playground tells you nothing about which migrations ran in your project.

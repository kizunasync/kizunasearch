---
name: kizunasearch
description: Configure KizunaSearch on an existing Supabase table, generate and review PGroonga migrations, integrate the search RPC, and diagnose matches or row visibility.
---

# KizunaSearch

Check the installed version with `npx kizunasearch --version`. The references below describe 0.1.1-alpha.1. Use the CLI help to check which options the installed version supports.

- For a new installation or a reviewed change, read [setup](references/setup.md).
- For search parameters, field weights, highlights or cursors, read [search](references/search.md).
- For distance, vectors or natural language filters, read [location and AI](references/geo-and-ai.md).
- For an unexpected result, a failed migration or an access problem, read [diagnostics](references/diagnostics.md).

To open a reference from the CLI, run `npx kizunasearch skill display references/setup.md` with the relevant path.

Use the [agent guide](https://search.kizunasync.com/agents/start.md) for the published CLI. Use the [page index](https://search.kizunasync.com/docs/index.json) to find relevant guides. Choose the SDK or direct Supabase RPC examples for the app’s language.

## Work through MCP

If the host exposes KizunaSearch tools, use `docs_search` and `docs_read` to open the relevant guides. Call `inspect`, then `info` for the chosen table. Use `plan` for a new table or `plan_edit` for an installation. Use `summary: true` to compare proposals, then request the complete plan without that flag. Check `checkedCatalog` before relying on the draft. Tell the owner if the host has no catalog. Only a separate, owner-approved host may apply a change.

## Replace a search the app already runs

If the app already searches with another engine or with its own queries, build the field list from its source code before you choose a table. Search every package and file type for calls to the search client and for the constants passed as query fields, including fields that a permission, role or feature flag adds. For each call, record the file, the collection or index, the text fields, the filters and the displayed fields. A README, usage document or comment shows where to look. The source code wins when they disagree, and an expected number of calls never ends the search.

Give each recorded field a column in the plan for the table that serves that caller, or a written exclusion that names the file, the field and the reason. Exact filters only work on searchable columns, so add each filter column the app sends to `--search`, with `--filters` for exact matches. Plan each collection separately, because another table with similar fields doesn’t replace it. If the current search sends internal notes or personal data, write the exclusion and let the owner decide.

List each role’s collections and per-user filter from the code that issues search keys or checks access. Every signed-in user calls the function as `authenticated`, so row policies decide which rows each role finds. Stop and report, without preparing SQL, when a field is missing from the table, a plan would need more than 16 columns across search and return, or a role would find more or fewer rows than it does today. Never trim the list to fit. `checkedCatalog: true` confirms that the names exist in the schema and says nothing about the app’s queries. Show SQL for approval only when every field in the list is selected or excluded in writing.

## Plan the search

Identify the application’s target environment, table, primary key, indexed fields and the exact values the app should receive. Use existing trusted schema metadata. When needed, print the read-only query with `npx kizunasearch schema` and inspect its JSON result with `npx kizunasearch inspect --catalog tables.json --json`. Keep private schemas, row data and credentials out of reports.

Run `npx kizunasearch plan --config kizunasearch.json --json` for a Studio export. For an explicit selection, adapt this example.

```sh
npx kizunasearch plan --table products --key id --search 'name,tags:text[],price:float8' --return name,brand --json
```

An untyped field defaults to text. Match the [PostgreSQL type](https://search.kizunasync.com/reference/types.md) exactly. The key appears as `id`. With `--return`, only the listed columns appear in `fields`. Include each field you need to display or highlight. The default function grant is for signed-in users. Include anonymous access only when the app requires it and the owner approves.

Inspect `config`, `rpc` and `sql`. Check index names, lock impact, roles and schema changes against the target. Generating SQL does not apply it. Use the project’s established migration process only with permission to change that environment. Check the actual state before retrying a failed installation.

The [approved change workflow](https://search.kizunasync.com/agents/approved-change.md) lets a host owner authorize one reviewed plan for one target. The MCP and HTTP defaults are read-only. If the owner enabled an approved plan, call `get_index_status` before `apply_index`. Give each tool only the approved `sha256`. A changed schema or uncertain result requires inspection. Never assume that a digest alone grants permission.

## Verify the integration

Call the [function](https://search.kizunasync.com/reference/rpc.md) with an ordinary application session. Compare an allowed match and a restricted match across two accounts. Keep errors separate from empty results. Scalar text positions are character offset and length. A corrected spelling can match without a literal span.

Report what was planned, applied and verified. Name untested cases and remaining blockers. For unexpected results, see [troubleshooting](https://search.kizunasync.com/reference/troubleshooting.md).

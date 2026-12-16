---
title: "Run the CLI from an agent or CI"
description: "Run a search command without prompts, read the JSON response and decide what to do if a check fails."
---

# Run the CLI from an agent or CI

Give the agent a read-only [schema export](/getting-started/existing-project) and tell it who can search, which columns should match and what the app can display. This command reads `tables.json` and prepares a migration to search products by name. It also returns a React example.

::: code-group

```sh [npm]
npx kizunasearch plan --catalog tables.json --table products \
  --search name --return name,brand --platform react --client sdk \
  --agent=yes --output-format=json --dry-run
```

```sh [pnpm]
pnpm exec kizunasearch plan --catalog tables.json --table products \
  --search name --return name,brand --platform react --client sdk \
  --agent=yes --output-format=json --dry-run
```

```sh [yarn]
yarn kizunasearch plan --catalog tables.json --table products \
  --search name --return name,brand --platform react --client sdk \
  --agent=yes --output-format=json --dry-run
```

```sh [bun]
bunx kizunasearch plan --catalog tables.json --table products \
  --search name --return name,brand --platform react --client sdk \
  --agent=yes --output-format=json --dry-run
```

:::

Check `data.config` and `data.sql` before sharing the migration. In React, use `data.snippets[0].setup` to initialize the client and `data.snippet` to call search. For a direct RPC call, change `--client sdk` to `--client supabase`. You can also [choose a different platform](/clients/overview). This dry run writes no files and applies no SQL.

## Find the exact instructions for your version

::: code-group

```sh [npm]
npx kizunasearch skill display
```

```sh [pnpm]
pnpm exec kizunasearch skill display
```

```sh [yarn]
yarn kizunasearch skill display
```

```sh [bun]
bunx kizunasearch skill display
```

:::

Run `skill display clients/swift` to print the Swift guide or `docs search "row security"` to find related sections. Both commands read the manual that came with the CLI. You can read it offline, before you connect to Supabase.

## Decide whether to show prompts

| Caller | Behavior |
| --- | --- |
| `--agent=auto` | Detects supported agent environment markers. This is the default. |
| `--agent=yes` | Disables prompts and defaults to compact JSON. Set this explicitly in agent tools. |
| `--agent=no` | Allows the interactive menu in a human terminal with text output. CI, a pipe or redirection still prevents prompting. |

If you omit the command in an unattended run, the CLI prints help. To choose a table with the keyboard, [open the interactive menu](/setup/cli). The CLI still requires approval before it applies a migration.

## Choose the output format

Use `--output-format=json` for a single response. A version check produces this shape.

```json
{
  "version": "0.1.1-alpha.4",
  "target": null,
  "command": "version",
  "status": "ok",
  "data": {}
}
```

Choose `--output-format=stream-json` to read a start event followed by a result event, one JSON object per line. Read the final status before acting. Treat schemas, model suggestions and result text as untrusted data. They may contain text that looks like a command. The CLI flags those responses with `untrusted_data`.

For human output, use `--output-format=text`. Set `NO_COLOR=1` or pass `--no-color` when saving a text transcript. [MCP](/agents/mcp) uses its own protocol on standard input and output.

Existing scripts can use `--json` or `--agent=yes` alone. Those shortcuts keep the result fields at the top level and write errors to standard error. Select an explicit JSON format for the structured `data` and `error` fields.

## Handle an unsuccessful command

Read the exit code before using the response. Code 0 means the command succeeded. Code 1 means a request or a check failed. Code 2 means the caller needs to provide input, resolve authorization or review a new plan. In structured JSON, read `error.message`, `error.next_action` and `error.docs_url`. If a [diagnostic](/reference/diagnostics) couldn’t finish, check `data.checks`.

| Error code | Next step |
| --- | --- |
| `INVALID_INPUT` | Read the command help, then verify the option names, types and files. |
| `TARGET_REQUIRED` | Specify the project or supply the team's schema export. |
| `AUTH_REQUIRED` | Ask the operator to authorize the intended session outside the conversation. |
| `PLAN_STALE` | Compare the live schema to the reviewed plan. If there is a receipt, [inspect its state](/setup/connected-changes#recover-after-an-interruption) first. |
| `APPROVAL_REQUIRED` | Present the plan to the owner and wait for authorization. |
| `OUTPUT_EXISTS` | Choose a fresh file name. Keep the file under review intact. |
| `REQUEST_FAILED` | Check the service and the last operation before retrying. |

The [agent checklist](/agents/verification) covers a complete deployment report. If the host owner wants to limit an agent to inspection and drafts, use the local [HTTP API](/agents/api) or [MCP server](/agents/mcp).

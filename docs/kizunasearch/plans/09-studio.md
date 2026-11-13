# Configure search in the hosted and loopback dashboard

[Execution index](../README.md) · [Shared instructions](../../../CONVENTIONS.md) · [Verification](../verification.md)

Place **Configure search** on the public site and route it to the hosted dashboard at `/studio/`. Keep the management API on the dashboard origin under `/api/v1/`. Use the same built Vue application on an ephemeral loopback port with a launch-bound session. **Try search** opens the public playground, which has no channel to installation credentials.

Use the supplied sample as a reference for the table browser, column grid and ability to preserve multiple drafts. The real editor reads schema metadata and an installed revision. It never reads table contents while browsing columns. A user must explicitly choose an application identity before testing customer data.

Keep the selected target, privileges, unsaved status and affected index count visible through every step. At narrow widths, replace the sidebar with a searchable drawer and show a focused column detail view. Support keyboard navigation, clear field labels, visible focus, errors associated with fields and a dialog that returns focus to its trigger.

## U01 Build the Studio frame and connection picker

Assign this work to `cursor-developer`. It depends on `I06`, `F03`.

**Owned paths**

`dashboard/src/app/`, `dashboard/src/components/shell/`, `dashboard/index.html`, `dashboard/src/main.ts`, `dashboard/src/styles/`, `dashboard/vite.config.ts`, `tests/browser/studio-shell/`, `tools/checks/U01.json`, `docs/content/features/U01.md`.

1. Mount the Vue and TypeScript editor with relative API calls. Add the project, environment, authorization scope, connection health and pending draft indicators. Use the control copy in the wire contract.
2. Implement explicit states for loading, no projects, expired access, read-only access, denied tenant and lost connection. Distinguish the public sample mode at the service boundary. Disable management service imports in sample builds.

**Acceptance**

- Test keyboard switching, a failed authorization, a stale response after a project switch and reload after consent. No sample route can fetch management endpoints or display customer metadata.

**Verification**

```sh
python3 -B tools/verify.py U01
```

## U02 Implement the table picker and draft store

Assign this work to `cursor-developer`. It depends on `U01`, `C05`.

**Owned paths**

`dashboard/src/indexes/`, `dashboard/src/drafts/`, `tests/browser/studio-indexes/`, `tools/checks/U02.json`, `docs/content/features/U02.md`.

1. Build Indexes and New index with schema filter, table selector, typed primary-key indicator and column grid. Represent each draft by target, schema, table and index. Allow multiple named indexes without merging selections.
2. Attach search, weight, highlight, filter, facet, sort and return controls. Explain disabled actions with visible text. Make dependent removals explicit. Keep edits in memory until a deliberate export or apply.

**Acceptance**

- Switch between two schemas with identically named tables and return. Preserve separate weights and unsaved flags. Import the shop config and compare the exported data. Count zero data-row requests during editing.

**Verification**

```sh
python3 -B tools/verify.py U02
```

## U03 Add matching rules, audience and browser preview

Assign this work to `cursor-developer`. It depends on `U02`, `P05`.

**Owned paths**

`dashboard/src/access/`, `dashboard/src/preview/`, `tests/browser/studio-access/`, `tools/checks/U03.json`, `docs/content/features/U03.md`.

1. Show publication conditions, roles, typo policy, prefix, synonyms and field exposure. Resolve capability warnings against the active table. Make extra direct table access visible before review.
2. Run validation in a worker and reconcile draft sequence numbers with the server revision. Preserve an invalid draft and show the smallest actionable diagnostic beside its field. Keep server preview available when Wasm fails.

**Acceptance**

- An empty role set blocks review. An unauthorized field cannot be enabled by import. A delayed preview for the previous project never replaces a newer one. An unavailable extension has a precise remedy.

**Verification**

```sh
python3 -B tools/verify.py U03
```

## U04 Review, apply and test the installed search

Assign this work to `cursor-developer`. It depends on `U03`, `R04`.

**Owned paths**

`dashboard/src/review/`, `dashboard/src/jobs/`, `dashboard/src/test-search/`, `tests/browser/studio-review/`, `tools/checks/U04.json`, `docs/content/features/U04.md`.

1. Present the exact target, table and field diff, exposed columns, grants, SQL, extension actions, locks and recovery steps. Bind the confirmation to the latest server plan. Support config download and migration export before apply.
2. Follow the durable job through reconnection. When review is stale, keep the draft and require a new diff. After verification, run the test query as the selected application session and offer a matching SDK example.

**Acceptance**

- Test read-only export, blocked apply, schema drift, double click, lost response, a signed-out tester and a permission denial. Declining a review sends no mutation. No browser field supplies trusted SQL.

**Verification**

```sh
python3 -B tools/verify.py U04
```

## U05 Serve Studio from the CLI

Assign this work to `cursor-developer`. It depends on `U04`, `I05`.

**Owned paths**

`crates/kizunasearch-cli/src/studio/`, `crates/kizunasearch-cli/src/main.rs`, `dashboard/src/app/launch.ts`, `tests/interfaces/loopback/`, `tools/checks/U05.json`, `docs/content/features/U05.md`.

1. Implement kizunasearch studio using the built assets and local API adapter. Bind only on loopback with a short lifetime, single-use launch secret, exact host and origin checks, protected mutation requests and no credentials in persistent storage.
2. Keep launch location and database target distinct. A remote target still requires explicit selection. Shut down the listener and erase session material at exit without changing installed objects.

**Acceptance**

- Test expired and reused launches, a different origin, a second tab, an incorrect host, a remote database on a local editor and a lost CLI process. Compare asset checksums with the hosted build.

**Verification**

```sh
python3 -B tools/verify.py U05
```

## OP07 Demonstrate one installation across the interfaces

The orchestrator owns this checkpoint. It depends on `U05`, `OP06`, `R05`, `OP04`.

1. Use separately authorized disposable self-hosted and Cloud projects. Replay the same shop configuration through the dashboard, terminal wizard, agent CLI, API and MCP. Restore the same starting condition using fresh isolated targets, never database resets.
2. Measure consent, command count, manual SQL steps, wait time and test calls separately. Export a draft from Studio, inspect it from the CLI, revise one weight and return to Studio. Test a denied grant and a stale review.

**Acceptance**

- Both targets expose identical intended rows, grants and snippets. No supported automatic path requires manual SQL. A missing target or missing interface remains an explicit gap. Partner entry has its own gate.

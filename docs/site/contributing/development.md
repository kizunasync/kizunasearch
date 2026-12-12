---
title: "Run the project"
description: "Build the KizunaSearch site, run the CLI tests and check changes to the sample catalog."
---

# Run the project

This page is for contributors working on KizunaSearch itself. To add search to your application, [start with your Supabase project](/guide).

## Build the website

Use a checkout of the [KizunaSearch repository](https://github.com/kizunasync/search) with Node.js 24, npm and zip. Repository access is required. From the checkout root, run the following commands.

```sh
rustup target add wasm32-unknown-unknown
node scripts/build-core.mjs
npm --prefix packages/cli ci --ignore-scripts
npm --prefix docs ci --ignore-scripts
npm --prefix examples/cmdk ci --ignore-scripts
npm --prefix docs run prepare:example
npm --prefix docs run build:studio
npm --prefix docs test
npm --prefix docs run dev
```

The Rust build produces the shared WebAssembly module. Preparation copies the shared migration generator and collects the public sample rows. Repeat it after changing the package or example. VitePress serves the site locally. Without the server endpoint the browser falls back to its public sample.

## Test the database paths

With Docker running, use `node packages/cli/test-postgres.mjs` to exercise a generated migration in a temporary database. The test checks 15 PGroonga types and exact decimals, mixed queries, grants, row policies, spelling tolerance and literal match positions. Run `node --test packages/cli/*.test.mjs` for the CLI tests. The [command palette fixture](/contributing/catalog) has its own SQL and tests.

## Check the release

Build with `NODE_ENV=production npm --prefix docs run build`, then run `npm --prefix docs run check:site`. Keep new guides in the public navigation and verify their raw Markdown links. Changes to the planner should include a real result under an application role and a case that must fail.

## Exercise the application examples

Each client test starts an isolated PostgreSQL and PostgREST fixture with sample rows and access rules. Docker must be running. Use an empty, private directory for `KS_WORK` and set `CHROMIUM` to a Chromium executable on this machine.

```sh
export KS_WORK="$(mktemp -d)"
npm --prefix tests/browser ci --ignore-scripts
node tests/acceptance/setup.mjs javascript
node tests/acceptance/run.mjs javascript typescript
node tests/browser/apps.mjs
```

The browser run covers the downloadable web components, React Native Web, and both ways to call search in each JavaScript and TypeScript guide. The [client test guide](https://github.com/kizunasync/search/blob/main/tests/acceptance/README.md) lists the optional language tools and the registry checks.

## Refresh the agent skill

The skill includes short extracts from the same Markdown as the website. When you change one of those sections, run `npm --prefix docs run prepare:skill` and review the diff in `skills/kizunasearch/references`. If a heading moved, update the section list in `docs/scripts/skill-references.mjs`. The regular build checks for drift.

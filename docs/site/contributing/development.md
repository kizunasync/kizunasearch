---
title: "Run the project"
description: "Build the KizunaSearch site, run the CLI tests and check changes to the sample catalog."
---

# Run the project

This page is for contributors working on KizunaSearch itself. To add search to your application, [start with your Supabase project](/guide).

## Build the website

Clone [KizunaSearch](https://github.com/kizunasync/kizunasearch). Install Node.js 24, npm, zip, and Rust with rustup. Run these commands from the repository root.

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

Rust builds the WebAssembly planner. The CLI serves its copy at `/assets/wasm.js` for offline Studio. The public site bundles its own copy.

Run `prepare:example` again after changing the package or example. It copies the migration generator and collects the public sample rows. VitePress serves the site on your computer. If the example API is unavailable, the browser searches the sample data itself.

## Test the database paths

With Docker running, use `node packages/cli/test-postgres.mjs` to exercise a generated migration in a temporary database. The test checks 15 PGroonga types and exact decimals, mixed queries, grants, row policies, spelling tolerance, words matched across fields, the matching options, the upgrade of an earlier installation and literal match positions. Run `node --test packages/cli/*.test.mjs` for the CLI tests. The [command palette fixture](/contributing/catalog) has its own SQL and tests.

Run `npm --prefix docs run preview:local -- --database` to try the playground against the disposable catalog with custom matching. On a hosted demo, set `KIZUNASEARCH_DEMO_FULL_TOLERANCE=true` only after installing `products-tuned.sql` in the sample database. Without that setting, Full tolerance uses the public in-memory catalog.

## Check the release

Run `NODE_ENV=production npm --prefix docs run build`, then `npm --prefix docs run check:site`. Add new guides to the sidebar and open their raw Markdown links. For a change to the migration generator, test a successful request as an app user and a request that should fail.

## Exercise the application examples

Each client test starts an isolated PostgreSQL and PostgREST fixture with sample rows and access rules. Docker must be running. Use an empty, private directory for `KS_WORK` and set `CHROMIUM` to a Chromium executable on this machine.

```sh
export KS_WORK="$(mktemp -d)"
npm --prefix tests/browser ci --ignore-scripts
node tests/acceptance/setup.mjs javascript
node tests/acceptance/run.mjs javascript typescript
node tests/browser/apps.mjs
```

The browser run covers the downloadable web components, React Native Web, and both ways to call search in each JavaScript and TypeScript guide. The [client test guide](https://github.com/kizunasync/kizunasearch/blob/main/tests/acceptance/README.md) lists the optional language tools and the registry checks.

## Regenerate the social previews

The README animation uses the playground’s search results and product artwork. If you change either, build the website first. The renderer uses Chromium from the browser tests and needs FFmpeg on your path.

```sh
npm --prefix docs run build
node scripts/social-preview.mjs
npm --prefix docs run build
npm --prefix docs run check:site
```

Open the three files in `docs/site/public/images/`. Check the highlighted letters in `og.png`, watch `og-animated.gif` through one loop, and check the crop in `github.png`. The README uses the still image when a reader prefers reduced motion.

Compare your files with the published [still image](https://search.kizunasync.com/images/og.png), [animation](https://search.kizunasync.com/images/og-animated.gif), and [GitHub preview](https://search.kizunasync.com/images/github.png). To update the repository preview, an admin uploads `github.png` under **Settings → General → Social preview** on GitHub.

## Refresh the agent skill

The skill includes short extracts from the same Markdown as the website. When you change one of those sections, run `npm --prefix docs run prepare:skill` and review the diff in `skills/kizunasearch/references`. If a heading moved, update the section list in `docs/scripts/skill-references.mjs`. The regular build checks for drift.

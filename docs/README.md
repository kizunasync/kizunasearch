# KizunaSearch documentation

Supercharge your existing Supabase project with fast full-text search, fuzzy matching and geosearch powered by PGroonga and PostGIS.

To add search to an application, open [Studio](https://search.kizunasync.com/studio) or follow the [CLI guide](https://search.kizunasync.com/reference/cli). The [alpha review](kizunasearch/alpha-review.md) covers the shipped SQL generator and website. The [engineering index](kizunasearch/README.md) covers the implementation plan, [controller guide](kizunasearch/handoff.md), [shared contracts](kizunasearch/contracts.md) and [prototype review](kizunasearch/review.md).

## Work on the website

Run the following commands from this directory with Node.js 24, npm, Rust, rustup and zip installed.

```sh
rustup target add wasm32-unknown-unknown
node ../scripts/build-core.mjs
npm ci --ignore-scripts
npm run prepare:example
npm test
NODE_ENV=production npm run build
npm run check:site
npm run dev
```

The preparation script derives the 128 public products from the SQL fixture and packages both downloads. It generates the demo migration, copies the JavaScript client and builds the offline manual. Repeat that step when the example changes. VitePress serves the pages in development. Without a Functions server, the playground shows **Offline sample** and uses the same in-browser matcher. The deployed site calls the server endpoint.

## Add a guide

Create the Markdown file in [site](site) and add its slug to [navigation.mjs](navigation.mjs). Keep proposed features in Roadmap. The build publishes raw Markdown, section links, checksums and the complete text bundle from the same sources. The [documentation plan](kizunasearch/documentation.md) describes the additional coverage required for the final release.

## Publish a change

[GitHub Actions](../.github/workflows/deploy-website.yml) verifies the public build and runs the downloaded example against temporary containers. The production job stages the files listed in [stage.mjs](scripts/stage.mjs), builds for Vercel and tests the live domain. Internal planning documents stay out of the staged tree.

The website environment holds the Vercel team and project IDs. GitHub exchanges a short-lived identity token for access to the KizunaSearch website project. The trust policy matches the repository, workflow, main branch and website environment. Renaming any of these requires updating that binding. Run `node scripts/smoke.mjs` to repeat the public checks.

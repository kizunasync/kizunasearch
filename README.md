<h1 align="center">
  <img src="docs/site/public/mark.svg" width="42" align="absmiddle" alt="" />
  KizunaSearch
</h1>

<p align="center">
  <strong>Supercharge your existing Supabase project with fast full-text search, fuzzy matching and geosearch powered by PGroonga and PostGIS.</strong>
</p>

<p align="center">
  <a href="https://search.kizunasync.com"><img src="https://img.shields.io/badge/Live-search.kizunasync.com-B12665" alt="KizunaSearch website" /></a>
  <a href="https://www.npmjs.com/package/kizunasearch"><img src="https://img.shields.io/npm/v/kizunasearch" alt="npm version" /></a>
  <a href="https://github.com/kizunasync/kizunasearch-swift"><img src="https://img.shields.io/github/v/tag/kizunasync/kizunasearch-swift?include_prereleases&amp;label=SwiftPM" alt="Swift package version" /></a>
  <a href="https://central.sonatype.com/artifact/com.kizunasync/kizunasearch"><img src="https://img.shields.io/maven-central/v/com.kizunasync/kizunasearch?label=Kotlin" alt="Kotlin version on Maven Central" /></a>
  <a href="https://skills.sh/kizunasync/kizunasearch"><img src="https://img.shields.io/badge/dynamic/xml?url=https://www.skills.sh/kizunasync/kizunasearch&amp;query=//span[contains(.,%27total%20installs%27)]/text()[1]&amp;label=Skills&amp;logo=vercel&amp;labelColor=000000&amp;color=0a0a0a" alt="KizunaSearch installs on skills.sh" /></a>
  <br />
  <a href="https://github.com/kizunasync/kizunasearch/actions/workflows/release-npm.yml"><img src="https://github.com/kizunasync/kizunasearch/actions/workflows/release-npm.yml/badge.svg?branch=main" alt="npm release status" /></a>
  <a href="https://github.com/kizunasync/kizunasearch/actions/workflows/deploy-website.yml"><img src="https://github.com/kizunasync/kizunasearch/actions/workflows/deploy-website.yml/badge.svg?branch=main" alt="Website deployment status" /></a>
  <a href="https://npm-stat.com/charts.html?package=kizunasearch"><img src="https://img.shields.io/npm/dm/kizunasearch" alt="Monthly npm downloads" /></a>
  <a href="https://github.com/kizunasync/kizunasearch"><img src="https://img.shields.io/github/stars/kizunasync/kizunasearch" alt="GitHub stars" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/kizunasync/kizunasearch" alt="Apache License 2.0" /></a>
</p>

<p align="center">
  <a href="https://search.kizunasync.com/examples/playground">Playground</a> ·
  <a href="https://search.kizunasync.com/studio">Studio</a> ·
  <a href="#get-started">Get started</a> ·
  <a href="https://search.kizunasync.com/intro">Docs</a> ·
  <a href="https://search.kizunasync.com/compare">Compare</a> ·
  <a href="#set-up-search-with-an-agent">For agents</a>
</p>

<p align="center">
  <a href="https://search.kizunasync.com/examples/playground?q=headpones">
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcset="docs/site/public/images/og.png" />
      <img src="docs/site/public/images/og-animated.gif" width="864" alt="KizunaSearch finds four headphones for headpones, then highlights Wi, Spe, and ker in Wireless Speaker for wispeker." />
    </picture>
  </a>
</p>

## What KizunaSearch does

Try [`headpones`](https://search.kizunasync.com/examples/playground?q=headpones) in the catalog. The results include Wireless Headphones. The highlights skip the second **h** in Headphones, the letter you left out. Now try [`wispeker`](https://search.kizunasync.com/examples/playground?q=wispeker). With partial matching enabled, **Wi**reless **Spe**a**ker** comes up even though you skipped letters in both words.

In your app, search runs inside your [Supabase](https://supabase.com/) project. Studio and the CLI generate a migration that creates [PGroonga](https://pgroonga.github.io/) indexes on the columns you choose and a Postgres function to search them. When a product changes, Postgres updates the index. You don’t have to send a second copy of your catalog to a search service.

Your app calls the function with the current user’s session. The function runs with the caller’s permissions, so [row-level security](https://search.kizunasync.com/setup/permissions) still decides which products they can see.

## Get started

Pick a table in `public` with a single-column primary key and row-level security enabled. Choose a row your test account can read. The [setup guide](https://search.kizunasync.com/guide) uses `products` with an `id`, a `name`, and a `brand`.

### 1. Choose the columns

Open [Studio](https://search.kizunasync.com/studio), [connect your project](https://search.kizunasync.com/getting-started/existing-project), and select `products`.

| Column | Search | In results | What shoppers can do |
| --- | :---: | :---: | --- |
| `name` | ✓ | ✓ | Find a product by name and see which letters matched. |
| `brand` | | ✓ | See the brand beside each match. |

For project-specific typo limits, final-word prefixes, punctuation and word dropping, [customize the table](https://search.kizunasync.com/search/matching#customize-a-table). The [comparison](https://search.kizunasync.com/compare) shows which products each setting adds or removes. Existing installations keep their behavior until you apply a reviewed migration.

To let shoppers search by brand too, check **Search** for `brand`. For queries like `wispeker`, open **Partial words, location, vectors and filters** and enable **Match partial words on short labels**. [Check response times](https://search.kizunasync.com/search/matching#match-partial-words) on your own data before enabling this in production.

Prefer the terminal? Run the [interactive CLI](https://search.kizunasync.com/setup/cli) with Node.js 20.12 or later.

```sh
npx kizunasearch
```

You can also use `bunx kizunasearch`, `pnpm dlx kizunasearch`, or `yarn dlx kizunasearch`. If a new release is missing from your package manager, [check its release age settings](https://search.kizunasync.com/reference/troubleshooting#the-cli-will-not-start).

### 2. Review and apply the migration

Choose **Review SQL** in Studio. To generate the same migration from a script, run this command. It writes `search.sql` with partial matching enabled.

```sh
npx kizunasearch plan --table products --key id \
  --search name --return name,brand \
  --fragments --out search.sql
```

Review the indexes, function, and grants. Apply the migration once in a staging project with the Supabase SQL Editor or your [migration workflow](https://search.kizunasync.com/setup/deployment). By default, only signed-in users can call `kizunasearch_products`.

### 3. Search from your app

The [JavaScript and TypeScript SDK](https://search.kizunasync.com/sdk/javascript) lets you search by table name. Add it to the app that already uses `@supabase/supabase-js`.

```sh
pnpm add kizunasearch
```

Reuse the client that signs users in. If you’re starting a Vite app, set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env.local` using the values in your project’s Connect dialog. Create the client once in a module.

```js
import { createClient } from '@supabase/supabase-js'
import { withSearch } from 'kizunasearch'

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
)

const products = withSearch(supabase).from('products')

export function findProducts(query) {
  return products.search(query)
}
```

After sign-in, call `await findProducts('headpones')` or use a word from your test row. Read `hit.fields.name` and `hit.fields.brand` from each result. Use `hit.positions.name` to [highlight the letters that matched](https://search.kizunasync.com/search/highlights). If you also search `brand` with `--search name,brand`, each typed word can match either field, so `audio headphones` puts the two headphones made by Audio first. A hit that matched only some of the words lists the others in `hit.missing`. To keep only the products that match every word, pass `{ options: { matching: 'all' } }` as the second argument of `products.search`.

<details>
<summary>Use Supabase RPC directly</summary>

If you prefer the [Supabase client alone](https://search.kizunasync.com/clients/overview?client=supabase), skip the SDK install. Call the generated function with your signed-in `supabase` client. The query and permissions are the same.

```js
const { data: hits, error } = await supabase.rpc('kizunasearch_products', {
  q: 'headpones',
})

if (error) throw error
```

</details>

Before you deploy, [test with two accounts](https://search.kizunasync.com/recipes/testing). Pick a product only the first account can read. Search for it with both accounts. Only the first should find it.

## Set up search with an agent

Review the [skill instructions](skills/kizunasearch/SKILL.md), then install the [KizunaSearch skill](https://skills.sh/kizunasync/kizunasearch) from GitHub in your app’s directory.

```sh
npx skills add kizunasync/kizunasearch --skill kizunasearch
```

Give your agent the table, the fields to search, and an example of who should see a result.

> Set up KizunaSearch for `public.products`. Let signed-in users search `name` and show `name` and `brand` in the results. Keep the existing row policies. Show me the migration and a test for a product the user can’t read. Wait for my approval before applying SQL.

The [agent guide](https://search.kizunasync.com/agents/start) covers schema inspection and review. Use the [MCP server](https://search.kizunasync.com/agents/mcp) in your editor or [JSON commands](https://search.kizunasync.com/agents/terminal) in scripts. Agents can read the [Markdown index](https://search.kizunasync.com/llms.txt) without opening a browser.

## Clients

| Platform | Install | Guide |
| --- | --- | --- |
| JavaScript and TypeScript | [`kizunasearch` on npm](https://www.npmjs.com/package/kizunasearch) | [React](https://search.kizunasync.com/clients/react), [Vue](https://search.kizunasync.com/clients/vue), [Svelte](https://search.kizunasync.com/clients/svelte), [Expo](https://search.kizunasync.com/clients/expo), [JavaScript](https://search.kizunasync.com/clients/vanilla), [TypeScript](https://search.kizunasync.com/clients/typescript) |
| Swift and SwiftUI | [Swift Package Manager](https://github.com/kizunasync/kizunasearch-swift) | [Search with Swift](https://search.kizunasync.com/clients/swift) |
| Kotlin and Compose | [`com.kizunasync:kizunasearch` on Maven Central](https://central.sonatype.com/artifact/com.kizunasync/kizunasearch/0.1.1-alpha.1) | [Search with Kotlin](https://search.kizunasync.com/clients/kotlin) |

For [Flutter](https://search.kizunasync.com/clients/dart?client=supabase), [Python](https://search.kizunasync.com/clients/python?client=supabase), and [.NET](https://search.kizunasync.com/clients/csharp?client=supabase), use Supabase RPC while the adapters are in preview. [Compare both calls](https://search.kizunasync.com/examples/platforms) for each platform.

## Examples

| Try it | What to look for | Source |
| --- | --- | --- |
| [Product catalog](https://search.kizunasync.com/examples/playground) | Misspell a product name, filter by brand, and change the price limit. | [Catalog and search settings](docs/shared/product-config.mjs) |
| [React command palette](https://search.kizunasync.com/demos/cmdk) | Search with the keyboard and see how long the reply took. | [React and cmdk](examples/cmdk) |
| [Nearby cafés](https://search.kizunasync.com/examples/places) | Move the origin, change the radius, and compare keyword and hybrid results. | [Places and embeddings](examples/places) |

## Documentation

The [website](https://search.kizunasync.com/intro) publishes the Markdown in [docs/site](docs/site).

| Task | Guides |
| --- | --- |
| Decide which search to use | [Supabase full-text search comparison](https://search.kizunasync.com/compare) · [Project requirements](https://search.kizunasync.com/getting-started/requirements) · [FAQ](https://search.kizunasync.com/faq) |
| Configure the table | [Searchable types](https://search.kizunasync.com/reference/types) · [Field weights](https://search.kizunasync.com/search/ranking) · [Permissions](https://search.kizunasync.com/setup/permissions) |
| Refine the results | [Filters](https://search.kizunasync.com/search/filters) · [Facets and pages](https://search.kizunasync.com/search/pages) · [Word proximity](https://search.kizunasync.com/search/proximity) |
| Search by distance or meaning | [Geosearch](https://search.kizunasync.com/search/geo) · [Hybrid search](https://search.kizunasync.com/search/hybrid) · [Embeddings](https://search.kizunasync.com/search/embeddings) |
| Maintain an installation | [CLI commands](https://search.kizunasync.com/reference/cli) · [Edit or remove search](https://search.kizunasync.com/setup/lifecycle) · [Troubleshooting](https://search.kizunasync.com/reference/troubleshooting) |

## Contributing

To work on KizunaSearch itself, follow the [development guide](docs/site/contributing/development.md) and [conventions](CONVENTIONS.md). The [Rust crates](crates) generate the migration, the [CLI](packages/cli) and [Studio](docs/.vitepress/theme/Studio.vue) configure it, and the [clients](sdks) call it.

See the [implementation plan](PLAN.md), [client test suite](tests/acceptance), and [release checks](docs/kizunasearch/local-review.md). The [history note](docs/kizunasearch/history.md) explains the reconstructed branches and simulated dates.

## License

KizunaSearch is a [Smart Squad](https://smartsquad.io/) project under the [Apache License 2.0](LICENSE). For offline access to Supabase rows and files, see [KizunaSync](https://kizunasync.com/).

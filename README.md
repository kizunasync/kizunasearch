# KizunaSearch

[![npm version](https://img.shields.io/npm/v/kizunasearch)](https://www.npmjs.com/package/kizunasearch)
[![Agent skill](https://img.shields.io/badge/skills.sh-kizunasearch-CF3F80)](skills/kizunasearch/SKILL.md)

Add search to an existing Supabase table. Choose columns in [Studio](https://search.kizunasync.com/studio) or run the CLI. Both generate a migration that builds PGroonga indexes and a Postgres function. Your app calls the function through its existing Supabase client.

## Start with a table

For a table named `public.products` with an `id` primary key and a text `name`, this command prepares a search by name and returns the brand for display.

```sh
npx kizunasearch plan --table products --key id --search name --return name,brand --out search.sql
```

Use `npx kizunasearch` for interactive setup with the published CLI. [Review the migration](https://search.kizunasync.com/guide) and apply it in staging. Test with a user who can read a matching product.

## Call search from your app

Your Supabase client can call the function directly. Use your existing client after sign-in. In a new Vite app, set the project URL and publishable key in `.env.local` and create one client.

```js
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
)

const { data: hits, error } = await supabase.rpc('kizunasearch_products', {
  q: 'headphones',
})

if (error) throw error
```

The [JavaScript SDK](docs/site/sdk/javascript.md) adds a table-based helper in `0.1.1-alpha.1`. The previous `0.1.0-alpha-1` release contains the CLI only.

```sh
pnpm add kizunasearch
```

```js
import { withSearch } from 'kizunasearch'

const hits = await withSearch(supabase).from('products').search('headphones')
```

See [all 16 searchable types](https://search.kizunasync.com/reference/types), [permissions](https://search.kizunasync.com/setup/permissions), [highlights](https://search.kizunasync.com/search/highlights), [platform examples](examples/platforms/README.md) and the [React command palette](examples/cmdk/README.md).

## Work with an agent

Read the [agent guide](https://search.kizunasync.com/agents/start) or the [indexed Markdown](https://search.kizunasync.com/llms.txt). Review the [skill](https://search.kizunasync.com/.well-known/skills/kizunasearch/SKILL.md) and install it through the skills.sh CLI.

```sh
npx skills add https://search.kizunasync.com --skill kizunasearch
```

## What you can build

The [JavaScript](https://www.npmjs.com/package/kizunasearch), [Swift](https://github.com/kizunasync/kizunasearch-swift) and [Kotlin](https://central.sonatype.com/artifact/com.kizunasync/kizunasearch) clients use your application session. You can [prioritize a field](docs/site/search/ranking.md), [limit searches to published rows](docs/site/setup/permissions.md), [search near a point](docs/site/search/geo.md) or [combine text and vectors](docs/site/search/hybrid.md). For setup through an agent, see [reviewed changes](docs/site/agents/approved-change.md).

## Contribute

See [development instructions](docs/site/contributing/development.md), [conventions](CONVENTIONS.md), [release checks](docs/kizunasearch/local-review.md) and [the implementation plan](PLAN.md). The [history note](docs/kizunasearch/history.md) explains the reconstructed branches and simulated dates. This repository uses the [Apache 2.0 license](LICENSE).

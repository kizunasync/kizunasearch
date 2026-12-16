# KizunaSearch

Supercharge your existing Supabase project with fast full-text search, fuzzy matching and geosearch powered by PGroonga and PostGIS.

The CLI prepares SQL for you to review. Your app calls a Postgres function with its current Supabase client. Enable [PostGIS](https://search.kizunasync.com/search/geo) if you need to filter or sort by distance.

```sh
npx kizunasearch
npx kizunasearch plan --table products --key id --search name --return name,brand --out search.sql
```

Choose one of these commands. The bare command starts the control panel. Use `plan` to generate SQL from a script. Omit `--out` to print the SQL. Add `--json` to get the configuration, SQL and client example in one response.

To select columns in your browser, run `npx kizunasearch studio`. If the project is already connected in your terminal, [pair Studio](https://search.kizunasync.com/setup/connections#pair-studio-with-your-terminal) with `npx kizunasearch studio --remote="$PROJECT_REF"`. Pairing starts a read-only session by default.

To index other types, pass a list such as `--search 'name,price:float8,tags:text[]'`. You can also save a configuration in [Studio](https://search.kizunasync.com/studio) and run `npx kizunasearch plan --config kizunasearch.json`.

For [custom search settings](https://search.kizunasync.com/search/matching#customize-a-table), add `--tuning '{"prefix":"last","matching":"drop"}'` to the plan. The generated function requires `fuzzystrmatch` and can scan visible text. Test performance before applying it to a busy table. Once installed, a call can override individual settings with `options.tuning`.

On a table with a v6 custom search function, try [Full tolerance](https://search.kizunasync.com/search/matching#full-tolerance) for one request. With the [search connection](https://search.kizunasync.com/reference/cli#search-from-a-terminal) configured, this finds `reless` inside Wireless.

```sh
npx kizunasearch search --table products --query reless --field name --options '{"tuning":{"full_tolerance":true}}'
```

Use `min_len_one_typo` and `min_len_two_typos` to set the word lengths at which the search allows one and two edits. You can pass the same settings under `options.tuning` for rows and pages.

## Query your table

Use the Supabase client that holds the current user’s session. In a new Vite app, set the two public values in `.env.local` and initialize the client once.

```sh
pnpm add kizunasearch
```

```js
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
)
```

The SDK, included since `0.1.1-alpha.1`, and direct Supabase calls use the same search function. If you have the CLI-only `0.1.0-alpha-1` release, call the function with Supabase directly.

```js
const { data, error } = await supabase.rpc('kizunasearch_products', {
  q: 'headphones',
})

if (error) throw error
console.log(data)
```

With the SDK, pass your existing Supabase client to `withSearch`.

```js
import { withSearch } from 'kizunasearch'

const products = withSearch(supabase).from('products')
const hits = await products.search('headphones')
```

Each hit lists the typed words it didn’t match in `missing`. Pass `{ options: { matching: 'all' } }` as the second argument of `search` to keep only the rows that match every word. [How words match](https://search.kizunasync.com/search/matching) describes the other options.

To print a client example for a particular platform, add `--platform expo` to the plan command with `--out` or `--json`. Run `npx kizunasearch docs read examples/platforms` for the complete examples.

The CLI prints SQL by default. A managed connection can apply a change after you confirm the project. Review the table, returned columns, roles, existing policies and index build cost before running SQL. See the [setup guide](https://search.kizunasync.com/guide) and [CLI reference](https://search.kizunasync.com/reference/cli).

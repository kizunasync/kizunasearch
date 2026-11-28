# KizunaSearch command palette

Search an audio catalog from a React command menu. [cmdk](https://github.com/dip/cmdk) handles the keyboard. The palette uses the current Supabase session to call the search function. The [React guide](https://search.kizunasync.com/examples/cmdk) compares this call with the SDK.

![The search for headpones returns four products with Headphones highlighted](preview.png)

## Run the demo

Use Node.js 22.12 or later, npm and a running Docker daemon. From this directory, run the following commands.

```sh
npm ci
npm run demo
```

Open the URL printed by Vite. The first launch downloads the Supabase Postgres and PostgREST images. The demo loads [129 sample products](demo/catalog.sql) into a temporary database. Its anonymous role can see 128. Each search returns up to 12 results. The launcher uses its own credentials and ignores your project's environment files. Press Ctrl+C to stop the demo and discard its temporary catalog.

Use **⌘K** on macOS or **Ctrl+K** on Windows and Linux to reopen the palette. Choose a product with the arrow keys and Enter. Press Escape to dismiss the menu.

| Type | Expected result |
| --- | --- |
| `headpones`, `head phones`, `headpphones` or `heapones` | Four products match. Check that omitted letters stay unmarked. |
| `wispeker` | Wireless Speaker highlights Wi, Spe and ker separately. |
| `wirless headph` | Wireless Headphones matches both the typo and the unfinished word. |
| `studio headphones` | Two products have the same name. Choose either one to see its brand. |
| `prototype` | No results appear because the unpublished row is hidden by row-level security. |

Run `npm run verify:demo` to check 19 fixture requests and 19 KizunaSearch requests through PostgREST in a fresh catalog. The check exits after testing the public rows, hidden product, spelling corrections and highlight ranges.

## Connect an existing Supabase project

Use a table named `products` with an `id` primary key. Search `name` and include `name` and `brand` in results. Apply your reviewed migration and check that the expected users can read those fields. The palette reads the first 12 products when the input is empty.

Copy [.env.example](.env.example) to `.env.local`. Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` and `VITE_KIZUNASEARCH_INSTALLED=true`, then run `npm run dev`. Use a publishable key in browser code. For private tables, supply your app’s signed-in client. The existing-project path runs no migrations.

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

The example maps the position pairs in each hit into the start and end offsets that its renderer expects. [Adapt the mapping](src/products.ts) if you use different fields.

## Use the palette in a React app

Pass your authenticated Supabase client to `productSearch`. Keep the search callback stable across renders. [ProductMenu](src/ProductMenu.tsx) accepts that callback and calls `onSelect` with the selected row. The [example app](src/main.tsx) shows one way to display it.

The menu debounces queries, aborts superseded requests and ignores late responses. Setting `shouldFilter={false}` keeps the server's ordering and allows typo matches to survive. Each command uses the row ID so products with the same name remain selectable. The highlighter renders the returned text as React text nodes.

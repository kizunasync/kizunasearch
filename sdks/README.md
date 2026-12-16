# Search from your app

Supercharge your existing Supabase project with fast full-text search, fuzzy matching and geosearch powered by PGroonga and PostGIS.

Install search on [one of your tables](../docs/site/guide.md) first. KizunaSearch creates a Postgres function for the table. Your existing Supabase client can call that function directly. The optional KizunaSearch SDK builds the function name and arguments for you. Both paths use the same signed-in session and row policies.

The examples below assume that `products` has a searchable `name`, exposes `name` and `brand` in results, and allows the current user to read the matching rows. A new client uses anonymous access until the user signs in. In an app with authentication, reuse the client that already holds the session.

## Use custom matching

On a table with [custom matching](../docs/site/search/matching.md#customize-a-table), pass the same `options` object for a search or a page. For example, `{"tuning":{"full_tolerance":true}}` lets a v6 function find `reless` inside Wireless. Keep the nested values as booleans and numbers. The [playground](https://search.kizunasync.com/examples/playground?q=reless) shows the call for each language under **Request**.

The function returns highlight ranges in `positions` and unmatched terms in `missing`. Include both fields if you decode results into your own model. The [Swift guide](swift/README.md#change-matching-for-one-request) covers the package versions that expose `missing`.

## JavaScript and TypeScript

For a Vite app, install [Supabase](https://supabase.com/docs/reference/javascript/initializing) and set the two public variables from your project's Connect dialog.

```sh
pnpm add @supabase/supabase-js
```

```js
import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!url || !key) {
  throw new Error('Set the Supabase URL and publishable key.')
}

const supabase = createClient(url, key)

const { data: hits, error } = await supabase.rpc('kizunasearch_products', {
  q: 'headphones',
  search_field: 'name',
})

if (error) throw error
console.log(hits)
```

Install `kizunasearch` in your app to use the JavaScript SDK.

```sh
pnpm add kizunasearch
```

To use the SDK, keep the same Supabase initialization and replace the call to `supabase.rpc` with this one.

```js
import { segments, withSearch } from 'kizunasearch'

const products = withSearch(supabase).from('products')
const hits = await products.search('headphones', { field: 'name' })

for (const hit of hits) {
  const name = hit.fields.name
  console.log(segments(name, hit.positions.name ?? []))
}

const page = await products.page('headphones', {
  page: { limit: 12, facets: ['brand'] },
})

console.log(page.facets.brand)
```

Pass an `AbortSignal` as `signal` to cancel an obsolete request. For example, [search as you type](../docs/site/recipes/typeahead.md) cancels the last query when the user types another character.

## Python

The Python adapter is in preview. The [Python guide](../docs/site/clients/python.md) also shows the direct Supabase call. For a script, initialize the client once. For a web app, use the client for the current request.

```python
import os

from kizunasearch import matches, search
from supabase import Client, create_client

supabase: Client = create_client(
    os.environ["SUPABASE_URL"],
    os.environ["SUPABASE_PUBLISHABLE_KEY"],
)

for hit in search(supabase, "products", "headphones", field="name"):
    name = hit["fields"]["name"]
    print(list(matches(name, hit["positions"].get("name", []))))
```

Use `search_page` for facets and cursors. With an asynchronous client, await `search_async` or `search_page_async`.

## Native clients

Each adapter extends the Supabase client. Its row method returns the matches in database order. Its page method also returns counts, facets and the next cursor. Use [Swift Package Manager](https://github.com/kizunasync/kizunasearch-swift) for Swift and [Maven Central](https://central.sonatype.com/artifact/com.kizunasync/kizunasearch/0.1.1-alpha.1) for Kotlin. The Flutter, Python, and .NET adapters are in preview. Each guide includes the equivalent direct Supabase call.

| Platform | Rows | Page |
| --- | --- | --- |
| [Swift](../docs/site/clients/swift.md) | `searchRows` | `searchPage` |
| [Kotlin](../docs/site/clients/kotlin.md) | `searchRows` | `searchPage` |
| [Flutter](../docs/site/clients/dart.md) | `searchRows` | `searchPage` |
| [C#](../docs/site/clients/csharp.md) | `SearchRowsAsync` | `SearchPageAsync` |

For the response fields and character offsets, see the [function reference](../docs/site/reference/rpc.md) and [shared fixture](../contracts/fixtures/clients/lexical.json).

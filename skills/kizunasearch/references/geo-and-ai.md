# Location, embeddings and natural language

KizunaSearch 0.1.1-alpha.1

## Filter by distance

If your table already has a `geography(Point,4326)` column, choose it in **Partial words, location, vectors and filters** in Studio. The CLI equivalent is `--geo location`. KizunaSearch adds a GiST index and an `options` argument. [PostGIS](https://supabase.com/docs/guides/database/extensions/postgis) must be available in `extensions`.

```sh
npx kizunasearch setup --table places --key id --search title,kind --geo location --filters --out places.sql
```

After you [review and install the SQL](https://search.kizunasync.com/guide#_3-apply-the-migration), try a radius of one kilometer. Replace these coordinates with the origin your user selected.

**Initialize Supabase in supabase.js**

In a Vite app, set both variables in .env.local using your project’s Connect dialog. Create this client once in a module.

```js
import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!url || !key) {
  throw new Error('Set the Supabase URL and publishable key.')
}

export const supabase = createClient(url, key)
```

**KizunaSearch SDK**

```js
import { withSearch } from 'kizunasearch'

const hits = await withSearch(supabase)
  .from('places')
  .search('coffee', {
    options: {
      lat: 45.4642,
      lng: 9.19,
      radius_m: 1000,
      sort: 'distance',
      filters: { kind: 'cafe' },
    },
  })

for (const place of hits) {
  console.log(place.fields.title, place.distance_m)
}
```

**Supabase RPC**

```js
const { data: hits, error } = await supabase.rpc('kizunasearch_places', {
  q: 'coffee',
  options: {
    lat: 45.4642,
    lng: 9.19,
    radius_m: 1000,
    sort: 'distance',
    filters: { kind: 'cafe' },
  },
})

if (error) throw error

for (const place of hits) {
  console.log(place.fields.title, place.distance_m)
}
```

Supply all three location values together. Rows without points cannot satisfy a radius. PostGIS constructs the point using longitude first. Ask permission before reading a device location and offer a manual origin.

## Choose the order

The radius decides eligibility. By default, the function orders eligible candidates by relevance. Use `sort: 'distance'` to order candidates by meters and break ties by relevance. Candidate pools are bounded. For a large catalog, verify the order on a representative set of nearby results.

For terms that need to be close in a sentence, use [word proximity](https://search.kizunasync.com/search/proximity).

## Combine two result lists

Pass an array of numbers from the same model you used for the rows. Never put a model provider’s secret in a browser bundle.

**Initialize Supabase in supabase.js**

In a Vite app, set both variables in .env.local using your project’s Connect dialog. Create this client once in a module.

```js
import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!url || !key) {
  throw new Error('Set the Supabase URL and publishable key.')
}

export const supabase = createClient(url, key)
```

**KizunaSearch SDK**

```js
import { withSearch } from 'kizunasearch'

const hits = await withSearch(supabase)
  .from('products')
  .search('headphones for travel', {
    options: { mode: 'hybrid', embedding: queryVector },
  })
```

**Supabase RPC**

```js
const { data: hits, error } = await supabase.rpc('kizunasearch_products', {
  q: 'headphones for travel',
  options: { mode: 'hybrid', embedding: queryVector },
})

if (error) throw error
```

Use `semantic` for cosine ranking alone, `hybrid` for both lists or omit options for a word search. Hybrid search uses reciprocal rank fusion over up to 100 candidates from each list. Each position contributes `1 / (60 + rank)`. Row policies and required filters apply before the lists combine. A missing or zero query vector produces no semantic matches. A dimension mismatch can raise a database error.

## 1. Reserve an empty column

Use a table you own with row security, a single primary key, an indexed text field and an **empty, nullable** `extensions.vector(n)` column. Pick the dimension `n` that your model returns. Use one model revision per column. Keep an existing vector column for its current model while you prepare the replacement.

The examples use `products.name` as the source and `products.embedding` for the vector. [Select the vector column](https://search.kizunasync.com/search/hybrid) and save the search configuration as `products.json`. Include an indexed Boolean column such as `published` if you want to process only published products.

## 2. Pin the model

Use [Ollama's list of installed models](https://docs.ollama.com/api/tags) on the machine that will process the batch. Confirm that the model runs locally and can handle the text you intend to export.

```sh
curl --fail --silent --show-error http://127.0.0.1:11434/api/tags
```

Set `EMBED_MODEL` to the full `name`, including its tag, and `EMBED_REVISION` to the 64 hexadecimal characters in `digest`. The CLI checks both before and after a batch. A changed digest stops the run.

## Request a suggestion

Start a [local Ollama chat model](https://docs.ollama.com/api/chat) and set `CHAT_MODEL` to its installed name. The CLI sends the sentence to the server at `127.0.0.1:11434`.

```sh
npx kizunasearch interpret --model "$CHAT_MODEL" \
  --query "coffee within a kilometer" --json
```

For that sentence, a useful proposal would look like this.

```json
{
  "proposal": {
    "query": "coffee",
    "radius_m": 1000
  },
  "requiresReview": true
}
```

Only `query` and an optional whole-number `radius_m` are accepted in a proposal. The command cannot supply a user location or run SQL. The proposal can still misunderstand a place, unit or negation.

## Let the user change the filters

Show the original sentence next to the proposed controls. Ask the user to choose a starting point when the radius is present. Keep the point separate from the model input. After the user confirms, send the corrected values to a [geosearch function](https://search.kizunasync.com/search/geo).

**Initialize Supabase in supabase.js**

In a Vite app, set both variables in .env.local using your project’s Connect dialog. Create this client once in a module.

```js
import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!url || !key) {
  throw new Error('Set the Supabase URL and publishable key.')
}

export const supabase = createClient(url, key)
```

```js
async function findPlaces(supabase, query, location, radius) {
  const { data, error } = await supabase.rpc('kizunasearch_places', {
    q: query,
    options: {
      lat: location.latitude,
      lng: location.longitude,
      radius_m: radius,
    },
  })

  if (error) throw error
  return data
}
```

If an interpretation fails, leave the original text in the input and let the user run a standard search. You only need an [embedding model](https://search.kizunasync.com/search/embeddings) if you also want to compare results by meaning.

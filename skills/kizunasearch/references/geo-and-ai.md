# Location, embeddings and natural language

KizunaSearch 0.1.1-alpha.3

## Filter by distance

Choose a `geography(Point,4326)` column under **Partial words, location, vectors and filters** in Studio. For a column named `location`, the CLI flag is `--geo location`. The migration adds a GiST index, and your search function reads the location from its `options` argument. Check that [PostGIS](https://supabase.com/docs/guides/database/extensions/postgis) is available in the `extensions` schema.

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

Send `lat`, `lng` and `radius_m` together. A row without a location can't fall inside the radius. If you create the points yourself in PostGIS, pass longitude first. Ask permission before reading a device's location and let people choose a point manually.

## Choose the order

The radius limits which rows can match. By default, the function shows the most relevant matches first. To put the closest ones first, send `sort: 'distance'` along with the center and radius. Relevance breaks ties.

For [semantic and hybrid searches](https://search.kizunasync.com/search/hybrid), the function ranks a limited set of candidates. A nearby place can be missing if it never made that list.

For terms that need to be close in a sentence, use [word proximity](https://search.kizunasync.com/search/proximity).

## Combine two result lists

Set `embedding` to the array of numbers your model returns for the query. Use the same model and revision you used for the rows. If your provider requires a secret, generate the vector on your server.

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

Use `semantic` for cosine similarity alone. Omit the options for a keyword search. In `hybrid` mode, the function considers up to 100 matches from each list after applying row policies and filters. The [`matching` option](https://search.kizunasync.com/search/matching#choose-how-many-words-must-match) shapes only the keyword list, so the semantic list can still add records that share no typed word. Each of those hits lists every typed word in `missing`.

On a [customized table](https://search.kizunasync.com/search/matching#customize-a-table) with operators enabled, quoted phrases and exclusions also constrain the vector candidates in hybrid mode. A semantic-only request uses the embedding without parsing words.

KizunaSearch combines the lists using reciprocal rank fusion. Each result gets `1 / (60 + rank)` for each list it appears in. For example, a product ranked first by keyword and third by meaning scores `1 / 61 + 1 / 63`.

A missing or zero query vector produces no semantic matches. If the vector has the wrong number of dimensions, Postgres can return an error.

## 1. Reserve an empty column

Choose a table you own with row-level security, a single-column primary key and a searchable text field. Reserve an empty, nullable `extensions.vector(n)` column, where `n` is the number of dimensions your model returns. If you're replacing a model, keep its existing column while you prepare the new one.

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

For “coffee within a kilometer”, the model might suggest the following values.

```json
{
  "proposal": {
    "query": "coffee",
    "radius_m": 1000
  },
  "requiresReview": true
}
```

The CLI accepts a `query` and an optional positive whole number of meters in `radius_m`. The proposal can't set a location or run SQL. Check the suggested units and wording, especially when the sentence excludes a place or category.

## Let the user change the filters

Keep the original sentence visible while the user edits the suggestion. If the proposal includes a radius, let the user choose a starting point on the map. You can keep those coordinates out of the model request. After confirmation, pass the values to your [geosearch function](https://search.kizunasync.com/search/geo).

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

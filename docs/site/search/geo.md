---
title: "Search by location"
description: "Find rows near a point or inside the visible area of a map."
---

# Search by location

[Move the pin on the café map](/examples/places) or change the radius to see which places stay in the list. The map uses fictional places so you can try a location query without sharing your position.

<DocImage src="/images/places.jpg" alt="The café map pairs map pins with a ranked list that shows distance from the selected point." />

## Filter by distance

If your table already has a `geography(Point,4326)` column, choose it in **Partial words, location, vectors and filters** in Studio. The CLI equivalent is `--geo location`. KizunaSearch adds a GiST index and an `options` argument. [PostGIS](https://supabase.com/docs/guides/database/extensions/postgis) must be available in `extensions`.

::: code-group

```sh [npm]
npx kizunasearch setup --table places --key id --search title,kind --geo location --filters --out places.sql
```

```sh [pnpm]
pnpm exec kizunasearch setup --table places --key id --search title,kind --geo location --filters --out places.sql
```

```sh [yarn]
yarn kizunasearch setup --table places --key id --search title,kind --geo location --filters --out places.sql
```

```sh [bun]
bunx kizunasearch setup --table places --key id --search title,kind --geo location --filters --out places.sql
```

:::

After you [review and install the SQL](/guide#_3-apply-the-migration), try a radius of one kilometer. Replace these coordinates with the origin your user selected.

<ClientSetup platform="vanilla" />

::: code-group

```js [KizunaSearch SDK]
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

```js [Supabase RPC]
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

:::

Supply all three location values together. Rows without points cannot satisfy a radius. PostGIS constructs the point using longitude first. Ask permission before reading a device location and offer a manual origin.

## Filter the visible map

Pass a bounding box under `options.viewport`. Keep the longitude values in the range −180 to 180 and latitude values between −90 and 90. A western boundary greater than the eastern boundary crosses the date line. If you supply both a box and a radius, the place must lie inside both.

```json
{
  "viewport": {
    "west": 9.1,
    "east": 9.3,
    "south": 45.4,
    "north": 45.6
  }
}
```

## Choose the order

The radius decides eligibility. By default, the function orders eligible candidates by relevance. Use `sort: 'distance'` to order candidates by meters and break ties by relevance. Candidate pools are bounded. For a large catalog, verify the order on a representative set of nearby results.

For terms that need to be close in a sentence, use [word proximity](/search/proximity).

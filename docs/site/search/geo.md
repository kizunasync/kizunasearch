---
title: "Search by location"
description: "Find rows near a point or inside the visible area of a map."
---

# Search by location

[Move the starting point on the café map](/examples/places), then shrink the radius. The list shows which cafés are still close enough. All 12 places are fictional, and the map uses the point you choose without asking for your device location.

<DocImage src="/images/places.jpg" alt="The café map pairs map pins with a ranked list that shows distance from the selected point." />

## Filter by distance

Choose a `geography(Point,4326)` column under **Partial words, location, vectors and filters** in Studio. For a column named `location`, the CLI flag is `--geo location`. The migration adds a GiST index, and your search function reads the location from its `options` argument. Check that [PostGIS](https://supabase.com/docs/guides/database/extensions/postgis) is available in the `extensions` schema.

::: code-group

```sh [npm]
npx kizunasearch setup --table places --key id --search title,kind --geo location --filters --out places.sql
```

```sh [pnpm]
pnpm dlx kizunasearch setup --table places --key id --search title,kind --geo location --filters --out places.sql
```

```sh [yarn]
yarn dlx kizunasearch setup --table places --key id --search title,kind --geo location --filters --out places.sql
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

Send `lat`, `lng` and `radius_m` together. A row without a location can't fall inside the radius. If you create the points yourself in PostGIS, pass longitude first. Ask permission before reading a device's location and let people choose a point manually.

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

The radius limits which rows can match. By default, the function shows the most relevant matches first. To put the closest ones first, send `sort: 'distance'` along with the center and radius. Relevance breaks ties.

For [semantic and hybrid searches](/search/hybrid), the function ranks a limited set of candidates. A nearby place can be missing if it never made that list.

For terms that need to be close in a sentence, use [word proximity](/search/proximity).

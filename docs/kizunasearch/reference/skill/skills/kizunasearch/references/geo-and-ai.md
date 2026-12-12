# Combine geographic and semantic search

> This draft follows the KizunaSearch product plan. Confirm the released commands and options against the project's documentation before running them.

Confirm PostGIS availability, coordinate types and the project's distance units. Use named latitude and longitude in requests. Build database points in longitude, latitude order. Check the radius in meters against WGS84 geography. A radius is a straight-line distance and cannot establish walking time.

For semantic search, check the embedding model, dimensions, distance metric and provider permissions. Confirm which fields may be sent for embedding and who pays for backfill. Use the same model for query and document vectors.

## Example

A user wants a quiet café within 1 km where they can work. Keep the category and radius as explicit filters and embed the description of the atmosphere.

```json
{
  "index": "places",
  "text": "quiet place to work",
  "mode": "hybrid",
  "filters": { "category": "cafe" },
  "origin": { "lat": 41.9028, "lng": 12.4964 },
  "radius_m": 1000,
  "sort": "relevance"
}
```

The matching CLI request uses a public example pin.

```sh
kizunasearch search places "quiet place to work" --mode hybrid --filter category=cafe \
  --lat 41.9028 --lng 12.4964 --radius-m 1000 --sort relevance --remote
```

Enforce row policies and all explicit filters on lexical and semantic candidates before combining ranks. Compare the result with keyword search. Reduce the radius and verify that out-of-range rows disappear. When a provider fails, preserve the filters and disclose any fallback. Keep provider secrets on the server.

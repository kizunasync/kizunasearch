---
title: "Playground API"
description: "Query the public audio catalog over HTTPS without an API key and compare filtered and unfiltered counts."
---

# Playground API

The website accepts `POST /api/search` with a JSON body. It reads 128 public sample products in memory. It cannot reach your Supabase database. Use sample terms here and keep customer data and credentials out of the public demo.

## Request

```sh
curl --fail-with-body https://search.kizunasync.com/api/search \
  -H 'Content-Type: application/json' \
  -d '{"q":"heapones","brand":"Audio","fuzzy":true}'
```

| Property | Required | Accepted value |
| --- | --- | --- |
| `q` | Yes | A string up to 80 UTF-16 code units. An empty string lists the public catalog. |
| `brand` | No | An exact brand string up to 30 UTF-16 code units. The default empty string includes every brand. |
| `fuzzy` | No | A boolean. Defaults to `true`. Set it to `false` to keep only literal words and final prefixes. |

## Response

For the request above, expect `total` of 2 and `unfiltered` of 4. The result IDs are 1 and 8. Both highlight the letters “Hea”, “p” and “ones” in Headphones.

| Field | Meaning |
| --- | --- |
| `hits` | Matching products with `id`, `name`, `brand`, `score` and `name_ranges`. |
| `brands` | The sorted list of brands in the entire public sample. |
| `total` | Number of returned hits after the brand filter. |
| `unfiltered` | Number of matches before the brand filter. |

A valid request with no matches returns HTTP 200 and an empty `hits` array. Invalid field types or lengths return HTTP 400. A method other than POST returns HTTP 405. This endpoint has no write operations or pagination.

## Fallback behavior

The website waits briefly after each input change and cancels older searches. If the request fails or exceeds 4.5 seconds, the page searches the same public rows in the browser and displays **Offline sample**. That label means you are seeing a fallback. You can still inspect the UI, but the results cannot confirm server availability.

For your own data, [set up a function](/guide) and use the [RPC result format](/reference/rpc). The playground uses exclusive end offsets for its ranges. The database function returns character offsets and lengths.

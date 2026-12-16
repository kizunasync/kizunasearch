---
title: "Playground API"
description: "Query the public audio catalog over HTTPS without an API key and compare filtered and unfiltered counts."
---

# Playground API

Send a JSON request to `POST /api/search` to try the homepage matcher. It reads 128 public products in memory and has no access to your Supabase project. Use sample terms and leave customer data and credentials out of the request.

## Request

```sh
curl --fail-with-body https://search.kizunasync.com/api/search \
  -H 'Content-Type: application/json' \
  -d '{"q":"heapones","brand":"Audio","fuzzy":true,"full":true}'
```

| Property | Required | Accepted value |
| --- | --- | --- |
| `q` | Yes | A string up to 80 UTF-16 code units. An empty string lists the public catalog. |
| `brand` | No | An exact brand string up to 30 UTF-16 code units. The default empty string includes every brand. |
| `fuzzy` | No | A boolean. Defaults to `true`. Set it to `false` to disable spelling corrections and split word matching. |
| `full` | No | A boolean. Defaults to `false` for API calls. The homepage sends `true` until you turn off Full tolerance. |

With `full` on, `es` matches both Wirel<mark>es</mark>s and Headphon<mark>es</mark>. If no product matches within the chosen brand, the sample returns names that share at least one letter or digit with the query. Turn off both options to require literal words and final prefixes. The `full` flag belongs to the demo API. For the [generated function](/search/matching#full-tolerance), use `options.tuning.full_tolerance` after installing custom matching.

## Response

This request finds four products before filtering by brand (`unfiltered`) and two after (`total`). Products 1 and 8 both highlight <mark>Hea</mark>d<mark>p</mark>h<mark>ones</mark>.

| Field | Meaning |
| --- | --- |
| `hits` | Matching products with `id`, `name`, `brand`, `score` and `name_ranges`. |
| `brands` | The sorted list of brands in the entire public sample. |
| `total` | Number of returned hits after the brand filter. |
| `unfiltered` | Number of matches before the brand filter. |

A valid request with no matches returns HTTP 200 and an empty `hits` array. Invalid field types or lengths return HTTP 400. A method other than POST returns HTTP 405. This endpoint has no write operations or pagination.

## Fallback behavior

The homepage waits briefly after each keystroke and cancels older searches. If the request fails or takes longer than 4.5 seconds, the page searches the same public products in your browser. The **Offline sample** label tells you when that happens. You can keep testing the interface while the server is unavailable.

When you [add search to your table](/guide), use the [RPC result format](/reference/rpc). Pay attention to the second number in each highlight pair. The playground returns the exclusive end offset. The database function returns the length.

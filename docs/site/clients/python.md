---
title: "Search with Python"
description: "Search Supabase from a Python application and return labels for the current user."
---

# Search with Python

Use Python when you want to search from a server route or a script. The example returns ID and label pairs that a template or API response can use.

These calls use a [searchable table](/guide) called `products`. The `name` field is searchable and visible. Include `brand` if you want to show it too. For a different table, copy its [generated call](/examples/platforms#generate-a-call-for-your-own-table) from Studio.

## 1. Reuse your Supabase client

For a web request, use a Supabase client scoped to the current user. Keep sessions separate across concurrent users. For a script, [install the Supabase client](https://supabase.com/docs/reference/python/installing) in your virtual environment and read its public configuration from the environment.

```sh
python -m pip install supabase
```

<ClientSetup platform="python" />

This creates an anonymous client. Sign in through your app's existing auth flow for signed-in searches. Using an administrative key here would invalidate a permissions test.

## 2. Choose how to call search

Start with [Supabase RPC](https://supabase.com/docs/reference/python/rpc). Your Supabase client can call `kizunasearch_products` directly. The **KizunaSearch SDK** tab previews the same request with the Python adapter. That package hasn’t been released yet.

### Run your first query

Call the function with a known word. The synchronous client returns a list of dictionaries. Let the request handler distinguish a database exception from an empty list.

<PlatformExamples platform="python" />

An async server can use `search_async` with its asynchronous Supabase client. Await the coroutine in the route.

```python
from kizunasearch import search_async


async def find_products(client, term: str):
    return await search_async(client, "products", term, field="name")
```

## 3. Return labels to the caller

Copy `products.py` from the tab you chose. Call `search_products(supabase, query)` with the user’s client.

<PlatformExamples full platform="python" />

The function trims whitespace and checks the input length before sending the request. It keeps the server order and falls back to the ID if the name is missing. Catch validation errors at the form boundary. Log a database failure without including credentials or private row data.

## 4. Test the integration

Run the function for a visible term, then run it with a different user who cannot read that row. Check that the ID is absent from the second response. Use [the verification recipe](/recipes/testing) to add regression cases.

If you get a permission error, [check the session and grants](/setup/permissions). For a successful call with no matches, [check row visibility and the search field](/reference/troubleshooting).

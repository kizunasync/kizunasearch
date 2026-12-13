---
title: "Search with Python"
description: "Search Supabase from a Python application and return labels for the current user."
---

# Search with Python

Use the same search from a script or a web request. The example returns pairs of IDs and labels you can pass to a template or send in a response.

The [setup guide](/guide) lets you search `products` by `name` and show the name and brand in each result. If you picked another table, [copy the call for that table](/examples/platforms#generate-a-call-for-your-own-table) from Studio.

## 1. Reuse your Supabase client

In a web app, use a separate Supabase client for each user so concurrent requests can’t share a session. For a script, [install the Python client](https://supabase.com/docs/reference/python/installing) in your virtual environment and set the project URL and publishable key as environment variables.

```sh
python -m pip install supabase
```

<ClientSetup platform="python" />

This client starts out as an anonymous visitor. Sign in through your app to run the search as a user. An administrative key can bypass row policies and give you misleading test results.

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

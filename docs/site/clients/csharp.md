---
title: "Search with C# and .NET"
description: "Use a Supabase .NET client to return typed records and support cancellation when a user leaves the results screen."
---

# Search with C# and .NET

Add a search method to a .NET app that uses Supabase. Start with a JSON response, then map the two properties your UI needs to C# records.

The [setup guide](/guide) lets you search `products` by `name` and show the name and brand in each result. If you picked another table, [copy the call for that table](/examples/platforms#generate-a-call-for-your-own-table) from Studio.

## 1. Reuse your Supabase client

Use the client that owns the current session. If you have a new .NET project, [add the Supabase package](https://supabase.com/docs/reference/csharp/installing) and initialize the client once per user session.

```sh
dotnet add package Supabase
```

<ClientSetup platform="csharp" />

For a server application, isolate sessions between users. Follow [Supabase’s client initialization guide](https://supabase.com/docs/reference/csharp/initializing) for dependency injection and authentication.

## 2. Choose how to call search

Start with [Supabase RPC](https://supabase.com/docs/reference/csharp/rpc). Your Supabase client can call `kizunasearch_products` directly. The **KizunaSearch SDK** tab previews the same request with the .NET adapter. That package hasn’t been released yet.

### Run your first query

Put the imports at the top of the file. Run the request inside an async method or use top-level statements. The first call returns raw JSON so you can check which fields came back.

<PlatformExamples platform="csharp" />

In the full example, `JsonPropertyName` maps database field names to C# properties. Keep the ID as a string even if your table has an integer key.

## 3. Deserialize the results

Copy `Products.cs` from the tab you chose. Await `Products.SearchAsync(supabase, query, token)`.

<PlatformExamples full platform="csharp" />

Pass the caller’s `CancellationToken` if the view can close or the query can change. `WaitAsync` cancels your wait. The underlying request may still finish on the server. Keep cancellation separate from a failed search in the UI.

## 4. Test the integration

If you search more than one field, try a row with a match in `brand` and a missing `name`. The label should fall back to `hit.Id`. Cancel the next request and check that you can start a new one.

If you get a permission error, [check the session and grants](/setup/permissions). For a successful call with no matches, [check row visibility and the search field](/reference/troubleshooting).

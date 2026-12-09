---
title: "Search with Flutter and Dart"
description: "Connect a Flutter search screen to a Supabase table, submit a query and render product labels in a list."
---

# Search with Flutter and Dart

Add search to an existing Flutter app. The widget accepts a Supabase client, handles submissions from the keyboard and releases its text controller when the screen closes.

These calls use a [searchable table](/guide) called `products`. The `name` field is searchable and visible. Include `brand` if you want to show it too. For a different table, copy its [generated call](/examples/platforms#generate-a-call-for-your-own-table) from Studio.

## 1. Reuse your Supabase client

If your app already initializes Supabase, pass `Supabase.instance.client` to the screen. For a new connection, [install Supabase Flutter](https://supabase.com/docs/reference/dart/installing) and initialize it once at startup.

```sh
flutter pub add supabase_flutter
```

<ClientSetup platform="dart" />

Pass the configuration when running the app.

```sh
flutter run \
  --dart-define=SUPABASE_URL=https://your-project.supabase.co \
  --dart-define=SUPABASE_PUBLISHABLE_KEY=your-publishable-key
```

Await [initialization](https://supabase.com/docs/reference/dart/initializing) before `runApp`. Wait for a signed-in session if your function requires it.

## 2. Choose how to call search

Start with [Supabase RPC](https://supabase.com/docs/reference/dart/rpc). Your Supabase client can call `kizunasearch_products` directly. The **KizunaSearch SDK** tab previews the same request with the Flutter adapter. That package hasn’t been released yet.

### Run your first query

Place the import, if present, at file scope. Put the query in an async method with access to `supabase`. In a Flutter screen that can be `Supabase.instance.client`.

<PlatformExamples platform="dart" />

The extension converts the result to `List<Map<String, dynamic>>`. The RPC example in the full widget performs that conversion explicitly.

## 3. Connect the text input and list

Copy `products.dart` from the tab you chose. Put `Products(supabase: Supabase.instance.client)` in a scaffold.

<PlatformExamples full platform="dart" />

The widget checks `mounted` after each asynchronous request before changing state. It disposes of the text controller when it leaves the tree. Each list key comes from the row ID so the same label can appear in two different rows.

## 4. Test the integration

Navigate away during a search to check that the screen closes cleanly. Then submit a query with a known match and one with no matches. A failed call should leave the button available for a retry.

If you get a permission error, [check the session and grants](/setup/permissions). For a successful call with no matches, [check row visibility and the search field](/reference/troubleshooting).

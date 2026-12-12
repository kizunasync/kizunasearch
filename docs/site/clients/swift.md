---
title: "Search with Swift and SwiftUI"
description: "Search through a signed-in Supabase Swift client and display decoded results in SwiftUI."
---

# Search with Swift and SwiftUI

Use SwiftUI to display search results from your Supabase project. The SDK decodes a generic `Hit<Fields>`. With the direct call, the app owns both the row and field types.

These calls use a [searchable table](/guide) called `products`. The `name` field is searchable and visible. Include `brand` if you want to show it too. For a different table, copy its [generated call](/examples/platforms#generate-a-call-for-your-own-table) from Studio.

## 1. Reuse your Supabase client

Use the same `SupabaseClient` as the rest of the app. For a new connection, add [supabase-swift](https://supabase.com/docs/reference/swift/initializing) to your app target and select the Supabase product. Copy the project URL and publishable key from your project’s Connect dialog into `Info.plist`.

<ClientSetup platform="swift" />

Create the client at the app boundary, then pass the same instance down to the view after sign-in.

## 2. Choose how to call search

In Xcode, choose **File → Add Package Dependencies**, paste `https://github.com/kizunasync/kizunasearch-swift.git` and select **Exact Version** `0.1.1-alpha.1`. Add the **KizunaSearch** product to your app target. Keep your existing Supabase client.

If you use a Swift package manifest, add the dependency below and include `.product(name: "KizunaSearch", package: "kizunasearch-swift")` in your target.

```swift
.package(
    url: "https://github.com/kizunasync/kizunasearch-swift.git",
    exact: "0.1.1-alpha.1"
)
```

Prefer [Supabase RPC](https://supabase.com/docs/reference/swift/rpc)? Skip the extra package and choose the **Supabase RPC** tab below.

### Run your first query

Put the imports and models at file scope. Run the request inside an `async throws` function. Make a property optional if the corresponding column can be null.

<PlatformExamples platform="swift" />

The SDK uses `Fields.self` to decode `hit.fields`. The direct call needs a concrete result type on the left side of the assignment so Swift can infer the return type of `.value`.

## 3. Display rows in SwiftUI

Copy `Products.swift` from the tab you chose. Present `Products(supabase: supabase)`.

<PlatformExamples full platform="swift" />

The view uses `.task(id:)` to tie requests to the screen’s lifetime. Each result is `Identifiable` by its string ID. Keep the numeric match positions separate from Swift string indices. [Highlight ranges](/search/highlights) count Unicode scalars.

## 4. Test the integration

Search for a visible label, navigate away while a request is active, then return to the screen. If decoding fails, compare `Fields` with the JSON keys under `fields` and confirm the column is included in results.

If you get a permission error, [check the session and grants](/setup/permissions). For a successful call with no matches, [check row visibility and the search field](/reference/troubleshooting).

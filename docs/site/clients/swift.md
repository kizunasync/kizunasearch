---
title: "Search with Swift and SwiftUI"
description: "Search through a signed-in Supabase Swift client and display decoded results in SwiftUI."
---

# Search with Swift and SwiftUI

Show product names in a SwiftUI list. The SDK provides `Hit<Fields>`, so you only define the fields you need. For a direct RPC call, you define the whole result type.

The [setup guide](/guide) lets you search `products` by `name` and show the name and brand in each result. If you picked another table, [copy the call for that table](/examples/platforms#generate-a-call-for-your-own-table) from Studio.

## 1. Reuse your Supabase client

Use the same `SupabaseClient` as the rest of the app. For a new connection, add [supabase-swift](https://supabase.com/docs/reference/swift/initializing) to your app target and select the Supabase product. Copy the project URL and publishable key from your project’s Connect dialog into `Info.plist`.

<ClientSetup platform="swift" />

Create one client when your app starts. After sign-in, pass that instance to the view.

## 2. Choose how to call search

In Xcode, choose **File → Add Package Dependencies**, paste `https://github.com/kizunasync/kizunasearch-swift.git` and select **Exact Version** `0.1.1-alpha.2`. Add the **KizunaSearch** product to your app target. Keep your existing Supabase client.

If you use a Swift package manifest, add the dependency below and include `.product(name: "KizunaSearch", package: "kizunasearch-swift")` in your target.

```swift
.package(
    url: "https://github.com/kizunasync/kizunasearch-swift.git",
    exact: "0.1.1-alpha.2"
)
```

Prefer [Supabase RPC](https://supabase.com/docs/reference/swift/rpc)? Skip the extra package and choose the **Supabase RPC** tab below.

### Run your first query

Put the imports and models at file scope. Run the request inside an `async throws` function. Make a property optional if the corresponding column can be null.

<PlatformExamples platform="swift" />

The SDK uses `Fields.self` to decode `hit.fields`. The direct call needs a concrete result type on the left side of the assignment so Swift can infer the return type of `.value`.

### Match inside a word

On a table with [custom matching](/search/matching#customize-a-table) installed, send overrides as a nested `AnyJSON` object. This v6 example finds `reless` inside Wireless. You can pass the same `options` to `searchPage`.

```swift
let options: [String: AnyJSON] = [
    "tuning": .object(["full_tolerance": true])
]
let hits = try await supabase.searchRows(
    in: "products", query: "reless", field: "name",
    options: options, as: Fields.self
)
```

Use `hit.missing` to read the [words a hit missed](/search/matching#read-the-words-a-hit-missed) in rows and pages. An empty array means every term matched. If an older function omits the field, Swift decodes it as `nil`.

## 3. Display rows in SwiftUI

Copy `Products.swift` from the tab you chose. Present `Products(supabase: supabase)`.

<PlatformExamples full platform="swift" />

The view uses `.task(id:)` to tie requests to the screen’s lifetime. Each result is `Identifiable` by its string ID. Keep the numeric match positions separate from Swift string indices. [Highlight ranges](/search/highlights) count Unicode scalars.

## 4. Test the integration

Search for a visible label, navigate away while a request is active, then return to the screen. If decoding fails, compare `Fields` with the JSON keys under `fields` and confirm the column is included in results.

If you get a permission error, [check the session and grants](/setup/permissions). For a successful call with no matches, [check row visibility and the search field](/reference/troubleshooting).

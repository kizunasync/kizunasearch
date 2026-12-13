# KizunaSearch for Swift

Supercharge your existing Supabase project with fast full-text search, fuzzy matching and geosearch powered by PGroonga and PostGIS.

KizunaSearch calls the Postgres function you install on your table. It uses the session on your existing `SupabaseClient`.

## Prepare your table

Follow the [setup guide](https://search.kizunasync.com/guide) to choose columns and review the SQL. This example uses a `products` table with `name` enabled for search and visible in results. Apply the migration and sign in as a user who can read at least one product.

## Add the package

In Xcode, choose **File → Add Package Dependencies** and enter `https://github.com/kizunasync/kizunasearch-swift.git`. Select **Exact Version** and enter `0.1.1-alpha.1`. Add the **KizunaSearch** product to your target. The package uses Swift 6.1 and supports iOS 16 and macOS 13 or later.

In a Swift package manifest, add this entry to `dependencies`.

```swift
.package(
    url: "https://github.com/kizunasync/kizunasearch-swift.git",
    exact: "0.1.1-alpha.1"
)
```

Add `.product(name: "KizunaSearch", package: "kizunasearch-swift")` to the target that imports the library. Keep the Supabase Swift dependency in the app target.

## Run a search

Reuse the client you pass to your app. If you need a new client, create it once with the URL and publishable key from Supabase’s Connect dialog. A fresh client uses anonymous access until you sign in.

```swift
import Foundation
import KizunaSearch
import Supabase

struct Product: Decodable, Sendable {
    let name: String?
}

func makeClient(url: URL, publishableKey: String) -> SupabaseClient {
    SupabaseClient(supabaseURL: url, supabaseKey: publishableKey)
}

func products(matching text: String, using client: SupabaseClient) async throws -> [Hit<Product>] {
    try await client.searchRows(
        in: "products",
        query: text,
        field: "name",
        as: Product.self
    )
}
```

Try `headphones` with a product you can see. Each hit has an `id`, decoded `fields`, a `score` and highlight `positions`. Display `hit.fields.name` and keep `hit.id` as the stable row identifier. Handle thrown errors separately from an empty list.

## Load another page

If you enabled [pagination](https://search.kizunasync.com/search/pages), pass your cursor to `searchPage`. Keep the same query and options between requests. Reset the cursor when the text changes.

```swift
import KizunaSearch
import Supabase

func productPage(
    using client: SupabaseClient,
    query: String,
    cursor: String? = nil
) async throws -> SearchPage<Product> {
    var page: [String: AnyJSON] = ["limit": 12]
    if let cursor {
        page["cursor"] = .string(cursor)
    }

    return try await client.searchPage(
        in: "products",
        query: query,
        page: page,
        as: Product.self
    )
}
```

Use `nextCursor` for the next request. When it is `nil`, you have reached the last page.

The [SwiftUI guide](https://search.kizunasync.com/clients/swift) includes a complete search screen and the equivalent Supabase RPC call. For missing rows, check the [function grants and row policies](https://search.kizunasync.com/setup/permissions).

## License

KizunaSearch is available under the [Apache License 2.0](LICENSE).

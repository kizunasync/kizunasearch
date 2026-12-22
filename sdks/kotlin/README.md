# KizunaSearch for Kotlin

Supercharge your existing Supabase project with fast full-text search, fuzzy matching and geosearch powered by PGroonga and PostGIS.

KizunaSearch adds `searchRows` and `searchPage` to your Supabase Kotlin client. Both calls reuse the current session. Start with the [setup guide](https://search.kizunasync.com/guide) to create a search function for your table.

## Install with Gradle

Add [KizunaSearch](https://central.sonatype.com/artifact/com.kizunasync/kizunasearch/0.1.1-alpha.1) to the `dependencies` block in your app’s `build.gradle.kts`. Make sure your project includes `mavenCentral()` in its repositories.

```kotlin
dependencies {
    implementation("com.kizunasync:kizunasearch:0.1.1-alpha.1")
}
```

The SDK works with Android and JVM apps. It uses Supabase Kotlin 3.9.0. Keep the PostgREST plugin and the [Ktor engine for your platform](https://supabase.com/docs/reference/kotlin/installing). You can also [call the function directly](https://search.kizunasync.com/clients/kotlin?client=supabase) without adding KizunaSearch to your app.

If you build the SDK from `main`, use Kotlin 2.5.0 to match the SDK and its test app. Kotlin 2.3 and earlier can’t read the metadata in this build. Kotlin 2.4 may work under Kotlin’s [binary compatibility rules](https://kotlinlang.org/docs/kotlin-evolution-principles.html#evolving-the-binary-format), but we test with 2.5.0.

## Query a table

The example uses a `products` table with `name` enabled for search and visible in results. Create the client once with the URL and publishable key from the Connect dialog, or use your existing signed-in client. Sign in before calling a function limited to authenticated users.

```kotlin
import com.kizunasync.search.searchRows
import io.github.jan.supabase.SupabaseClient
import io.github.jan.supabase.createSupabaseClient
import io.github.jan.supabase.postgrest.Postgrest
import kotlinx.serialization.json.JsonObject

fun makeClient(url: String, publishableKey: String): SupabaseClient =
    createSupabaseClient(url, publishableKey) {
        install(Postgrest)
    }

suspend fun findProducts(client: SupabaseClient, query: String): List<JsonObject> =
    client.searchRows(table = "products", query = query, field = "name")
```

Call `findProducts(client, "headphones")` from a coroutine. Each result includes an `id`, `fields`, `score` and highlight `positions`. For typed rows, use a serializable model as the type parameter. The [Compose guide](https://search.kizunasync.com/clients/kotlin) shows how to decode and display those rows.

## Request a page

With [pagination enabled](https://search.kizunasync.com/search/pages), use `searchPage`. The response includes `hits`, `total`, `facets` and `next_cursor`. Start a new sequence when the query or filters change.

```kotlin
import com.kizunasync.search.searchPage
import io.github.jan.supabase.SupabaseClient
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

suspend fun productPage(
    client: SupabaseClient,
    query: String,
    cursor: String? = null,
): JsonObject = client.searchPage(
    table = "products",
    query = query,
    page = buildJsonObject {
        put("limit", 12)
        if (cursor != null) put("cursor", cursor)
    },
)
```

Keep the session that made the first request. If your app shows fewer rows than you expect, [check the user’s access](https://search.kizunasync.com/setup/permissions) before you change the index.

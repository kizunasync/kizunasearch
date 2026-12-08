---
title: "Search with Kotlin and Compose"
description: "Run a Supabase search from a Kotlin coroutine and show typed matches in a Compose list."
---

# Search with Kotlin and Compose

Add search to an Android app using Supabase Kotlin and Jetpack Compose. The example uses a coroutine tied to the screen so leaving the view cancels work.

These calls use a [searchable table](/guide) called `products`. The `name` field is searchable and visible. Include `brand` if you want to show it too. For a different table, copy its [generated call](/examples/platforms#generate-a-call-for-your-own-table) from Studio.

## 1. Reuse your Supabase client

Use your existing Supabase client with the Postgrest plugin. If you need a new Android connection, follow the [Supabase Kotlin guide](https://supabase.com/docs/guides/getting-started/quickstarts/kotlin) for the Gradle dependencies, a compatible Ktor engine, Kotlin serialization and network permission.

<ClientSetup platform="kotlin" />

In an Android app, enable `buildConfig` and add two string fields in the app module. Use your own project URL and publishable key. These values ship with the app.

```kotlin
android {
    buildFeatures {
        buildConfig = true
    }

    defaultConfig {
        buildConfigField("String", "SUPABASE_URL", "\"https://your-project.supabase.co\"")
        buildConfigField("String", "SUPABASE_PUBLISHABLE_KEY", "\"your-publishable-key\"")
    }
}
```

Keep the Auth session on the client you pass to Compose. Wait for sign-in before calling a function restricted to signed-in users.

## 2. Choose how to call search

For Kotlin on Android or the JVM, add the adapter from Maven Central to your app module. Keep your existing Supabase client, its PostgREST plugin and the Ktor engine for your platform.

```kotlin
dependencies {
    implementation("com.kizunasync:kizunasearch:0.1.1-alpha.1")
}
```

If you prefer [Supabase RPC](https://supabase.com/docs/reference/kotlin/rpc), skip this dependency and choose the **Supabase RPC** tab below.

### Run your first query

Place imports at the top of the Kotlin file. Use the request inside a suspend function or coroutine. Start with `JsonObject` to inspect the shape before introducing a model.

<PlatformExamples platform="kotlin" />

The two calls decode the same list. For typed results, the full screen declares the properties it needs with `@Serializable`. The default Supabase serializer ignores fields outside the model. If you supply your own JSON settings, allow extra response keys.

## 3. Show results in Compose

Copy `Products.kt` from the tab you chose. Call `Products(supabase)` from a Compose screen.

<PlatformExamples full platform="kotlin" />

`rememberCoroutineScope` binds work to this component. The error handler rethrows `CancellationException` so navigation can cancel a request. In an app with a ViewModel, keep the network operation there and expose the same loading, error and list state to the view.

## 4. Test the integration

Try the same label twice. Confirm the list preserves the server order and tapping Search during a request does not send another one. If decoding fails, check the configured serializer and start with the `JsonObject` example again.

If you get a permission error, [check the session and grants](/setup/permissions). For a successful call with no matches, [check row visibility and the search field](/reference/troubleshooting).

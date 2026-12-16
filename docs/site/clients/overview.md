---
title: "KizunaSearch SDK or Supabase RPC?"
description: "Choose an integration, install only the dependencies you need and follow a guide for your framework."
---

# KizunaSearch SDK or Supabase RPC?

After you [add search to a table](/guide), your app calls a Postgres function. You can ask the **KizunaSearch SDK** to find that function by table name, or call it yourself with **Supabase RPC**. Either way, keep the Supabase client you already use for sign-in.

## Compare the same request

Switch tabs to compare the two calls. Both search `products` for `headphones` with the current user’s permissions and return the same ranked rows.

<PlatformExamples />

| Decision | KizunaSearch SDK | Supabase RPC |
| --- | --- | --- |
| What do I install? | The adapter for your language and the Supabase client. | Only your normal Supabase client. |
| How do I identify the table? | Pass `products` to a helper. | Call `kizunasearch_products` by name. |
| How do I select a single field? | Pass `field`. | Pass `search_field`. |
| How do I handle errors? | Catch the error or exception in your language. | In JavaScript, check `error`. Other clients can throw. |
| When would I choose it? | You repeat the same calls or want helpers for pages or JavaScript highlights. | You have one call, generated function types or a custom request layer. |

You can change tabs later without changing the database. Try the two calls with [a filtered catalog](/examples/playground) or [a map search](/examples/places). Both examples update the request when you change a filter.

## Use the same settings across clients

A [customized table](/search/matching#customize-a-table) stores its defaults in Postgres. Every client uses them when it omits overrides. To change just one search, send the following `options` value as an object through your SDK or direct RPC. This example requires every word and turns off corrections for the `sku` text field.

```json
{
  "tuning": {
    "matching": "all",
    "fields": { "sku": { "prefix": false, "max_typos": 0 } }
  }
}
```

Use the field name from your installation. For a typed request, preserve the nested object, boolean and number types. The [JavaScript guide](/sdk/javascript#matching-examples) shows each setting. [Swift](/clients/swift#match-inside-a-word) uses `AnyJSON` and Kotlin uses a `JsonObject`. Installing a new client leaves the existing SQL in place.

To enable [Full tolerance](/search/matching#full-tolerance) for one search on a v6 function, pass `{"tuning":{"full_tolerance":true}}` as `options`. The [playground](/examples/playground?q=reless) shows the SDK and RPC calls for your platform.

## Pick your framework

Pick a guide to see how to initialize Supabase and run your first query. Each guide includes a complete example you can adapt to your app.

| Platform | Example | Where to use it |
| --- | --- | --- |
| [React](/clients/react) | `Products.jsx` | Render `<Products supabase={supabase} />` in a client component. |
| [Vue](/clients/vue) | `Products.vue` | Bind the client with `<Products :supabase="supabase" />`. |
| [Vanilla JavaScript](/clients/vanilla) | `products.js` | Call `mountProducts(element, supabase)` after the page loads. |
| [TypeScript](/clients/typescript) | `products.ts` | Call `searchProducts(supabase, query, signal)` and render the typed rows. |
| [Svelte](/clients/svelte) | `Products.svelte` | Pass the client to `<Products {supabase} />` in Svelte 5. |
| [Expo and React Native](/clients/expo) | `ProductsExpo.jsx` | Render `<ProductsExpo supabase={supabase} />` inside your signed-in screen. |
| [Swift and SwiftUI](/clients/swift) | `Products.swift` | Present `Products(supabase: supabase)`. |
| [Kotlin and Compose](/clients/kotlin) | `Products.kt` | Call `Products(supabase)` from a Compose screen. |
| [Flutter and Dart](/clients/dart) | `products.dart` | Put `Products(supabase: Supabase.instance.client)` in a scaffold. |
| [Python](/clients/python) | `products.py` | Call `search_products(supabase, query)` with the user’s client. |
| [C# and .NET](/clients/csharp) | `Products.cs` | Await `Products.SearchAsync(supabase, query, token)`. |

## Get the adapter

For [Swift](/clients/swift), add KizunaSearch with Swift Package Manager. For [Kotlin](/clients/kotlin), add the [Maven Central dependency](https://central.sonatype.com/artifact/com.kizunasync/kizunasearch/0.1.1-alpha.1) to your app’s Gradle build.

The Flutter, Python, and .NET adapters are in preview. Choose **Supabase RPC** on those platforms to use your existing Supabase library.

For JavaScript and TypeScript, the [kizunasearch](https://www.npmjs.com/package/kizunasearch) package includes both the SDK and the CLI.

::: code-group

```sh [npm]
npm install kizunasearch
```

```sh [pnpm]
pnpm add kizunasearch
```

```sh [yarn]
yarn add kizunasearch
```

```sh [bun]
bun add kizunasearch
```

:::

[Download the examples](/downloads/kizunasearch-platforms.zip) for the setup files and both versions of each screen.

Use one signed-in client per active user. Do not put a database password, a secret key or a management token in a client app. If you have neither a function nor a Supabase connection yet, [start with the database](/guide).

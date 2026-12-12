---
title: "KizunaSearch SDK or Supabase RPC?"
description: "Choose an integration, install only the dependencies you need and follow a guide for your framework."
---

# KizunaSearch SDK or Supabase RPC?

After you [install search on a table](/guide), any Supabase client that can call a Postgres function can search it. **You can keep your existing client and skip the SDK.** The SDK saves you from spelling out the function name and parameters each time.

## Compare the same request

In both tabs the user is signed in through `supabase` and their app searches `products` for `headphones`. The query runs on the same database, with the same permissions and the same result order.

<PlatformExamples />

| Decision | KizunaSearch SDK | Supabase RPC |
| --- | --- | --- |
| What do I install? | The adapter for your language and the Supabase client. | Only your normal Supabase client. |
| How do I identify the table? | Pass `products` to a helper. | Call `kizunasearch_products` by name. |
| How do I select a single field? | Pass `field`. | Pass `search_field`. |
| How do I handle errors? | Catch a rejected promise or the exception in your language. | In JavaScript check `error`. Other clients can throw. |
| When would I choose it? | You repeat the same calls or want helpers for pages or JavaScript highlights. | You have one call, generated function types or a custom request layer. |

You can change tabs later without changing the database. Try the two calls with [a filtered catalog](/examples/playground) or [a map search](/examples/places). Both examples update the request when you change a filter.

## Pick your framework

Each guide covers the Supabase client, the optional adapter, a first call and a complete file. Your tab choice carries over between examples.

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

You can use **Supabase RPC** on every platform today. The [Swift package](/clients/swift) and [Kotlin library](/clients/kotlin) extend the same Supabase client. The Flutter, Python and .NET adapters are in preview. Use their Supabase RPC examples for projects that need published dependencies.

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

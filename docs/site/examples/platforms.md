---
title: "Search examples for every platform"
description: "Choose a framework, switch between the SDK and Supabase RPC, and copy the complete file into an existing app."
---

# Search examples for every platform

Choose your platform and a client tab. If your app already signs people in with Supabase, pass that same client to the example. For a new app, start with **Initialize Supabase** and use the project URL and publishable key from your [Connect dialog](https://supabase.com/dashboard).

## Use a complete example

[Set up the function](/guide) first. These files assume `public.products` with `id` as its key, `name` searchable and `name` and `brand` in the results. If you have a different table, use the [generator below](#generate-a-call-for-your-own-table) to get the exact call.

<PlatformExamples full />

## Connect your client

[Download all examples](/downloads/kizunasearch-platforms.zip) to get the initialization files under `setup/`. The top-level files use the KizunaSearch SDK. The alternatives in `supabase/` call the same function directly. Use one version with your client. Follow the relevant guide for dependencies and session handling. The web and mobile screens include loading, empty and error states. The TypeScript, Python and C# functions return data to your own view.

| Platform | File | How to use it |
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

## Generate a call for your own table

In [Studio](/studio), choose the table and select **Review SQL**. Below the migration, select your language and client. The result uses the table and first search field from your selection.

With the [CLI](/reference/cli#install-the-cli), use `--platform` and `--client` to print a call while writing the migration to a file. This example creates a plan for article titles and prints the direct Swift call.

::: code-group

```sh [npm]
npx kizunasearch plan --table articles --key id \
  --search title --return title --out articles.sql \
  --platform swift --client supabase
```

```sh [pnpm]
pnpm exec kizunasearch plan --table articles --key id \
  --search title --return title --out articles.sql \
  --platform swift --client supabase
```

```sh [yarn]
yarn kizunasearch plan --table articles --key id \
  --search title --return title --out articles.sql \
  --platform swift --client supabase
```

```sh [bun]
bunx kizunasearch plan --table articles --key id \
  --search title --return title --out articles.sql \
  --platform swift --client supabase
```

:::

Replace `swift` with `react`, `vue`, `vanilla`, `typescript`, `svelte`, `expo`, `kotlin`, `dart`, `python` or `csharp`. Use `--client sdk` for the helper. Use `--json` in place of `--out articles.sql` to get the SQL and example in one response without writing a file.

## Try another interface

Build a [React command palette](/examples/cmdk), a [product finder](/examples/playground) or a [nearby places search](/examples/places). Check the [UI test cases](/recipes/testing) before you ship.

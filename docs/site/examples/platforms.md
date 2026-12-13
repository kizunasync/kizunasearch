---
title: "Search examples for every platform"
description: "Choose a framework, switch between the SDK and Supabase RPC, and copy the complete file into an existing app."
---

# Search examples for every platform

Choose your platform. If your app already signs people in with Supabase, pass that client to the example. For a new app, expand **Initialize Supabase** and enter the project URL and publishable key from your [Connect dialog](https://supabase.com/dashboard).

## Use a complete example

[Set up the search function](/guide) on `public.products` with `id` as the primary key. Search by `name` and include `name` and `brand` in the results. For a different table, [generate a call from your settings](#generate-a-call-for-your-own-table).

<PlatformExamples full />

## Connect your client

[Download the examples](/downloads/kizunasearch-platforms.zip) and choose one version of the file for your platform. The files at the top level use the KizunaSearch SDK. Those in `supabase/` call the same function directly. You’ll find the client initialization code in `setup/`.

The web and mobile screens show loading, empty and error states. The TypeScript, Python and C# functions return data for your own view. Follow your platform guide for dependencies and session handling.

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

In the [CLI](/reference/cli#install-the-cli), choose the platform and client with `--platform` and `--client`. This command saves a migration for article titles and prints a Swift SDK example.

::: code-group

```sh [npm]
npx kizunasearch plan --table articles --key id \
  --search title --return title --out articles.sql \
  --platform swift --client sdk
```

```sh [pnpm]
pnpm dlx kizunasearch plan --table articles --key id \
  --search title --return title --out articles.sql \
  --platform swift --client sdk
```

```sh [yarn]
yarn dlx kizunasearch plan --table articles --key id \
  --search title --return title --out articles.sql \
  --platform swift --client sdk
```

```sh [bun]
bunx kizunasearch plan --table articles --key id \
  --search title --return title --out articles.sql \
  --platform swift --client sdk
```

:::

For another platform, replace `swift` with `react`, `vue`, `vanilla`, `typescript`, `svelte`, `expo`, `kotlin`, `dart`, `python` or `csharp`. Choose `--client supabase` for a direct RPC call. Replace `--out articles.sql` with `--json` to see both the SQL and the call without writing a file.

## Try another interface

Build a [React command palette](/examples/cmdk), a [product finder](/examples/playground) or a [nearby places search](/examples/places). Check the [UI test cases](/recipes/testing) before you ship.

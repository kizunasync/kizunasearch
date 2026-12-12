---
title: "Search with Expo and React Native"
description: "Add a React Native search screen to Expo using the same Supabase session that signs the user in."
---

# Search with Expo and React Native

Build a product search screen for an Expo app. Users can submit from the keyboard or the button. A FlatList shows the ranked rows.

These calls use a [searchable table](/guide) called `products`. The `name` field is searchable and visible. Include `brand` if you want to show it too. For a different table, copy its [generated call](/examples/platforms#generate-a-call-for-your-own-table) from Studio.

## 1. Reuse your Supabase client

If your Expo app already signs people in, pass that Supabase client to the screen. If you’re connecting for the first time, use the [Supabase Expo setup](https://supabase.com/docs/guides/getting-started/quickstarts/expo-react-native). For an Expo project, let its installer choose compatible packages.

::: code-group

```sh [npm]
npx expo install @supabase/supabase-js react-native-url-polyfill expo-sqlite
```

```sh [pnpm]
pnpm exec expo install @supabase/supabase-js react-native-url-polyfill expo-sqlite
```

```sh [yarn]
yarn expo install @supabase/supabase-js react-native-url-polyfill expo-sqlite
```

```sh [bun]
bunx expo install @supabase/supabase-js react-native-url-polyfill expo-sqlite
```

:::

Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in the app environment. Use only values intended for the installed app. Initialize the client once, outside the screen.

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
```

<ClientSetup platform="expo" />

Wait for your authentication flow to restore the session before showing private results. Clear them on sign-out.

## 2. Choose how to call search

Start with [Supabase RPC](https://supabase.com/docs/reference/javascript/rpc). Your Supabase client can call `kizunasearch_products` directly. The **KizunaSearch SDK** tab uses `withSearch` from [the optional JavaScript package](#install-the-optional-sdk). Both tabs use the same session.

### Run your first query

Call `useSearch(supabase)` from a React component. Await the returned `search` function in a press handler and catch failures there.

<PlatformExamples platform="expo" />

The code above tests the request with a fixed search term. The full screen reads the value from the text input.

### Install the optional SDK

Install [kizunasearch](https://www.npmjs.com/package/kizunasearch) in your app. It exports `withSearch` and includes TypeScript declarations.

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

## 3. Add a mobile search screen

Copy `ProductsExpo.jsx` from the tab you chose. Render `<ProductsExpo supabase={supabase} />` inside your signed-in screen.

<PlatformExamples full platform="expo" />

The keyboard and button share the same submit handler. Each item uses its string ID as the list key. If you navigate from a match, pass that ID to your detail screen and read the row under the same user session.

## 4. Test the integration

Test the keyboard Search action and tap the button while a request is pending. Check the empty view with a word outside the catalog. Go offline to verify that the screen shows a retry message and lets the user submit again when connected.

If you get a permission error, [check the session and grants](/setup/permissions). For a successful call with no matches, [check row visibility and the search field](/reference/troubleshooting).

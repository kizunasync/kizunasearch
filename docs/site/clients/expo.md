---
title: "Search with Expo and React Native"
description: "Add a React Native search screen to Expo using the same Supabase session that signs the user in."
---

# Search with Expo and React Native

Build a search screen for Expo. Users can press Search on the keyboard or tap a button. A `FlatList` shows the matches in the order the database returns them.

The [setup guide](/guide) lets you search `products` by `name` and show the name and brand in each result. If you picked another table, [copy the call for that table](/examples/platforms#generate-a-call-for-your-own-table) from Studio.

## 1. Reuse your Supabase client

Pass the client your app uses for sign-in. If you’re [connecting Expo to Supabase](https://supabase.com/docs/guides/getting-started/quickstarts/expo-react-native) for the first time, let Expo choose compatible packages.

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

Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in your app’s environment. Anyone with the app can read these values. Use the publishable key and create the client once outside the screen.

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
```

<ClientSetup platform="expo" />

Wait for your authentication flow to restore the session before showing private results. Clear them on sign-out.

## 2. Choose how to call search

The **KizunaSearch SDK** lets you write `withSearch(supabase).from('products')`. To call `kizunasearch_products` directly, skip the installation step and choose [Supabase RPC](https://supabase.com/docs/reference/javascript/rpc) in the examples. Both options use the same session.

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

### Run your first query

Call `useSearch(supabase)` from a React component. Await the returned `search` function in a press handler and catch failures there.

<PlatformExamples platform="expo" />

The code above tests the request with a fixed search term. The full screen reads the value from the text input.

## 3. Add a mobile search screen

Copy `ProductsExpo.jsx` from the tab you chose. Render `<ProductsExpo supabase={supabase} />` inside your signed-in screen.

<PlatformExamples full platform="expo" />

The keyboard and button share the same submit handler. Each item uses its string ID as the list key. If you navigate from a match, pass that ID to your detail screen and read the row under the same user session.

## 4. Test the integration

Test the keyboard Search action and tap the button while a request is pending. Check the empty view with a word outside the catalog. Go offline to verify that the screen shows a retry message and lets the user submit again when connected.

If you get a permission error, [check the session and grants](/setup/permissions). For a successful call with no matches, [check row visibility and the search field](/reference/troubleshooting).

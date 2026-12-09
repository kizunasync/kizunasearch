---
title: "Search with React"
description: "Add a controlled React search form with a Supabase client, an optional SDK and accessible loading and error states."
---

# Search with React

Build a React search form that waits for a submit, disables duplicate requests and shows a list of visible products. You can use the component inside a dashboard or a command palette.

These calls use a [searchable table](/guide) called `products`. The `name` field is searchable and visible. Include `brand` if you want to show it too. For a different table, copy its [generated call](/examples/platforms#generate-a-call-for-your-own-table) from Studio.

## 1. Reuse your Supabase client

Pass the client your app already uses for sign-in. If this is your first Supabase request, install [Supabase for React](https://supabase.com/docs/guides/getting-started/quickstarts/reactjs) in your app.

::: code-group

```sh [npm]
npm install @supabase/supabase-js
```

```sh [pnpm]
pnpm add @supabase/supabase-js
```

```sh [yarn]
yarn add @supabase/supabase-js
```

```sh [bun]
bun add @supabase/supabase-js
```

:::

For a browser app built with Vite, set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` from the project’s Connect dialog. Create the client once in a module.

```dotenv
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
```

<ClientSetup platform="react" />

Sign in with an account that can read the row. A publishable key by itself uses anonymous access.

## 2. Choose how to call search

Start with [Supabase RPC](https://supabase.com/docs/reference/javascript/rpc). Your Supabase client can call `kizunasearch_products` directly. The **KizunaSearch SDK** tab uses `withSearch` from [the optional JavaScript package](#install-the-optional-sdk). Both tabs use the same session.

### Run your first query

Put this hook in a module in your app. Inside a component, call `const { results, search } = useSearch(supabase)` at the top level. Invoke `search()` from a click handler and catch failures in that handler.

<PlatformExamples platform="react" />

The hook runs only when you ask it to. It uses a fixed term so you can test the function before connecting a text input.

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

## 3. Wire the form to the query

Copy `Products.jsx` from the tab you chose. Render `<Products supabase={supabase} />` in a client component.

<PlatformExamples full platform="react" />

The form handles Enter and button clicks through the same submit event. Rows use the database ID as the React key. If you use a framework with server components, mark the interactive file as a client component and pass the Supabase client from another client component.

## 4. Test the integration

Submit a known name and check that the label appears once. Press Enter with an empty input and confirm the form stays idle. Try the [command palette](/examples/cmdk) if you want arrow navigation or [debounce requests](/recipes/typeahead) for live results.

If you get a permission error, [check the session and grants](/setup/permissions). For a successful call with no matches, [check row visibility and the search field](/reference/troubleshooting).

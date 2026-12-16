---
title: "Search with React"
description: "Add a controlled React search form with a Supabase client, an optional SDK and accessible loading and error states."
---

# Search with React

Add a search form to a React page. The form waits for the user to press Enter or click Search and disables the button until the results arrive.

The [setup guide](/guide) lets you search `products` by `name` and show the name and brand in each result. If you picked another table, [copy the call for that table](/examples/platforms#generate-a-call-for-your-own-table) from Studio.

## 1. Reuse your Supabase client

Pass the client your app already uses for sign-in. If this is your first Supabase request, install [Supabase for React](https://supabase.com/docs/guides/getting-started/quickstarts/reactjs) in your app.

<!--@include: ../../shared/supabase-install.md-->

<ClientSetup platform="react" />

Sign in with an account that can read the row. A publishable key by itself uses anonymous access.

<!--@include: ../../shared/client-search.md-->

### Run your first query

Save this hook in a module. At the top of your component, call `const { results, search } = useSearch(supabase)`. In the submit handler, call `await search()` inside a `try` block and handle errors in `catch`.

<PlatformExamples platform="react" />

The first call searches for `headphones`. Replace it with a name from your table before you connect the input.

## 3. Wire the form to the query

Copy `Products.jsx` from the tab you chose. Render `<Products supabase={supabase} />` in a client component.

<PlatformExamples full platform="react" />

The form handles Enter and button clicks in the same submit handler. Each row uses its database ID as the React key. If your framework uses Server Components, create the Supabase client in a Client Component and pass it to the form there.

## 4. Test the integration

Submit a known name and check that the label appears once. Press Enter with an empty input and confirm the form stays idle. Try the [command palette](/examples/cmdk) if you want arrow navigation or [debounce requests](/recipes/typeahead) for live results.

If you get a permission error, [check the session and grants](/setup/permissions). For a successful call with no matches, [check row visibility and the search field](/reference/troubleshooting).

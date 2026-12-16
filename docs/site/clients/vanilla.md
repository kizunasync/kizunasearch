---
title: "Search with vanilla JavaScript"
description: "Mount a plain JavaScript search box, call Supabase and render database values as text."
---

# Search with vanilla JavaScript

Add a search box to a page with an empty `<section>` for the results. This example uses a bundler such as Vite and renders the form with browser APIs.

The [setup guide](/guide) lets you search `products` by `name` and show the name and brand in each result. If you picked another table, [copy the call for that table](/examples/platforms#generate-a-call-for-your-own-table) from Studio.

## 1. Reuse your Supabase client

Use the client that signs users in. If you’re [connecting to Supabase](https://supabase.com/docs/reference/javascript/initializing) for the first time, install the JavaScript client in your app.

<!--@include: ../../shared/supabase-install.md-->

<ClientSetup platform="vanilla" />

Sign in with an account that can read the row. A publishable key by itself uses anonymous access.

<!--@include: ../../shared/client-search.md-->

### Run your first query

Run the following call inside an async function or at the top level of an ES module. Replace `headphones` with a word in the table.

<PlatformExamples platform="vanilla" />

If `hits.length` is greater than zero, `hits[0].fields.name` is the first product’s name. Wrap the call in `try…catch` so you can show a message if the request fails.

## 3. Mount the search box

Copy `products.js` from the tab you chose. Call `mountProducts(element, supabase)` after the page loads.

<PlatformExamples full platform="vanilla" />

Add `<section id="search"></section>` to your page. Once the element exists, call `mountProducts(document.getElementById("search"), supabase)`. The function uses `textContent`, so a name containing HTML characters stays plain text. For styled matches, [create mark elements](/search/highlights).

## 4. Test the integration

Search with Enter, then confirm that focus returns to the input. Check a row with an ampersand or angle bracket in the label. If the browser cannot resolve a package name, use your bundler’s module entry point.

If you get a permission error, [check the session and grants](/setup/permissions). For a successful call with no matches, [check row visibility and the search field](/reference/troubleshooting).

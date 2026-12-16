---
title: "Search with Vue"
description: "Search a Supabase table from a Vue 3 single-file component and show matches with stable keys."
---

# Search with Vue

Add a product search to a Vue 3 page. The form binds the query with `v-model` and shows different messages for “No matches” and a failed request.

The [setup guide](/guide) lets you search `products` by `name` and show the name and brand in each result. If you picked another table, [copy the call for that table](/examples/platforms#generate-a-call-for-your-own-table) from Studio.

## 1. Reuse your Supabase client

Pass the client your app already uses for sign-in. If this is your first Supabase request, install [Supabase for Vue](https://supabase.com/docs/guides/getting-started/quickstarts/vue) in your app.

<!--@include: ../../shared/supabase-install.md-->

<ClientSetup platform="vue" />

Sign in with an account that can read the row. A publishable key by itself uses anonymous access.

<!--@include: ../../shared/client-search.md-->

### Run your first query

Put the code in `<script setup>` and pass in your client as `supabase`. Call `search()` from your submit handler and catch errors there. Read `results.value` in the script and `results` in the template.

<PlatformExamples platform="vue" />

The direct call checks the Supabase error object. The SDK throws on the same failure. In both cases the view receives an array only after a successful call.

## 3. Render the single-file component

Copy `Products.vue` from the tab you chose. Bind the client with `<Products :supabase="supabase" />`.

<PlatformExamples full platform="vue" />

The component takes `supabase` as a required prop. The submit handler uses `@submit.prevent` to keep the browser on the page. Vue unwraps refs in templates, so the list can iterate over `hits` without writing `.value`.

## 4. Test the integration

Use a phrase from a visible record. Submit a second term with no matches and confirm the old labels disappear. If you move to a watcher for [live search](/recipes/typeahead), cancel its previous request whenever the query changes.

If you get a permission error, [check the session and grants](/setup/permissions). For a successful call with no matches, [check row visibility and the search field](/reference/troubleshooting).

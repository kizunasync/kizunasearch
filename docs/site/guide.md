---
title: "Add search to a Supabase table"
description: "Choose the fields, apply one migration and make a search request from your own app."
---

# Add search to a Supabase table

Let signed-in users search a table they can already read. You’ll use [Studio](/studio) to choose columns and generate SQL, then call the new function from your app. You can also generate the same SQL [in your terminal](/setup/cli) or [with a coding agent](/agents/start).

The example uses a `products` table with `id`, `name` and `brand` columns. Use the names from your own project. For a blog, you might search `articles.title` and show the author alongside each result.

## 1. Connect your project

Choose a table in `public` with a single-column primary key and a [read policy](/setup/permissions). Find a word in a row your test user can see. You’ll search for that word after setup. If you host Supabase yourself, [check the project requirements](/getting-started/requirements) first.

1. Open [KizunaSearch Studio](/studio), choose **SQL Editor** and click **Copy SQL**.
2. Open your project in [Supabase](https://supabase.com/dashboard/projects). Paste the query into **SQL Editor** and click **Run**. This query only reads schema information.
3. Copy the value from the `tables` column. Return to Studio, paste it into **Paste the tables JSON** and select **Load tables**.

<DocImage src="/images/studio-connect.jpg" alt="The SQL Editor tab in Studio shows where to copy the query and paste the tables JSON." />

Studio lists your tables on the left. If a table is missing, [check how Studio reads the schema](/getting-started/existing-project).

## 2. Choose what people can find

Choose `products` and confirm that `id` is the primary key. Check **Search** for `name`. Under **In results**, check both `name` and `brand`.

<DocImage src="/images/studio-columns.jpg" alt="This selection lets someone find a product by name and see its brand." />

With these settings, a shopper can find “Wireless Headphones” by typing `headphones`. The brand appears beside the name. To let shoppers find the product by brand too, check **Search** for `brand`.

For short names, turn on [partial words](/search/matching#match-partial-words) if you want `wir phones` to find Wireless Headphones. Leave **Function access** set to signed-in users unless visitors should also be able to search.

## 3. Apply the migration

Select **Review SQL** and check the table, primary key, columns and roles. Choose **Save config** to keep a copy of the settings for [future changes](/setup/lifecycle).

<DocImage src="/images/studio-review.jpg" alt="On the review screen, save your settings, download the migration or copy its SQL." />

If you keep migrations in source control, choose **Download SQL** and follow your [deployment process](/setup/deployment). If you manage the schema in the Supabase dashboard, choose **Copy SQL**. Open the SQL Editor in your staging project and run the migration once. This SQL creates indexes and functions. Step 1 only read the schema.

Once the migration succeeds, your app can call `public.kizunasearch_products`. You can close Studio.

## 4. Call the function from your app

Use the client that signed your test user in. Choose your platform, then pick the call that fits your app.

- The **KizunaSearch SDK** takes a table name and builds the request. [Check whether the SDK is available for your platform](/clients/overview#get-the-adapter).
- **Supabase RPC** calls the function by name with your existing Supabase library. You can use this option on every platform below.

<PlatformExamples />

Replace `headphones` with the word you chose in step 1. If your table has a different name, copy the code from Studio’s review screen. The [full examples](/examples/platforms) show where to put it and how to handle errors.

## 5. Check the results and permissions

A search for `headphones` in the example catalog can return this product.

```json
{
  "id": "1",
  "fields": {
    "name": "Wireless Headphones",
    "brand": "Audio"
  },
  "score": 5000005.75,
  "positions": {
    "name": [[9, 10]]
  },
  "missing": []
}
```

Read the primary key from `hit.id` and the name from `hit.fields.name`. In `[9, 10]`, the match starts nine Unicode code points into the name and covers the next ten. That’s enough to [highlight the match](/search/highlights) in Wireless <mark>Headphones</mark>. The empty `missing` list means the product matched every word you typed.

Repeat the search with an account that can’t read that product. If both accounts find it, [check the read policy](/setup/permissions). If neither finds it, [check the request and session](/reference/troubleshooting). Run this test in your app because a database administrator in SQL Editor can see rows that your users can’t.

You can now [add a search box](/examples/platforms), [search as someone types](/recipes/typeahead) or [show filters and page counts](/search/pages).

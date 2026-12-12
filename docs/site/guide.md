---
title: "Add search to a Supabase table"
description: "Choose the fields, apply one migration and make a search request from your own app."
---

# Add search to a Supabase table

By the end of this guide, a signed-in user will be able to search a table in your project. You can do the database setup in [Studio](/studio) without installing a package. If you prefer a terminal, use the [CLI guide](/setup/cli). Your [coding agent](/agents/start) can also prepare the migration.

We'll use a table called `products`. Substitute your own names throughout. For instance, a blog can use `articles`, `title` and `author` instead of `products`, `name` and `brand`.

## 1. Connect your project

Pick a table in `public` that has a single primary key and a [read policy](/setup/permissions). Choose a word from a row you can read in your app. Check the [project requirements](/getting-started/requirements) if you use a self-hosted database.

1. Open [KizunaSearch Studio](/studio), choose **SQL Editor** and click **Copy SQL**.
2. Open your project in [Supabase](https://supabase.com/dashboard/projects). Paste the query into **SQL Editor** and click **Run**. This query only reads schema information.
3. Copy the value in the **tables** column. In Studio, paste it into the box under **Paste the tables JSON** and select **Load tables**.

<DocImage src="/images/studio-connect.jpg" alt="Copy the query from Studio and bring back the tables value from Supabase." />

You should now see your own tables on the left. If one is missing, [check how you connected](/getting-started/existing-project).

## 2. Choose what people can find

Choose `products` and confirm `id` as the primary key. Select **Search** for `name`. Under **In results**, select `name` and `brand`.

<DocImage src="/images/studio-columns.jpg" alt="This selection lets someone find a product by name and see its brand." />

A search for `Headphones` can now match a name. A search for the brand alone won't match. To support both, also check **Search** for `brand`. The primary key comes back as `hit.id`.

For short labels like product names, you can turn on [partial words](/search/matching#match-partial-words) to match abbreviations such as `wir phones`. Leave **Function access** on signed-in users unless you serve anonymous visitors.

## 3. Apply the migration

Select **Review SQL**. Check the table, key, columns and roles. Choose **Save config** so you can [change the search](/setup/lifecycle) later.

<DocImage src="/images/studio-review.jpg" alt="On the review screen, save your settings, download the migration or copy its SQL." />

Use **Download SQL** for your usual migration workflow. If you manage the schema in the dashboard, select **Copy SQL**, confirm the staging project and run this second query once in the Supabase SQL Editor. This step creates indexes and functions. [Schedule the index build](/setup/deployment) before changing a busy table.

When the migration succeeds, `public.kizunasearch_products` is ready to call. Nothing else needs to run in the background for text search.

## 4. Call the function from your app

Use the same Supabase client that signed your user in. Choose your platform and one of the two tabs below.

- **Supabase RPC** uses the Supabase library alone. Call the function by its full name.
- **KizunaSearch SDK** lets you pass the table name to a helper. Check [availability for your platform](/clients/overview#get-the-adapter) before using the SDK example.

<PlatformExamples />

Replace `headphones` with your test word. Studio also generates code for your exact table on the review screen. The [complete examples](/examples/platforms) show where to put it, how to submit the query and how to handle a failed request.

## 5. Check the results and permissions

In the products example, the first result might contain these values.

```json
{
  "id": "1",
  "fields": {
    "name": "Wireless Headphones",
    "brand": "Audio"
  },
  "score": 0,
  "positions": {
    "name": [[9, 10]]
  }
}
```

Display `hit.fields.name`. The pair `[9, 10]` means the match starts after nine characters and spans the next ten, so you can [highlight “Headphones”](/search/highlights). Keep the order the function returns.

Sign in as someone who cannot read the row. Search for the same word and confirm the private row is absent. If both accounts find it, [check the read policy](/setup/permissions). If neither does, [diagnose the request](/reference/troubleshooting). The project administrator in SQL Editor can see different rows from your app user.

You can now [add a search box](/examples/platforms), [search as someone types](/recipes/typeahead) or [show filters and page counts](/search/pages).

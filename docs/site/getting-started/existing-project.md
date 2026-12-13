---
title: "Connect your project in Studio"
description: "Read table metadata from Supabase and choose searchable and visible columns."
---

# Connect your project in Studio

[Studio](/studio) needs your table and column names to generate the migration. You can paste the schema from SQL Editor or read it through the Data API with a publishable key. Both methods let you keep your database password out of the browser.

<DocImage src="/images/studio-connect.jpg" alt="Studio shows the query, a link to Supabase and a field for the schema result." />

## Use SQL Editor

1. Choose **SQL Editor** and click **Copy SQL**. Expand **Inspect the schema query** to read what it collects.
2. Open your project in [Supabase](https://supabase.com/dashboard/projects). Choose **SQL Editor**, paste the query and click **Run**.
3. Copy the `tables` cell from the result. In Studio, paste it into **Paste the tables JSON** and choose **Load tables**. If you copied the whole result as JSON, you can paste that too.

Use SQL Editor to change an existing search, inspect a large schema or connect to a self-hosted project. The query reads the names, types, primary keys and row security settings of tables in `public`. It also checks for saved KizunaSearch settings on each function. Your table rows stay in Postgres.

## Use the project URL

Choose **Project URL**. Paste the project URL and publishable key from **Connect** in your Supabase dashboard. Studio can only list tables that the Data API describes for that key. If a table is missing, try SQL Editor before changing any permissions. Keep secret and `service_role` keys out of Studio.

## Save the selection

Find your table in the sidebar and check the primary key. Tick **Search** for fields that can match a query and **In results** for values your app displays. For example, you can search by name and show the brand beside it.

A person can sometimes guess a value by searching for it, even when you hide it from the result. Only make a column searchable if the caller may know its contents.

<DocImage src="/images/studio-columns.jpg" alt="Only the name contributes to a match. The app receives both the name and the brand." />

Select **Review SQL**. Check which roles can call the function, save your configuration and follow the [installation steps](/guide#_3-apply-the-migration). To edit the search later, run the schema query again and choose the same table.

## Use an account connection

To load the schema directly, [pair Studio with your terminal](/setup/connections#pair-studio-with-your-terminal). Choose a hosted project or a PostgreSQL service for a self-hosted instance. Your credentials stay in the terminal. The paired session starts with read access and lets you download the SQL for review.

Studio shows the **Account** tab when your team has configured a Supabase OAuth app. You can also [choose a project in the CLI](/reference/cli#inspect-your-schema) with a personal access token.

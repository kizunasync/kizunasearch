---
title: "Connect your project in Studio"
description: "Read table metadata from Supabase and choose searchable and visible columns."
---

# Connect your project in Studio

Open [Studio](/studio). The connection you choose determines what Studio can learn about your schema. You can generate the migration without giving Studio a database password.

<DocImage src="/images/studio-connect.jpg" alt="Studio shows the query, a link to Supabase and a field for the schema result." />

## Use SQL Editor

1. Choose **SQL Editor** and click **Copy SQL**. Expand **Inspect the schema query** to read what it collects.
2. Open your project in [Supabase](https://supabase.com/dashboard/projects). Choose **SQL Editor**, paste the query and click **Run**.
3. Copy the **tables** cell. Paste it under **Paste the tables JSON** in Studio and click **Load tables**. Studio also accepts the entire JSON result.

The query reads public table names, columns, types, primary keys, row security status and any KizunaSearch configuration attached to the function. It does not read customer rows. Use this route to edit an installation, inspect a large schema or work with a self-hosted instance.

## Use the project URL

Choose **Project URL** and paste your project URL and publishable key from Supabase’s Connect dialog. Your browser reads the Data API schema. A missing table usually means that the API hides its metadata. Use SQL Editor before considering any permission change. Never enter a service key here.

## Save the selection

Filter the table list, choose your table and check the key. Select **Search** where you want queries to match. Select **In results** for values you need to render. The two choices are independent. Anyone who can find a row by a value may infer that value even when you omit it from the response.

<DocImage src="/images/studio-columns.jpg" alt="Only the name contributes to a match. The app receives both the name and the brand." />

Select **Review SQL**. Save the configuration and SQL, check the role grants and follow the [installation steps](/guide#_3-apply-the-migration). To change the selection later, run the schema query again and choose the installed table.

## Use an account connection

To load the schema directly, [pair Studio with your terminal](/setup/connections#pair-studio-with-your-terminal). Choose a hosted project or a PostgreSQL service for a self-hosted instance. Your credentials stay in the terminal. The paired session starts with read access and lets you download the SQL for review.

If your team has configured a Supabase OAuth application, Studio also offers an **Account** tab. You can [select a project in the CLI](/reference/cli#inspect-your-schema) with a personal access token instead.

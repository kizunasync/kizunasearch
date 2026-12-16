---
title: "KizunaSearch Studio"
description: "Choose the columns to search in Supabase, review the SQL and save your migration."
studio: true
---

# KizunaSearch Studio

[Open Studio](/studio) to choose which columns people can search and what appears in each result. Read the schema from the Data API or paste the metadata from SQL Editor. You can also try a sample project before connecting your own.

Studio sets the columns, indexes and function grants in SQL. Under **Matching mode**, select **Enable custom matching** if your app needs to change how individual searches work. Review and apply the migration, then pass [matching rules in the SDK or RPC call](/search/matching#override-one-request). For example, a command palette can use [Full tolerance](/search/matching#full-tolerance) to find `es` inside Wireless.

To give one field more influence on the [result order](/search/ranking#give-one-column-more-weight), open **Field weights** and select **Show Weight column**. Set the weights in the table above. Hiding the column keeps your settings. **Reset weights** restores the default of 1 for each field.

Use **[Fixed filters](/setup/permissions#apply-a-fixed-filter)** to apply a rule to every search, such as showing only published products. Enable **[Request filters](/search/filters#filter-the-whole-catalog)** for choices the app can change each time, such as a brand or price range.

Studio preserves existing matching defaults for columns you keep in Search. Use the [CLI](/setup/lifecycle#change-what-matches) to change the defaults for the whole table.

If **Review SQL** is disabled, check the list beside the button. Select **Go to setting** to open the affected control. If row-level security is off, review the table’s policies with its owner, enable RLS in Supabase and reload the schema.

[Connect a project](/getting-started/existing-project), check the [supported column types](/reference/types) and review the SQL before you apply it. To generate the same migration from a terminal, use the [CLI](/reference/cli).

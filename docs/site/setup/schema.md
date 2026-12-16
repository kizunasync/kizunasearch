---
title: "Choose tables and columns"
description: "Choose which columns can match a query and which values your app gets back."
---

# Choose tables and columns

A shopper types a brand name. Should that find every product from that brand, or should the brand just help them choose between two products with the same name? In Studio, **Search** controls what can match and **In results** controls what the app receives.

## Map the columns

To find products by name and display the brand, use these settings for `products`.

| Column | Search | In results | Effect |
| --- | --- | --- | --- |
| `id` | Off | Automatic | The function returns the key as a string in `hit.id`. |
| `name` | On | On | The name can match the query. Read it from `hit.fields.name`. |
| `brand` | Off | On | Read the brand from `hit.fields.brand`. Searching for the brand alone won’t find this row. |
| `published` | Off | Off | Your existing row policy can use it without sending it to the client. |

Make these selections in [Studio](/studio) or pass `--table products --key id --search name --return name,brand` to the [CLI](/reference/cli). If a brand name should find a product too, use `--search name,brand`. Each of these text fields gets its own PGroonga index.

## Choose a matching mode

If the same word appears in the title of one story and the body of another, use [field weights](/search/ranking#give-one-column-more-weight) to put the title match first.

Studio uses the column type to choose how to match it. Text supports prefixes and spelling corrections. A UUID needs a complete ID. A timestamp can match a point in time or a range. For exact decimals, KizunaSearch uses a Postgres B-tree index. [Check how each type matches](/reference/types), including arrays and JSONB.

Open **Matching mode** and select **Enable custom matching** to [install the configurable function](/search/matching#customize-a-table). Your app can then [set matching rules for one request](/search/matching#override-one-request) through `options.tuning`. For example, keep spelling correction for a product name and disable it for its SKU. Changing the indexed columns or who can call the function requires a new migration. Keep using row policies for access.

## Decide what can leave the database

The response includes the primary key in `id` and the columns you select under **In results** in `fields`. Leave internal notes and personal data out of both selections. Even if you hide the value, a match can reveal that a row contains the phrase someone searched for. If the app’s current search already uses one of these fields, note which screen sends it and why you’re leaving it out, and let the owner decide. Leaving it out without a note changes what that screen can find.

Callers need read access to the key and to every column the function uses. [Check table access](/setup/permissions) separately, especially for anonymous visitors.

Each migration covers one table with a single-column primary key. For another table, create a separate plan and call its function. When you replace a search the app already runs, plan each collection or index it queries this way, and don’t merge one collection’s fields into another table. If a table is missing, [import its schema from SQL Editor](/getting-started/existing-project#use-sql-editor) before changing any grants.

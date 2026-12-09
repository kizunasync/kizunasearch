---
title: "Choose tables and columns"
description: "Decide which words can find a record and what your application should display alongside a match."
---

# Choose tables and columns

Start from a question a customer would actually type. If a search for a product name should also match its brand, index both. If the brand only helps someone distinguish two products with the same name, return it without adding another index.

## Map the columns

For a table named `products`, this selection finds products by name and shows the brand beside the match.

| Column | Search | In results | Effect |
| --- | --- | --- | --- |
| `id` | Off | Automatic | The function returns the key as a string in `hit.id`. |
| `name` | On | On | A word in the name can find the row. The label appears in `hit.fields.name`. |
| `brand` | Off | On | The app can show `hit.fields.brand`, but a brand alone cannot find the row. |
| `published` | Off | Off | Your existing row policy can use it without sending it to the client. |

Open [Studio](/studio) to make the selection. If you prefer the [CLI](/reference/cli), the equivalent arguments are `--table products --key id --search name --return name,brand`. To include brand in matching, pass `--search name,brand` instead. Each search field gets its own PGroonga index.

## Choose a matching mode

If the same word appears in the title of one story and the body of another, use [field weights](/search/ranking#give-one-column-more-weight) to put the title match first.

Studio reads the PostgreSQL type from your schema. A UUID matches a complete ID. A timestamp can match a date and time or a range. A text field supports prefixes and spelling corrections. The [type reference](/reference/types) covers all 15 types, including arrays and JSONB.

## Decide what can leave the database

Only the columns you select under **In results** appear in `fields`. The primary key always appears as `id`. Someone who can search a column may still infer a value by trying different queries. Leave private notes, moderation fields and personal data unchecked. A caller needs read access to the key, searched columns and additional result columns. Check [direct table access](/setup/permissions) separately.

The first release handles one table per migration and a single primary key. For a second table, create a separate plan and call its own function. If a table does not appear in the list, [import the schema](/getting-started/existing-project#use-sql-editor) before changing permissions.

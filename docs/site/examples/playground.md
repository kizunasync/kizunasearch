---
title: "Try product search"
description: "Explore a sample catalog, compare exact and tolerant matching and see the letters that produced a hit."
---

# Try product search

Search 128 sample products by name. Pick a brand or lower the price limit to narrow the results. You can try this without connecting your project.

Open **Request** to compare the SDK with a direct Supabase call on your platform. **Response** shows the matches and counts. **Config** shows which columns the example indexes.

<ProductDemo />

The timer measures how long your browser waited for a response. Check the label next to it. **Supabase Postgres** runs the generated search function in a database. **Sample API** runs the JavaScript matcher on the server. **Offline sample** runs it in your browser. The sample results can differ from a database query. The sample matcher shows only products whose name matches every typed word, while the generated function also [lists partial matches](/search/matching#choose-how-many-words-must-match) when it has room.

## Try these queries

| Query | Matched letters |
| --- | --- |
| `head phones` | Wireless <mark>Headphones</mark> |
| `headpphones` | Wireless <mark>Headphones</mark> |
| `heapones` | Wireless <mark>Hea</mark>d<mark>p</mark>h<mark>ones</mark> |
| `wispeker` | <mark>Wi</mark>reless <mark>Spe</mark>a<mark>ker</mark> |
| `wir phones` | <mark>Wir</mark>eless Head<mark>phones</mark> |
| `wir less` | <mark>Wir</mark>e<mark>less</mark> Headphones |

Compare the same query with typo tolerance off. Filter by brand or open a row to inspect its details. Try a word outside the catalog and clear the query to start again.

## Use your own table

In [Studio](/studio), check **Search** for `name` and **In results** for `name` and `brand`. For short labels, turn on [partial words](/search/matching#match-partial-words).

To add the same filters, check **Search** for `brand` and the integer `price`, include both in results and enable **Exact filters**. To fetch a later page, use the cursor from the [previous response](/search/pages).

[Download the example table, SQL and configuration](/downloads/kizunasearch-catalog.zip) to run the same search in an empty test project. The catalog contains synthetic prices and a private record. Its row policy allows visitors to read published rows. Choose roles that match your own app when you set up a real table.

[Copy a complete screen](/examples/platforms), [download the React command palette](/examples/cmdk) or [try a map search](/examples/places).

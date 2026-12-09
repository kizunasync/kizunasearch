---
title: "Try product search"
description: "Explore a sample catalog, compare exact and tolerant matching and see the letters that produced a hit."
---

# Try product search

Try the products below without connecting a database. Search 128 sample products by name, choose a brand or move the price slider. Under **Request**, choose your platform and compare the SDK with a direct Supabase call. **Response** shows the results and counts. **Config** shows the fields the example indexes.

<ProductDemo />

The timer measures how long your browser waited for the response. **Supabase Postgres** means the request reached a database with the generated functions. **Sample API** and **Offline sample** use the JavaScript matcher. They give you an interface to explore when the demo database is unavailable.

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

Select the product name for **Search** in [Studio](/studio). Include the label and brand in results and turn on [partial words](/search/matching#match-partial-words) for short labels. To reproduce the filters, also index `brand` and the integer `price`, include both in results and enable **Exact filters**. When you copy a request for a later page, use the previous [page response](/search/pages) for its cursor.

[Download the example table, SQL and configuration](/downloads/kizunasearch-catalog.zip) to run the same search in an empty test project. The catalog contains synthetic prices and a private record. Its row policy allows visitors to read published rows. Choose roles that match your own app when you set up a real table.

[Copy a complete screen](/examples/platforms), [download the React command palette](/examples/cmdk) or [try a map search](/examples/places).

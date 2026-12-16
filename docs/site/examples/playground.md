---
title: "Try product search"
description: "Explore a sample catalog, compare exact and tolerant matching and see the letters that produced a hit."
---

# Try product search

Search 128 sample products by name. **Full tolerance** starts on. Type `s` to highlight both final letters of Wireless, or `es` to highlight the pair in Wirel<mark>es</mark>s. Pick a brand or lower the price limit to narrow the results.

Open **Request** to compare the SDK with a direct Supabase call on your platform. **Response** shows the matches and counts. **Config** shows which columns the example indexes.

<ProductDemo />

Full tolerance looks anywhere in a name, so `reless` finds Wireless. If the search finds nothing within your filters, it shows names that share at least one letter or digit with the query. **Typo tolerance** controls spelling corrections separately. Turn both off to try literal words and final prefixes.

Full tolerance runs on the public sample unless the example server has a compatible database. The [database setting](/search/matching#full-tolerance) can rank hits differently and uses the table’s word and punctuation rules. The SDK and RPC examples show the corresponding database query. The label next to the timer tells you where the search ran. **Supabase Postgres** runs the generated function, **Sample API** searches the catalog on the server and **Offline sample** searches it in your browser.

## Try these queries

| Query | Matched letters |
| --- | --- |
| `s` | Wirele<mark>s</mark><mark>s</mark> Headphone<mark>s</mark> |
| `es` | Wirel<mark>es</mark>s Headphon<mark>es</mark> |
| `reless` | Wi<mark>reless</mark> Headphones |
| `head phones` | Wireless <mark>Headphones</mark> |
| `headpphones` | Wireless <mark>Headphones</mark> |
| `heapones` | Wireless <mark>Hea</mark>d<mark>p</mark>h<mark>ones</mark> |
| `wispeker` | <mark>Wi</mark>reless <mark>Spe</mark>a<mark>ker</mark> |
| `wir phones` | <mark>Wir</mark>eless Head<mark>phones</mark> |
| `wir less` | <mark>Wir</mark>e<mark>less</mark> Headphones |

Compare the same query with typo tolerance off. Filter by brand or change the sort order. Clear the query to browse the products within your filters.

## Use your own table

In [Studio](/studio), check **Search** for `name` and **In results** for `name` and `brand`. Under **Matching mode**, select **Enable custom matching**. For short labels, turn on [partial words](/search/matching#match-partial-words). After you apply the migration, set `options.tuning.full_tolerance` to `true` in the app’s search request.

To add the same filters, check **Search** for `brand` and the integer `price`, include both in results and enable **Request filters**. To fetch a later page, use the cursor from the [previous response](/search/pages).

[Download the example table, SQL and configuration](/downloads/kizunasearch-catalog.zip) to run the same search in an empty test project. Choose `products-tuned.sql` for Full tolerance or `products.sql` for the indexed example. Install only one. The catalog contains synthetic prices and a private record. Its row policy allows visitors to read published rows. Choose roles that match your own app when you set up a real table.

[Copy a complete screen](/examples/platforms), [download the React command palette](/examples/cmdk) or [try a map search](/examples/places).

# Reproduce the product playground

Use an empty, disposable Supabase project with Postgres 16 or newer and PGroonga available in the extensions schema. The example defines a table named `public.products`. It deliberately lets anonymous users search published rows. Review the grants and the row policy before running anything.

1. Run `catalog.sql` once to create the table, 128 public sample products and one private control. Names and brands are fictional. Prices in whole US dollars are illustrative.
2. Choose one migration. For Full tolerance, review `products-tuned.json` and install `products-tuned.sql`. It requires UTF-8 and the fuzzystrmatch extension. For the indexed function, review `products.json` and install `products.sql`. Both migrations define the same function names, so install only one.
3. Call `kizunasearch_products_page` with `q` set to `headphones` from an anonymous app client. You should find four public products. Searching for `prototype` must return no results.

If you chose `products-tuned.sql`, send `{"q":"es","search_field":"name","options":{"tuning":{"full_tolerance":true}},"page":{"limit":5}}` to the page function. Expect 10 matches, five on the first page. A search for a private name with Full tolerance can return other products that share its letters. The private product must stay hidden.

The page function accepts a single request as described in the playground. Use a separate project and keep real customer data out of this example. Never run the catalog seed over an existing table.

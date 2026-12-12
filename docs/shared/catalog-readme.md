# Reproduce the product playground

Use an empty, disposable Supabase project with Postgres 16 or newer and PGroonga available in the extensions schema. The example defines a table named `public.products`. It deliberately lets anonymous users search published rows. Review the grants and the row policy before running anything.

1. Run `catalog.sql` once to create the table, 128 public sample products and one private control. Names and brands are fictional. Prices in whole US dollars are illustrative.
2. Review `products.json` for the search settings, then run `products.sql` once to install the generated search functions and indexes.
3. Call `kizunasearch_products_page` with `q` set to `headphones` from an anonymous app client. You should find four public products. Searching for `prototype` must return no results.

The page function accepts a single request as described in the playground. Use a separate project and keep real customer data out of this example. Never run the catalog seed over an existing table.

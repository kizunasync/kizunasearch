---
title: "Run the sample catalog"
description: "Run the command palette with 128 sample products and test the search function in an empty Postgres database."
---

# Run the sample catalog

This example runs Postgres and PostgREST in temporary containers on your computer. A React command palette built with cmdk calls the search function through the Supabase JavaScript client.

[Download the example ZIP](/downloads/kizunasearch-cmdk.zip) and extract it to a new folder. Review the sample data in `demo/catalog.sql` and the generated migration in `demo/search.sql` before starting. The SQL creates a sample table, a policy, an index and a search function in an empty database. The launcher supplies a temporary login. For your own tables, follow the [setup guide](/guide).

## Start the catalog

Use Node.js 22.12 or later, npm and a running Docker daemon. In the extracted directory, run these commands.

```sh
npm ci
npm run demo
```

The first run downloads the database images. Open the local address printed in the terminal. Use Cmd+K on macOS or Ctrl+K elsewhere to reopen the search menu. Use the arrow keys and Enter to choose a product.

- Enter `headpones`, `head phones`, `headpphones` or `heapones`. Each search should find four products. For `headpones`, look for <mark>Headp</mark>h<mark>ones</mark>.
- Enter `wispeker` to see three highlights in <mark>Wi</mark>reless <mark>Spe</mark>a<mark>ker</mark>.
- Enter `wirless headph` to combine a typo with an unfinished word.
- Search for `studio headphones` and choose between two products with different brands.
- Search for `prototype`. The anonymous role cannot see the unpublished product.

Press Ctrl+C when you finish. The launcher stops its containers and discards the temporary catalog. To repeat all 38 requests in a fresh database, run `npm run verify:demo`.

## Call the search function

The palette calls `kizunasearch_products` with the current session. You’ll find its migration in `demo/search.sql`. The verification script also calls `search_products` so you can repeat the original spelling tests.

<ClientSetup platform="vanilla" />

```js
const { data: hits, error } = await supabase.rpc('kizunasearch_products', {
  q: 'headpones',
})

if (error) throw error
```

The palette disables client filtering so cmdk keeps the server’s order. When the input is empty, it reads up to 12 visible products in ID order through the same client.

## Highlights

The installed function returns a start and a length in Unicode code points. For `headpones`, the second h in Headphones stays unmarked. The palette uses the ranges to split the name into text and highlighted spans.

```js
for (const hit of hits) {
  const characters = Array.from(hit.fields.name)
  const ranges = hit.positions.name ?? []
  const matches = ranges.map(([start, length]) =>
    characters.slice(start, start + length).join(''),
  )

  console.log(matches)
}
```

The web playground searches the same 128 public products with a separate JavaScript matcher. Compare the results with the database before choosing [partial word matching](/search/matching) for your own catalog.

## Where to go next

Read the [agent setup guide](/agents/start) for a reproducible test sequence. The [Supabase PGroonga guide](https://supabase.com/docs/guides/database/extensions/pgroonga) explains the extension. If your application needs offline support, [use KizunaSync for free](https://kizunasync.com/).

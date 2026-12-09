---
title: "Run the sample catalog"
description: "Work on the cmdk example against a disposable Supabase Postgres and PostgREST fixture."
---

# Run the sample catalog

Try search against a disposable Postgres database on your computer. The example uses PGroonga, PostgREST, the Supabase JavaScript client and a React command palette built with cmdk.

[Download the example ZIP](/downloads/kizunasearch-cmdk.zip) and extract it to a new folder. Review the sample data in `demo/catalog.sql` and the generated migration in `demo/search.sql` before starting. The SQL creates a sample table, a policy, an index and a search function in an empty database. The launcher supplies a temporary login. For your own tables, follow the [setup guide](/guide).

## Start the catalog

Use Node.js 22.12 or later, npm and a running Docker daemon. In the extracted directory, run these commands.

```sh
npm ci
npm run demo
```

The first run downloads the database images. Open the local address printed in the terminal. Use Cmd+K on macOS or Ctrl+K elsewhere to reopen the search menu. Use the arrow keys and Enter to choose a product.

- Enter `headpones`, `head phones`, `headpphones` or `heapones`. Each search should find four products. Check which letters of Headphones matched.
- Enter `wispeker` to see three highlights across two words in Wireless Speaker.
- Enter `wirless headph` to combine a typo with an unfinished word.
- Search for `studio headphones` and choose between two products with different brands.
- Search for `prototype`. The anonymous role cannot see the unpublished product.

Press Ctrl+C when you finish. The launcher stops its containers and discards the temporary catalog. To repeat all 38 requests in a fresh database, run `npm run verify:demo`.

## Call the search function

The palette uses the migration in `demo/search.sql`. It calls `kizunasearch_products` with the caller’s session. The verification script also calls the original fixture function, `search_products`, to keep the original spelling tests reproducible.

<ClientSetup platform="vanilla" />

```js
const { data: hits, error } = await supabase.rpc('kizunasearch_products', {
  q: 'headpones',
})

if (error) throw error
```

The palette disables client filtering so cmdk keeps the server’s order. When the input is empty, it reads up to 12 visible products in ID order through the same client.

## Highlights

The installed function returns a start and a length in Unicode code points. For `headpones`, the label reads Wireless <mark>Headp</mark>h<mark>ones</mark>. The palette splits it into plain text and highlights.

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

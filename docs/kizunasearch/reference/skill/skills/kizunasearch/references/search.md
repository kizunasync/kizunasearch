# Verify the application search

> This draft follows the KizunaSearch product plan. Confirm the released commands and options against the project's documentation before running them.

Use the existing application client with a session for the intended audience. Inspect the generated function signature, schema and allowed filters. For the products fixture, call the table-valued function through the Supabase client.

```ts
const { data, error } = await supabase
  .rpc('search_products', { q: 'headpones' })
  .eq('brand', 'Audio')
  .order('score', { ascending: false })
  .order('id')
  .limit(10)
```

With a published Wireless Headphones record in the Audio brand, the typo should still find the product. Compare a second caller with different visibility. Check that inaccessible rows contribute no highlights, facet counts or totals. Compute filters before counts and pagination.

## Test the proposed adapter

The second example requires the optional [location and AI configuration](geo-and-ai.md).

```ts
const search = withSearch(supabase)
const products = await search.from('products').search('wirless headph').eq('brand', 'Audio')
const places = await search.from('places').search('quiet place to work', {
  mode: 'hybrid',
  origin: { lat: 41.9028, lng: 12.4964 },
  radius_m: 1000,
  sort: 'relevance'
}).eq('category', 'cafe')
```

Verify result order and the actual characters highlighted. For a typo, use the word that matched the stored data. A semantic-only result can have an empty highlight.

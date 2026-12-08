---
title: "Build a React command palette"
description: "Show database matches in cmdk and keep keyboard selection in sync as the query changes."
---

# Build a React command palette

Try the [cmdk](https://github.com/dip/cmdk) keyboard controls against 128 products. Open the palette, type `wir phones` and press Enter to select **Wireless Headphones**. Use ⌘ K on macOS or Ctrl K on Windows and Linux to reopen it.

<CommandPreview />

The timer shows how long the latest request took, in milliseconds. It starts after you pause typing and clears when you change the query. Clear the input to browse all 128 products. When you type, the palette shows the five highest ranked hits from the [catalog example](/examples/playground). [Download the React app](/downloads/kizunasearch-cmdk.zip) to run it on your project. The sample includes a standalone setup for testing in a disposable database.

## Browse the demo catalog

Choose a product to try its name in the command palette. The list comes from the same public rows as the demo database. A separate unpublished row tests the access policy.

<CatalogList />

## Add it to a React app

[Set up search](/guide) on `products`, choose `name` for Search and include `name` and `brand` in results. Start with a signed-in [React client](/clients/react) and install the command palette.

::: code-group

```sh [npm]
npm install cmdk
```

```sh [pnpm]
pnpm add cmdk
```

```sh [yarn]
yarn add cmdk
```

```sh [bun]
bun add cmdk
```

:::

## Connect the input

Choose **Supabase RPC** to call the database directly. For the **KizunaSearch SDK** tab, also [install the adapter](/clients/react#install-the-optional-sdk). Both use the same signed-in session.

<ClientSetup platform="react" />

::: code-group

```jsx [KizunaSearch SDK]
import { Command } from 'cmdk'
import { useEffect, useState } from 'react'
import { withSearch } from 'kizunasearch'

function useProductSearch(supabase, query, open = true) {
  const [result, setResult] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const term = query.trim()

  useEffect(() => {
    if (!open || !term) {
      setResult(null)
      return
    }

    const controller = new AbortController()
    const { signal } = controller
    const timer = setTimeout(async () => {
      try {
        const hits = await withSearch(supabase)
          .from('products')
          .search(term, { signal })

        if (!signal.aborted) {
          setResult({ term, attempt, state: 'ready', hits })
        }
      } catch {
        if (!signal.aborted) {
          setResult({ term, attempt, state: 'failed', hits: [] })
        }
      }
    }, 140)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [supabase, term, open, attempt])

  if (!open || !term) return { state: 'idle', hits: [] }
  if (result?.term !== term || result.attempt !== attempt) {
    return { state: 'pending', hits: [] }
  }

  return {
    ...result,
    retry: () => setAttempt((value) => value + 1),
  }
}

export function ProductPicker({ supabase, selectProduct }) {
  const [query, setQuery] = useState('')
  const { state, hits, retry } = useProductSearch(supabase, query)

  return (
    <Command label="Products" shouldFilter={false}>
      <Command.Input
        value={query}
        onValueChange={setQuery}
        maxLength={80}
        placeholder="Search products"
      />
      <Command.List>
        {state === 'pending' && <Command.Loading>Searching…</Command.Loading>}
        {state === 'ready' && hits.length === 0 && (
          <Command.Empty>No products found.</Command.Empty>
        )}
        {state === 'failed' && (
          <Command.Item value="retry" onSelect={retry}>
            Search failed. Try again.
          </Command.Item>
        )}
        {hits.map((hit) => (
          <Command.Item
            key={hit.id}
            value={hit.id}
            onSelect={() => selectProduct(hit.id)}
          >
            {hit.fields.name} <small>{hit.fields.brand}</small>
          </Command.Item>
        ))}
      </Command.List>
    </Command>
  )
}
```

```jsx [Supabase RPC]
import { Command } from 'cmdk'
import { useEffect, useState } from 'react'

function useProductSearch(supabase, query, open = true) {
  const [result, setResult] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const term = query.trim()

  useEffect(() => {
    if (!open || !term) {
      setResult(null)
      return
    }

    const controller = new AbortController()
    const { signal } = controller
    const timer = setTimeout(async () => {
      try {
        const { data: hits, error } = await supabase
          .rpc('kizunasearch_products', { q: term })
          .abortSignal(signal)

        if (error) throw error

        if (!signal.aborted) {
          setResult({ term, attempt, state: 'ready', hits })
        }
      } catch {
        if (!signal.aborted) {
          setResult({ term, attempt, state: 'failed', hits: [] })
        }
      }
    }, 140)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [supabase, term, open, attempt])

  if (!open || !term) return { state: 'idle', hits: [] }
  if (result?.term !== term || result.attempt !== attempt) {
    return { state: 'pending', hits: [] }
  }

  return {
    ...result,
    retry: () => setAttempt((value) => value + 1),
  }
}

export function ProductPicker({ supabase, selectProduct }) {
  const [query, setQuery] = useState('')
  const { state, hits, retry } = useProductSearch(supabase, query)

  return (
    <Command label="Products" shouldFilter={false}>
      <Command.Input
        value={query}
        onValueChange={setQuery}
        maxLength={80}
        placeholder="Search products"
      />
      <Command.List>
        {state === 'pending' && <Command.Loading>Searching…</Command.Loading>}
        {state === 'ready' && hits.length === 0 && (
          <Command.Empty>No products found.</Command.Empty>
        )}
        {state === 'failed' && (
          <Command.Item value="retry" onSelect={retry}>
            Search failed. Try again.
          </Command.Item>
        )}
        {hits.map((hit) => (
          <Command.Item
            key={hit.id}
            value={hit.id}
            onSelect={() => selectProduct(hit.id)}
          >
            {hit.fields.name} <small>{hit.fields.brand}</small>
          </Command.Item>
        ))}
      </Command.List>
    </Command>
  )
}
```

:::

Mount `ProductPicker` with your Supabase client and a `selectProduct` callback. Change its React `key` when the account or tenant changes so the new user starts with an empty list. The [typeahead guide](/recipes/typeahead) explains the delay and cancellation.

In the downloadable app, set `VITE_KIZUNASEARCH_INSTALLED=true` alongside your project URL and publishable key to use the generated function. The standalone app needs an existing session or a catalog you intend to show to visitors.

## Keep the database order

Set `shouldFilter={false}` because PGroonga has already selected and ordered the matches. Otherwise cmdk can remove a corrected spelling or reorder the items. Use the ID as the item value so two products with the same name remain distinct.

## Check the keyboard

Type a partial name. Move down a row with the arrow keys, press Enter and verify the selected ID. Start a second request before the first returns. Confirm that a late result cannot replace the selection. Test Escape in your surrounding dialog and restore focus to the control that opened it.

The [standalone sample catalog](/contributing/catalog) includes a runnable command palette with its own sample function. Use the [generated function’s positions](/search/highlights) for highlights in your app.

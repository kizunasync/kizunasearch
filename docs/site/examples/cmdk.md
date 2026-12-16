---
title: "Build a React command palette"
description: "Show database matches in cmdk and keep keyboard selection in sync as the query changes."
---

# Build a React command palette

Open the [cmdk](https://github.com/dip/cmdk) palette, type `wir phones` and press Enter to select **Wireless Headphones**. Press ⌘ K on macOS or Ctrl K on Windows and Linux to open it again.

<CommandPreview />

Clear the input to browse all 128 products. As you type, the palette shows the top five matches from the [sample catalog](/examples/playground). The timer starts after the typing delay and measures the latest request in milliseconds. It clears with each new query. Choose **React guide** in the palette to come back to this page.

The live palette opens with **Full tolerance** on. Try `reless`, `es` or `s` to see each match in Wireless. If no product matches, the demo highlights individual letters or digits the query shares with a name. The live switch searches the public sample. For your own palette, [enable Full tolerance](/search/matching#full-tolerance) in the generated function and pass `options: { tuning: { full_tolerance: true } }` for the name search. The downloadable app uses the settings and highlights from your database.

[Download the React app](/downloads/kizunasearch-cmdk.zip) to connect your project or try the included sample in an empty test database.

## Browse the demo catalog

Select a product to search for its name. This list contains the 128 published products in the sample data. The database fixture also has a private product so you can test that visitors never see it.

<CatalogList />

## Add it to a React app

[Add search to `products`](/guide). Check **Search** for `name` and **In results** for `name` and `brand`. Sign in with your [React client](/clients/react), then install cmdk.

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

For the **KizunaSearch SDK** example, [install the adapter](/clients/react#install-the-optional-sdk). To use your existing Supabase client alone, choose **Supabase RPC**. Both calls use the same signed-in session.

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

Set `shouldFilter={false}` so cmdk keeps the order it receives. Filtering the list again can hide a result when a user misspells its name. Use the ID as the item value so people can still choose between two products with the same label.

## Check the keyboard

Type a partial name. Move down a row with the arrow keys, press Enter and verify the selected ID. Start a second request before the first returns. Confirm that a late result cannot replace the selection. Test Escape in your surrounding dialog and restore focus to the control that opened it.

Tab to **Try** in the [live palette](/demos/cmdk) and press Enter. The suggestion should fill the input and keep the palette open. If you add a button or link inside `Command.Dialog`, call `event.stopPropagation()` for Enter in that control’s `onKeyDown` handler. Otherwise cmdk can also select the active product. Leave Enter on the search input alone so it still selects a result.

The [standalone sample catalog](/contributing/catalog) includes a runnable command palette with its own sample function. Use the [generated function’s positions](/search/highlights) for highlights in your app.

---
title: "Search as you type"
description: "Prevent stale results, preserve keyboard focus and give a retry action when a request fails."
---

# Search as you type

A shopper types `studio`, then changes the query to `speaker`. The first request finishes last. If your component shows whichever response just arrived, the shopper can press Enter on a studio product while the input still says `speaker`.

## Debounce and cancel

The hook waits 140 ms after the last keystroke before sending a request. Clearing the input removes the results immediately. Changing the query, closing the menu or unmounting the component cancels the timer and aborts the request.

Save this hook in your React app. Both tabs cancel the previous request, keep stale hits out of the list and let the user retry the current query.

<ClientSetup platform="react" />

::: code-group

```jsx [KizunaSearch SDK]
import { useEffect, useState } from 'react'
import { withSearch } from 'kizunasearch'

export function useProductSearch(supabase, query, open = true) {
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
```

```jsx [Supabase RPC]
import { useEffect, useState } from 'react'

export function useProductSearch(supabase, query, open = true) {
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
```

:::

The hook checks the query and attempt number during render. This keeps a previous response out of the list during the 140 ms delay, even if the network finishes a request just as you cancel it. [See the complete React example](/clients/react).

## Represent the outcome

| State | What the user should see |
| --- | --- |
| Pending | Keep the input focused and announce that results are loading. |
| Ready with matches | Show the returned order, labels and [highlights](/search/highlights). |
| Ready without matches | Show an empty message and offer a valid example or a filter reset. |
| Failed | Keep the current query, show a retry action and hide stale rows. |
| Superseded | Show only the latest query’s results. Leave cancelled requests out of the error message. |

## Test out-of-order responses

Delay a fake search callback for `studio`. Submit `speaker` and resolve its promise first. Resolve `studio` last and verify both the visible labels and the selected ID still belong to the speaker results. Repeat the test after closing the dialog and after changing users.

The website has a separate recovery path for its public sample data. Its [offline sample label](/reference/playground#fallback-behavior) tells you when the server request failed.

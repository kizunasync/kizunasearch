import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react'
import { Description, Title } from '@radix-ui/react-dialog'
import { Command } from 'cmdk'
import {
  ArrowDown,
  ArrowUp,
  CornerDownLeft,
  Headphones,
  Mic,
  Music,
  Search,
  Speaker,
} from 'lucide-react'
import type { Product } from './products'

type Props = {
  children?: ReactNode
  source?: string
  initialQuery?: string
  fullTolerance?: { checked: boolean; onChange: (checked: boolean) => void }
  search: (query: string, signal: AbortSignal) => Promise<Product[]>
  onSelect: (hit: Product) => void
}

export function ProductIcon({ name }: { name: string }) {
  const Icon = name.includes('Speaker')
    ? Speaker
    : name.includes('Microphone')
      ? Mic
      : name.includes('Headphones')
        ? Headphones
        : Music
  return <Icon aria-hidden="true" />
}

function Highlight({ hit }: { hit: Product }) {
  // Postgres returns code point offsets. String.slice indexes UTF-16 code units.
  const chars = Array.from(hit.name)
  const parts: ReactNode[] = []
  let cursor = 0
  for (const [start, end] of hit.name_ranges) {
    if (start < cursor || end <= start || end > chars.length) continue
    parts.push(chars.slice(cursor, start).join(''))
    parts.push(<mark key={start}>{chars.slice(start, end).join('')}</mark>)
    cursor = end
  }
  return (
    <>
      {parts}
      {chars.slice(cursor).join('')}
    </>
  )
}

type Results =
  | { state: 'pending' | 'failed' }
  | { state: 'ready'; hits: Product[]; duration: number }

const suggestions = [
  'headpones',
  'vinyl',
  'guitar',
  'piano',
  'wispeker',
  'radio',
  'podcast',
  'dj',
  'drum',
  'cassette',
  'recorder',
  'turntable',
]

function keepEnterOnControl(event: ReactKeyboardEvent) {
  // cmdk otherwise selects the active product when Enter bubbles up from a button or link.
  if (event.key === 'Enter') event.stopPropagation()
}

export function ProductMenu({
  search,
  onSelect,
  source,
  initialQuery = '',
  fullTolerance,
  children,
}: Props) {
  const [example, setExample] = useState(0)
  const [open, setOpen] = useState(true)
  const [query, setQuery] = useState(initialQuery)
  const [results, setResults] = useState<Results>({ state: 'pending' })
  const [attempt, setAttempt] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    function toggle(event: KeyboardEvent) {
      if (
        (event.metaKey || event.ctrlKey) &&
        event.key.toLowerCase() === 'k' &&
        !event.repeat
      ) {
        event.preventDefault()
        setOpen((value) => !value)
      }
    }
    window.addEventListener('keydown', toggle)
    return () => window.removeEventListener('keydown', toggle)
  }, [])

  useEffect(() => {
    if (!open) {
      setQuery('')
      setResults({ state: 'pending' })
      trigger.current?.focus()
      return
    }
    const controller = new AbortController()
    const timer = window.setTimeout(
      async () => {
        try {
          const start = performance.now()
          const hits = await search(query, controller.signal)
          const duration = Math.max(0, performance.now() - start)
          if (!controller.signal.aborted)
            setResults({ state: 'ready', hits, duration })
        } catch {
          if (!controller.signal.aborted) setResults({ state: 'failed' })
        }
      },
      query ? 140 : 0,
    )
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [attempt, open, query, search])

  function changeQuery(value: string) {
    if (value === query) return
    setResults({ state: 'pending' })
    setQuery(value)
  }

  return (
    <>
      <button
        type="button"
        ref={trigger}
        className="launcher"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
      >
        <Search size={18} /> Search products
        <kbd>{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'}</kbd>
      </button>

      <Command.Dialog
        open={open}
        onOpenChange={setOpen}
        label="Product search"
        shouldFilter={false}
        loop
      >
        <Title className="sr-only">Product search</Title>
        <Description className="sr-only">
          Search the catalog and press Enter to choose a product.
        </Description>
        <div className="input-bar">
          <Search size={21} />
          <Command.Input
            ref={input}
            autoFocus
            value={query}
            onValueChange={changeQuery}
            maxLength={80}
            placeholder="Search audio products…"
          />
          {fullTolerance && (
            <button
              type="button"
              className="tolerance-switch"
              role="switch"
              aria-checked={fullTolerance.checked}
              onKeyDown={keepEnterOnControl}
              onClick={() => {
                setResults({ state: 'pending' })
                fullTolerance.onChange(!fullTolerance.checked)
              }}
            >
              Full tolerance
              <span aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onKeyDown={keepEnterOnControl}
            onClick={() => setOpen(false)}
            aria-label="Esc — Close search"
          >
            <kbd>Esc</kbd>
          </button>
        </div>
        <Command.List label="Products">
          {results.state === 'pending' && (
            <Command.Loading label="Searching">Searching…</Command.Loading>
          )}
          {results.state === 'failed' && (
            <div role="alert">
              Search failed. Check your connection.{' '}
              <button
                type="button"
                onKeyDown={keepEnterOnControl}
                onClick={() => {
                  setResults({ state: 'pending' })
                  setAttempt((n) => n + 1)
                  input.current?.focus()
                }}
              >
                Retry
              </button>
            </div>
          )}
          {results.state === 'ready' &&
            (results.hits.length === 0 ? (
              <Command.Empty>No products found. Try “speaker”.</Command.Empty>
            ) : (
              <Command.Group heading={query.trim() ? 'Results' : `Audio catalog · ${results.hits.length}${results.hits.length === 1 ? ' product' : ' products'}`}>
                {results.hits.map((hit) => (
                  <Command.Item
                    key={hit.id}
                    value={String(hit.id)}
                    onSelect={() => {
                      setOpen(false)
                      onSelect(hit)
                    }}
                  >
                    <ProductIcon name={hit.name} />
                    <span className="name">
                      <Highlight hit={hit} />
                    </span>
                    <span className="brand">{hit.brand}</span>
                    <CornerDownLeft aria-hidden="true" />
                  </Command.Item>
                ))}
              </Command.Group>
            ))}
        </Command.List>
        <footer onKeyDown={keepEnterOnControl}>
          <button
            type="button"
            className="try"
            onClick={() => {
              changeQuery(suggestions[example])
              setExample((example + 1) % suggestions.length)
              input.current?.focus()
            }}
          >
            Try “{suggestions[example]}”
          </button>
          {source && query.trim() ? (
            <span className="sample-source">{source}</span>
          ) : (
            <span>
              <ArrowUp />
              <ArrowDown /> Navigate
            </span>
          )}
          {results.state === 'ready' && query.trim() !== '' && (
            <span
              className="response-time"
              title="Time from sending the request to receiving the results"
            >
              {results.duration < 1 ? '<1' : Math.round(results.duration)} ms
            </span>
          )}
          <span>
            <CornerDownLeft /> Select
          </span>
          {children}
        </footer>
      </Command.Dialog>
    </>
  )
}

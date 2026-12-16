import { createElement, useCallback, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowUpRight, AudioLines, Search } from 'lucide-react'
import { ProductIcon, ProductMenu } from '../src/ProductMenu'
import type { Product } from '../src/products'
import products from '../../../docs/generated/products.mjs'
import { samplePage } from '../../../docs/shared/product-page.mjs'
import '../src/style.css'

type CatalogHit = {
  id: string
  score: number
  fields: { name: string; brand: string }
  positions: { name?: [number, number][] }
}

const initialQuery = new URLSearchParams(location.search).get('q')?.trim().slice(0, 80) ?? ''
const catalog: Product[] = products.map((item: Pick<Product, 'id' | 'name' | 'brand'>) => ({
  ...item,
  score: 0,
  name_ranges: [],
}))

function Catalog() {
  const [product, select] = useState<Product | null>(null)
  const [source, setSource] = useState('Sample catalog')
  const [full, setFull] = useState(true)
  const search = useCallback(async (q: string, signal: AbortSignal) => {
    if (!q.trim()) {
      setSource(`${catalog.length} products`)
      return catalog
    }

    const response = await fetch('/api/catalog', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ q, full }),
      signal,
    }).catch(() => null)
    signal.throwIfAborted()

    const offline = !response || [404, 405, 503].includes(response.status)
    if (!offline && !response.ok) throw new Error('Unable to load this query.')

    const result = offline
      ? { source: 'offline', page: samplePage({ q, full }) }
      : await response.json()
    signal.throwIfAborted()
    setSource(
      result.source === 'postgres'
        ? 'Supabase Postgres'
        : result.source === 'offline'
          ? 'Offline sample'
          : 'Sample API',
    )

    return result.page.hits.map((hit: CatalogHit): Product => ({
      id: hit.id,
      name: hit.fields.name,
      brand: hit.fields.brand,
      score: hit.score,
      name_ranges: (hit.positions.name ?? []).map(
        ([start, length]): [number, number] => [start, start + length],
      ),
    }))
  }, [full])

  return (
    <>
      <header>
        <strong>
          <Search aria-hidden /> KizunaSearch
        </strong>
        <nav aria-label="Command palette">
          <a href="/examples/cmdk">React guide <ArrowUpRight size={16} /></a>
        </nav>
        {createElement('ks-appearance')}
      </header>
      <main>
        <div className="art">
          {product ? (
            <ProductIcon name={product.name} />
          ) : (
            <AudioLines aria-hidden />
          )}
        </div>
        <section aria-live="polite">
          <p>{product ? product.brand : catalog.length + ' products'}</p>
          <h1>{product?.name ?? 'Audio catalog'}</h1>
        </section>
        <ProductMenu
          search={search}
          onSelect={select}
          source={source}
          initialQuery={initialQuery}
          fullTolerance={{ checked: full, onChange: setFull }}
        >
          <a className="palette-guide" href="/examples/cmdk">
            React guide <ArrowUpRight aria-hidden="true" />
          </a>
        </ProductMenu>
        <section className="inventory" aria-label="Published products">
          <h2>All {catalog.length} products</h2>
          <ul>
            {catalog.map((item) => (
              <li key={item.id}>
                <button type="button" aria-pressed={item.id.toString() === product?.id.toString()} onClick={() => select(item)}>
                  <ProductIcon name={item.name} />
                  <span>{item.name}</span>
                  <small>{item.brand}</small>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <footer className="catalog-links">
        <a href="/examples/cmdk">Build this command palette in React</a>
        <a href="/guide">Add search to your table</a>
      </footer>
    </>
  )
}

const root = document.getElementById('root')
if (root) createRoot(root).render(<Catalog />)

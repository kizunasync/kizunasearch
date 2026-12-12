import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createClient } from '@supabase/supabase-js'
import { AudioLines, ArrowUpRight, Search } from 'lucide-react'
import '@fontsource-variable/dm-sans'
import './style.css'
import { ProductMenu, ProductIcon } from './ProductMenu'
import { productSearch, type Product } from './products'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
const supabase = url && key ? createClient(url, key) : null
const search = supabase
  ? productSearch(supabase, import.meta.env.VITE_KIZUNASEARCH_INSTALLED === 'true')
  : null

function App() {
  const [product, setProduct] = useState<Product | null>(null)
  return (
    <>
      <header>
        <strong>
          <Search /> KizunaSearch
        </strong>
        <a href="https://github.com/dip/cmdk">
          cmdk <ArrowUpRight size={16} />
        </a>
      </header>
      <main>
        <div className="art">
          {product ? <ProductIcon name={product.name} /> : <AudioLines />}
        </div>
        <section aria-live="polite">
          {product && <p>{product.brand}</p>}
          <h1>{product?.name ?? 'Audio catalog'}</h1>
        </section>
        {search ? (
          <ProductMenu search={search} onSelect={setProduct} />
        ) : (
          <p>
            Run <code>npm run demo</code> with Docker, or set the Supabase URL and
            publishable key in <code>.env.local</code> and restart Vite.
          </p>
        )}
      </main>
    </>
  )
}

createRoot(document.getElementById('root')!).render(<App />)

import type { SupabaseClient } from '@supabase/supabase-js'
import { withSearch } from 'kizunasearch'

type Product = {
  name: string | null
  brand: string | null
}

type ProductHit = {
  id: string
  fields: Product
}

export async function searchProducts(
  supabase: SupabaseClient,
  query: string,
  signal?: AbortSignal,
): Promise<ProductHit[]> {
  const term = query.trim()
  if (!term) return []
  if (Array.from(term).length > 80) {
    throw new RangeError('Use at most 80 characters.')
  }

  return withSearch(supabase)
    .from<Product>('products')
    .search(term, { field: 'name', signal })
}

import type { SupabaseClient } from '@supabase/supabase-js'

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

  const request = supabase.rpc('kizunasearch_products', {
    q: term,
    search_field: 'name',
  })
  if (signal) request.abortSignal(signal)

  const { data, error } = await request
  if (error) throw error

  return data
}

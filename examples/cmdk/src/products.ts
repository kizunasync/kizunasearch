import type { SupabaseClient } from '@supabase/supabase-js'

export type Product = {
  id: number | string
  name: string
  brand: string
  score: number
  name_ranges: [number, number][]
}

type SearchHit = {
  id: string
  fields: { name: string; brand: string }
  positions: { name?: [number, number][] }
  score: number
}

export function productSearch(client: SupabaseClient, installed = false) {
  return async (query: string, signal: AbortSignal): Promise<Product[]> => {
    if (installed && !query.trim()) {
      const { data, error } = await client
        .from('products')
        .select('id,name,brand')
        .order('id')
        .limit(12)
        .abortSignal(signal)
      if (error) throw error
      return data.map((row) => ({ ...row, score: 0, name_ranges: [] }))
    }
    if (installed) {
      const { data: hits, error } = await client
        .rpc('kizunasearch_products', { q: query.trim() })
        .abortSignal(signal)
        .overrideTypes<SearchHit[], { merge: false }>()

      if (error) throw error

      return hits.map((hit) => ({
        id: hit.id,
        name: hit.fields.name,
        brand: hit.fields.brand,
        score: hit.score,
        name_ranges: (hit.positions.name ?? []).map(
          ([start, length]: [number, number]) => [start, start + length],
        ),
      }))
    }
    const { data, error } = await client
      .rpc('search_products', { q: query.trim() })
      .order('score', { ascending: false })
      .order('id')
      .limit(12)
      .abortSignal(signal)
      .overrideTypes<Product[], { merge: false }>()

    if (error) throw error
    return data
  }
}

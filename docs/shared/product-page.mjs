import { search } from './search.mjs'
import { priceFor } from './product-config.mjs'

export const pageSize = 5
export const sorts = ['relevance', 'asc', 'desc']
export const maxPrice = 250
export const defaults = { q: 'guitar', brand: '', price: maxPrice, fuzzy: true, full: true, sort: 'relevance' }
export const brands = search('').brands

export function validate(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return false
  if (Object.keys(input).some(key => !Object.hasOwn(defaults, key) && key !== 'cursor')) return false
  const { q, brand, price, sort, fuzzy, full, cursor } = { ...defaults, ...input }
  return typeof q === 'string' && q.length <= 80 && !q.includes('\u0000') &&
    (brand === '' || brands.includes(brand)) && typeof fuzzy === 'boolean' && typeof full === 'boolean' && sorts.includes(sort) &&
    Number.isSafeInteger(price) && price >= 20 && price <= maxPrice &&
    (cursor === undefined || typeof cursor === 'string' && /^(?:v1:[a-f0-9]{64}|(?:[a-f0-9]{32}|sample):[0-9]{1,9})$/.test(cursor))
}

export function pageRequest(input) {
  if (!validate(input)) throw Error('Check the catalog filters.')
  const { q, brand, price, fuzzy, cursor, sort } = { ...defaults, ...input }
  const query = q.trim()
  return {
    q: query,
    ...(query && { search_field: 'name' }),
    options: {
      ...(!query && { mode: 'browse' }),
      ...(!fuzzy && query && { typo_tolerance: false }),
      ...(input.full && query && { tuning: { full_tolerance: true } }),
      ...(brand && { filters: { brand } }),
      ...(price < maxPrice && { ranges: { price: { lte: price } } }),
    },
    page: {
      limit: pageSize,
      facets: ['brand'],
      ...(sort !== 'relevance' && { sort_by: 'price', descending: sort === 'desc' }),
      ...(cursor && { cursor }),
    },
  }
}

export function samplePage(input) {
  const { q, brand, price, fuzzy, sort, cursor } = { ...defaults, ...input }
  if (!validate(input) || (cursor && !cursor.startsWith('sample:'))) throw Error('Start a new sample search.')
  const offset = cursor ? Number(cursor.split(':')[1]) : 0
  const hits = search(q, brand, fuzzy, input.full, hit => priceFor(hit.id) <= price).hits
  if (sort !== 'relevance') {
    hits.sort((a, b) => (priceFor(a.id) - priceFor(b.id)) * (sort === 'desc' ? -1 : 1))
  }
  const counts = new Map()
  for (const hit of hits) counts.set(hit.brand, (counts.get(hit.brand) ?? 0) + 1)
  const values = Array.from(counts, ([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value))
  return {
    total: hits.length,
    groups: hits.length,
    count_scope: 'matches',
    facets: { brand: { truncated: false, values } },
    hits: hits.slice(offset, offset + pageSize).map(hit => ({
      id: String(hit.id),
      fields: { name: hit.name, brand: hit.brand, price: priceFor(hit.id) },
      score: hit.score,
      positions: { name: hit.name_ranges.map(([start, end]) => [start, end - start]) },
    })),
    next_cursor: offset + pageSize < hits.length ? 'sample:' + (offset + pageSize) : null,
  }
}

export function getExampleCode(request, direct) {
  const { q, search_field, options, page } = request
  const settings = { ...page }
  if (settings.cursor) settings.cursor = 'USE_NEXT_CURSOR'
  const display = obj => JSON.stringify(obj, null, 2)
    .replace(/^([ ]+)"([a-z_]+)":/gm, '$1$2:')
    .replace(/^( +cursor: )"USE_NEXT_CURSOR"/m, '$1previousPage.next_cursor')
  if (direct) {
    return [
      'const { data: results, error } = await supabase.rpc(',
      "  'kizunasearch_products_page',",
      display({ ...request, page: settings }).replace(/^/gm, '  ') + ',',
      ')',
      '',
      'if (error) throw error',
    ].join('\n')
  }
  const body = display({ ...(search_field && { field: search_field }), options, page: settings })
  return [
    "import { withSearch } from 'kizunasearch'",
    '',
    "const products = withSearch(supabase).from('products')",
    'const results = await products.page(' + JSON.stringify(q) + ', ' + body + ')',
  ].join('\n')
}

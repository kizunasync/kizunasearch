import catalog from '../generated/products.mjs'
import { priceFor } from './product-config.mjs'
import { pageSize } from './product-page.mjs'
import { places } from './places.mjs'

const products = new Map(catalog.map(({ id, name, brand }) => [
  String(id), { name, brand, price: priceFor(id) },
]))
const cafes = new Map(places.map(({ id, label }) => [id, { title: label, category: 'cafe' }]))
const brands = new Set(catalog.map(row => row.brand))

function requireResult(condition) {
  if (!condition) throw Error('Unexpected public demo result.')
}

function ranges(input, text) {
  const size = Array.from(text).length
  requireResult(Array.isArray(input) && input.length <= size)
  let offset = 0
  return input.map(pair => {
    requireResult(Array.isArray(pair) && pair.length === 2 && pair.every(Number.isSafeInteger))
    const [start, length] = pair
    requireResult(start >= offset && length > 0 && start + length <= size)
    offset = start + length
    return [start, length]
  })
}

// Build outgoing fields from the published fixture so a new database column cannot appear by accident.
function publicHits(hits, allowed, limit) {
  requireResult(Array.isArray(hits) && hits.length <= limit)
  const seen = new Set()
  return hits.map(hit => {
    const fields = allowed.get(hit?.id)
    requireResult(fields && !seen.has(hit.id) && Number.isFinite(hit.score))
    seen.add(hit.id)
    const positions = {}
    for (const [field, value] of Object.entries(fields)) {
      requireResult(hit.fields?.[field] === value)
      if (typeof value === 'string') positions[field] = ranges(hit.positions?.[field] ?? [], value)
    }
    const distance = hit.distance_m
    if (allowed === cafes) requireResult(Number.isFinite(distance) && distance >= 0 && distance <= 2000)
    else requireResult(distance === null)
    return { id: hit.id, fields, score: hit.score, positions, distance_m: distance }
  })
}

export function publicPlaces(hits) {
  return publicHits(hits, cafes, cafes.size)
}

export function publicCatalogPage(input) {
  const hits = publicHits(input?.hits, products, pageSize)
  const { total, groups, count_scope, next_cursor, facets } = input
  requireResult(Number.isSafeInteger(total) && total >= hits.length && total <= products.size)
  requireResult(groups === total && count_scope === 'matches')
  requireResult(next_cursor === null ||
    (typeof next_cursor === 'string' && /^v1:[a-f0-9]{64}$/.test(next_cursor)))
  const counts = facets?.brand?.values ?? []
  requireResult(Array.isArray(counts) && counts.length <= brands.size && !facets?.brand?.truncated)
  const seen = new Set()
  const values = counts.map(({ value, count }) => {
    requireResult(brands.has(value) && !seen.has(value))
    requireResult(Number.isSafeInteger(count) && count > 0 && count <= total)
    seen.add(value)
    return { value, count }
  })
  requireResult(values.reduce((sum, item) => sum + item.count, 0) === total)
  return { hits, total, groups, count_scope, next_cursor, facets: { brand: { values, truncated: false } } }
}

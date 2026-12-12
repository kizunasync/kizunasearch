import sample from './cafes.json' with { type: 'json' }

export const placesConfig = {
  table: 'places',
  key: 'id',
  search: ['title', 'category'],
  return: ['title', 'category'],
  roles: ['anon', 'authenticated'],
  vector: 'embedding',
  geo: 'location',
  filters: true,
}

export const defaultPlace = { query: 'late night jazz', radius: 1000, east: 0, north: 0, mode: 'semantic', sort: 'relevance', extent: 0 }
export const queries = sample.queries
export const mapExtent = 1200
export const round = value => Number(value.toFixed(7))

export function coordinates(east, north) {
  return { lat: round(45.46 + north / 111140), lng: round(9.18 + east / 78214) }
}

export const places = sample.cafes.map((c, i) => {
  const radians = c.angle * Math.PI / 180
  return {
    id: String(i + 1),
    label: c.label,
    scores: c.scores,
    east: c.distance * Math.cos(radians),
    north: -c.distance * Math.sin(radians),
  }
})

export function validPlace(input) {
  const number = (value, limit) => Number.isInteger(value) && Math.abs(value) <= limit
  return input && Object.keys(input).every(key => Object.hasOwn(defaultPlace, key)) &&
    typeof input.query === 'string' && input.query.trim().length > 0 &&
    input.query.length <= 80 && !input.query.includes('\u0000') &&
    number(input.radius, 2000) && input.radius > 0 &&
    number(input.east, mapExtent) && number(input.north, mapExtent) &&
    [0, 350, 650, 1200].includes(input.extent) &&
    ['semantic', 'lexical', 'hybrid'].includes(input.mode) &&
    ['distance', 'relevance'].includes(input.sort)
}

export function placeOptions(input) {
  const { east, north, mode, radius, sort, extent } = input
  const options = { mode, ...coordinates(east, north), radius_m: radius, sort }
  if (extent) {
    const sw = coordinates(east - extent, north - extent)
    const ne = coordinates(east + extent, north + extent)
    options.viewport = { west: sw.lng, east: ne.lng, south: sw.lat, north: ne.lat }
  }
  return options
}

export function readPlace(params) {
  const input = { ...defaultPlace }
  for (const [key, value] of Object.entries(input)) {
    if (params.has(key)) input[key] = typeof value === 'number' ? Number(params.get(key)) : params.get(key)
  }
  return validPlace(input) ? input : { ...defaultPlace }
}

export function placeLink(input) {
  if (!validPlace(input)) return '/examples/places#map'
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(input)) {
    if (defaultPlace[key] !== value) params.set(key, String(value))
  }
  const query = params.toString()
  return '/examples/places' + (query ? '?' + query : '') + '#map'
}

export function interpretPhrase(text) {
  const sentence = text.trim()
  const match = sentence.match(/^(.+?)\s+(?:within|under)\s+(\d+(?:\.\d+)?)\s*(km|m|kilomet(?:ers?|res?)|met(?:ers?|res?))$/i)
  if (!match) return { query: sentence }
  return {
    query: match[1].trim(),
    radius: Math.round(Number(match[2]) * (match[3].toLowerCase().startsWith('k') ? 1000 : 1)),
  }
}

export function samplePlaces(input) {
  const { query, north, east, extent, radius, sort } = input
  const phrase = sample.queries.indexOf(query.trim().toLowerCase())
  const mode = phrase < 0 ? 'lexical' : input.mode
  const within = places.map(place => ({
    ...place, distance: Math.hypot(place.east - east, place.north - north),
  })).filter(c => c.distance <= radius && (!extent ||
    Math.abs(c.east - east) <= extent && Math.abs(c.north - north) <= extent))
  const words = query.toLowerCase().trim().split(/\s+/)
  const lexical = within.filter(c => words.every(word => c.label.toLowerCase().includes(word)))
  const semantic = [...within].sort((a, b) => b.scores[phrase] - a.scores[phrase])
  const rank = (list, row) => list.includes(row) ? 1 / (61 + list.indexOf(row)) : 0
  const hits = (mode === 'lexical' ? lexical : within).map(c => ({
    id: c.id,
    fields: { title: c.label, category: 'cafe' },
    distance_m: c.distance,
    score: (mode === 'lexical' ? 0 : rank(semantic, c)) + (mode === 'semantic' ? 0 : rank(lexical, c)),
    positions: { title: [], category: [] },
  })).sort((a, b) => sort === 'distance' ? a.distance_m - b.distance_m : b.score - a.score)
  return { hits, mode, source: 'sample' }
}

export function exampleQuery(input, rpc) {
  const { query, mode } = input
  const options = placeOptions(input)
  const code = JSON.stringify(options, null, 2).replace(/^([ ]+)"([a-z_]+)":/gm, '$1$2:')
  const vector = mode === 'lexical' ? '' : ',\n  embedding: queryVector'
  const lines = ['const query = ' + JSON.stringify(query), 'const options = ' + code.slice(0, -2) + vector + ',\n}', '']
  if (rpc) {
    return [...lines, "const { data, error } = await supabase.rpc('kizunasearch_places', {",
      '  q: query,', '  options,', '})', '', 'if (error) throw error'].join('\n')
  }
  return ["import { withSearch } from 'kizunasearch'", '', ...lines,
    'const hits = await withSearch(supabase)', "  .from('places')", '  .search(query, { options })'].join('\n')
}

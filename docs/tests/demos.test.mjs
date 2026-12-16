import { publicCatalogPage, publicPlaces } from '../shared/public-results.mjs'
import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { demoApi } from '../scripts/demo-api.mjs'
import { catalogEndpoint } from '../api/catalog.js'
import { placesEndpoint } from '../api/places.js'
import { defaults, getExampleCode, pageRequest, samplePage, validate } from '../shared/product-page.mjs'
import {
  defaultPlace, exampleQuery, interpretPhrase, placeLink, placeOptions, places, queries, readPlace, samplePlaces, validPlace,
} from '../shared/places.mjs'
import { liveExamples } from '../shared/requests.mjs'
import vectors from '../shared/vectors.json' with { type: 'json' }

async function call(endpoint, body, method = 'POST') {
  const response = {
    headers: {},
    setHeader(name, value) { this.headers[name] = value },
    status(code) { this.code = code; return this },
    json(value) { this.body = value },
  }
  await endpoint({ method, body }, response)
  assert.equal(response.headers['Cache-Control'], 'no-store')
  return response
}

test('the local demo server handles search, catalog and places before serving site files', async t => {
  const serve = demoApi(catalogEndpoint(null), placesEndpoint(null))
  const server = createServer((req, res) => serve(req, res, () => res.end('static')))
  server.listen(0, '127.0.0.1')
  t.after(() => server.close())
  await once(server, 'listening')
  const url = 'http://127.0.0.1:' + server.address().port
  const post = (path, body) => fetch(url + '/api/' + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })
  const search = await post('search', { q: 'reless', full: true })
  assert.equal((await search.json()).hits.length, 3)
  const catalog = await post('catalog', { ...defaults, q: 'head phones' })
  assert.equal((await catalog.json()).page.total, 4)
  for (const [radius, first] of [[1000, 'Jazz club open until midnight'], [500, 'Music café']]) {
    const response = await post('places', { ...defaultPlace, radius })
    assert.equal((await response.json()).hits[0].fields.title, first)
  }
  assert.equal((await post('places', { ...defaultPlace, radius: -1 })).status, 400)
  assert.equal((await post('catalog', { q: 'x'.repeat(8193) })).status, 413)
  assert.equal((await fetch(url + '/api/catalog', { method: 'POST', body: '{' })).status, 400)
  assert.equal((await fetch(url + '/api/catalog')).status, 405)
  assert.equal(await (await fetch(url + '/examples/playground')).text(), 'static')
})

test('the catalog pages all public rows once and counts across pages', () => {
  const ids = new Set()
  let cursor
  do {
    const page = samplePage({ q: '', cursor })
    assert.equal(page.total, 128)
    assert.equal(page.facets.brand.values.reduce((n, f) => n + f.count, 0), 128)
    for (const hit of page.hits) {
      assert(!ids.has(hit.id))
      ids.add(hit.id)
    }
    cursor = page.next_cursor
  } while (cursor)
  assert.equal(ids.size, 128)
  assert(!ids.has('9'))
})

test('catalog filters and sort apply before the page limit', () => {
  const input = { q: '', sort: 'desc', price: 100, brand: 'Audio' }
  const page = samplePage(input)
  assert.deepEqual(page.facets.brand.values, [{ value: 'Audio', count: page.total }])
  assert(page.hits.length > 0)
  assert(page.hits.every(hit => hit.fields.price <= 100 && hit.fields.brand === 'Audio'))
  assert(page.hits.every((hit, i, list) => !i || hit.fields.price <= list[i - 1].fields.price))
  const request = pageRequest(input)
  assert.equal(request.options.mode, 'browse')
  assert.deepEqual(request.options.ranges, { price: { lte: 100 } })
  assert.equal(request.page.descending, true)
  assert(!('search_field' in request))
})

test('the larger catalog preserves strict search and matched characters', () => {
  for (const [q, total] of [['hdpones', 4], ['wire hdpones', 1], ['wir phones', 1], ['wispeker', 1]]) {
    assert.equal(samplePage({ q }).total, total)
    assert.equal(samplePage({ q, fuzzy: false }).total, 0)
    assert.equal(pageRequest({ q, fuzzy: false }).options.typo_tolerance, false)
  }
  const hit = samplePage({ q: 'wispeker' }).hits[0]
  const parts = hit.positions.name.map(([start, len]) => hit.fields.name.slice(start, start + len))
  assert.deepEqual(parts, ['Wi', 'Spe', 'ker'])
})

test('catalog and place endpoints reject unsupported settings before connecting', async () => {
  for (const input of [{ user: 9 }, { q: 'a'.repeat(81) }, { price: -1 }, { cursor: '../' }, { fuzzy: 'yes' }, { full: 'true' }]) {
    assert(!validate(input))
    assert.equal((await call(catalogEndpoint(), input)).code, 400)
  }
  for (const value of [{ east: 3000 }, { radius: 0 }, { mode: 'browse' }, { embedding: [1] }, { extent: 99 }]) {
    const input = { ...defaultPlace, ...value }
    assert(!validPlace(input))
    assert.equal((await call(placesEndpoint(), input)).code, 400)
  }
  assert.equal((await call(catalogEndpoint(), defaults, 'GET')).code, 405)
  assert.equal((await call(placesEndpoint(), defaultPlace, 'GET')).code, 405)
})

test('the demo expands names before pagination, shows the corresponding database option and respects source cursors', async () => {
  assert.equal(defaults.full, true)
  const input = { q: 'es', full: true, fuzzy: false }
  const endpoint = catalogEndpoint({ url: 'https://invalid.invalid' })
  const { body } = await call(endpoint, input)
  assert.equal(body.source, 'sample')
  assert.deepEqual(body.page, samplePage(input))
  assert.deepEqual(pageRequest(input).options, { typo_tolerance:false, tuning:{full_tolerance:true} })
  assert.equal(pageRequest({ q:'es',full:false }).options.tuning, undefined)
  assert.equal(pageRequest({ q:'',full:true }).options.tuning, undefined)
  assert.equal(body.page.total, 10)
  assert.equal(body.page.facets.brand.values.reduce((n, f) => n + f.count, 0), 10)
  assert.deepEqual(body.page.hits[0].positions.name, [[5, 2], [17, 2]])
  const next = samplePage({ ...input, cursor: body.page.next_cursor })
  assert.equal(new Set([...body.page.hits, ...next.hits].map(hit => hit.id)).size, 10)
  assert.equal(next.next_cursor, null)
  assert.equal((await call(endpoint, { ...input, cursor: 'v1:' + 'a'.repeat(64) })).code, 409)
  assert.equal(samplePage({ ...input, full: false }).total, 0)
})

test('a stronger match outside the price or brand filter cannot suppress the letter fallback', () => {
  const filtered = samplePage({ q: 'wireless', full: true, price: 45, brand: 'Mono', sort: 'asc' })
  assert(filtered.total > 0)
  assert(filtered.hits.every(({ fields, positions }) =>
    fields.brand === 'Mono' && fields.price <= 45 && positions.name.length > 0))
  assert(filtered.hits.every((hit, i, hits) => !i || hit.fields.price >= hits[i - 1].fields.price))
})

test('the map intersects radius and bounds and can reorder eligible cafes', () => {
  const ids = changes => samplePlaces({ ...defaultPlace, ...changes }).hits.map(hit => hit.id)
  assert.equal(ids({}).length, 12)
  assert.equal(ids({})[0], '4')
  assert(!ids({ radius: 500 }).includes('4'))
  assert.deepEqual(ids({ extent: 350 }), ['1'])
  assert.equal(ids({ extent: 650 }).length, 5)
  assert(!ids({ extent: 650 }).includes('4'))
  assert.notEqual(ids({ sort: 'distance' })[0], '4')
  const bounds = placeOptions({ ...defaultPlace, extent: 350 }).viewport
  assert(bounds.west < 9.18 && bounds.east > 9.18 && bounds.south < 45.46 && bounds.north > 45.46)
  assert.notDeepEqual(ids({ east: 600, extent: 350 }), ['1'])
})

test('offline examples use recorded vectors or announce keyword fallback', async () => {
  assert.equal(queries.length, 12)
  assert.equal(places.length, 12)
  for (const query of queries) {
    const vector = vectors.queries[query]
    assert.equal(vector.length, 384)
    assert(vector.every(Number.isFinite))
    const { body } = await call(placesEndpoint(), { ...defaultPlace, query })
    assert.equal(body.mode, 'semantic')
    const index = queries.indexOf(query)
    const top = [...places].sort((a, b) => b.scores[index] - a.scores[index])[0]
    assert.equal(body.hits[0].id, top.id)
  }
  const custom = samplePlaces({ ...defaultPlace, query: 'jazz club open' })
  assert.equal(custom.mode, 'lexical')
  assert.equal(custom.hits[0].id, '4')
  assert.deepEqual(interpretPhrase('tea within 1.2 km'), { query: 'tea', radius: 1200 })
  assert.deepEqual(interpretPhrase('tea under 100 m'), { query: 'tea', radius: 100 })
  assert.deepEqual(interpretPhrase('tea by the river'), { query: 'tea by the river' })
})

test('copied requests keep query text and the cursor separate', () => {
  const q = 'I said "music"\nnear me'
  const request = pageRequest({ q, cursor: 'sample:5' })
  for (const direct of [true, false]) {
    const code = getExampleCode(request, direct)
    assert(code.includes(JSON.stringify(q)))
    assert(code.includes('cursor: previousPage.next_cursor'))
    assert(!code.includes('sample:5'))
    assert(code.includes(direct ? 'supabase.rpc(' : "from 'kizunasearch'"))
    const geo = exampleQuery({ ...defaultPlace, query: q }, direct)
    assert(geo.includes(JSON.stringify(q)))
    assert(geo.includes('embedding: queryVector'))
    assert(!exampleQuery({ ...defaultPlace, mode: 'lexical' }, direct).includes('queryVector'))
  }
})

test('all live examples offer SDK and RPC calls with the same filters and no borrowed cursor', () => {
  const request = pageRequest({ ...defaults, brand: 'Audio', price: 90, cursor: 'sample:5' })
  const list = liveExamples(request)
  assert.equal(new Set(list.map(item => item.id)).size, 11)
  for (const { id, code, native } of list) {
    assert.match(native, /kizunasearch_products_page/, id)
    for (const source of [code, native]) {
      assert.match(source, /next_?[cC]ursor/, id)
      assert.match(source, /Audio/, id)
      assert.match(source, /full_tolerance/, id)
      assert.match(source, /90/, id)
      assert(!source.includes('sample:5'), id)
      assert(!source.includes('undefined'), id)
    }
  }
  assert.equal(request.page.cursor, 'sample:5')
  for (const { id, code, native } of liveExamples(defaultPlace)) {
    assert.match(native, /kizunasearch_places/, id)
    for (const source of [code, native]) {
      assert.match(source, /query_?[vV]ector/, id)
      assert.match(source, /radius_m/, id)
      assert.match(source, /semantic/, id)
    }
  }
})

test('the homepage keeps the selected café query, origin and radius when opening the map', () => {
  assert.equal(placeLink(defaultPlace), '/examples/places#map')
  for (const query of ['late night jazz', 'read a book', 'weekend brunch', 'café & pizza #1']) {
    const input = { ...defaultPlace, query, radius: 500, east: -50, north: 120 }
    const link = new URL(placeLink(input), 'http://localhost')
    assert.equal(link.hash, '#map')
    assert.deepEqual(readPlace(link.searchParams), input)
  }
  assert.deepEqual(readPlace(new URLSearchParams('query=bad&radius=-123')), defaultPlace)
  assert.equal(samplePlaces(defaultPlace).hits[0].fields.title, 'Jazz club open until midnight')
  assert.equal(samplePlaces({ ...defaultPlace, radius: 500 }).hits[0].fields.title, 'Music café')
})

test('the catalog forwards database cursors intact and keeps sample cursors separate', () => {
  const cursor = 'v1:' + 'd'.repeat(64)
  assert.ok(validate({ cursor }))
  assert.equal(pageRequest({ cursor }).page.cursor, cursor)
  assert.throws(() => samplePage({ cursor }), /sample search/)
  for (const value of [cursor.slice(1), cursor + 'b', cursor.slice(0, -1), 'v2:' + 'd'.repeat(64)]) {
    assert.equal(validate({ cursor: value }), false)
  }
})


test('only the published catalog projection can leave the endpoint', () => {
  const page = samplePage({ q: 'headphones' })
  for (const hit of page.hits) hit.distance_m = null
  page.next_cursor = null
  page.hits[0].fields.internal = 'unlisted'
  page.hits[0].positions.internal = [[0, 3]]
  page.facets.brand.values[0].internal = true
  const projected = publicCatalogPage(page)
  assert.equal(projected.hits.length, 4)
  assert(!JSON.stringify(projected).includes('internal'))
  for (const change of [
    p => { p.hits[0].id = '9' },
    p => { p.hits[0].fields.name = 'Different name' },
    p => { p.hits[0].positions.name = [[1, 200]] },
    p => { p.hits[0].positions.name = [[5, 2], [6, 1]] },
    p => { p.hits[0].score = Infinity },
    p => { p.total = 129 },
    p => { p.facets.brand.values[0].value = 'Unpublished' },
    p => { p.next_cursor = 'not a cursor' },
    p => { p.hits.push(p.hits[1]) },
  ]) {
    const value = structuredClone(page)
    change(value)
    assert.throws(() => publicCatalogPage(value), /Unexpected public demo result/)
  }
  const empty = { hits: [], total: 0, groups: 0, count_scope: 'matches', next_cursor: null, facets: {} }
  assert.deepEqual(publicCatalogPage(empty).facets.brand.values, [])
})

test('the map returns only known cafés and bounded distances', () => {
  const hit = {
    id: '1', fields: { title: 'Music café', category: 'cafe', embedding: [1, 2] },
    score: 0.02, positions: { title: [[0, 5]] }, distance_m: 234, extra: true,
  }
  const [clean] = publicPlaces([hit])
  assert.deepEqual(clean.fields, { title: 'Music café', category: 'cafe' })
  assert(!('extra' in clean))
  for (const update of [{ id: '999' }, { distance_m: -2 }, { distance_m: null },
    { distance_m: 2001 }, { fields: { title: 'Unknown', category: 'cafe' } }]) {
    assert.throws(() => publicPlaces([{ ...hit, ...update }]))
  }
})

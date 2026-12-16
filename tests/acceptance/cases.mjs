import assert from 'node:assert/strict'
import { types } from './fixture.mjs'
import { tuningDefaults } from '../../packages/cli/tuning.mjs'
import { placeOptions, defaultPlace } from '../../docs/shared/places.mjs'
import vectors from '../../docs/shared/vectors.json' with { type: 'json' }
import { publicCatalogPage, publicPlaces } from '../../docs/shared/public-results.mjs'

const ids = list => list.map(hit => hit.id)
const equalIds = expected => hits => assert.deepEqual(ids(hits), expected)
const none = equalIds([])
const one = equalIds(['1'])
const four = hits => assert.deepEqual(ids(hits).sort(), ['1', '2', '3', '8'])

export function requestFor(item) {
  const { table, q, field, comparison, options, page } = item
  const path = '/rpc/kizunasearch_' + table + (page ? '_page' : '')
  const params = JSON.parse(JSON.stringify({ q, search_field: field, comparison, options, page }))
  return { path, params }
}

export async function examples(target) {
  const suite = []
  async function add(name, args, check, failure = '') {
    const item = { name, table: 'products', ...args }
    if (failure === 'client') {
      suite.push({ ...item, failure })
      return
    }
    const { path, params } = requestFor(item)
    const result = await fetch(target + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal: AbortSignal.timeout(6000),
    })
    const value = await result.json()
    if (failure === 'server') {
      assert(result.status >= 400 && result.status < 500, name + ' should be rejected')
      suite.push({ ...item, failure, status: result.status })
      return
    }
    assert.equal(result.status, 200, name + ': ' + JSON.stringify(value).slice(0, 100))
    const hits = item.page ? value.hits : value
    assert(Array.isArray(hits), name)
    const hidden = { products: '9', tuned_items: '9', places: '100', typed: '2' }[item.table]
    assert(!ids(hits).includes(hidden), name + ' returned a private row')
    assert(hits.every(hit => Number.isFinite(hit.score) && hit.fields && hit.positions && Array.isArray(hit.missing)), name)
    try { check(hits, value) } catch (error) {
      error.message = name + ': ' + error.message
      throw error
    }
    suite.push({ ...item, expected: {
      ids: ids(hits), total: value.total, groups: value.groups, cursor: value.next_cursor,
      countScope: value.count_scope, fields: hits[0]?.fields, positions: hits[0]?.positions,
    } })
    return value
  }

  await add('simple', { q: 'headphones' }, four)
  const tuned = (q, tuning, field = 'name') => ({ table: 'tuned_items', q, field, options: { tuning } })
  const full = {
    ...tuningDefaults, full_tolerance: true,
    fields: { name: { full_tolerance: true }, sku: { full_tolerance: false, prefix: false, max_typos: 0 } },
  }
  await add('tuned page with adjacent highlights', { ...tuned('s', full), page: { limit: 1 } }, (hits, page) => {
    one(hits)
    assert.equal(page.total, 64)
    assert.deepEqual(hits[0].positions.name, [[6, 1], [7, 1], [18, 1]])
    assert.deepEqual(hits[0].missing, [])
  })
  await add('inside a name', tuned('reless', full), equalIds(['1', '4', '7']))
  await add('exact identifiers', tuned('432', full, 'sku'), none)
  await add('dropped term and descending ties', tuned('wireless zzzzz', { matching: 'drop', tie_break: 'desc' }), hits => {
    assert.equal(hits[0].id, '7')
    assert.deepEqual(hits[0].missing, ['zzzzz'])
  })
  await add('two edits from seven letters', tuned('speekir', { min_len_one_typo: 4, min_len_two_typos: 7 }),
    hits => assert.equal(hits.length, 8))
  await add('two edits from eight letters', tuned('speekir', { min_len_two_typos: 8 }), none)
  await add('invalid tuning field', tuned('s', { fields: { unknown: { prefix: true } } }), none, 'server')
  await add('browse private row', { q: 'Prototype' }, none)
  await add('missing', { q: 'zzzzzzz' }, none)
  await add('blank', { q: ' ' }, none)
  await add('extended unicode', { q: '🎧'.repeat(80) }, none)
  for (const q of ['headpones', 'headpphones', 'heapones', 'head phones', 'hdpones']) {
    await add('typo ' + q, { q, field: 'name' }, four)
  }
  for (const [q, id, matched] of [
    ['wispeker', '4', 'WiSpeker'], ['wir less', '1', 'Wirless'],
    ['wire hdpones', '1', 'WireHdpones'], ['wir phones', '1', 'Wirphones'],
  ]) {
    await add('fragments ' + q, { q, field: 'name' }, hits => {
      const hit = hits.find(row => row.id === id)
      assert(hit)
      const letters = hit.positions.name.map(([start, length]) =>
        Array.from(hit.fields.name).slice(start, start + length).join('')).join('')
      assert.equal(letters.toLowerCase(), matched.toLowerCase())
    })
  }
  await add('strict', { q: 'wispeker', options: { typo_tolerance: false } }, none)
  await add('words across a list', { q: 'wireless headphones', field: 'name' }, hits => {
    assert.deepEqual([hits[0].id, hits[0].missing], ['1', []])
    assert(hits.length > 1 && hits.slice(1).every(hit => hit.missing.length === 1))
  })
  await add('every word', { q: 'wireless headphones', field: 'name', options: { matching: 'all' } }, one)
  await add('best group', { q: 'wireless spe', field: 'name', options: { matching: 'best' } }, equalIds(['4']))
  await add('whole words', { q: 'headph', field: 'name', options: { prefix: false } }, none)
  await add('whole words with a typo', { q: 'hedphones', field: 'name', options: { prefix: false } },
    hits => assert.deepEqual(ids(hits).sort(), ['1', '2', '3', '8']))
  await add('unknown matching', { q: 'headphones', options: { matching: 'any' } }, none)
  await add('wrong field', { q: 'headphones', field: 'missing' }, none)
  await add('bad comparator', { q: 'headphones', field: 'name', comparison: 'gt' }, none)
  await add('unknown option', { q: 'headphones', options: { unknown: true } }, none)
  await add('exact filter', { q: 'headphones', options: { filters: { brand: 'Audio' } } },
    hits => assert.deepEqual(ids(hits).sort(), ['1', '8']))
  await add('closed range', { q: 'headphones', options: { ranges: { price: { gte: 56, lte: 85 } } } },
    hits => assert.deepEqual(ids(hits).sort(), ['1', '8']))
  await add('inverted range', { q: 'headphones', options: { ranges: { price: { gte: 92, lte: 60 } } } }, none)

  for (const [i, [type, , q]] of types.entries()) {
    await add('type ' + type, { table: 'typed', q, field: 'c' + i, comparison: 'match' }, hits => {
      one(hits)
      assert.equal(hits[0].fields.c15, '9007199254740993.01')
      assert.deepEqual(Object.keys(hits[0].fields).sort(), ['c0', 'c15'])
    })
  }
  for (const [comparison, q, check] of [
    ['lt', '9007199254740993.02', one], ['gt', '9007199254740993.00', one],
    ['lte', '9007199254740993.01', one], ['gte', '9007199254740993.01', one],
    ['gt', '9007199254740993.01', none], ['lt', 'invalid', none],
  ]) {
    await add('decimal ' + comparison + ' ' + q, { table: 'typed', q, field: 'c15', comparison }, check)
  }
  await add('decimal range', {
    table: 'typed', q: 'blue', field: 'c0',
    options: { ranges: { c15: { gte: '9007199254740993.00', lte: '9007199254740993.01' } } },
    page: { facets: ['c15'], sort_by: 'c15' },
  }, (hits, page) => {
    one(hits)
    assert.equal(page.facets.c15.values[0].value, '9007199254740993.01')
  })
  for (const gap of [0, 1]) {
    await add('word gap ' + gap, {
      table: 'typed', q: 'blue headphones', field: 'c0', options: { max_gap: gap },
    }, gap ? one : none)
  }
  const browse = { q: '', options: { mode: 'browse' } }
  const first = await add('first page', {
    ...browse, page: { limit: 5, facets: ['brand'] },
  }, (hits, page) => {
    assert.equal(hits.length, 5)
    assert.equal(publicCatalogPage(page).total, 128)
    assert(page.next_cursor)
  })
  await add('second page', {
    ...browse, page: { limit: 5, facets: ['brand'], cursor: first.next_cursor },
  }, (hits, page) => {
    assert.equal(publicCatalogPage(page).hits.length, 5)
    assert.equal(new Set([...ids(hits), ...ids(first.hits)]).size, 10)
  })
  await add('group and sort', {
    ...browse, page: { facets: ['brand', 'price'], group_by: 'brand', sort_by: 'price', descending: true, limit: 20 },
  }, (hits, page) => {
    assert.equal(page.groups, 11)
    assert.equal(page.total, 128)
    assert.equal(hits.length, 11)
    assert.equal(new Set(hits.map(hit => hit.fields.brand)).size, 11)
    assert(hits.every((hit, i) => !i || hit.fields.price <= hits[i - 1].fields.price))
  })
  await add('default page', { q: 'headphones', page: {} }, four)
  await add('no page matches', { q: 'zzzzzzz', page: { facets: ['brand'] } }, (hits, page) => {
    none(hits)
    assert.equal(publicCatalogPage(page).total, 0)
  })

  const geo = placeOptions(defaultPlace)
  const embedding = vectors.queries[defaultPlace.query]
  const cafe = { table: 'places', q: defaultPlace.query }
  for (const mode of ['semantic', 'hybrid']) {
    await add(mode, { ...cafe, options: { ...geo, mode, embedding } }, hits => {
      assert.equal(publicPlaces(hits)[0].id, '4')
      assert(hits.every(row => row.distance_m <= defaultPlace.radius))
    })
  }
  await add('location and viewport', {
    ...cafe, options: {
      ...placeOptions({ ...defaultPlace, sort: 'distance', extent: 650 }),
      embedding, filters: { category: 'cafe' },
    },
  }, hits => {
    assert(publicPlaces(hits).length > 1)
    assert(hits.every((hit, i) => !i || hit.distance_m >= hits[i - 1].distance_m))
  })
  const semantic = await add('semantic page', {
    ...cafe, options: { ...geo, embedding }, page: { limit: 3, facets: ['category'] },
  }, (hits, page) => {
    assert.equal(hits.length, 3)
    assert.equal(page.count_scope, 'candidates')
  })
  assert(semantic.next_cursor)
  await add('resume semantic page across clients', {
    ...cafe, options: { ...geo, embedding },
    page: { limit: 3, facets: ['category'], cursor: semantic.next_cursor },
  }, hits => {
    assert(hits.length)
    assert(hits.every(hit => !ids(semantic.hits).includes(hit.id)))
  })
  await add('no embedding', { ...cafe, options: geo }, none)
  await add('invalid radius', { ...cafe, options: { ...geo, embedding, radius_m: 0 } }, none)
  await add('changed cursor', { q: 'speaker', page: { cursor: first.next_cursor } }, null, 'server')
  await add('invalid page', { q: 'speaker', page: { limit: 101 } }, null, 'server')
  await add('unknown table', { table: 'missing_table', q: 'a' }, null, 'server')
  await add('table validation', { table: 'Invalid.Name', q: 'a' }, null, 'client')
  await add('query validation', { q: '🎧'.repeat(81) }, null, 'client')
  return suite
}

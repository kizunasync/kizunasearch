import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { segments, withSearch } from './index.mjs'
import { tuningDefaults } from '../../packages/cli/tuning.mjs'
import { tuningAliases } from '../../packages/cli/lifecycle.mjs'

test('the SDK lists the same matching settings and compatibility names as the CLI', () => {
  const declarations = readFileSync(new URL('./index.d.ts', import.meta.url), 'utf8')
  const tuning = declarations.match(/export type SearchTuning = \{([\s\S]*?)\n\}/)[1]
  const names = [...tuning.matchAll(/^  (\w+)\?:/gm)].map(match => match[1])
  assert.deepEqual(names.sort(), [...Object.keys(tuningDefaults), ...Object.keys(tuningAliases), 'fields'].sort())
  const fields = [...tuning.matchAll(/^    (\w+)\?:/gm)].map(match => match[1])
  assert.deepEqual(fields.sort(), ['full_tolerance', 'max_typos', 'prefix'])
})

const fixture = JSON.parse(
  readFileSync(
    new URL('../../contracts/fixtures/clients/lexical.json', import.meta.url),
  ),
)
const emptyPage = {
  hits: [], total: 0, groups: 0, count_scope: 'matches', next_cursor: null, facets: {},
}
test('keeps string IDs, forwards the query once and slices Unicode scalar positions', async () => {
  let calls = 0
  const client = withSearch({
    rpc(name, args) {
      calls++
      assert.equal(name, fixture.rpc)
      assert.deepEqual(args, fixture.args)
      return { data: fixture.hits }
    },
  })
  const [hit] = await client.from('products').search('café', { field: 'name' })
  assert.equal(hit.id, fixture.hits[0].id)
  assert.deepEqual(segments(hit.fields.name, hit.positions.name), [
    { text: '🎵 ', matched: false },
    { text: 'café', matched: true },
  ])
  await assert.rejects(
    client.from('products').search('x', { signal: AbortSignal.abort() }),
  )
  assert.equal(calls, 1)
})

test('forwards page options and fails explicitly on missing or invalid responses', async () => {
  const payload = { ...emptyPage, hits: fixture.hits, total: 1, groups: 1 }
  const client = withSearch({
    rpc(name, args) {
      assert.equal(name, 'kizunasearch_products_page')
      assert.deepEqual(args.page, { limit: 2, facets: ['brand'] })
      assert.equal(args.search_field, 'name')
      return { data: payload }
    },
  })
  const products = client.from('products')
  assert.equal(
    await products.page('a', {
      field: 'name',
      page: { limit: 2, facets: ['brand'] },
    }),
    payload,
  )
  assert.throws(() => client.from(''), /Invalid table/)
  await assert.rejects(products.page('a'.repeat(81)), /80 characters/)
  await assert.rejects(
    withSearch({ rpc: () => ({ data: {} }) })
      .from('products')
      .search('a'),
    /Unexpected/,
  )
  await assert.rejects(
    withSearch({ rpc: () => ({ error: new Error('Denied') }) })
      .from('products')
      .page('a'),
    /Denied/,
  )
})

test('keeps page defaults on the server, preserves the cursor and supports cancellation', async () => {
  let sent
  const controller = new AbortController()
  const client = withSearch({
    rpc(name, args) {
      sent = { name, args }
      return {
        abortSignal(signal) {
          assert.equal(signal, controller.signal)
          return { data: emptyPage }
        },
      }
    },
  })
  const request = {
    signal: controller.signal,
    options: { filters: { brand: 'Audio' } },
    page: { cursor: 'opaque', facets: ['brand'] },
  }
  const result = await client.from('products').page('headphones', request)
  assert.deepEqual(sent, {
    name: 'kizunasearch_products_page',
    args: { q: 'headphones', options: request.options, page: request.page },
  })
  assert.equal(result.next_cursor, null)
  controller.abort()
  await assert.rejects(client.from('products').page('headphones', request), {
    name: 'AbortError',
  })
})

test('rejects invalid clients, malformed hits, out-of-order highlights and lossy IDs', async () => {
  assert.throws(() => withSearch({}), /Supabase client/)
  assert.throws(
    () =>
      segments('hello', [
        [1, 2],
        [2, 1],
      ]),
    /highlight range/,
  )
  for (const invalid of [
    null,
    { id: 5 },
    { id: '5', fields: {}, positions: { name: 1 } },
    { id: '5', fields: {}, positions: {}, missing: 'sart' },
  ]) {
    const client = withSearch({
      rpc: () => ({ data: { ...emptyPage, hits: [invalid], total: 1, groups: 1 } }),
    })
    await assert.rejects(client.from('products').page('q'), /Unexpected page/)
  }
})

test('renders shared source characters once when PGroonga matches normalized words', async () => {
  for (const [name, ranges, expected] of [
    ['㌖', [[0, 1], [0, 1]], [{ text: '㌖', matched: true }]],
    ['🚉2㌖先', [[2, 1], [0, 3]], [
      { text: '🚉2', matched: false }, { text: '㌖', matched: true }, { text: '先', matched: false },
    ]],
    ['㌖先', [[0, 1], [0, 2]], [{ text: '㌖先', matched: true }]],
    ['🚉2㌖先', [[2, 1], [0, 3], [0, 4]], [
      { text: '🚉2', matched: false }, { text: '㌖先', matched: true },
    ]],
    ['㌖先㌖先', [[0, 1], [0, 2], [2, 1], [0, 4]], [
      { text: '㌖先', matched: true }, { text: '㌖先', matched: true },
    ]],
    ['キロメートル', [[0, 2], [2, 4]], [{ text: 'キロ', matched: true }, { text: 'メートル', matched: true }]],
  ]) {
    const hit = { id: '1', score: 1, fields: { name }, positions: { name: ranges } }
    const page = { ...emptyPage, total: 1, groups: 1, hits: [hit] }
    const source = withSearch({ rpc: fn => ({ data: fn.endsWith('_page') ? page : page.hits }) }).from('products')
    assert.deepEqual(await source.search('キロ メートル'), [hit])
    assert.deepEqual(await source.page('キロ メートル'), page)
    assert.deepEqual(segments(name, ranges), expected)
  }
  assert.throws(() => segments('a', [[0, 1], [0, 1]]), /Invalid highlight range/)
  assert.throws(() => segments('㌖', [[0, 1], [-1, 2]]), /Invalid highlight range/)
  assert.throws(() => segments('㌖a', [[0, 1], [0, 3]]), /Invalid highlight range/)
  assert.throws(() => segments('a㌖', [[0, 2], [0, 1]]), /Invalid highlight range/)
})

test('rejects malformed scores, distances and highlight spans before rendering', async () => {
  const hit = fixture.hits[0]
  const invalid = [
    { score: undefined }, { score: Infinity }, { score: '2' },
    { distance_m: -1 }, { distance_m: NaN }, { distance_m: '1' },
    { positions: { absent: [[0, 2]] } }, { positions: { name: null } },
  ]
  for (const positions of [
    [null], [[0]], [[1, 2, 3]], [[0, 0]], [[1, 0.5]],
    [[-1, 2]], [[0, 2], [1, 1]], [[6, 1]], [[0, Number.MAX_SAFE_INTEGER]],
  ]) {
    assert.throws(() => segments(hit.fields.name, positions), /Invalid highlight range/)
    invalid.push({ positions: { name: positions } })
  }
  for (const changes of invalid) {
    const source = withSearch({ rpc: () => ({ data: [{ ...hit, ...changes }] }) })
    await assert.rejects(source.from('products').search('q'), /Unexpected search/)
  }
})

test('checks page counts, scope, cursor and facet buckets', async () => {
  const facet = { truncated: false, values: [{ value: null, count: 1 }] }
  const page = { ...emptyPage, total: 1, groups: 1, facets: { brand: facet } }
  const read = data => withSearch({ rpc: () => ({ data }) }).from('products').page('q')
  assert.equal(await read(page), page)
  for (const changes of [
    { total: -1 }, { groups: 0.5 }, { count_scope: 'rows' },
    { next_cursor: 5 }, { facets: [] }, { facets: { brand: {} } },
    { facets: { brand: { ...facet, values: [{ count: 1 }] } } },
    { facets: { brand: { ...facet, values: [{ value: 'Audio', count: -1 }] } } },
  ]) await assert.rejects(read({ ...page, ...changes }), /Unexpected page/)
})

test('supports a Promise RPC client and discards results after cancellation', async () => {
  const controller = new AbortController()
  const signal = controller.signal
  const source = withSearch({ rpc: async () => ({ data: [] }) }).from('products')
  assert.deepEqual(await source.search('ok', { signal }), [])
  const request = source.search('stale', { signal })
  controller.abort()
  await assert.rejects(request, { name: 'AbortError' })
})

test('counts Unicode code points and preserves adjacent matches and long suffixes', async () => {
  let calls = 0
  const source = withSearch({ rpc: () => { calls++; return { data: [] } } }).from('products')
  await source.search('🎵'.repeat(80))
  await assert.rejects(source.search('🎵'.repeat(80) + 'a'), /80 characters/)
  await assert.rejects(source.search('a'.repeat(1_000_000)), /80 characters/)
  assert.equal(calls, 1)
  const tail = '🎵'.repeat(100_000)
  assert.deepEqual(segments('a🎵e\u0301' + tail, [[1, 1], [2, 2]]), [
    { text: 'a', matched: false }, { text: '🎵', matched: true },
    { text: 'e\u0301', matched: true }, { text: tail, matched: false },
  ])
  assert.deepEqual(segments(''), [])
  assert.deepEqual(segments(tail), [{ text: tail, matched: false }])
})

test('forwards matching options and keeps the words a hit missed', async () => {
  const options = { matching: 'all', prefix: false, typo_tolerance: false }
  const hit = {
    id: '7',
    fields: { name: 'Livia' },
    positions: { name: [[0, 5]] },
    score: 1,
    missing: ['sart'],
  }
  const client = withSearch({
    rpc(name, args) {
      assert.equal(name, 'kizunasearch_contacts')
      assert.deepEqual(args, { q: 'livia sart', options })
      return { data: [hit] }
    },
  })
  const hits = await client.from('contacts').search('livia sart', { options })
  assert.deepEqual(hits[0].missing, ['sart'])
})

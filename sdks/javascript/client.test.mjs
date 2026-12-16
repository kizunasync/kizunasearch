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
  const payload = { hits: fixture.hits, next_cursor: null }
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
          return { data: { hits: [], next_cursor: null } }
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
      rpc: () => ({ data: { hits: [invalid], next_cursor: null } }),
    })
    await assert.rejects(client.from('products').page('q'), /Unexpected page/)
  }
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

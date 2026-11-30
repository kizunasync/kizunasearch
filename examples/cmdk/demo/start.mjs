import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { startFixture } from './database.mjs'
import { createServer } from 'vite'
import { createClient } from '@supabase/supabase-js'

try {
  console.log('Starting the disposable KizunaSearch catalog…')
  const { target, anonToken } = await startFixture(
    readFileSync(new URL('catalog.sql', import.meta.url), 'utf8'),
    readFileSync(new URL('search.sql', import.meta.url), 'utf8'),
  )
  if (process.argv.includes('--verify')) {
    const search = async query => {
      const response = await fetch(target + '/rpc/search_products?q=' + encodeURIComponent(query))
      assert.equal(response.status, 200)
      return response.json()
    }
    const ids = rows => rows.map(row => row.id)
    assert.deepEqual(ids(await search('')), [1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13])
    assert.deepEqual(ids(await search('prototype')), [])
    assert.deepEqual(ids(await search('studio headphones')), [2, 8])
    for (const query of ['headpones', 'head phones', 'headpphones', 'heapones']) {
      const hits = await search(query)
      assert.deepEqual(ids(hits), [1, 2, 3, 8], query)
      for (const hit of hits) {
        const ranges = hit.name_ranges.map(([a, b]) => Array.from(hit.name).slice(a, b).join(''))
        assert.deepEqual(ranges, ['Headphones'], query)
      }
    }
    const compact = await search('wispeker')
    assert.deepEqual(ids(compact), [4])
    assert.deepEqual(compact[0].name_ranges, [[0, 2], [9, 12], [13, 16]])
    const partial = await search('wirless headph')
    assert.deepEqual(ids(partial), [1])
    assert.deepEqual(partial[0].name_ranges, [[0, 8], [9, 15]])
    for (const term of ['vinyl','guitar','piano','radio','podcast','dj','drum','cassette','recorder','turntable']) {
      const hits = await search(term)
      assert.ok(hits.some(p => p.name.toLowerCase().includes(term)), term)
    }
    const client = createClient(target, anonToken(), {
      auth:{ persistSession:false, autoRefreshToken:false },
      global:{ fetch:(url, init) => fetch(String(url).replace(target + '/rest/v1/', target + '/'), init) }
    })
    async function runSearch(q, page) {
      const { data, error } = page
        ? await client.rpc('kizunasearch_products_page', { q, page })
        : await client.rpc('kizunasearch_products', { q })
      if (error) throw error
      return data
    }
    for (const [term, name, expected] of [
      ['headpones','Wireless Headphones',['Headp','ones']],
      ['hdpones','Wireless Headphones',['H','dp','ones']],
      ['wire hdpones','Wireless Headphones',['Wire','H','dp','ones']],
      ['wir less','Wireless Headphones',['Wir','less']],
      ['wir phones','Wireless Headphones',['Wir','phones']],
      ['wispeker','Wireless Speaker',['Wi','Spe','ker']]
    ]) {
      const hits = await runSearch(term)
      const hit = hits.find(item => item.fields.name === name)
      assert.ok(hit, term)
      assert.ok(!hits.some(item => item.id === '9'))
      assert.deepEqual(hit.positions.name.map(([start, length]) => Array.from(name).slice(start, start + length).join('')), expected, term)
    }
    assert.deepEqual(await runSearch('prototype'), [])
    for (const query of ['guitar','vinyl','piano','cassette','turntable','dj','drum','recorder','podcast','radio']) {
      const hits = await runSearch(query)
      assert.ok(hits.some(hit => hit.fields.name.toLowerCase().includes(query)),query)
    }
    const page = await runSearch('guitar', { limit:3, facets:['brand'] })
    assert.equal(page.hits.length,3)
    assert.ok(page.next_cursor)
    const next = await runSearch('guitar', { limit:3, facets:['brand'], cursor:page.next_cursor })
    assert.equal(new Set([...page.hits,...next.hits].map(item=>item.id)).size,6)
    console.log('Verified 19 fixture requests and 19 KizunaSearch RPC requests, including RLS, highlights and pagination.')
    process.exit(0)
  }
  const server = await createServer({
    configFile: false,
    envDir: false,
    define: {
      'import.meta.env.VITE_KIZUNASEARCH_INSTALLED': JSON.stringify('true'),
      'import.meta.env.VITE_SUPABASE_URL': 'window.location.origin',
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify(anonToken()),
    },
    server: {
      host: '127.0.0.1',
      proxy: { '/rest/v1/': { target, rewrite: path => path.slice('/rest/v1'.length) } },
    },
  })
  await server.listen()
  server.printUrls()
} catch (error) {
  console.error(error.cmd ? 'Docker startup failed. Check the Docker daemon and the image logs.' : error.message)
  process.exit(1)
}

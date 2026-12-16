import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { publishedPages } from './publication.mjs'
import { createHash } from 'node:crypto'
import { origin as deployed, pages } from '../navigation.mjs'
import { features } from '../shared/comparison.mjs'
import { defaultPlace } from '../shared/places.mjs'

const local = process.argv.includes('--local')
const origin = local ? 'http://127.0.0.1:64420' : deployed

async function read(path, options, expected = 200) {
  const response = await fetch(origin + path, { signal: AbortSignal.timeout(15000), ...options })
  assert.equal(response.status, expected, path + ' returned ' + response.status)
  return response
}
const released = !local && process.env.RUNNER_TEMP
  ? await publishedPages(
      file => readFileSync(process.env.RUNNER_TEMP + '/site/.vitepress/dist/' + file, 'utf8'),
      async path => (await read(path, { cache: 'no-store' })).text(),
    )
  : new Map()
const pageText = async path => released.get(path) ?? (await read(path)).text()
const homepage = await pageText('/')
assert(homepage.includes('Use KizunaSync for free'))
for (const [image, mime] of [
  ['og.png', 'image/png'],
  ['og-animated.gif', 'image/gif'],
  ['github.png', 'image/png'],
]) {
  const path = '/images/' + image
  const advertised = homepage.includes('property="og:image" content="' + deployed + path + '"')
  assert.equal(advertised, image !== 'github.png', path)
  const response = await read(path)
  assert.equal(response.headers.get('content-type')?.split(';')[0], mime, path)
  assert((await response.arrayBuffer()).byteLength > 0, path)
}
const index = JSON.parse(await pageText('/docs/index.json'))
assert.deepEqual(index.pages.map(page => page.id), pages.map(page => page.slug))
if (local) {
  const files = new Set()
  for (const entry of index.pages) {
    const path = new URL(entry.url).pathname
    const page = await read(path)
    const html = await page.text()
    assert.match(html, /<title>[^<]+<\/title>/)
    assert.match(html, /<meta name="description" content="[^"]+"/)
    for (const section of entry.sections) {
      const fragment = new URL(section.url).hash.slice(1)
      assert(html.includes('id="' + fragment + '"'), section.url)
    }
    for (const [,asset] of html.matchAll(/(?:src|href)="(\/assets\/[^"#]+)"/g)) files.add(asset)
    const raw = await read(new URL(entry.source).pathname)
    assert.match(raw.headers.get('content-type'), /^text\/markdown/)
    assert.equal(createHash('sha256').update(await raw.text()).digest('hex'),entry.sha256,entry.id)
  }
  const chunks = new URL('../.vitepress/dist/assets/chunks/', import.meta.url)
  for (const name of readdirSync(chunks)) {
    if (name.endsWith('.js')) files.add('/assets/chunks/' + name)
  }
  assert([...files].some(path => path.includes('@localSearchIndex')), 'Missing documentation search index')
  for (const path of files) {
    const asset = await read(path)
    if (path.endsWith('.js')) assert.match(asset.headers.get('content-type'), /javascript/, path)
    assert((await asset.arrayBuffer()).byteLength > 0, path)
  }
  console.log('Verified ' + index.pages.length + ' page pairs and ' + files.size + ' assets')
}
const doc = await read('/search/highlights.md')
assert.match(doc.headers.get('content-type'), /^text\/markdown/)
const hash = createHash('sha256').update(await doc.text()).digest('hex')
assert.equal(hash, index.pages.find(page => page.id === 'search/highlights').sha256)
const { version } = JSON.parse(readFileSync(new URL('../../packages/cli/package.json', import.meta.url), 'utf8'))
assert.equal(index.version, version)
assert(homepage.includes('npx kizunasearch'))
assert(!homepage.includes('data-feature="'))
assert(homepage.includes('Check the complete comparison'))
assert.match(await pageText('/faq'), /id="setup-and-costs"/)
const comparison = await pageText('/compare')
assert.deepEqual(Array.from(comparison.matchAll(/data-feature="([^"]+)"/g), match => match[1]), features.map(row => row.id))
assert.match(await (await read('/compare.md')).text(), /\| `headpones` \| 0 \| 4 \| 4 \|/)
assert((await (await read('/studio')).text()).includes('Connect to Supabase'))
assert((await (await read('/reference/types.md')).text()).includes('timestamptz'))
await read('/intro')
assert.match(await pageText('/studio'), /<footer class="privacy"[^>]*>.*href="\/privacy".*href="\/terms".*<\/footer>/)
for (const [path, expected] of [['/', 1], ['/privacy', 2], ['/terms', 1]]) {
  const notice = path === '/' ? homepage : await pageText(path)
  assert.equal(notice.match(/href="mailto:team@smartsquad\.io"/g)?.length, expected, path)
  assert.doesNotMatch(notice, /href="\/cdn-cgi\/l\/email-protection/)
}
for (const path of ['/agents/mcp', '/reference/cli']) {
  const guide = await pageText(path)
  assert(guide.includes('kizunasearch@' + index.version), path)
  assert.doesNotMatch(guide, /href="\/cdn-cgi\/l\/email-protection/)
}
const palette = await pageText('/demos/cmdk')
assert.match(palette, /\/demos\/cmdk\.js/)
assert.equal(palette.match(/class="product-label"/g)?.length, 128)
assert.doesNotMatch(palette, /Prototype Headphones|Unreleased/)
const react = await (await read('/clients/react.md')).text()
assert.match(react, /pnpm add kizunasearch/)
assert.match(react, /createClient\(url, key\)/)
assert.doesNotMatch(react, /\bvendor\/|\.tgz\b|file:\.{1,2}\//)
await read('/downloads/kizunasearch-' + index.version + '.tgz', {}, 404)
const retired = await read('/roadmap/overview', { redirect: 'manual' }, 308)
assert.equal(new URL(retired.headers.get('location'), origin).pathname, '/getting-started/how-it-works')
await read('/llms.txt')
const [skill] = JSON.parse(await pageText('/.well-known/agent-skills/index.json')).skills
assert.equal(skill.name, 'kizunasearch')
assert.equal(skill.url, '/downloads/kizunasearch-skill.zip')
const archive = new Uint8Array(await (await read(skill.url)).arrayBuffer())
assert.equal('sha256:' + createHash('sha256').update(archive).digest('hex'), skill.digest)
assert.match(await (await read('/.well-known/skills/kizunasearch/SKILL.md')).text(), /^name: kizunasearch$/m)
await read('/PLAN.md', {}, 404)
await read('/kizunasearch/queue.json', {}, 404)
async function post(route, input, expected = 200) {
  const response = await read('/api/' + route, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  }, expected)
  return response.json()
}
const query = (q, brand = '', fuzzy = true) => post('search', { q, brand, fuzzy })
for (const term of ['head phones', 'headpphones', 'heapones']) {
  const { hits } = await query(term)
  assert.deepEqual(hits.map(hit => hit.id), [1, 2, 3, 8])
  for (const hit of hits) {
    const marked = hit.name_ranges.map(([a,b]) => hit.name.slice(a,b)).join('')
    assert.equal(marked, term === 'heapones' ? 'Heapones' : 'Headphones')
  }
}
for (const [q, parts] of [['wir less', ['Wir','less']], ['wir phones', ['Wir','phones']], ['wirehdpones', ['Wire','H','dp','ones']]]) {
  const hit = (await query(q)).hits[0]
  assert.deepEqual(hit.name_ranges.map(([a,b]) => hit.name.slice(a,b)), parts)
}
const compact = await query('wispeker')
assert.deepEqual(compact.hits.map(hit => hit.id), [4])
assert.deepEqual(compact.hits[0].name_ranges, [[0, 2], [9, 12], [13, 16]])
assert.equal((await query('heapones', 'Audio')).total, 2)
assert.equal((await query('heapones', '', false)).total, 0)
assert.equal((await query('prototype')).total, 0)
assert.equal((await query('')).total, 128)
const inside = await post('search', { q: 's', full: true })
assert.deepEqual(inside.hits[0].name_ranges, [[6, 7], [7, 8], [18, 19]])
const suffix = await post('catalog', { q: 'reless', full: true })
assert.deepEqual(suffix.page.hits.map(hit => hit.id), ['1', '4', '7'])
assert.deepEqual(suffix.page.hits[0].positions.name, [[2, 6]])
for (const term of ['turntble','vinyl','drum','cassette','guitar','piano']) {
  assert.ok((await query(term)).total, term)
}
const { source, page: first } = await post('catalog', { q: '' })
assert.ok(['sample', 'postgres'].includes(source))
assert.equal(first.total, 128)
assert.equal(first.hits.length, 5)
assert.equal(first.facets.brand.values.reduce((total, entry) => total + entry.count, 0), 128)
assert.ok(first.next_cursor)
const second = await post('catalog', { q: '', cursor: first.next_cursor })
assert.equal(second.source, source)
assert.equal(new Set([...first.hits, ...second.page.hits].map(hit => hit.id)).size, 10)
const matched = await post('catalog', { q: 'wispeker' })
assert.deepEqual(matched.page.hits[0].positions.name, [[0, 2], [9, 3], [13, 3]])
assert.equal((await post('catalog', { q: 'headpones', fuzzy: false })).page.total, 0)
assert.equal((await post('catalog', { q: 'prototype' })).page.total, 0)
await post('catalog', { q: '', price: -1 }, 400)
const nearby = await post('places', defaultPlace)
assert.equal(nearby.mode, 'semantic')
assert.equal(nearby.hits[0].fields.title, 'Jazz club open until midnight')
const close = await post('places', { ...defaultPlace, radius: 500 })
assert.equal(close.hits.length, 2)
assert(close.hits.every(hit => hit.distance_m >= 0 && hit.distance_m <= 500))
const keyword = await post('places', { ...defaultPlace, mode: 'lexical', query: 'jazz' })
assert.equal(keyword.mode, 'lexical')
assert.equal(keyword.hits.length, 1)
await post('places', { ...defaultPlace, radius: 0 }, 400)
console.log('Verified guides, examples, catalog (' + source + ') and map (' + nearby.source + ') on ' + origin)

import test from 'node:test'
import assert from 'node:assert/strict'
import { search, suggestions } from '../shared/search.mjs'
import { readFileSync } from 'node:fs'
import handler from '../api/search.js'

const ids = result => result.hits.map(hit => hit.id)
test('a compact query can skip an ending and a letter in the following word', () => {
  const result = search('wispeker')
  assert.deepEqual(ids(result), [4])
  assert.deepEqual(result.hits[0].name_ranges, [[0, 2], [9, 12], [13, 16]])
  assert.deepEqual(ids(search('wispeaker')), [4])
  assert.deepEqual(search('wiSPEAKER').hits[0].name_ranges, [[0, 2], [9, 16]])
  assert.deepEqual(ids(search('pospeker')), [6])
  assert.deepEqual(ids(search('wisp')), [4])
  assert.deepEqual(ids(search('wispeker', 'Pico')), [])
  assert.deepEqual(ids(search('wispeker', '', false)), [])
  assert.deepEqual(ids(search('wixspeker')), [])
  assert.deepEqual(ids(search('wiak')), [])
  assert.deepEqual(ids(search('wisekr')), [])
})
for (const q of ['head phones', 'headpphones', 'heapones']) {
  test(q + ' returns all four headphones with aligned highlights', () => {
    const result = search(q)
    assert.deepEqual(ids(result), [1, 2, 3, 8])
    for (const hit of result.hits) {
      assert.deepEqual(hit.name_ranges.map(([a, b]) => hit.name.slice(a, b)), q === 'heapones' ? ['Hea', 'p', 'ones'] : ['Headphones'])
    }
    assert.equal(search(q, '', false).total, 0)
    assert.deepEqual(ids(search(q, 'Audio')), [1, 8])
    assert.equal(search(q, 'Pico').total, 0)
  })
}
test('corrections respect word boundaries, term length and the edit budget', () => {
  assert.deepEqual(ids(search('studio   head phones')), [2, 8])
  for (const prefix of ['head ph', 'head po', 'headpph']) {
    assert.deepEqual(ids(search(prefix)), [1, 2, 3, 8])
  }
  assert.equal(search('head phones', 'Pico').unfiltered, 4)
  assert.deepEqual(ids(search('wirelessheadphones')), [1])
  assert.deepEqual(search('wirelessheadphones').hits[0].name_ranges, [[0, 8], [9, 19]])
  assert.equal(search('headphones xyz').total, 0)
  assert.equal(search('heaponesz').total, 0)
  assert.equal(search('stdo').total, 0)
  assert.equal(search('xyz').total, 0)
})
test('aligns omissions, split words and suffixes without marking absent letters', () => {
  for (const [term, products, spans] of [
    ['hdpones', [1,2,3,8], ['H','dp','ones']],
    ['wire hdpones', [1], ['Wire','H','dp','ones']],
    ['wirehdpones', [1], ['Wire','H','dp','ones']],
    ['wir less', [1,4,7], ['Wir','less']],
    ['wir phones', [1], ['Wir','phones']]
  ]) {
    const result = search(term)
    assert.deepEqual(ids(result), products, term)
    for (const hit of result.hits) assert.deepEqual(hit.name_ranges.map(([a,b]) => hit.name.slice(a,b)), spans)
    assert.equal(search(term, '', false).total, 0)
  }
  assert.deepEqual(ids(search('hdpones','Audio')), [1,8])
  assert.equal(search('wiw').total, 0)
})
test('each suggestion leads to a visible product', () => {
  assert.equal(new Set(suggestions.flat()).size, 24)
  for (const q of suggestions.flat()) assert.ok(search(q).total, q)
})

test('only the 128 public demo products are searchable', () => {
  assert.deepEqual(ids(search('')), [1, 2, 3, 4, 5, 6, 7, 8, ...Array.from({length:120}, (_,i) => i + 10)])
  assert.equal(search('prototype').total, 0)
  assert.equal(search('  ').brands.includes('Unreleased'), false)
})
test('typos, transposition and strict matching', () => {
  assert.deepEqual(ids(search('headpones')), [1, 2, 3, 8])
  assert.equal(search('headpones', '', false).total, 0)
  assert.equal(search('haedphones').total, 4)
  assert.equal(search('HEADPHONES', '', false).total, 4)
  assert.deepEqual(search('headpones').hits[0].name_ranges, [[9,14], [15,19]])
})
test('prefix applies to the last term and spans preserve the original label', () => {
  const result = search('  wirless   headph ')
  assert.deepEqual(ids(result), [1])
  assert.deepEqual(result.hits[0].name_ranges, [[0, 3], [4, 8], [9, 15]])
  assert.equal(search('wi head', '', false).total, 0)
})
test('filtering preserves distinct rows with duplicate titles', () => {
  assert.deepEqual(ids(search('studio headphones')), [2, 8])
  assert.deepEqual(ids(search('headpones', 'Audio')), [1, 8])
  assert.deepEqual(ids(search('headpones', 'Mono')), [2])
})

test('full tolerance highlights each occurrence, including adjacent letters, before limiting results', () => {
  for (const [query, count, ranges] of [
    ['S', 64, [[6, 7], [7, 8], [18, 19]]],
    [' es ', 10, [[5, 7], [17, 19]]],
    ['reless', 3, [[2, 8]]],
  ]) {
    for (const fuzzy of [true, false]) {
      const result = search(query, '', fuzzy, true)
      assert.equal(result.total, count)
      assert.equal(result.hits[0].id, 1)
      assert.deepEqual(result.hits[0].name_ranges, ranges)
      assert.equal(new Set(ids(result)).size, count)
    }
  }
  assert.equal(search('reless', '', true, false).total, 0)
  assert.deepEqual(search('  ', '', true, true), search(''))
  assert.deepEqual(search('wispeker', '', true, true), search('wispeker'))
  assert.deepEqual(search('headpones', '', true, true), search('headpones'))
})

test('full tolerance covers every single letter and adjacent pair in the public names', () => {
  const catalog = search('').hits
  const queries = new Set(catalog.flatMap(({ name }) =>
    name.toLowerCase().match(/[a-z]/g).concat([...name.toLowerCase().matchAll(/(?=([a-z]{2}))/g)].map(m => m[1]))))
  for (const q of queries) {
    const expected = catalog.filter(p => p.name.toLowerCase().includes(q))
    const result = search(q, '', false, true)
    assert.deepEqual(ids(result), expected.map(p => p.id), q)
    for (const hit of result.hits) {
      const ranges = [...hit.name.toLowerCase().matchAll(new RegExp(q, 'g'))].map(m => [m.index, m.index + q.length])
      assert.deepEqual(hit.name_ranges, ranges, hit.name + ' / ' + q)
    }
  }
})

test('the last fallback shares letters within the filter and never returns private products', () => {
  for (const q of ['qs', 'qqsqq', 'QQS']) {
    const result = search(q, 'Audio', true, true)
    assert(result.total > 0)
    assert(result.hits.every(p => p.brand === 'Audio' && p.name.toLowerCase().includes('s')))
    assert.deepEqual(result.hits.find(p => p.id === 1).name_ranges, [[6, 7], [7, 8], [18, 19]])
  }
  assert.equal(search('qqq', '', true, true).total, 0)
  assert.equal(search('???', '', true, true).total, 0)
  assert.equal(search('prototype', 'Unreleased', true, true).total, 0)
  assert(!ids(search('prototype', '', true, true)).includes(9))
  assert.deepEqual(ids(search('reless', '', true, true)), [1, 4, 7])
})

test('the public endpoint rejects invalid inputs and returns the same catalog', () => {
  const res = { setHeader() {}, status(n) { this.code = n; return this }, json(body) { return body } }
  for (const body of [{}, { q: [] }, { q: 'x'.repeat(81) }, { q: '', fuzzy: 'true' }, { q: 's', full: 1 }]) {
    handler({ method: 'POST', body }, res)
    assert.equal(res.code, 400)
  }
  handler({ method: 'GET' }, res)
  assert.equal(res.code, 405)
  assert.deepEqual(handler({ method: 'POST', body: { q: 'studio' } }, res), search('studio'))
  assert.equal(handler({ method: 'POST', body: { q: 'reless' } }, res).total, 0)
  assert.deepEqual(handler({ method: 'POST', body: { q: 'reless', full: true } }, res), search('reless', '', true, true))
  assert.equal(res.code, 200)
})

test('café locations use a complete matrix of recorded similarities', () => {
  const { queries, cafes } = JSON.parse(readFileSync(new URL('../shared/cafes.json',import.meta.url)))
  assert.equal(new Set(queries).size,12)
  assert.equal(new Set(cafes.map(place => place.label)).size,12)
  for (const place of cafes) {
    assert.equal(place.scores.length, queries.length)
    assert.ok(place.scores.every(n => Number.isFinite(n) && Math.abs(n) <= 1))
  }
  const index = queries.indexOf('late night jazz')
  const nearest = radius => cafes.filter(c => c.distance <= radius)
    .sort((a,b) => b.scores[index] - a.scores[index])[0]
  assert.equal(nearest(1000).label,'Jazz club open until midnight')
  assert.equal(nearest(500).label,'Music café')
})

import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { observations, tuningExamples } from '../../docs/shared/comparison.mjs'
import { plan } from '../../packages/cli/planner.mjs'
import { database } from './fixture.mjs'
import { workspace } from './setup.mjs'

const consumer = createRequire(join(workspace(), 'node', 'package.json'))
const { createClient } = consumer('@supabase/supabase-js')
const { withSearch } = await import(pathToFileURL(consumer.resolve('kizunasearch')))
const plain = plan({
  table: 'plain_products', key: 'id', search: ['name'], return: ['name'], roles: ['anon'],
})
const tuned = plan({ ...plain.config, table: 'tuned_products', tuning: {} })
const { target, anonToken } = await database(`
  create table public.plain_products (id integer primary key, name text not null, published boolean not null);
  insert into public.plain_products select id, name, published from public.products;
  alter table public.plain_products enable row level security;
  create policy visible on public.plain_products for select to anon using (published);
  revoke all on public.plain_products from public, anon, authenticated;
  grant select on public.plain_products to anon;
  create table public.tuned_products (like public.plain_products including all);
  insert into public.tuned_products select * from public.plain_products;
  alter table public.tuned_products enable row level security;
  create policy visible on public.tuned_products for select to anon using (published);
  revoke all on public.tuned_products from public, anon, authenticated;
  grant select on public.tuned_products to anon;
`, plain.sql, tuned.sql)
const supabase = createClient(target, anonToken(), {
  auth: { persistSession: false, autoRefreshToken: false },
  global: {
    fetch: (input, options) => {
      const url = new URL(input)
      assert.equal(url.origin, target)
      assert(url.pathname.startsWith('/rest/v1/'))
      url.pathname = url.pathname.slice('/rest/v1'.length)
      return fetch(url, { ...options, redirect: 'error' })
    },
  },
})
const names = rows => rows.map(row => String(row.id)).sort()
const catalog = await supabase.from('products').select('id', { count: 'exact' })
assert.equal(catalog.error, null)
assert.equal(catalog.count, 128)
assert(!names(catalog.data).includes('9'))
const search = withSearch(supabase)
const products = search.from('products')
const plainProducts = search.from('plain_products')
async function compare(query) {
  const { data, error } = await supabase
    .from('products')
    .select('id, name')
    .textSearch('name', query, { config: 'english', type: 'websearch' })
  assert.equal(error, null)
  const hits = await products.search(query, { field: 'name' })
  const direct = await supabase.rpc('kizunasearch_products', { q: query, search_field: 'name' })
  assert.equal(direct.error, null)
  assert.deepEqual(direct.data, hits, 'Same rows via SDK and RPC for ' + query)
  const standard = await plainProducts.search(query, { field: 'name' })
  return { basic: names(data), hits, standard }
}

const tunedProducts = search.from('tuned_products')
for (const { q, before, after } of tuningExamples) {
  for (const { tuning, ids, marks } of [before, after]) {
    const options = { tuning }
    const result = await tunedProducts.search(q, { field: 'name', options })
    const direct = await supabase.rpc('kizunasearch_tuned_products', { q, search_field: 'name', options })
    assert.equal(direct.error, null)
    assert.deepEqual(result, direct.data)
    assert.deepEqual(result.map(row => row.id), ids, q + ' ' + JSON.stringify(tuning))
    assert.deepEqual(result[0]?.positions.name ?? [], marks, q + ' highlights')
    const page = await tunedProducts.page(q, { field: 'name', options, page: { limit: 20 } })
    assert.equal(page.total, ids.length)
    assert.deepEqual(page.hits.map(hit => hit.id), ids)
    const first = await tunedProducts.page(q, { field: 'name', options, page: { limit: 1 } })
    assert.equal(first.total, tuning.matching === 'fill' ? 1 : ids.length)
    assert.equal(first.hits[0]?.id, ids[0])
  }
}
assert.deepEqual(await tunedProducts.search('Prototype'), [])

for (const item of observations) {
  const { basic, hits, standard } = await compare(item.q)
  assert.deepEqual(basic, item.basic, 'Supabase ' + item.q)
  for (const [mode, rows, offsets] of [['sdk', hits, item.marks], ['standard', standard, item.standardMarks]]) {
    assert.deepEqual(names(rows), item[mode], mode + ' ' + item.q)
    if (rows.length === 0) continue
    if (item.lead) assert.equal(rows[0].id, item.lead, mode + ' first for ' + item.q)
    const example = rows.find(hit => hit.id === (item.lead ?? item[mode][0]))
    assert.deepEqual(example.positions.name, offsets, mode + ' highlight ranges for ' + item.q)
  }
  console.log(item.q, basic.length, standard.length, hits.length)
}

for (const q of ['wire hdpones', 'wireless -headphones', '"wireless headphones"', 'wireless headphones']) {
  const [first, ...others] = await products.search(q, { field: 'name' })
  assert.deepEqual([first.id, first.missing], ['1', []], 'Wireless Headphones first for ' + q)
  assert.ok(others.length && others.every(hit => hit.missing.length === 1), 'one missing word for the others in ' + q)
}

const prefix = await supabase.from('products').select('id')
  .textSearch('name', 'headph:*', { config: 'english' })
assert.equal(prefix.error, null)
assert.deepEqual(names(prefix.data), ['1', '2', '3', '8'])
const hidden = await compare('Prototype')
assert.deepEqual([hidden.basic, hidden.hits, hidden.standard], [[], [], []])
console.log('Verified Supabase, SDK with and without partial words, direct RPC, native prefix and a hidden control.')

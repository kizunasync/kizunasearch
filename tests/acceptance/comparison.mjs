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
const combined = plan({ ...plain.config, table: 'combined_products', tuning: {full_tolerance:true}, fragments:true })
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
  create table public.combined_products (like public.plain_products including all);
  insert into public.combined_products select * from public.plain_products;
  alter table public.combined_products enable row level security;
  create policy visible on public.combined_products for select to anon using (published);
  grant select on public.combined_products to anon;
`, plain.sql, tuned.sql, combined.sql)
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
const alternatives = await compare('headphones OR speaker')
const either = await compare('headphones speaker')
const fill = await tunedProducts.search('headphones speaker', { field: 'name', options: { tuning: { matching: 'fill' } } })
assert.equal(alternatives.basic.length, 12)
assert.deepEqual(names(either.hits), alternatives.basic)
assert.deepEqual(names(either.standard), alternatives.basic)
assert.deepEqual(names(fill), alternatives.basic)
for (const { q, before, after } of tuningExamples) {
  for (const { tuning, ids, marks, firstPageTotal } of [before, after]) {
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
    assert.equal(first.total, firstPageTotal ?? ids.length)
    assert.equal(first.hits[0]?.id, ids[0])
  }
}
assert.deepEqual(await tunedProducts.search('Prototype'), [])

const combinedProducts = search.from('combined_products')
for (const item of observations) {
  for (const [api, options, expected] of [
    [tunedProducts, { tuning: { full_tolerance:true } }, item.fullWithout],
    [combinedProducts, {}, item.full],
    [tunedProducts, {}, item.offWithout],
    [combinedProducts, { tuning: { full_tolerance:false } }, item.off],
  ]) {
    const result = await api.page(item.q, { field: 'name', options, page: { limit: 1 } })
    const hit = result.hits[0]
    assert.deepEqual({
      total: result.total, first: hit?.id ?? null, marks: hit?.positions.name ?? [], missing: hit?.missing ?? [],
    }, { missing: [], ...expected }, item.q)
  }
  if (item.q === 'wire hdpones') {
    const result = await tunedProducts.page(item.q, { field: 'name', options: { tuning: { full_tolerance: true } }, page: { limit: 3 } })
    assert.deepEqual(result.hits.map(hit => hit.fields.name), ['Wireless Headphones', 'Wireless Speaker', 'Wireless Earbuds'])
    for (const hit of result.hits) assert.deepEqual(hit.missing, ['hdpones'])
  }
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

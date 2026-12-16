import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import { startFixture } from '../../examples/cmdk/demo/database.mjs'
import { plan } from '../../packages/cli/planner.mjs'
import { jsonRequest, startTypesense, success } from './typesense-engine.mjs'

const rows = [
  'North. S.R.L.', 'North SRLS', 'West S.A.S.', 'West S.N.C.', 'Morelli', 'SMART SQUAD',
  'hello@sample.invalid', 'Società', 'Stefano Morelli', 'Stefano', 'Sartori', 'Sartini',
  'Sartana', 'Sarto', 'Sartolo', '12345678', '🍐 Lago S.R.L.', 'Cafe\u0301', 'squadron',
  'Acme red blue', 'Acme blue red', 'Acme red', 'Acme green', 'Acme green blue', 'smart',
]
const config = { table: 'directory', key: 'id', search: ['name'], roles: ['anon'], tuning: {} }
let pg, engine, key

before(async t => {
  engine = await startTypesense(t, {
    directory: { fields: { name: 'string' }, rows: rows.map((name, i) => ({ id: String(i + 1), name })) },
  })
  key = await engine.scopedKey(['directory'], { exclude_fields: 'private' })
  const mixed = plan({
    ...config, table: 'mixed', search: ['name','alias','tags','price','active'], return: ['name','price','active'],
    types: { alias: 'varchar', tags: 'text[]', price: 'int4', active: 'bool' },
    tuning: { fields: { alias: { prefix: false, max_typos: 0 } } },
    weights: { alias: 8 }, filters: true, fragments: true, where: { listed: true },
  })
  const hybrid = plan({ ...config, table: 'mixed_vectors', vector: 'embedding' })
  pg = await startFixture(`
    create extension if not exists vector with schema extensions;
    create table public.mixed_vectors (id int primary key, name text, embedding extensions.vector(2));
    alter table public.mixed_vectors enable row level security;
    create policy visible on public.mixed_vectors for select to anon using (id < 100);
    grant select on public.mixed_vectors to anon;
    insert into public.mixed_vectors values
      (1,'red blue','[1,0]'), (2,'blue red','[1,0]'), (3,'green','[0,1]'), (100,'red','[0,1]');
    create table public.directory (id int primary key, name text);
    alter table public.directory enable row level security;
    create policy visible on public.directory for select to anon using (id < 100);
    grant select on public.directory to anon;
    insert into public.directory values ${rows.map((name, i) => `(${i+1},'${name}')`).join(',')}, (100,'MARALLI'),(101,'ACME SECRET');
    create table public.mixed (id int primary key, name text, alias varchar, tags text[], price int, active bool, listed bool, private text);
    alter table public.mixed enable row level security;
    create policy visible on public.mixed for select to anon using (id < 100);
    revoke all on public.mixed from public, anon;
    grant select (id,name,alias,tags,price,active,listed) on public.mixed to anon;
    insert into public.mixed values
      (1,'Aster','Morelli','{smart,squad}',100,true,true,'secret'),
      (2,'Morelli','Aster','{"smart squad"}',200,true,true,'secret'),
      (3,'Maralli','Aster','{}',300,false,true,null),
      (4,'Maralli','Hidden','{}',400,true,false,null),
      (5,'Wireless Headphones',null,null,500,true,true,null),
      (100,'Maralli','Morelli','{}',100,true,true,null);
  `, plan(config).sql, mixed.sql, hybrid.sql)
}, { timeout: 180000 })

const rpc = (q, tuning = {}, { table = 'directory', page, options, ...args } = {}) =>
  jsonRequest(pg.target, '/rpc/kizunasearch_' + table + (page ? '_page' : ''), {}, {
    q, options: { tuning, ...options }, page, ...args,
  })
const hits = async (...args) => success(await rpc(...args), args[0])
const ids = data => data.map(h => Number(h.id))
const sorted = data => ids(data).sort((a,b) => a-b)

for (const [q,expected] of [
  ['srl', [1,2,17]], ['s.a.s.', [3]], ['snc',[4]], ['MARALLI',[5,9]], ['MORLLI',[5,9]],
  ['smartsquad',[6]], ['sample',[]], ['"srl"',[1,17]], ['srl zzzzz',[1,17]],
  ['srl -north',[17]], ['Stefano Morelli',[9]], ['Morelli Stefano',[9]],
  ['12345679',[16]], ['"red blue"',[20]],
]) {
  test('compare with Typesense 30.2 for ' + q, async () => {
    const legacy = success(await engine.search('directory', key, { q, query_by: 'name', per_page: 100 }), q)
    assert.deepEqual(sorted(legacy.hits.map(h => h.document)), expected, 'Typesense')
    const result = await hits(q)
    assert.deepEqual(sorted(result), expected, 'tuned function')
    const page = await hits(q, {}, { page: { limit: 1 } })
    assert.equal(page.total, expected.length)
    assert.deepEqual(ids(page.hits), ids(result.slice(0,1)))
  })
}

test('full tolerance marks each occurrence and only falls back after a filtered miss', async () => {
  const tuning = { full_tolerance:true, prefix:false, max_typos:0 }
  const params = { table:'mixed', search_field:'name', options:{typo_tolerance:false} }
  const search = (q, extra={}) => hits(q, tuning, {...params,...extra})
  for (const [q, ranges] of [
    ['s',[[6,1],[7,1],[18,1]]], ['ES',[[5,2],[17,2]]], ['reless',[[2,6]]], ['qqsqq',[[6,1],[7,1],[18,1]]],
  ]) {
    const result = await search(q)
    const item = result.find(h => h.id==='5')
    assert.deepEqual(item?.positions.name,ranges,q)
    const page = await search(q,{page:{limit:10}})
    assert.deepEqual(ids(page.hits),ids(result))
    assert.equal(page.total,result.length)
    assert.deepEqual(page.hits.find(h => h.id==='5').positions.name,ranges)
  }
  assert.deepEqual(ids(await search('es')), [5])
  assert.deepEqual(ids(await hits('es',{fields:{name:{full_tolerance:true}}},params)),[5])
  assert.deepEqual(await hits('es',{...tuning,fields:{name:{full_tolerance:false}}},params),[])
  assert.deepEqual(await hits('qqsqq',{...tuning,fields:{name:{full_tolerance:false}}},params),[])
  assert.deepEqual(await search('qqq'), [])
  assert.deepEqual(await search('...'), [])
  assert.deepEqual(await search('"es"'), [])
  assert.deepEqual(await search('qqsqq -wireless -aster'), [])
  assert.deepEqual(sorted(await search('s q')), [1,5])
  assert.deepEqual(await hits('s q',{ ...tuning, matching:'all' },params),[])
  assert.deepEqual(await hits('s q',{ ...tuning, drop_tokens_threshold:0 },params),[])
  assert.deepEqual(ids(await search('es',{options:{filters:{active:false}}})),[])
  assert.deepEqual(ids(await search('es',{options:{ranges:{price:{lte:200}}}})),[1,2])
  assert.deepEqual(ids(await search('es',{search_field:'price'})),[])
  assert.deepEqual((await search('rell',{search_field:'alias'}))[0].positions,{name:[]})
  assert.deepEqual(ids(await search('qua',{search_field:'tags'})),[1,2])
  assert.deepEqual((await hits('es',{...tuning,highlights:'off'},params))[0].positions.name,[])
  assert.deepEqual((await hits('rl',tuning)).find(h=>h.id==='17').positions.name,[[9,3]])
  assert.deepEqual((await hits('fe',tuning)).find(h=>h.id==='18').positions.name,[[2,3]])
  assert.deepEqual(ids(await hits('secret',tuning)).filter(id=>id>=100),[])
})

test('a fallback on one field never highlights discarded words in a different field', async () => {
  const settings = { fields: { alias: { full_tolerance: true } } }
  for (const highlights of ['token', 'literal']) {
    for (const page of [undefined, { limit: 5 }]) {
      const result = await hits('qqsqq Morelli', { ...settings, highlights }, { table: 'mixed', page })
      const rows = page ? result.hits : result
      assert.deepEqual(sorted(rows), [1, 2, 3])
      assert(rows.every(hit => hit.positions.name.length === 0), highlights)
    }
  }
})

test('old and current spellings select the same lengths on both RPCs', async () => {
  for (const page of [undefined,{}]) {
    for (const q of ['MORLLI','MARALLI']) {
      assert.deepEqual(await hits(q,{min_len_1typo:7,min_len_2typo:8},{page}),
        await hits(q,{min_len_one_typo:7,min_len_two_typos:8},{page}))
    }
  }
})

test('move edit cutoffs, cap corrections and protect numeric strings', async () => {
  for (const settings of [{ min_len_two_typos: 8 }, { max_typos: 1 }, { typo_tokens_threshold: 0 }]) {
    assert.deepEqual(await hits('MARALLI', settings), [])
  }
  assert.deepEqual(await hits('12345679', { numeric_typos: false }), [])
  assert.deepEqual(await hits('MARALLI', {}, { options: { typo_tolerance: false } }), [])
  assert.deepEqual(ids(await hits('Morelli')), [5,9])
  assert.deepEqual(ids(await hits('sart', { max_candidates: 2 })), [12,13])
  assert.deepEqual(ids(await hits('sart', { max_candidates: 0 })), [11,12,13,14,15])
})

test('only the last original token expands, even when a later token drops', async () => {
  assert.deepEqual(ids(await hits('srl zzzzz')), [1,17])
  assert.deepEqual(ids(await hits('srl zzzzz', { prefix: true })), [1,17,2])
  assert.deepEqual(await hits('srl zzzzz', { matching: 'all' }), [])
  assert.deepEqual(await hits('srl zzzzz', { drop_tokens_threshold: 0 }), [])
  assert.deepEqual(ids(await hits('srl', {}, { options: { prefix: false } })), [1,17])
  assert.deepEqual(ids(await hits('srl', { prefix: false }, { options: { prefix: 'last' } })), [1,17,2])
  assert.deepEqual(ids(await hits('srl', { tie_break: 'desc' })), [17,1,2])
})

test('drop direction, required phrases, exclusions, missing words and stable totals', async () => {
  const query = 'red zzzzz green'
  const expected = { right_to_left: [20,21,22], left_to_right: [23,24], both_sides: [20,21,22,23,24] }
  for (const [drop_tokens_mode, list] of Object.entries(expected)) {
    for (const limit of [1,5,10,20,100]) {
      const data = await hits(query, { drop_tokens_mode }, { page: { limit, facets: ['name'] } })
      assert.equal(data.total, list.length)
      assert.deepEqual(ids(data.hits), list.slice(0,limit))
      assert.equal(data.facets.name.values.length, list.length)
    }
  }
  const result = await hits('red zzzzz -blue')
  assert.deepEqual(ids(result), [22])
  assert.deepEqual(result[0].missing, ['zzzzz'])
  assert.deepEqual(ids(await hits('acme -"red blue"')), [21,22,23,24])
  assert.deepEqual(await hits('acme "not here"'), [])
  assert.deepEqual(await hits('-red'), [])
  assert.deepEqual(ids(await hits('acme secret')), [20,21,22,23,24])
  assert.deepEqual(ids(await hits('acme green', { drop_tokens_threshold: 3 })), [23,24,20,21,22])
})

test('every drop direction keeps the longest successful subset regardless of page size', async () => {
  const indexed = rows.map(name => new Set(name.toLowerCase().split(' ')))
  const terms = ['acme', 'red', 'blue', 'green', 'void']
  for (const drop_tokens_mode of ['right_to_left','left_to_right','both_sides']) {
    for (let i = 0; i < terms.length; i++) {
      const words = terms.slice(i).concat(terms.slice(0,i)).slice(0,3)
      let expected = []
      for (let length = words.length; length && !expected.length; length--) {
        const fromLeft = words.slice(0,length)
        const fromRight = words.slice(-length)
        expected = indexed.flatMap((row,index) => {
          const left = drop_tokens_mode !== 'left_to_right' && fromLeft.every(w => row.has(w))
          const right = drop_tokens_mode !== 'right_to_left' && fromRight.every(w => row.has(w))
          return left || right ? [index + 1] : []
        })
      }
      const q = words.join(' ')
      const settings = {drop_tokens_mode, prefix:false, max_typos:0, split_join:'off'}
      const all = await hits(q, settings)
      assert.deepEqual(sorted(all), expected, q + ' ' + drop_tokens_mode)
      const page = await hits(q, settings, {page:{limit:1}})
      assert.equal(page.total, expected.length, q)
      assert.deepEqual(ids(page.hits), ids(all.slice(0,1)), q)
      for (const hit of all) assert.deepEqual(hit.missing, words.filter(w => !indexed[Number(hit.id)-1].has(w)))
    }
  }
})

test('tokenization, exact accents and source ranges use original Unicode offsets', async () => {
  assert.deepEqual(ids(await hits('sample', { punctuation: 'split' })), [7])
  assert.deepEqual(ids(await hits('s.a.s.', { punctuation: 'keep' })), [3])
  assert.deepEqual(await hits('sas', { punctuation: 'keep' }), [])
  assert.deepEqual(ids(await hits('societa')), [8])
  assert.deepEqual(ids(await hits('societa SOCIETÀ')), [8])
  assert.deepEqual(ids(await hits('srls')), [2])
  assert.deepEqual(ids(await hits('& srl')), [1,17,2])
  assert.deepEqual(await hits('...'), [])
  assert.deepEqual(await hits('red a b c d e f g h i j'), [])
  assert.deepEqual(await hits('societa', { accents: 'preserve', max_typos: 0 }), [])
  assert.deepEqual((await hits('café', { accents: 'preserve' }))[0].positions.name, [[0,5]])
  assert.deepEqual((await hits('srl')).find(h => h.id === '17').positions.name, [[7,6]])
  assert.deepEqual((await hits('maralli'))[0].positions.name, [[0,7]])
  for (const highlights of ['off','literal']) assert.deepEqual((await hits('maralli', { highlights }))[0].positions.name, [])
  assert.deepEqual((await hits('smartsquad'))[0].positions.name, [[0,11]])
  assert.deepEqual(await hits('smartsquad', { split_join: 'off' }), [])
  assert.deepEqual(ids(await hits('smart squad', { matching: 'all' })), [6])
  assert.deepEqual(ids(await hits('sma squad', { prefix: true, matching: 'all' })), [6])
  assert.deepEqual(await hits('sma squad', { matching: 'all' }), [])
})

test('field overrides merge, scope precedes thresholds, and typed filters still work', async () => {
  const mixed = (q,tuning={},params={}) => hits(q,tuning,{ table:'mixed', ...params })
  assert.deepEqual(ids(await mixed('morelli')), [1,2])
  assert.deepEqual(ids(await mixed('mor')), [2])
  assert.deepEqual(ids(await mixed('mor',{ fields:{ alias:{ prefix:true } } })), [1,2])
  assert.deepEqual(ids(await mixed('maralli',{}, { options:{ filters:{ active:true } } })), [2])
  const result = await mixed('maralli',{ fields:{alias:{max_typos:2}} },{ options:{filters:{active:true}} })
  assert.deepEqual(ids(result), [1,2])
  assert.deepEqual(result[0].positions, {name:[]})
  assert(!Object.hasOwn(result[0].fields,'alias'))
  assert.deepEqual(ids(await mixed('smartsquad', {}, {search_field:'tags'})), [2])
  assert.deepEqual(ids(await mixed('150',{}, {search_field:'price',comparison:'lt'})), [1])
  assert.deepEqual(ids(await mixed('hdpones')), [5])
  assert.deepEqual(ids(await mixed('head phones', { split_join: 'always', matching:'all' })), [5])
  assert.deepEqual(ids(await mixed('maralli',{ typo_tokens_threshold:2 })),[3,2])
  assert.deepEqual(ids(await mixed('-12',{}, { search_field:'price', comparison:'gt' })),[1,2,3,5])
  assert.equal((await mixed('', {}, {options:{mode:'browse'},page:{limit:1}})).total,4)
})

test('hybrid candidates respect quotes and exclusions even when a vector would rank first', async () => {
  const params = {table:'mixed_vectors', options:{mode:'hybrid', embedding:[1,0]}}
  assert.deepEqual(ids(await hits('green -red', {}, params)), [3])
  assert.deepEqual(ids(await hits('"blue red"', {}, params)), [2])
  assert.deepEqual(ids(await hits('"blue red" -red', {}, params)), [])
  assert.equal((await hits('green -red', {}, {...params, page:{}})).total, 1)
  assert.equal((await hits('', {}, {...params, options:{mode:'semantic',embedding:[1,0]}})).length, 3)
})

test('bad runtime options fail before reading rows and a cursor cannot cross settings', async () => {
  for (const invalid of [null, [], {foo:true}, {matching:null}, {prefix:'true'}, {max_typos:3},
    {full_tolerance:'true'}, {full_tolerance:null}, {min_len_1typo:4,min_len_one_typo:4},
    {min_len_2typo:8,min_len_two_typos:7}, {min_len_1typo:9,min_len_two_typos:8},
    {max_typos:'1'}, {min_len_one_typo:8}, {min_len_two_typos:0}, {fields:{unknown:{}}}, {fields:{name:{prefix:'all'}}}]) {
    for (const page of [undefined,{}]) assert.equal((await rpc('srl',invalid,{page})).body.code,'22023')
  }
  const first = await hits('srl', {}, {page:{limit:1}})
  const next = { page:{limit:1,cursor:first.next_cursor} }
  assert.deepEqual(ids((await hits('srl',{},next)).hits),[17])
  assert.equal((await rpc('srl',{tie_break:'desc'},next)).status,400)
})

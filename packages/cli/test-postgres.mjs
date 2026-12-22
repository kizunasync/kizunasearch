import { verifyRefresh } from './test-refresh.mjs'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { setTimeout as pause } from 'node:timers/promises'
import { diagnose, diagnosticSQL } from './checks.mjs'
import { fragmentInputSQL } from './fragments.mjs'
import { catalogSQL, fromCatalog, fieldType, plan } from './planner.mjs'
import { segments } from '../../sdks/javascript/index.mjs'

const docker = (args, input) => execFileSync('docker', args, {
  input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe']
}).trim()
const container = docker(['run', '--detach', '--rm', '--tmpfs', '/var/lib/postgresql/data',
  '-e', 'POSTGRES_PASSWORD=' + randomBytes(32).toString('hex'),
  '-e', 'POSTGRES_DB=postgres', 'supabase/postgres:17.12.0.012',
  'postgres', '-c', 'config_file=/etc/postgresql/postgresql.conf'])
const sql = text => docker(['exec', '-i', container, 'psql', '-XqAt', '-U', 'postgres', '-d', 'postgres',
  '-v', 'ON_ERROR_STOP=1'], text)
try {
  for (let i = 0; i < 120; i++) {
    try {
      if (docker(['exec', container, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres']).includes('accepting connections')) break
    } catch {}
    await pause(250)
  }
  sql(`create table public.products(id integer primary key, name text, brand varchar, published boolean);
    alter table public.products enable row level security;
    create policy visible on public.products for select to authenticated using (published);
    grant select on public.products to authenticated;
    insert into public.products values (1,'Wireless Headphones','Audio',true),
      (2,'Prototype Headphones','Hidden',false), (3,'Travel Speaker','Radio',true);`)
  const schema = fromCatalog(JSON.parse(sql(catalogSQL)))
  const table = schema.find(t => t.name === 'products')
  assert.equal(table.key, 'id')
  assert.equal(table.rls, true)
  const result = plan({ table: table.name, key: table.key, search: ['name', 'brand'], types: { name: 'text', brand: 'varchar' } })
  sql(result.sql)
  const query = word => JSON.parse(sql(`set role authenticated;
    select coalesce(json_agg(h),'[]') from public.kizunasearch_products('${word}') h;`))
  assert.equal(sql("select has_function_privilege('anon','public.kizunasearch_products(text,text,text,jsonb)','EXECUTE')"), 'f')
  assert.deepEqual(query('prototype'), [])
  assert.deepEqual(query(''), [])
  assert.deepEqual(query('x'.repeat(81)), [])
  assert.deepEqual(query('headpones').map(h => h.id), ['1'])
  assert.deepEqual(query('radio').map(h => h.id), ['3'])
  const hit = query('headphones')[0]
  assert.deepEqual(hit.fields, { name: 'Wireless Headphones', brand: 'Audio' })
  assert.deepEqual(hit.positions.name, [[9, 10]])
  for (const suffix of ['', '先']) {
    const name = '㌖' + suffix
    const spans = JSON.parse(sql(`set search_path = pg_catalog, extensions, public;
      select to_jsonb(pgroonga_match_positions_character('${name}', array['キロ', 'メートル${suffix}']));`))
    assert.deepEqual(segments(name, spans), [{ text: name, matched: true }])
  }
  console.log('Verified schema discovery, two search fields, grants, RLS, query limits, typo and literal positions.')
  const uid = sql('select gen_random_uuid()')
  const columns = [
    ['text', 'Falcon', 'falcon'],
    ['varchar', 'Juniper', 'juniper'],
    ['text[]', '{Violet lake,Stone}', 'violet'],
    ['varchar[]', '{Fruit,Audio}', 'Audio'],
    ['jsonb', '{"label":"Emerald"}', 'emerald'],
    ['int4[]', '{20,21}', '{20,21}'],
    ['uuid', uid, uid],
    ['bool', 'true', 'true'],
    ['int2', '17', '17', '16'],
    ['int4', '200000', '200000', '199999'],
    ['int8', '9007199254740993', '9007199254740993', '9007199254740992'],
    ['float4', '1.25', '1.25', '1.0'],
    ['float8', '-0.125', '-0.125', '-1'],
    ['timestamp', '2025-01-02 00:00:00', '2025-01-02', '2025-01-01'],
    ['timestamptz', '2025-01-03T00:00:00Z', '2025-01-03T01:00:00+01', '2025-01-01T00:00:00Z']
  ]
  const indexed = sql(`select distinct opcintype::regtype::text from pg_opclass
    join pg_am on pg_am.oid=opcmethod where amname='pgroonga'`).split('\n')
  assert.deepEqual(indexed.map(t => fieldType(t)?.type).sort(), columns.map(c => c[0]).sort())
  const names = columns.map((_, i) => 'c' + i)
  sql(`create table public.typed_sample (id int primary key, ${columns.map(([type], i) => names[i] + ' ' + type)});
    alter table public.typed_sample enable row level security;
    create policy visible on public.typed_sample for select to authenticated using (id = 1);
    grant select on public.typed_sample to authenticated, anon;
    insert into public.typed_sample values (1,${columns.map(([, value]) => "'" + value + "'")});
    insert into public.typed_sample select 2, ${names.join(',')} from public.typed_sample where id = 1;`)
  const typed = fromCatalog(JSON.parse(sql(catalogSQL))).find(t => t.name === 'typed_sample')
  const all = plan({ table: typed.name, key: typed.key, search: names, roles: ['authenticated', 'anon'],
    types: Object.fromEntries(typed.columns.map(c => [c.name, c.type])) })
  assert.deepEqual(plan(all.config), all)
  sql(all.sql)
  const run = (term, field, op = 'match', role = 'authenticated') => sql(`set role ${role};
    select id from public.kizunasearch_typed_sample('${term}', ${field ? "'" + field + "'" : 'null'}, '${op}');`)
  for (const [i, [type, , term, lower]] of columns.entries()) {
    assert.equal(run(term, names[i]), '1', type)
    assert.equal(run(term), '1', type + ' in a mixed search')
    assert.equal(run('unrelated', names[i]), '', type + ' rejects unrelated input')
    if (lower) {
      assert.equal(run(lower, names[i], 'gt'), '1', type + ' range')
      assert.equal(run(lower, names[i], 'lte'), '', type + ' upper bound')
    }
  }
  assert.equal(run('{"label":"Emerald"}', 'c4'), '1')
  assert.equal(run('fruit', 'c3'), '')
  assert.equal(run('1', 'c7'), '')
  assert.equal(run('t', 'c7'), '')
  assert.equal(run('TRUE', 'c7'), '1')
  assert.equal(run('17', null, 'gte'), '')
  assert.equal(run('17', 'c8', 'match', 'anon'), '')
  assert.equal(sql("select has_function_privilege('anon','public.kizunasearch_typed_sample(text,text,text,jsonb)','EXECUTE')"), 't')
  console.log('Verified all ' + indexed.length + ' PGroonga types, ranges, mixed queries, config round trips and anonymous RLS.')

  sql(`create table public.invoices (id int primary key, title text, amount numeric(22,2), visible boolean);
    alter table public.invoices enable row level security;
    create policy visible on public.invoices for select to authenticated using (visible);
    grant select on public.invoices to authenticated;
    insert into public.invoices values
      (1,'First',9007199254740993.01,true), (2,'Second',9007199254740993.02,true),
      (3,'Private',9007199254740993.01,false), (4,'Refund',-0.01,true),
      (5,'Unpaid',null,true), (6,'Small',9.00,true), (7,'Medium',11.00,true);`)
  const invoiceTable = fromCatalog(JSON.parse(sql(catalogSQL))).find(t => t.name === 'invoices')
  const decimal = plan({ table: 'invoices', key: 'id', search: ['amount'],
    types: { amount: invoiceTable.columns.find(c => c.name === 'amount').type } })
  sql(decimal.sql)
  const exact = '9007199254740993.01'
  const invoice = (term, op = 'match') => JSON.parse(sql(`set role authenticated;
    select coalesce(json_agg(h order by id),'[]') from public.kizunasearch_invoices('${term}','amount','${op}') h;`))
  assert.deepEqual(invoice(exact).map(h => h.id), ['1'])
  assert.deepEqual(invoice(exact)[0].fields, { amount: exact })
  assert.deepEqual(invoice(exact, 'gt').map(h => h.id), ['2'])
  assert.deepEqual(invoice('0', 'lt').map(h => h.id), ['4'])
  assert.deepEqual(invoice('invalid'), [])
  assert.equal(sql(`select amname from pg_class join pg_am on relam=pg_am.oid where relname='ss_invoices_1'`), 'btree')
  const mixed = plan({ ...decimal.config, search: ['title', 'amount'], types: { amount: 'decimal' }, filters: true },
    'edit', decimal.config)
  sql(mixed.sql)
  const audit = JSON.parse(sql(diagnosticSQL(mixed.config)))
  assert.deepEqual(audit.filter(c => !c.ok), [])
  assert.equal(sql("set role authenticated; select id from kizunasearch_invoices('Refund')"), '4')
  assert.deepEqual(invoice(exact).map(h => h.id), ['1'])
  const invoices = (options = {}, settings = {}) => JSON.parse(sql(`set role authenticated;
    select kizunasearch_invoices_page('', options=>'${JSON.stringify({ mode: 'browse', ...options })}',
      page=>'${JSON.stringify({ sort_by: 'amount', ...settings })}');`))
  const sorted = invoices({}, { facets: ['amount'] })
  assert.deepEqual(sorted.hits.map(h => h.fields.amount), ['-0.01', '9.00', '11.00', exact, '9007199254740993.02', null])
  assert.ok(sorted.facets.amount.values.some(bucket => bucket.value === exact && bucket.count === 1))
  assert.equal(invoices({ filters: { amount: exact } }).hits[0].id, '1')
  assert.equal(invoices({ filters: { amount: 9 } }).total, 1)
  assert.equal(invoices({ filters: { amount: 'oops' } }).total, 0)
  assert.equal(invoices({ ranges: { amount: { gte: 'oops' } } }).total, 0)
  assert.equal(invoices({ ranges: { amount: { gte: exact, lte: exact } } }).total, 1)
  const first = invoices({ ranges: { amount: { gte: exact } } }, { limit: 1 })
  assert.equal(first.hits[0].fields.amount, exact)
  const second = invoices({ ranges: { amount: { gte: exact } } }, { limit: 1, cursor: first.next_cursor })
  assert.equal(second.hits[0].id, '2')
  sql(plan(mixed.config, 'delete').sql)
  assert.equal(sql("select to_regclass('public.ss_invoices_2') is null"), 't')
  sql(decimal.sql)
  sql(`create function public.ks_typos_invoices(q text, search_field text) returns integer language sql as 'select 1'`)
  sql(plan(decimal.config, 'delete').sql)
  assert.equal(sql("select to_regprocedure('public.ks_typos_invoices(text,text)') is not null"), 't')
  assert.equal(sql("select to_regprocedure('public.kizunasearch_invoices(text,text,text,jsonb)') is null"), 't')
  sql('drop function public.ks_typos_invoices(text,text)')
  console.log('Verified exact decimals, guarded B-tree edits, diagnostics, RLS, sorting, facets, ranges and pagination.')
  const page = (q, options = {}, request = {}) => JSON.parse(sql(`set role authenticated;
    select public.kizunasearch_products_page('${q}',options=>'${JSON.stringify(options)}',page=>'${JSON.stringify(request)}');`))
  sql(`insert into public.products
    select n,'Acoustic guitar '||n,case when n%2=0 then 'Audio' else 'Strings' end,n<>29
    from generate_series(5,29) as n;`)
  const initial = page('acoustic', {}, {limit:12,facets:['brand']})
  assert.equal(initial.total,24)
  assert.equal(initial.hits.length,12)
  assert.equal(initial.facets.brand.values.length,2)
  assert.equal(initial.count_scope,'matches')
  const next = page('acoustic', {}, {limit:12,facets:['brand'],cursor:initial.next_cursor})
  assert.equal(new Set([...initial.hits,...next.hits].map(h=>h.id)).size,24)
  assert.equal(next.next_cursor,null)
  assert.equal(page('acoustic',{filters:{brand:'Audio'}}).total,12)
  assert.equal(page('acoustic',{},{group_by:'brand',sort_by:'name'}).groups,2)
  const installed = () => fromCatalog(JSON.parse(sql(catalogSQL))).find(t => t.name === 'products').installed
  assert.deepEqual(installed(),result.config)
  const fragments = plan({...result.config,fragments:true},'edit',installed())
  sql(fragments.sql.replaceAll('KizunaSearch:v4 ', 'KizunaSearch:v3 '))
  const olderFragments = () => fromCatalog(JSON.parse(sql(catalogSQL))).find(t => t.name === 'products')
  assert.equal(olderFragments().outdated, true)
  sql(plan(fragments.config, 'edit', olderFragments().installed).sql)
  assert.equal(olderFragments().outdated, undefined)

  const [matches, missed] = sql(`set role authenticated;
with recursive labels(label, size) as (
  values (''::text, 0)
  union all select label || c, size + 1 from labels cross join unnest(array['a','b','1','-']) t(c) where size < 6
), active(raw, prefix) as (
  select a.c || b.c || c.c || d.c, true
    from unnest(array['a','b','1']) a(c), unnest(array['a','b','1']) b(c),
         unnest(array['a','b','1']) c(c), unnest(array['a','b','1']) d(c)
  union all select raw, true from unnest(array['ab','a ab','aa aa aa aa aa','aa 11','ababa','aaabba',
    'baabba','ababa aa','Éclat','ec la','ec la!', 'a😀aa']) q(raw)
), gate as (select true as bare), fragment_input as materialized (
    ${fragmentInputSQL}
), samples as (
  select label from labels where size = 6
  union all select 'Éclat' union all select 'İncir' union all select 'aaaba-ba'
), expected as materialized (
  select active.raw, label from samples cross join active
  where public.ks_fragments_products(label, active.raw) is not null
)
select count(*), count(*) filter (where fragment_input.raw is null or
  (candidate is not null and lower(left(label,256)) !~ candidate))
from expected left join fragment_input using (raw);`).split('|').map(Number)
  assert.ok(matches > 2500)
  assert.equal(missed, 0, 'a successful fragment match must survive the candidate filter')
  sql("insert into public.products values (30,'Wireless Speaker','Test',true)")
  const examples = [
    ['headpones','1',['Headp','ones']], ['head phones','1',['Head','phones']], ['headpphones','1',['Headphones']],
    ['heapones','1',['Hea','p','ones']], ['hdpones','1',['H','dp','ones']], ['wire hdpones','1',['Wire','H','dp','ones']],
    ['wirehdpones','1',['Wire','H','dp','ones']], ['wir less','1',['Wir','less']], ['wir phones','1',['Wir','phones']],
    ['wispeker','30',['Wi','Spe','ker']]
  ]
  for (const [q,id,expected] of examples) {
    const hit = query(q).find(row => row.id === id)
    assert.ok(hit,q)
    assert.deepEqual(hit.positions.name.map(([start,length])=>hit.fields.name.slice(start,start+length)),expected,q)
    assert.equal(query(q).some(row=>row.id==='2'),false)
  }
  assert.deepEqual(query('wxypz'),[])
  assert.deepEqual(query('wir phones').map(hit=>[hit.id,hit.missing]),[['1',[]],['30',['phones']]])
  const literal = page('wire hdpones', { typo_tolerance: false }).hits.find(hit => hit.id === '1')
  assert.deepEqual([literal.missing, literal.positions.name], [['hdpones'], [[0, 4]]])
  assert.deepEqual(page('wispeker').hits.map(hit=>hit.id),['30'])
  assert.equal(page('wispeker', { typo_tolerance: false }).total, 0)
  assert.deepEqual(page('wireless spe', { typo_tolerance: false }).hits.map(hit => hit.id), ['30','1','3'])
  assert.deepEqual(page('wireless spe', { typo_tolerance: false, matching: 'all' }).hits.map(hit => hit.id), ['30'])
  const allVisible = page('', { mode: 'browse' }, { limit: 100 })
  const expectedIds = [1, 3, ...Array.from({ length: 24 }, (_, i) => i + 5), 30].map(String)
  assert.equal(allVisible.total, expectedIds.length)
  assert.deepEqual(allVisible.hits.map(hit => hit.id).sort(), expectedIds.sort())
  assert.equal(page('', {}).total, 0)
  assert.equal(page('wireless', { mode: 'browse' }).total, 0)
  assert.equal(page('wireless', { ranges: { name: { lte: 99 } } }).total, 0)
  console.log('Verified the ten label queries and their matched substrings through the installed search function.')
  const edited = plan({...result.config,return:['brand']},'edit',installed())
  sql(edited.sql)
  assert.deepEqual(query('headphones')[0].fields,{brand:'Audio'})
  assert.deepEqual(query('headphones')[0].positions,{brand:[]})
  assert.deepEqual(installed(),edited.config)
  sql(plan(edited.config,'delete').sql)
  assert.equal(installed(),undefined)
  assert.equal(sql('select count(*) from public.products'),'29')
  console.log('Verified independent projections and guarded edit and removal on fixture-owned objects.')
  sql(`create table public.priced (id int primary key, label text, price int, visible boolean);
    alter table public.priced enable row level security;
    create policy public_prices on public.priced for select to authenticated using (visible);
    grant select on public.priced to authenticated;
    insert into public.priced values
      (1,'Speaker',40,true),(2,'Speaker',90,true),(3,'Speaker',null,true),
      (4,'Speaker',70,false),(5,'Earphones',30,true);`)
  sql(plan({ table: 'priced', key: 'id', search: ['label','price'], types: { price: 'int4' }, filters: true }).sql)
  const ranged = (range, q = 'speaker') => JSON.parse(sql(`set role authenticated;
    select public.kizunasearch_priced_page('${q}',options=>'${JSON.stringify({
      ranges: { price: range }, ...(q ? {} : { mode: 'browse' }),
    })}', page=>'{"sort_by":"price","facets":["price"]}');`))
  assert.deepEqual(ranged({ gte: 40, lte: 90 }).hits.map(hit => hit.id), ['1','2'])
  assert.deepEqual(ranged({ gte: 40, lte: 70 }).hits.map(hit => hit.id), ['1'])
  assert.equal(ranged({ lte: 100 }).facets.price.values.length, 2)
  assert.deepEqual(ranged({ lte: 70 }, '').hits.map(hit => hit.id), ['5','1'])
  for (const range of [{}, { equals: 40 }, { gte: 100, lte: 60 }, { lte: '100' }, null]) {
    assert.equal(ranged(range).total, 0)
  }
  const catalogPage = (settings, term = 'speaker') => JSON.parse(sql(`set role authenticated;
    select public.kizunasearch_priced_page('${term}',page=>'${JSON.stringify(settings)}');`))
  const sortByPrice = { limit:1, sort_by:'price' }
  const firstPrice = catalogPage(sortByPrice)
  assert.equal(firstPrice.hits[0].id, '1')
  const resume = { ...sortByPrice, cursor:firstPrice.next_cursor }
  sql(`insert into public.priced values (6,'Speaker',20,true);`)
  assert.equal(catalogPage(resume).hits[0].id, '2', 'inserting a cheaper item must not repeat the last hit')
  assert.equal(catalogPage({sort_by:'price',descending:true}).hits.at(-1).id, '3')
  for (const invalid of [{limit:'2'}, {limit:null}, {limit:1.5}, {limit:101}, {sort_by:'visible'},
      {descending:'yes'}, {facets:[null]}, {group_by:null}, {...resume,descending:true}]) {
    assert.throws(() => catalogPage(invalid), invalid.cursor ? /Start a new page sequence/ : /Invalid page settings/)
  }
  sql('update public.priced set visible = false where id = 1;')
  assert.throws(() => catalogPage(resume), /Start a new page sequence/)
  console.log('Verified cursor continuity, row access changes, page validation and numeric sort order.')
  console.log('Verified strict words, browse mode, numeric bounds and RLS across pages and facets.')
  sql(`create extension if not exists postgis with schema extensions;
    create extension if not exists vector with schema extensions;
    set search_path = public,extensions;
    create table public.places(id int primary key, title text, kind text, location geography(Point,4326), embedding vector(3), visible bool);
    alter table public.places enable row level security;
    create policy visible on public.places for select to authenticated using (visible);
    grant select on public.places to authenticated;
    insert into public.places values
      (1,'Coffee shop','food',st_point(0,0.003,4326), '[0,1,0]',true),
      (2,'Coffee and music shop','music',st_point(0,0.006,4326),'[1,0,0]',true),
      (3,'Coffee shop','music',st_point(0,0.001,4326),'[1,0,0]',false),
      (4,'Coffee bar','food',st_point(0,0.02,4326),'[0,0,1]',true),
      (5,'Record store','music',null,'[0.9,0.1,0]',true);`)
  const places = plan({ table:'places',key:'id',search:['title','kind'],return:['title'],geo:'location',vector:'embedding',proximity:true })
  sql(places.sql)
  const find = (q,options) => JSON.parse(sql(`set role authenticated;select coalesce(json_agg(h),'[]')
    from public.kizunasearch_places('${q}', options=>'${JSON.stringify(options)}') h;`))
  const ids = (q,options) => find(q,options).map(h => h.id)
  const near = {lat:0,lng:0,radius_m:1000,sort:'distance'}
  const music = {mode:'semantic',embedding:[1,0,0]}
  const vectorPage = (component, cursor) => JSON.parse(sql(`set role authenticated;
    select public.kizunasearch_places_page('coffee',
      options=>'{"mode":"semantic","embedding":[1,${component},0]}',
      page=>'${JSON.stringify({ limit: 1, cursor })}');`))
  const initialVectorPage = vectorPage('1e-8')
  assert(initialVectorPage.next_cursor)
  assert.deepEqual(vectorPage('1.0E-8'), initialVectorPage)
  assert.equal(vectorPage('1.0E-8', initialVectorPage.next_cursor).hits[0].id, '5')
  assert.throws(() => vectorPage('0.2', initialVectorPage.next_cursor), /Start a new page sequence/)
  assert.deepEqual(ids('coffee',near),['1','2'])
  assert.ok(Math.abs(find('coffee',near)[0].distance_m-332)<2)
  assert.deepEqual(ids('coffee',{...near,radius_m:0}),[])
  assert.deepEqual(ids('coffee',{lat:1}),[])
  assert.deepEqual(ids('coffee',{viewport:{west:-1,east:1,north:0.004,south:0}}),['1'])
  assert.deepEqual(ids('coffee',{viewport:{west:179,east:-179,north:10,south:-10}}),[])
  assert.deepEqual(ids('coffee',{viewport:{west:-1}}),[])
  assert.deepEqual(ids('coffee shop',{max_gap:0}),['1'])
  assert.deepEqual(ids('coffee shop',{max_gap:2}).sort(),['1','2'])
  assert.deepEqual(ids('coffee',{filters:{kind:'music'}}),['2'])
  assert.deepEqual(ids('coffee',{filters:{bogus:'music'}}),[])
  assert.deepEqual(ids('',music).slice(0,2),['2','5'])
  assert.deepEqual(ids('',{...music,...near,filters:{kind:'music'}}),['2'])
  assert.deepEqual(ids('coffee',{...music,mode:'hybrid',...near}),['1','2'])
  assert.deepEqual(ids('coffee',{...music,mode:'hybrid',filters:{kind:'music'}}),['2','5'])
  assert.deepEqual(ids('coffee',{mode:'semantic'}),[])
  sql(`insert into public.places
    select n, 'Bakery', 'food', st_point(0,(142-n)::float8/20000,4326), null, true
    from generate_series(10,141) n;`)
  assert.equal(ids('bakery', near)[0], '141', 'distance must consider every matching bakery')
  sql(plan(places.config,'delete').sql)
  console.log('Verified PostGIS, ordered gaps, typed filters, pgvector, hybrid ranking and denied rows.')
  sql(`create table public.stories (id int primary key, title text, body text, published boolean);
    alter table public.stories enable row level security;
    create policy visible on public.stories for select to authenticated using (published);
    grant select on public.stories to authenticated;
    insert into public.stories values
      (1,'Essay', 'winter', true), (2,'Winter', 'notes', true),
      (3,'Winter', 'winter', true), (4,'Winter', 'winter', false);`)
  const stories = plan({ table:'stories', key:'id', search:['title','body'], weights:{ title:5 } })
  sql(stories.sql)
  const storiesPage = (settings, options = {}) => JSON.parse(sql(`set role authenticated;
    select public.kizunasearch_stories_page('winter', page=>'${JSON.stringify(settings)}',
      options=>'${JSON.stringify(options)}');`))
  const storyIds = () => sql(`set role authenticated;
    select string_agg(h.id, ',') from public.kizunasearch_stories('winter') h;`)
  assert.equal(storyIds(), '3,2,1')
  assert.deepEqual(storiesPage({}).hits.map(hit => hit.id), ['3','2','1'])
  assert.deepEqual(storiesPage({}, {typo_tolerance:false}).hits.map(hit => hit.id), ['3','2','1'])
  const oldStory = fromCatalog(JSON.parse(sql(catalogSQL))).find(t => t.name === 'stories').installed
  assert.deepEqual(oldStory.weights, { title:5 })
  const boostBody = plan({...oldStory, filters:true, weights:{body:4}}, 'edit', oldStory)
  sql(boostBody.sql)
  assert.equal(storyIds(), '3,1,2')
  assert.deepEqual(storiesPage({}).hits.map(hit=>hit.id), ['3','1','2'])
  console.log('Verified field weights against basic, advanced, strict and paged search.')
  sql(`create table public.tickets (
      id int primary key, team text, title text, category text, published boolean, archived boolean,
      embedding extensions.vector(3)
    );
    alter table public.tickets enable row level security;
    create policy own_team on public.tickets for select to authenticated
      using (team = current_setting('request.jwt.claims',true)::jsonb->>'team');
    grant select on public.tickets to authenticated;
    insert into public.tickets values
      (1,'north','Release notes','Guide',true,false,'[0,1,0]'),
      (2,'north','Release draft','Private',false,false,'[1,0,0]'),
      (3,'north','Release archive','Private',true,true,'[1,0,0]'),
      (4,'north','Release outline','Private',null,false,'[1,0,0]'),
      (5,'south','Release status','News',true,false,'[1,0,0]'),
      (6,'north','Release updates','News',true,false,'[0,0,1]');`)
  const tickets = plan({
    table:'tickets', key:'id', search:['title','category'], return:['title','category'],
    where:{ published:true, archived:false },
  })
  sql(tickets.sql)
  const asTeam = (team, request) => sql(`set role authenticated;
    set request.jwt.claims = '{"team":"${team}"}'; ${request}`)
  const ticketIds = team => asTeam(team,
    `select string_agg(id, ',' order by id) from public.kizunasearch_tickets('release');`)
  assert.equal(ticketIds('north'), '1,6')
  assert.equal(ticketIds('south'), '5')
  assert.throws(() => sql(`create table public.tickets_archive () inherits (public.tickets);
    ${plan(tickets.config, 'edit', tickets.config).sql}`), /Choose a table that no other table inherits from/)
  sql(`insert into public.tickets_archive values (1,'north','Release notes draft','Guide',false,false,'[0,1,0]');`)
  assert.equal(ticketIds('north'), '1,6')
  const inherited = JSON.parse(asTeam('north', `select public.kizunasearch_tickets_page('release', options=>'{}', page=>'{"limit":10}');`))
  assert.deepEqual(inherited.hits.map(hit => hit.fields.title).sort(), ['Release notes', 'Release updates'])
  sql('drop table public.tickets_archive;')
  assert.throws(() => sql(plan({ ...tickets.config, return: ['title', 'category', 'summary'] }, 'edit', tickets.config).sql),
    /Check each returned column/)
  sql(`create function public.kizunasearch_tickets(q text) returns setof text language sql as 'select null::text where false';`)
  assert.throws(() => sql(plan(tickets.config, 'edit', tickets.config).sql),
    /Remove or rename public\.kizunasearch_tickets\(text\) before installing this search/)
  sql('drop function public.kizunasearch_tickets(text);')
  assert.equal(ticketIds('north'), '1,6')
  const ticketPage = (team, options = {}, cursor) => JSON.parse(asTeam(team, `select public.kizunasearch_tickets_page(
    '${options.mode === 'browse' ? '' : 'release'}', options=>'${JSON.stringify(options)}',
    page=>'${JSON.stringify({limit:1,facets:['category'],cursor})}');`))
  const live = ticketPage('north')
  assert.equal(live.total, 2)
  assert.deepEqual(live.facets.category.values.map(f => f.value), ['Guide', 'News'])
  assert.deepEqual(Object.keys(live.hits[0].fields).sort(), ['category', 'title'])
  assert.equal(ticketPage('south').total, 1)
  assert.equal(ticketPage('north', {mode:'browse'}).total, 2)
  assert.equal(ticketPage('north', {filters:{category:'Private'}}).total, 0)
  assert.equal(ticketPage('north', {filters:{published:false}}).total, 0)
  assert.throws(() => ticketPage('south', {}, live.next_cursor), /Start a new page sequence/)
  const ticketsVector = plan({...tickets.config, vector:'embedding'}, 'edit', tickets.config)
  sql(ticketsVector.sql)
  for (const mode of ['hybrid', 'semantic']) {
    const options = {mode, embedding:[1,0,0]}
    assert.equal(ticketPage('north', options).total, 2)
    assert.equal(ticketPage('north', {...options, filters:{category:'Private'}}).total, 0)
    assert.equal(ticketPage('south', options).hits[0].id, '5')
  }
  console.log('Verified tenant policies and owner conditions across hits, facets, counts, cursors and vector candidates.')
  sql(`create table public.registry (
      id int primary key, first_name text, last_name text, company text, office text, summary text, team text
    );
    alter table public.registry enable row level security;
    create policy own_team on public.registry for select to authenticated
      using (team = current_setting('request.jwt.claims',true)::jsonb->>'team');
    grant select on public.registry to authenticated;
    insert into public.registry values
      (1,null,null,'Acme S.R.L.',null,null,'north'), (2,null,null,'Acme S.r.l.',null,null,'north'),
      (3,null,null,'Acme SRL',null,null,'north'), (4,null,null,'Acme srl',null,null,'north'),
      (5,'Ada','Neri','Sartori SpA',null,null,'north'), (6,'Ada','Bianchi',null,'Santa Lucia Vecchia',null,'north'),
      (7,'Livia','Morandini',null,'Santa Lucia Vecchia',null,'north'), (8,'Livia','Fiore',null,null,null,'north'),
      (9,'Elena','Sartori',null,null,null,'north'), (10,'Anna','Rossi',null,null,null,'north'),
      (11,'Anna','Rossini',null,null,null,'north'), (12,'Paolo','Rosso',null,null,null,'north'),
      (13,'Elio','Verdi',null,null,'Zanzibar Holding','north'), (14,'Rita','D''Amico','Anna-Maria Lab s.n.c.',null,null,'north'),
      (15,'Livia','Morandini',null,'Santa Lucia Vecchia',null,'south'), (16,'Sara','Mancini',null,null,null,'north'), (17,'Annalisa','Rossetti',null,null,null,'north');`)
  const registry = plan({ table:'registry', key:'id', search:['first_name','last_name','company','office'],
    return:['first_name','last_name','company','office'], filters:true })
  sql(registry.sql)
  const registryHits = (q, options = {}, field = null) => JSON.parse(asTeam('north', `select coalesce(json_agg(h), '[]')
    from public.kizunasearch_registry('${q.replaceAll("'", "''")}', ${field ? "'" + field + "'" : 'null'}, 'match', '${JSON.stringify(options)}') h;`))
  const registryFound = (q, options, field) => registryHits(q, options, field).map(hit => [hit.id, hit.missing])
  const registryIds = (q, options, field) => registryHits(q, options, field).map(hit => hit.id)
  assert.deepEqual(registryIds('acme srl').sort(), ['1','2','3','4'])
  assert.deepEqual(registryIds('srl', {}, 'company').sort(), ['1','2','3','4'])
  assert.deepEqual(registryIds('acme s.r.l.').sort(), ['1','2','3','4'])
  assert.deepEqual(registryFound('ada neri sart')[0], ['5',[]])
  assert.deepEqual(registryFound('— ada « neri » sart …')[0], ['5',[]])
  assert.deepEqual(registryIds('— ada « neri » sart …', {matching:'all'}), ['5'])
  assert.deepEqual(registryIds('sartori', {}, 'last_name'), ['9'])
  assert.deepEqual(registryIds('sartori').sort(), ['5','9'])
  const quoted = registryHits('"livia" -morandini')[0]
  assert.deepEqual([quoted.id, quoted.positions.first_name, quoted.positions.last_name], ['7', [[0,5]], [[0,9]]])
  assert.ok(registryFound('ada neri sart').slice(1).every(([, missing]) => missing.length > 0))
  assert.deepEqual(registryFound('ada bianchi sart')[0], ['6',[]])
  assert.deepEqual(registryFound('ada bianchi sart', {prefix:false})[0], ['6',['sart']])
  assert.deepEqual(registryFound('ada bianchi sart', {typo_tolerance:false})[0], ['6',['sart']])
  assert.deepEqual(registryIds('sart', {prefix:false}), ['16'])
  assert.deepEqual(registryFound('livia moran sart').slice(0, 2), [['7',[]],['8',['moran','sart']]])
  assert.deepEqual(registryIds('livia moran sart', {matching:'best'}), ['7'])
  assert.deepEqual(registryIds('livia moran sart', {matching:'all'}), ['7'])
  assert.deepEqual(registryIds('livia moran sart', {matching:'all', typo_tolerance:false}), [])
  assert.deepEqual(registryIds('rossi'), ['10','11'])
  assert.deepEqual(registryIds('ross').sort(), ['10','11','12','17'])
  assert.deepEqual(registryIds('zanzibar'), [])
  assert.deepEqual(registryFound('elio verdi zanzibar'), [['13',['zanzibar']]])
  assert.deepEqual(registryIds('damico'), ['14'])
  assert.deepEqual(registryIds('annamaria'), ['14'])
  assert.deepEqual(registryIds('mancino'), ['16'])
  assert.deepEqual(registryIds('ada ada ada ada ada ada ada ada ada ada bianchi', {matching:'all'}), ['6'])
  assert.deepEqual(registryIds('ADA Ada ada ada ada ada ada ada ada ada bianchi', {matching:'all'}), ['6'])
  const capped = registryHits('ada qqq www eee rrr ttt yyy uuu iii ooo neri').find(hit => hit.id === '5')
  assert.deepEqual([capped.positions.first_name, capped.positions.last_name, capped.missing.length], [[[0,3]], [], 9])
  for (const invalid of [{matching:'some'}, {prefix:'no'}, {typo_tolerance:1}, {matching:null}]) {
    assert.deepEqual(registryIds('livia', invalid), [], JSON.stringify(invalid))
  }
  const registryPage = (q, options = {}) => JSON.parse(asTeam('north', `select public.kizunasearch_registry_page('${q}',
    options=>'${JSON.stringify(options)}', page=>'{"limit":2}');`))
  const paged = registryPage('livia moran sart')
  assert.deepEqual(paged.hits.map(hit => [hit.id, hit.missing]), [['7',[]],['8',['moran','sart']]])
  assert.equal(registryPage('livia moran sart', {matching:'all'}).total, 1)
  assert.equal(registryPage('anna ross').total, 2)
  assert.equal(registryPage('anna ross', {matching:'all'}).total, 3)
  assert.equal(registryPage('livia', {matching:'some'}).total, 0)
  for (const threshold of [-1, 0, 1, 5, 100]) {
    for (const call of [
      "select count(*) from public.kizunasearch_registry('ada')",
      "select public.kizunasearch_registry_page('ada', page => '{\"limit\":2}') is not null",
      "select count(*) from public.ks_typos_registry('mancino', null)",
    ]) {
      const observed = asTeam('north', `begin;
        set local pgroonga.match_escalation_threshold = ${threshold};
        ${call};
        select current_setting('pgroonga.match_escalation_threshold');
        commit;`).split('\n').at(-1)
      assert.equal(observed, String(threshold), call)
    }
  }
  const registryChecks = () => Object.fromEntries(JSON.parse(sql(diagnosticSQL(registry.config))).map(item => [item.id, item.ok]))
  assert.ok(Object.values(registryChecks()).every(Boolean))
  const stamp = sql(`select obj_description('public.kizunasearch_registry_page(text,text,text,jsonb,jsonb)'::regprocedure, 'pg_proc')`)
  assert.ok(stamp.startsWith('KizunaSearch:v3 '))
  const legacy = ('KizunaSearch:v2 ' + stamp.slice('KizunaSearch:v3 '.length)).replaceAll("'", "''")
  sql(`drop index public.ss_registry_1;
    create index ss_registry_1 on public.registry using pgroonga (first_name extensions.pgroonga_text_full_text_search_ops_v2);
    drop function public.kizunasearch_registry(text,text,text,jsonb);
    drop function public.ks_typos_registry(text,text);
    create function public.kizunasearch_registry(q text, search_field text default null, comparison text default 'match')
    returns table (id text, fields jsonb, score double precision, positions jsonb) language sql stable
    set search_path = pg_catalog, extensions as $$ select null::text, null::jsonb, null::float8, null::jsonb where false $$;
    comment on function public.kizunasearch_registry(text,text,text) is '${legacy}';
    comment on function public.kizunasearch_registry_page(text,text,text,jsonb,jsonb) is '${legacy}';
    comment on index public.ss_registry_1 is '${legacy}';
    comment on index public.ss_registry_2 is '${legacy}';
    comment on index public.ss_registry_3 is '${legacy}';
    comment on index public.ss_registry_4 is '${legacy}';`)
  const exported = () => fromCatalog(JSON.parse(sql(catalogSQL))).find(t => t.name === 'registry')
  const outdated = exported()
  assert.deepEqual([outdated.outdated, outdated.installed], [true, registry.config])
  const stale = registryChecks()
  for (const id of ['function.kizunasearch_registry', 'function.kizunasearch_registry_page', 'function.ks_typos_registry', 'index.ss_registry_1', 'index.ss_registry_2']) {
    assert.equal(stale[id], false, id)
  }
  const report = await diagnose(outdated, null, { checks: async text => JSON.parse(sql(text)) })
  assert.equal(report.ok, false)
  assert.match(report.checks.find(item => item.id === 'index.ss_registry_2').hint, /Rebuild it with an edit/)
  assert.equal(report.checks.find(item => item.id === 'read_policy.authenticated').status, 'passed')
  const pageExecute = report.checks.find(item => item.id === 'execute.authenticated.kizunasearch_registry_page')
  assert.equal(pageExecute.status, 'failed')
  assert.match(pageExecute.hint, /Rebuild it with an edit/)
  sql(plan(outdated.installed, 'edit', outdated.installed).sql)
  assert.equal(sql("select to_regprocedure('public.kizunasearch_registry(text,text,text)') is null"), 't')
  assert.equal(exported().outdated, undefined)
  assert.ok(Object.values(registryChecks()).every(Boolean))
  assert.deepEqual(registryFound('livia moran sart')[0], ['7',[]])
  assert.deepEqual(JSON.parse(asTeam('south', `select coalesce(json_agg(h.id), '[]') from public.kizunasearch_registry('livia moran sart') h;`)), ['15'])
  const custom = plan({ ...registry.config, tuning: { prefix:'last', matching:'drop' } }, 'edit', registry.config)
  sql(custom.sql)
  assert.deepEqual(exported().installed, custom.config)
  assert.equal(exported().outdated, undefined)
  assert.ok(JSON.parse(sql(diagnosticSQL(custom.config))).every(check => check.ok))
  assert.equal(sql("select to_regprocedure('public.ks_typos_registry(text,text)') is null"), 't')
  assert.deepEqual(registryFound('livia')[0], ['7',[]])
  assert.throws(() => sql(plan(registry.config, 'delete').sql), /ownership marker/)
  sql(plan(registry.config, 'edit', custom.config).sql)
  assert.ok(Object.values(registryChecks()).every(Boolean))
  assert.deepEqual(registryFound('livia moran sart')[0], ['7',[]])
  sql(plan(registry.config, 'delete').sql)
  assert.equal(sql("select count(*) from pg_proc where proname in ('kizunasearch_registry', 'kizunasearch_registry_page', 'ks_typos_registry')"), '0')
  console.log('Verified words across fields, dotted abbreviations, near prefixes, missing words, matching options and upgrades.')
  await verifyRefresh(sql)
} finally {
  docker(['stop', '--timeout', '3', container])
}

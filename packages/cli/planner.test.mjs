import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fieldType, fromCatalog, fromOpenAPI, inspect, parseSearch, plan, projectURL } from './planner.mjs'
import { marker } from './lifecycle.mjs'

const sample = { table: 'products', key: 'id', search: ['name'], return: ['brand'] }
const cli = (...args) => spawnSync(process.execPath, [fileURLToPath(new URL('cli.mjs', import.meta.url)), ...args], { encoding: 'utf8', timeout: 10000 })
const flags = ['plan', '--table', 'products', '--key', 'id', '--search', 'name,price:float4,tags:text[]', '--json']

test('restricts function access without changing table privileges or policies', () => {
  const { sql, config } = plan(sample)
  assert.match(sql, /security invoker/i)
  assert.match(sql, /from public, anon, authenticated;/)
  assert.match(sql, /grant execute on function .* to authenticated;/)
  assert.doesNotMatch(sql, /grant select|create policy|security definer|alter table/i)
  assert.deepEqual(plan(config), plan(sample))
  assert.match(plan({ ...sample, roles: ['authenticated','anon'] }).sql, /to anon, authenticated;/)
})

test('rejects invalid names, unsupported types, excess fields and roles', () => {
  for (const change of [
    { table: 'public.users' }, { key: 'id" from secret' }, { search: ['count(*)'] },
    { types: { name: 'text); grant all' } }, { types: { name: 'numeric[]' } },
    { roles: ['postgres'] }, { roles: [] }, { search: [] },
    { return: Array.from({ length: 16 }, (_, i) => 'n' + i) }
  ]) assert.throws(() => plan({ ...sample, ...change }))
  assert.throws(() => parseSearch(['name:uuid:text']))
  assert.throws(() => parseSearch(['name','name:varchar']))
  assert.throws(() => parseSearch(['other'], [{ name: 'found' }]))
  assert.throws(() => plan({ ...sample, types: ['name'] }))
  assert.equal(fieldType('date'), undefined)
  assert.equal(fieldType('integer[]').type,'int4[]')
  assert.equal(fieldType('character varying(120)[]').type,'varchar[]')
  assert.equal(fieldType('timestamp(3) with time zone').type,'timestamptz')
})

test('handles catalog aliases and SQL Editor exports without inventing RLS status', () => {
  const columns = [{ name: 'id', type: 'uuid' }, { name: 'tags', type: '_text' }]
  const row = { name: 'items', key: 'id', columns }
  assert.deepEqual(fromCatalog([{ tables: [row] }]), [{ ...row, rls: null }])
  assert.deepEqual(fromOpenAPI({ paths: { '/items': { get: {} } }, definitions: {
    items: { properties: { id: { format: 'uuid', description: 'Primary Key <pk/>' }, tags: { format: '_text' } } }
  } }), [{ ...row, rls: null }])
  const parsed = parseSearch(['id','tags'], columns)
  assert.deepEqual(plan({ table: 'items', key: 'id', ...parsed }).config.types, {id: 'uuid', tags: 'text[]'})
  assert.throws(() => fromCatalog([{}]))
  assert.throws(() => fromOpenAPI({}))
})

test('reads either marker, flags an earlier release and removes only owned objects', () => {
  const { config } = plan(sample)
  assert.ok(marker(config).startsWith('KizunaSearch:v3 '))
  const legacy = 'KizunaSearch:v2 ' + JSON.stringify(config)
  const row = { name: 'products', key: 'id', columns: [{ name: 'id', type: 'int4' }, { name: 'name', type: 'text' }, { name: 'brand', type: 'text' }] }
  const [outdated] = fromCatalog([{ tables: [{ ...row, installed: legacy }] }])
  assert.deepEqual([outdated.installed, outdated.outdated], [config, true])
  assert.equal(fromCatalog([{ tables: [outdated] }])[0].outdated, true)
  assert.equal(fromCatalog([{ tables: [{ ...row, installed: marker(config) }] }])[0].outdated, undefined)
  const removal = plan(config, 'delete').sql
  assert.ok(removal.includes(marker(config)) && removal.includes(legacy))
  const numeric = plan({ ...sample, search: ['price'], types: { price: 'float4' } }).config
  assert.doesNotMatch(plan(numeric, 'delete').sql, /ks_typos_/)
})

test('repeats fixed conditions on the returned rows and refuses inherited tables', () => {
  const scoped = plan({ ...sample, where: { published: true } }).sql
  assert.match(scoped, /from top r join public\."products" p on p\."id" = r\.pk cross join input i\n  where p\."published" is true\n/)
  assert.match(scoped, /from ranks r join public\."products" p on p\."id" = r\.pk cross join input i\n  where p\."published" is true\n/)
  assert.doesNotMatch(plan(sample).sql, /cross join input i\n  where /)
  assert.match(scoped, /if exists \(select from pg_inherits where inhparent = 'public\."products"'::regclass\)\n  then raise exception 'Choose a table that no other table inherits from'; end if;/)
})

test('checks returned columns and other functions with the search name before creating it', () => {
  const { sql } = plan(sample)
  assert.match(sql, /attname in \('brand'\)\) <> 1\n  then raise exception 'Check each returned column'; end if;/)
  assert.doesNotMatch(plan({ ...sample, return: ['name'] }).sql, /Check each returned column/)
  assert.match(sql, /p\.proname in \('kizunasearch_products', 'kizunasearch_products_page'\) limit 1;\n  if existing is not null then raise exception 'Remove or rename % before installing this search', existing; end if;/)
  const edit = plan({ ...sample, search: ['name', 'brand'] }, 'edit', sample).sql
  assert.ok(edit.indexOf('do $names$') > edit.indexOf('$ownership$;'))
  assert.ok(edit.indexOf('do $names$') < edit.indexOf('create index'))
})

test('drops typographic punctuation like ASCII punctuation', () => {
  const { sql } = plan(sample)
  const marks = '\u00bb\u00bf\u2010-\u2027\u2030-\u205e'
  assert.ok(sql.includes(`x.word !~ '^[!-/:-@[-\`{-~\u00a1\u00a7\u00ab\u00b6\u00b7${marks}`))
  assert.ok(sql.includes(`'[0-9]+|[^0-9!-/:-@[-\`{-~\u00a1\u00a7\u00ab\u00b6\u00b7${marks}`))
  assert.ok(sql.includes("t.word ~ '^([[:alpha:]]+|[0-9]+)$'"))
})

test('restricts discovery to Supabase hosts and publishable keys', async t => {
  const root = 'https://' + 'a'.repeat(20) + '.supabase.co'
  for (const bad of [root + '.example.org', root + '/api', root.replace('https:', 'http:'), 'https://example.org']) {
    assert.throws(() => projectURL(bad))
  }
  const fetch = t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(url, root + '/rest/v1/')
    assert.equal(init.redirect, 'error')
    assert.equal(init.credentials, 'omit')
    assert.equal(init.headers.apikey, 'sb_publishable_test')
    return { ok: false, status: 403 }
  })
  await assert.rejects(inspect(root, 'wrong'), /publishable/)
  assert.equal(fetch.mock.callCount(), 0)
  await assert.rejects(inspect(root, 'sb_publishable_test'), /403/)
  assert.equal(fetch.mock.callCount(), 1)
})

test('prints parseable JSON, exports a private file and refuses to overwrite it', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ss-cli-test-'))
  const file = join(dir,'search.sql')
  const result = cli(...flags,'--out',file)
  assert.equal(result.status, 0, result.stderr)
  const parsed = JSON.parse(result.stdout)
  assert.deepEqual(parsed.config.types, { name: 'text', price: 'float4', tags: 'text[]' })
  assert.equal(parsed.sql,readFileSync(file,'utf8'))
  assert.equal(statSync(file).mode & 0o077,0)
  assert.match(parsed.sql,/\("price"::float8\) extensions.pgroonga_float8_ops/)
  const config = join(dir,'kizunasearch.json')
  writeFileSync(config, JSON.stringify(parsed.config))
  assert.equal(cli('plan','--agent=no','--config',config).stdout,parsed.sql)
  const again = cli(...flags,'--out',file)
  assert.equal(again.status, 1)
  assert.match(JSON.parse(again.stderr).error, /exists/)
  assert.equal(readFileSync(file,'utf8'),parsed.sql)
})

test('invalid command input has no SQL output and exits unsuccessfully', () => {
  for (const args of [['init'],['plan'],['apply'],[...flags, '--roles','postgres'],['schema','--invalid']]) {
    const result = cli(...args,'--json')
    assert.equal(result.status,1)
    assert.equal(result.stdout,'')
    assert.ok(JSON.parse(result.stderr).error)
  }
})

test('weights belong to searched fields and round trip in migration order', () => {
  const request = { ...sample, search: ['name', 'brand'], weights: { brand: 2, name: 5 } }
  const first = plan(request)
  assert.deepEqual(Object.entries(first.config.weights), [['name', 5], ['brand', 2]])
  assert.equal(plan({ ...request, weights: { name: 5, brand: 2 } }).sql, first.sql)
  const edit = plan({ ...request, weights: { brand: 1 } }, 'edit', first.config)
  assert.equal(edit.config.weights, undefined)
  assert.equal(edit.diff.changed, true)
  for (const weights of [{ id: 2 }, { name: 0 }, { name: 101 }, { name: 1.5 }, { name: '5' }, []]) {
    assert.throws(() => plan({ ...request, weights }))
  }
  const preview = cli(...flags, '--weights', 'price:3,name:8')
  assert.equal(preview.status, 0)
  assert.deepEqual(JSON.parse(preview.stdout).config.weights, { name: 8, price: 3 })
  for (const weights of ['name:0', 'name:4,name:5', 'name', 'price:5x', 'unknown:4']) {
    assert.notEqual(cli(...flags, '--weights', weights).status, 0)
  }
})

test('fixed row conditions can only narrow the search and require boolean fields', () => {
  const request = { ...sample, where: { published: true, archived: false } }
  const first = plan(request)
  assert.deepEqual(first.config.where, request.where)
  assert.equal(plan({ ...request, where: { archived:false, published:true } }).sql, first.sql)
  for (const where of [null, [], {published:'true'}, {published:2}, {published:null},
    { 'unknown field': true }, { name:true }, { id:false }, { published:{ eq:true } }]) {
    assert.throws(() => plan({ ...request, where }))
  }
  assert.equal(plan({ ...sample, where:{} }).sql, plan(sample).sql)
  const result = cli(...flags, '--where', 'published:true,archived:false')
  assert.equal(result.status, 0)
  assert.deepEqual(JSON.parse(result.stdout).config.where, request.where)
  for (const condition of ['published:yes', 'published:true,published:false', 'price:true', 'published']) {
    assert.notEqual(cli(...flags, '--where', condition).status, 0)
  }
})


test('uses PostgreSQL decimals without losing precision in search, lifecycle checks or CLI input', () => {
  for (const raw of ['numeric', 'DECIMAL', 'Numeric(22,2)', 'decimal(12)', 'numeric (4, -2)']) {
    assert.equal(fieldType(raw)?.type, 'numeric', raw)
  }
  for (const raw of ['numeric(0)', 'decimal(1,1001)', 'numeric(5,)', 'numeric(12,2);', 'num(4)eric', 'numeric[]']) {
    assert.equal(fieldType(raw), undefined, raw)
  }
  const input = { ...sample, search: ['name', 'total'], return: ['total'], types: { total: 'decimal(22,2)' } }
  const result = plan(input)
  assert.deepEqual(result, plan(result.config))
  assert.match(result.sql, /using btree \("total"\)/)
  assert.match(result.sql, /'total', p\."total"::text/)
  assert.match(result.sql, /p\."total" >= .*::numeric/)
  assert.doesNotMatch(result.sql, /pgroonga_numeric|"total"::float/)
  assert.match(plan(input, 'delete').sql, /c\.relname = 'ss_products_2' and a\.amname = 'btree'/)
  const response = cli('plan', '--table', 'products', '--key', 'id', '--search', 'name,total:decimal(22,2)', '--json')
  assert.equal(response.status, 0, response.stderr)
  assert.equal(JSON.parse(response.stdout).config.types.total, 'numeric')
})

test('matches words across fields with per-call options, near spellings and loose symbols', () => {
  const { sql } = plan({ ...sample, search: ['name', 'tags', 'price'], types: { tags: 'text[]', price: 'float4' } })
  assert.match(sql, /create function public\."kizunasearch_products"\(q text, search_field text default null, comparison text default 'match', options jsonb default '\{\}'::jsonb\)/)
  assert.match(sql, /returns table \(id text, fields jsonb, score double precision, positions jsonb, missing text\[\]\)/)
  assert.equal(sql.match(/ with \(tokenizer = 'TokenNgram\("loose_symbol", true\)'\);/g).length, 2)
  assert.match(sql, /create function public\."ks_typos_products"\(q text, search_field text\)/)
  assert.match(sql, /set_config\('pgroonga\.match_escalation_threshold', '-1', true\)/)
  assert.match(sql, /coalesce\(\$4->'matching', '"fill"'\) in \('"fill"', '"best"', '"all"'\)/)
  assert.match(plan({ ...sample, filters: true }).sql, /positions jsonb, distance_m double precision, missing text\[\]\)/)
  const removal = plan(plan(sample).config, 'delete').sql
  for (const signature of ['"kizunasearch_products"(text,text,text)', '"kizunasearch_products"(text,text,text,jsonb)', '"ks_typos_products"(text,text)']) {
    assert.ok(removal.includes('drop function if exists public.' + signature + ';'), signature)
  }
  assert.doesNotMatch(plan({ ...sample, search: ['price'], types: { price: 'float4' } }).sql, /ks_typos_|loose_symbol/)
  assert.doesNotMatch(sql, / as wt\b/)
  assert.match(sql, /fterms as \(/)
  assert.match(sql, /char_length\(t\.word\) between 4 and 16/)
  assert.match(sql, /distinct on \(lower\(x\.word\)\)/)
  const inherited = plan({ table: 'items', key: 'id', search: ['constructor', 'title'], weights: { title: 5 } }).sql
  assert.doesNotMatch(inherited, /native code/)
  assert.match(plan({ ...sample, return: ['name', 'brand'], fragments: true }).sql, /coalesce\(case when \(select bare from gate\) and i\.prefix then public\."ks_fragments_products"/)
})

test('accepts exactly 16 columns when search and return lists overlap', () => {
  const names = Array.from({ length: 17 }, (_, index) => 'f' + (index + 1))
  for (let count = 1; count <= 16; count++) {
    const search = names.slice(0, count)
    const returned = [names[0], ...names.slice(count, 16)]
    assert.equal(new Set([...search, ...returned]).size, 16)
    const { config } = plan({ ...sample, search, return: returned })
    assert.deepEqual(config.search, search)
    assert.deepEqual(config.return, returned)

    const extra = count === 1 ? names.slice(1) : [...returned, names[16]]
    assert.ok(extra.length <= 16)
    assert.equal(new Set([...search, ...extra]).size, 17)
    assert.throws(() => plan({ ...sample, search, return: extra }), /Select up to 16 columns\./)
  }
})

test('keeps config and SQL stable across weight, condition and role order', () => {
  const fields = ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot']
  const weights = [1, 2, 100]
  const conditions = [['is_open', true], ['is_shut', false]]
  const roles = ['anon', 'authenticated']
  for (let width = 2; width <= fields.length; width++) {
    const search = fields.slice(0, width)
    const entries = search.map((name, index) => [name, weights[index % weights.length]])
    const weightOrders = [entries, entries.slice().reverse()]
    if (width > 2) weightOrders.push([...entries.slice(1), entries[0]])
    const input = { ...sample, search, return: search, types: { bravo: 'decimal(22,2)' } }
    const baseline = plan({ ...input, weights: Object.fromEntries(entries), where: Object.fromEntries(conditions), roles })
    assert.equal(baseline.config.types.bravo, 'numeric')
    assert.deepEqual(Object.entries(baseline.config.weights), entries.filter(([, weight]) => weight !== 1))
    assert.deepEqual(baseline.config.roles, roles)
    for (const weightOrder of weightOrders) {
      for (const conditionOrder of [conditions, conditions.slice().reverse()]) {
        for (const roleOrder of [roles, roles.slice().reverse()]) {
          const result = plan({ ...input, weights: Object.fromEntries(weightOrder),
            where: Object.fromEntries(conditionOrder), roles: roleOrder })
          assert.deepEqual(result, baseline)
          assert.deepEqual(plan(result.config), baseline)
        }
      }
    }
  }
})

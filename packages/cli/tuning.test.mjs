import assert from 'node:assert/strict'
import test from 'node:test'
import { compile } from './core.mjs'
import { fromCatalog, plan } from './planner.mjs'
import { marker } from './lifecycle.mjs'
import { diagnosticSQL } from './checks.mjs'
import { prepare } from './commands.mjs'
import { tuningDefaults } from './tuning.mjs'

const base = { table:'directory', key:'id', search:['name','tags','price'], types:{ tags:'text[]', price:'int4' }, return:['name'] }
const tuning = { prefix:'last', max_typos:1, fields:{ name:{prefix:false,max_typos:0}, tags:{prefix:true} } }
const reverse = input => Object.fromEntries(Object.entries(input).reverse())

test('upgrade v5 cutoff keys without changing column names or accepting a different owner', () => {
  const prior = { min_len_1typo:5, min_len_2typo:8, fields:{min_len_1typo:{prefix:false}} }
  const current = { min_len_one_typo:5, min_len_two_typos:8, fields:prior.fields }
  const spec = { ...base, search:['name','min_len_1typo'] }
  const draft = plan({...spec,tuning:prior})
  assert.deepEqual(draft.config.tuning,current)
  assert.equal(draft.sql,plan({...spec,tuning:current}).sql)
  const installed = 'KizunaSearch:v5 ' + JSON.stringify({...draft.config,tuning:prior})
  const [table] = fromCatalog([{name:base.table, key:'id', columns:[], installed}])
  assert.equal(table.outdated,true)
  assert.deepEqual(table.installed.tuning,current)
  const upgrade = plan({...spec,tuning:{...current,full_tolerance:true}},'edit',table.installed)
  assert.ok(upgrade.sql.includes(installed))
  assert.ok(!upgrade.sql.includes(installed.replace('typo":5','typo":4')))
  assert.ok(plan(table.installed,'delete').sql.includes(installed))
  for (const duplicate of [{min_len_one_typo:5},{min_len_two_typos:9}]) {
    assert.throws(() => plan({...spec,tuning:{...prior,...duplicate}}),/only once/)
  }
})

test('opt-in settings have a canonical digest and retain the exact previous owner on edit', () => {
  const old = plan(base)
  const draft = plan({ ...base, tuning })
  assert.match(marker(old.config), /^KizunaSearch:v3 /)
  assert.match(marker(draft.config), /^KizunaSearch:v6 /)
  assert.doesNotMatch(old.sql, /ks_rules|fuzzystrmatch/)
  assert.doesNotMatch(draft.sql, /ks_typos_|security definer/i)
  assert.match(draft.sql, /extensions\.levenshtein_less_equal/)
  assert.match(diagnosticSQL(draft.config), /extension\.fuzzystrmatch/)
  assert.doesNotMatch(diagnosticSQL(draft.config), /ks_typos_/)
  const [catalog] = fromCatalog([{ name:base.table, key:'id', columns:[], installed:marker(draft.config) }])
  assert.deepEqual(catalog.installed, draft.config)
  assert.equal(catalog.outdated, undefined)
  assert.equal(plan({ ...base, tuning:reverse({ ...tuning, fields:{tags:{prefix:true},name:reverse(tuning.fields.name)} }) }).sql,draft.sql)
  const upgrade = plan(draft.config,'edit',old.config)
  assert.equal(upgrade.diff.changed,true)
  assert.match(upgrade.sql, /drop function if exists public\."ks_typos_directory"/)
  assert.ok(upgrade.sql.includes(marker(old.config)))
  assert.ok(compile(draft.config,old.config).changed)
  assert.equal(compile(draft.config,catalog.installed).changed,false)
  assert.equal(plan(draft.config,'edit',catalog.installed).diff.changed,false)
  const removal = plan(draft.config,'delete')
  assert.ok(removal.sql.includes(marker(draft.config)))
  assert.doesNotMatch(removal.sql, /KizunaSearch:v[234]|ks_typos_|drop extension/)
  assert.match(plan({ ...base, tuning:{},fragments:true }).sql, /KizunaSearch:v6 /)
})

test('settings reject untrusted identifiers, unsupported types, nulls and out-of-range values', () => {
  for (const invalid of [null,false,[], 'x', { 'bad key':1 }, {fields:{other:{}}}, {fields:{price:{}}},
    {full_tolerance:'false'}, {full_tolerance:null}, {fields:{name:{full_tolerance:0}}},
    {fields:{name:{extra:false}}}, {fields:{name:null}}, {fields:{name:{prefix:'true'}}},
    {fields:{name:{max_typos:3}}}, {min_len_one_typo:8}, {min_len_one_typo:0}, {min_len_two_typos:81},
    {max_typos:1.5}, {max_candidates:101}, {drop_tokens_mode:"' or true --"}, {operators:null},
    {typo_tokens_threshold:'1'}, {drop_tokens_threshold:-1}, {tie_break:'up'}, {prefix:0}, {matching:'any'}]) {
    assert.throws(() => plan({...base,tuning:invalid}),/tuning|typo/, JSON.stringify(invalid))
  }
  assert.throws(() => plan({...base,search:['price'],tuning:{}}),/requires/)
  assert.throws(() => plan({...base,search:Array.from({length:17},(_,i)=>'f'+i),tuning:{}}),/16 columns/)
  for (const settings of [{...tuningDefaults},{max_candidates:100,drop_tokens_threshold:0,typo_tokens_threshold:100},
    {min_len_one_typo:1,min_len_two_typos:80},{prefix:false,fields:{tags:{max_typos:0}}}]) {
    assert.deepEqual(plan({...base,tuning:settings}).config.tuning,settings)
  }
})

test('edit preserves, replaces or removes tuning and rejects stale per-field overrides', () => {
  const installed = plan({...base,tuning}).config
  const table = { name:'directory', key:'id', rls:true, columns:['id',...base.search].map(name=>({name,type:base.types[name]??'text'})),installed }
  assert.deepEqual(prepare('edit',{},table).config.tuning, tuning)
  assert.deepEqual(prepare('edit',{tuning:'{"operators":false}'},table).config.tuning,{operators:false})
  assert.equal(prepare('edit',{tuning:'off'},table).config.tuning,undefined)
  assert.throws(()=>prepare('edit',{search:'name'},table))
  for(const value of ['null','[]','{','true','{"max_typos":4}']) assert.throws(()=>prepare('edit',{tuning:value},table))
})

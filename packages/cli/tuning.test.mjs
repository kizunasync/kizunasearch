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

test('opt-in settings have a canonical digest and retain the exact previous owner on edit', () => {
  const old = plan(base)
  const draft = plan({ ...base, tuning })
  assert.match(marker(old.config), /^KizunaSearch:v3 /)
  assert.match(marker(draft.config), /^KizunaSearch:v5 /)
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
  assert.match(plan({ ...base, tuning:{},fragments:true }).sql, /KizunaSearch:v5 /)
})

test('settings reject untrusted identifiers, unsupported types, nulls and out-of-range values', () => {
  for (const invalid of [null,false,[], 'x', { 'bad key':1 }, {fields:{other:{}}}, {fields:{price:{}}},
    {fields:{name:{extra:false}}}, {fields:{name:null}}, {fields:{name:{prefix:'true'}}},
    {fields:{name:{max_typos:3}}}, {min_len_1typo:8}, {min_len_1typo:0}, {min_len_2typo:81},
    {max_typos:1.5}, {max_candidates:101}, {drop_tokens_mode:"' or true --"}, {operators:null},
    {typo_tokens_threshold:'1'}, {drop_tokens_threshold:-1}, {tie_break:'up'}, {prefix:0}, {matching:'any'}]) {
    assert.throws(() => plan({...base,tuning:invalid}),/tuning|typo/, JSON.stringify(invalid))
  }
  assert.throws(() => plan({...base,search:['price'],tuning:{}}),/requires/)
  assert.throws(() => plan({...base,search:Array.from({length:17},(_,i)=>'f'+i),tuning:{}}),/16 columns/)
  for (const settings of [{...tuningDefaults},{max_candidates:100,drop_tokens_threshold:0,typo_tokens_threshold:100},
    {min_len_1typo:1,min_len_2typo:80},{prefix:false,fields:{tags:{max_typos:0}}}]) {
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

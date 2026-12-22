import assert from 'node:assert/strict'
import test from 'node:test'
import { spawnSync } from 'node:child_process'
import { compile } from '../../packages/cli/core.mjs'

const base = {table:'products',key:'id',search:['name','price'],return:['name','brand'],types:{name:'text',price:'int4'},roles:['authenticated']}

test('the WebAssembly bridge counts UTF-8 bytes and isolates previews after overflow', () => {
  const expected = compile(base)
  const config = { ...base, key: '🎵'.repeat(16000) }
  config.key += 'a'.repeat(64 * 1024 - Buffer.byteLength(JSON.stringify({ config })))
  const input = JSON.stringify({ config })
  assert.equal(Buffer.byteLength(input), 64 * 1024)
  const native = spawnSync('target/debug/kizunasearch-core', [], { input, encoding: 'utf8', timeout: 5000 })
  assert.equal(native.status, 0)
  const { error } = JSON.parse(native.stdout)
  assert(error)
  assert.throws(() => compile(config), { message: error })
  for (const suffix of ['a', '🎵']) {
    assert.throws(() => compile({ ...config, key: config.key + suffix }), /exceeds the planner limit/)
    assert.deepEqual(compile(base), expected)
  }
})

for (const [name,config] of [
  ['projected text and numbers',base],
  ['fixed boolean conditions',{...base,where:{published:true,archived:false}}],
  ['invalid price condition',{...base,where:{price:true}}],
  ['weighted text',{...base,weights:{name:5},fragments:true}],
  ['custom matching',{...base,tuning:{matching:'drop',prefix:'last',min_len_two_typos:7,fields:{name:{max_typos:1}}}}],
  ['per-field full tolerance',{...base,tuning:{full_tolerance:false,fields:{name:{full_tolerance:true}}}}],
  ['old cutoff names',{...base,tuning:{min_len_1typo:5,min_len_2typo:7}}],
  ['duplicate cutoff names',{...base,tuning:{min_len_one_typo:5,min_len_1typo:5}}],
  ['a non-text override',{...base,tuning:{fields:{price:{prefix:false}}}}],
  ['an invalid typo cutoff',{...base,tuning:{min_len_two_typos:2}}],
  ['an empty array in place of settings',{...base,tuning:[]}],
  ['geography and embeddings',{...base,geo:'point',vector:'embedding',proximity:true}],
  ['invalid weights',{...base,weights:{name:-1}}],
  ['hidden text',{...base,return:['brand']}],
  ['invalid roles',{...base,roles:['owner']}],
  ['missing types',{...base,types:{}}],
  ['too many fields',{...base,return:Array.from({length:17},(_,i)=>'item'+i)}]
]) {
  test('native and WebAssembly agree on ' + name,()=>{
    const result = spawnSync('target/debug/kizunasearch-core',[],{input:JSON.stringify({config,previous:base}),encoding:'utf8',timeout:5000})
    assert.equal(result.status,0,result.error?.message ?? result.stderr)
    const native = JSON.parse(result.stdout)
    if (!native.ok) assert.throws(()=>compile(config,base),{message:native.error})
    else assert.deepEqual(compile(config,base),native)
  })
}

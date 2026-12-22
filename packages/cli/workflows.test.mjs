import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { plan, fromCatalog } from './planner.mjs'
import { prepare } from './commands.mjs'
import { management } from './management.mjs'
import { handle, docs } from './agent.mjs'
import { run } from './intelligence.mjs'
import { bridge } from './bridge.mjs'
import { marker } from './lifecycle.mjs'
import { service } from './service.mjs'

const product = {table:'products',key:'id',search:['name'],return:['brand']}
const table = {name:'products',key:'id',rls:true,columns:[{name:'id',type:'int4'},{name:'name',type:'text'},{name:'brand',type:'text'}]}
const cli = (...args) => spawnSync(process.execPath,[fileURLToPath(new URL('./cli.mjs',import.meta.url)),...args],{timeout:12000,encoding:'utf8'})
const tmp = mkdtempSync(join(tmpdir(),'ks-test-'))
test('column checks cover aliases, explicit types, configs and extension fields', () => {
  const columns = [...table.columns, { name: 'price', type: 'numeric(15,2)' },
    { name: 'point', type: 'extensions.geography(Point,4326)' }, { name: 'embedding', type: 'vector(2000)' }]
  const source = { ...table, columns }
  const valid = { ...product, search: ['price'], types: { price: 'decimal' }, geo: 'point', vector: 'embedding' }
  const draft = prepare('setup', {}, source, valid)
  assert.equal(draft.config.types.price, 'numeric')
  assert.throws(() => prepare('setup', {}, source, { ...valid, types: { price: 'int4' } }), /type for price/)
  assert.throws(() => prepare('setup', { search: 'name:int4' }, source), /type for name/)
  assert.throws(() => prepare('setup', { search: 'name', return: 'missing' }, source), /no column named missing/)
  assert.throws(() => prepare('setup', { search: 'name', where: 'brand:true' }, source), /boolean column/)
  for (const [name, type] of [['point', 'geography(Polygon,4326)'], ['point', 'geometry'], ['embedding', 'vector(2001)'], ['embedding', 'varchar']]) {
    const changed = columns.map(c => c.name === name ? { name, type } : c)
    assert.throws(() => prepare('edit', {}, { ...table, columns: changed, installed: draft.config }), /Choose a (vector|geography)/)
  }
  assert.throws(() => fromCatalog([source, source]), /repeats/)
  assert.throws(() => fromCatalog([{ ...source, columns: [...columns, columns[0]] }]), /repeats/)
})

test('the CLI reports return changes even when every field stays searchable', () => {
  const file = join(tmp, 'return-changes.json')
  const installed = { ...product, search: ['name', 'brand'] }
  writeFileSync(file, JSON.stringify([{ ...table, installed }]))
  const run = (...args) => cli('edit', '--table', 'products', '--catalog', file, '--json', ...args)
  const result = run('--return', 'name')
  assert.equal(result.status, 0, result.stderr)
  assert.deepEqual(JSON.parse(result.stdout).diff, {
    added: [], removed: [], indexed: [], unindexed: [], returnAdded: ['name'], returnRemoved: ['brand'], changed: true,
  })
  const conflict = run('--search', 'name:int4')
  assert.equal(conflict.status, 1)
  assert.equal(conflict.stdout, '')
  assert.match(conflict.stderr, /type for name/)
})
test('setup, info, edit and removal work without prompts and respect ownership',()=>{
  const file = join(tmp,'tables.json')
  writeFileSync(file,JSON.stringify([table]))
  const command = (op,...rest)=>cli(op,'--table','products','--catalog',file,'--agent=yes',...rest)
  const {config,sql,sha256} = JSON.parse(command('setup','--search','name','--return','brand').stdout)
  assert.match(sha256,/^[0-9a-f]{64}$/)
  assert.equal(command('setup','--search','name','--return','brand','--sha256',sha256).status,0)
  assert.equal(command('setup','--search','name','--return','name','--sha256',sha256).status,1)
  assert.deepEqual(config.return,['brand'])
  assert.doesNotMatch(sql,/pgroonga_match_positions_character/)
  assert.equal(command('delete').status,1)
  writeFileSync(file,JSON.stringify([{...table,installed:marker(config)}]))
  assert.deepEqual(JSON.parse(command('info').stdout).installed,config)
  writeFileSync(file,JSON.stringify([{...table,installed:'KizunaSearch:v2 '+JSON.stringify(config)}]))
  const legacy = JSON.parse(command('info').stdout)
  assert.deepEqual([legacy.installed,legacy.outdated],[config,true])
  assert.equal(JSON.parse(cli('inspect','--catalog',file,'--json').stdout).tables[0].outdated,true)
  assert.match(cli('inspect','--catalog',file,'--output-format=text').stdout,/^public\.products \(search needs a rebuild\)  id \(int4\)/m)
  writeFileSync(file,JSON.stringify([{...table,installed:marker(config)}]))
  const inspected = JSON.parse(cli('inspect','--catalog',file,'--json').stdout)
  assert.match(cli('inspect','--catalog',file,'--output-format=text').stdout,/^public\.products  id \(int4\)/m)
  assert.deepEqual(fromCatalog(inspected)[0].installed,config)
  assert.throws(()=>fromCatalog([{...table,installed:{...config,table:'different'}}]))
  assert.equal(command('setup','--search','name').status,1)
  const edit = JSON.parse(command('edit','--search','name,brand').stdout)
  assert.deepEqual(edit.diff.indexed,['brand'])
  assert.deepEqual(edit.diff.added,[])
  assert.equal(edit.diff.changed,true)
  assert.match(edit.sql,/drop function/)
  const remove = JSON.parse(command('delete').stdout)
  assert.match(remove.sql,/obj_description/)
  assert.doesNotMatch(remove.sql,/drop table|drop extension|cascade|create function/i)
  assert.equal(command('delete','--apply').status,1)
  assert.equal(command('edit','--search','bad').status,1)
  assert.equal(command('plan','--apply').status,1)
  assert.throws(()=>plan({...product,vector:'invalid;"'}))
  assert.throws(()=>plan({...product,geo:"x'"}))
})
test('management uses a read-only inspection, fails closed on drift and verifies changes',async t=>{
  const ref = 'a'.repeat(20)
  const result = plan(product)
  let installed = null
  const calls = []
  t.mock.method(globalThis,'fetch',async (url,init)=>{
    assert.equal(init.redirect,'error')
    assert.equal(init.headers.Authorization,'Bearer test-token')
    assert.ok(url.startsWith('https://api.supabase.com/v1/projects/'+ref+'/database/query'))
    const body = JSON.parse(init.body)
    calls.push(body)
    if (url.endsWith('/read-only')) return Response.json([{tables:[{...table,installed}]}])
    assert.equal(body.query,result.sql)
    assert.equal(body.read_only,false)
    installed = marker(result.config)
    return Response.json([])
  })
  const api = management('test-token')
  const [before] = fromCatalog([table])
  await assert.rejects(api.apply(ref,before,result,'different'))
  await assert.rejects(api.apply(ref,{...before,rls:false},result,ref))
  await assert.rejects(api.apply(ref,before,{...result,sql:'select 1'},ref))
  await api.apply(ref,before,result,ref)
  assert.equal(calls.filter(c=>c.read_only===false).length,1)
  assert.equal(calls.at(-1).read_only,undefined)
})
test('MCP counts UTF-8 bytes, accepts CRLF and recovers after an invalid request', () => {
  const ping = id => JSON.stringify({ jsonrpc: '2.0', id, method: 'ping' })
  const sized = ping('🎵')
  const exact = sized.padEnd(1024 * 1024 - Buffer.byteLength(sized) + sized.length)
  const input = Buffer.concat([
    Buffer.from(exact + '\r\n' + exact + ' \n' + ping(2) + '\n'),
    Buffer.from('{"jsonrpc":"2.0","method":"ping","id":"'),
    Buffer.from([0xff]),
    Buffer.from('"}\n' + 'x'.repeat(2 * 1024 * 1024) + '\n' + ping(3)),
  ])
  const result = spawnSync(process.execPath, [fileURLToPath(new URL('./cli.mjs', import.meta.url)), 'mcp'], {
    input, encoding: 'utf8', timeout: 12000,
  })
  assert.equal(result.status, 0, result.stderr)
  const replies = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line))
  assert.deepEqual(replies.map(r => r.error?.code ?? r.id), ['🎵', -32700, 2, -32700, -32700, 3])
})

test('MCP exposes only bounded read operations and indexes local Markdown',async()=>{
  const call = (method,params,id=1) => handle({jsonrpc:'2.0',id,method,params},'test',{})
  assert.equal((await call('initialize',{})).result.serverInfo.name,'kizunasearch')
  assert.match((await call('initialize',{})).result.instructions,/first list every query it sends from the source code/)
  const list = (await call('tools/list')).result.tools
  assert.ok(list.every(t=>t.annotations.readOnlyHint))
  assert.match(list.find(t=>t.name==='plan').inputSchema.properties.search.description,/every field and filter column/)
  assert.match((await call('initialize',{})).result.instructions,/carry every installed field forward/)
  assert.match((await call('initialize',{})).result.instructions,/across all collections/)
  assert.match((await call('initialize',{})).result.instructions,/never a helper field that joins several columns/)
  assert.match((await call('initialize',{})).result.instructions,/Do not star or follow on their behalf/)
  const instructions = (await call('initialize',{})).result.instructions
  for (const url of [
    /https:\/\/github\.com\/kizunasync\/kizunasearch(?!-swift)/g,
    /https:\/\/github\.com\/kizunasync\/kizunasearch-swift/g,
    /https:\/\/github\.com\/kizunasync\/kizunasync(?!-swift)/g,
    /https:\/\/github\.com\/kizunasync\/kizunasync-swift/g,
    /https:\/\/x\.com\/kizunasyncteam/g,
    /https:\/\/x\.com\/smartsquadsrl/g,
    /https:\/\/x\.com\/massimodeluisa/g,
  ]) assert.equal([...instructions.matchAll(url)].length, 1, String(url))
  assert.match(list.find(t=>t.name==='search').description,/did not match in missing/)
  assert.match(list.find(t=>t.name==='plan_edit').description,/replace the installed ones/)
  assert.match(list.find(t=>t.name==='plan').inputSchema.properties.return.description,/sorting, grouping or facets/)
  const plan = await call('tools/call',{name:'plan',arguments:{table:'products',key:'id',search:'name'}})
  assert.equal(JSON.parse(plan.result.content[0].text).rpc,'kizunasearch_products')
  for (const item of [{name:'apply'},{name:'inspect',arguments:{catalog:'private'}},{name:'plan',arguments:{apply:true}}]) {
    assert.equal((await call('tools/call',item)).error.code,-32602)
  }
  const summary = await call('tools/call', { name: 'plan', arguments: {
    table: 'products', key: 'id', search: 'name', summary: true,
  } })
  const concise = JSON.parse(summary.result.content[0].text)
  assert.equal(concise.summary, true)
  assert.equal(concise.sql, undefined)
  assert.equal(concise.sha256, JSON.parse(plan.result.content[0].text).sha256)
  assert.equal(concise.checkedCatalog, false)
  const guide = await call('tools/call', { name: 'docs_read', arguments: { slug: 'guide' } })
  const page = await call('resources/read',{uri:'kizunasearch://docs/guide'})
  assert.equal(JSON.parse(guide.result.content[0].text).markdown, page.result.contents[0].text)
  const missing = await call('tools/call', { name: 'docs_read', arguments: { slug: 'missing' } })
  assert.equal(missing.result.isError, true)
  const manual = page.result.contents[0].text
  assert.match(manual, /^# Add search to a Supabase table/)
  assert.match(manual, /choose \*\*SQL Editor\*\* and click \*\*Copy SQL\*\*/)
  assert.match(manual, /Paste the tables JSON/)
  assert.match(manual, /Review SQL/)
  assert.match(manual, /from 'kizunasearch'/)
  assert.match(manual, /\.rpc\('kizunasearch_products'/)
  assert.doesNotMatch(manual, /<PlatformExamples/)
  assert.ok((await docs('search','row security')).hits.some(h=>h.slug==='setup/permissions'))
})
test('local model proposals are data and embeddings produce conditional batch SQL',async t=>{
  const answers = [{message:{content:'{"query":"coffee","radius_m":1000}'}},{message:{content:'{"query":"x","sql":"no"}'}},{embeddings:[[0,0]]},{embeddings:[[0.3,0.4]]}]
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    assert.match(url,/^http:\/\/127\.0\.0\.1:11434\/api\/(chat|embed)$/)
    assert.equal(opts.redirect,'error')
    return Response.json(answers.shift())
  })
  const flags = {model:'local-model',query:'coffee within a kilometer'}
  assert.equal((await run('interpret',flags)).proposal.radius_m,1000)
  await assert.rejects(run('interpret',flags))
  await assert.rejects(run('embed',flags))
  const config = join(tmp,'cfg.json'), catalog = join(tmp,'rows.json'),out = join(tmp,'batch.sql')
  writeFileSync(config,JSON.stringify({...product,vector:'embedding'}))
  writeFileSync(catalog,JSON.stringify([{id:'42',name:"a 'quoted' name"}]))
  await run('backfill',{...flags,field:'name',catalog,out,config})
  const sql = readFileSync(out,'utf8')
  assert.match(sql,/"name" = convert_from/)
  assert.match(sql,/"embedding" is null/)
  assert.doesNotMatch(sql,/quoted/)
})
test('loopback OAuth uses state and PKCE and refuses cross-origin calls',async t=>{
  const port = 32000 + process.pid%20000
  const {server,origin} = bridge({port,clientId:'fixture',secret:'fixture-secret'})
  await new Promise((resolve,reject)=>server.once('error',reject).listen(port,'127.0.0.1',resolve))
  t.after(()=>server.close())
  const send = (path,init={})=>fetch(origin+'/connect/'+path,{redirect:'manual',...init})
  const response = await send('login',{method:'POST',headers:{Origin:origin}})
  assert.equal(response.status,303)
  const params = new URL(response.headers.get('location')).searchParams
  assert.equal(params.get('code_challenge_method'),'S256')
  assert.equal(params.get('client_secret'),null)
  const cookie=response.headers.get('set-cookie').split(';')[0]
  assert.equal((await send('callback?code=fake&state=wrong',{headers:{cookie}})).status,403)
  assert.equal((await send('projects',{method:'POST',headers:{Origin:'https://example.com'}})).status,403)
  assert.equal((await send('status')).status,200)
})

test('local API denies unauthenticated requests and cannot run migrations',async t=>{
  const token = 'x'.repeat(32)
  const port = 34000 + process.pid%15000
  const server = service({},'test',token,port)
  await new Promise((resolve,reject)=>server.once('error',reject).listen(port,'127.0.0.1',resolve))
  t.after(()=>server.close())
  const request = (name,auth,params={})=>fetch('http://127.0.0.1:'+port+'/v1/'+name,{
    method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+auth},body:JSON.stringify(params)})
  assert.equal((await request('plan','wrong')).status,401)
  assert.equal((await request('apply',token)).status,404)
  const params = {table:'products',key:'id',search:'name'}
  const response = await request('plan',token,params)
  assert.equal((await response.json()).sql,plan({...product,return:['name']}).sql)
  assert.equal((await request('plan',token,{...params,out:'anywhere'})).status,400)
})

test('platform output keeps the selected table and uses the public package', () => {
  const args = ['plan','--table','articles','--key','id','--search','title','--json']
  const all = JSON.parse(cli(...args).stdout)
  assert.equal(all.snippets.length, 11)
  assert.equal(all.snippet, all.snippets.find(item => item.id === 'vanilla').code)
  const web = ['react','vanilla','svelte','vue','expo','typescript']
  for (const item of all.snippets) {
    assert.ok(item.code.includes('title'), item.id)
    if (web.includes(item.id)) {
      assert.match(item.code, /from 'kizunasearch'/)
      assert.match(item.code, /\.from(?:<Fields>)?\('articles'\)/)
    } else {
      assert.match(item.code, /kizunasearch|KizunaSearch|KizunaSync\.Search|com\.kizunasync\.search/)
      assert.ok(item.code.includes('articles'))
    }
    assert.match(item.native, /kizunasearch_articles/)
    assert.match(item.native, /search_field.*title/)
    assert.doesNotMatch(item.native, /from 'kizunasearch'/)
  }
  const expo = JSON.parse(cli(...args,'--platform','expo').stdout)
  assert.deepEqual(expo.snippets, all.snippets.filter(item => item.id === 'expo'))
  assert.equal(expo.snippet, expo.snippets[0].code)
  const swift = JSON.parse(cli(...args, '--platform', 'swift', '--client', 'supabase').stdout)
  assert.equal(swift.snippet, swift.snippets[0].native)
  assert.equal(cli(...args, '--platform', 'missing').status, 1)
  assert.equal(cli(...args, '--client', 'supabase').status, 1)
  assert.equal(cli(...args, '--platform', 'expo', '--client', 'other').status, 1)
})

test('agent drafts check the bound schema, client and installation ownership', async () => {
  const file = join(tmp, 'agent-catalog.json')
  const call = (name, args, flags = { catalog: file }) => handle({
    jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args },
  }, 'test', flags)
  const data = response => JSON.parse(response.result.content[0].text)
  const args = { table: 'products', key: 'id', search: 'name', platform: 'expo', client: 'supabase' }
  writeFileSync(file, JSON.stringify([table]))
  const check = data(await call('check_project', { table: 'products' }))
  assert.equal(check.installed, null)
  assert.equal(check.ok, false)
  assert.equal(check.checks[1].status, 'skipped')
  assert.match(check.checks[0].hint, /Use plan/)
  const tuning = '{"min_len_two_typos":7,"prefix":"last","full_tolerance":true}'
  const tuned = data(await call('plan', { ...args, tuning }))
  assert.deepEqual(tuned.config.tuning, JSON.parse(tuning))
  const command = cli('plan', '--catalog', file, '--table', 'products', '--key', 'id', '--search', 'name', '--tuning', tuning, '--json')
  assert.equal(command.status, 0, command.stderr)
  assert.equal(JSON.parse(command.stdout).sql, tuned.sql)
  assert.equal((await call('plan', { ...args, tuning: '{"max_typos":9}' })).result.isError, true)
  const draft = data(await call('plan', { ...args, fragments: true }))
  assert.equal(draft.checkedCatalog, true)
  assert.equal(draft.config.fragments, true)
  assert.match(draft.snippet, /supabase\.rpc\('kizunasearch_products'/)
  assert.match(draft.sha256, /^[a-f0-9]{64}$/)
  assert.equal((await call('plan', { ...args, fragments: 'false' })).error.code, -32602)
  for (const change of [{ table: 'missing' }, { key: 'name' }, { search: 'missing' }, { search: 'name:int4' },
    { return: 'absent' }, { geo: 'brand' }, { vector: 'name' }, { client: 'wrong' }]) {
    assert.equal((await call('plan', { ...args, ...change })).result.isError, true)
  }
  const installed = { table: 'products' }
  assert.equal((await call('plan_remove', installed)).result.isError, true)
  assert.equal((await call('plan_edit', installed, {})).result.isError, true)
  writeFileSync(file, JSON.stringify([{ ...table, installed: marker(draft.config) }]))
  assert.deepEqual(data(await call('plan_edit', { ...installed, tuning })).config.tuning, tuned.config.tuning)
  const edit = data(await call('plan_edit', { ...installed, search: 'name,brand', fragments: false }))
  assert.deepEqual(edit.config.search, ['name', 'brand'])
  assert.ok(!edit.config.fragments)
  const summary = data(await call('plan_edit', { ...installed, return: 'brand', summary: true }))
  assert.deepEqual(summary.diff.returnRemoved, ['name'])
  assert.deepEqual(summary.diff.returnAdded, ['brand'])
  assert.deepEqual(summary.diff.removed, [])
  assert.equal(summary.sql, undefined)
  const removal = data(await call('plan_remove', installed))
  assert.equal(removal.operation, 'delete')
  assert.deepEqual(removal.diff.returnRemoved, ['name'])
  assert.deepEqual(removal.diff.returnAdded, [])
  assert.doesNotMatch(removal.sql, /drop table/i)
  assert.equal(data(await call('info', installed)).installed.fragments, true)
})

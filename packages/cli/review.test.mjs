import test from 'node:test'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { mkdtempSync, writeFileSync, readFileSync, statSync } from 'node:fs'
import { bridge } from './bridge.mjs'
import { handle } from './agent.mjs'
import { execute } from './commands.mjs'
import { marker } from './lifecycle.mjs'
import { migrationPath, reviewedChange } from './review.mjs'
import { service } from './service.mjs'

const project = 'q'.repeat(20)
const version = 'test'
const host = { management: true, project }

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'ks-approved-'))
  const token = 'fixture-token'
  const original = {
    SUPABASE_ACCESS_TOKEN: process.env.SUPABASE_ACCESS_TOKEN,
    KIZUNASEARCH_STATE_DIR: process.env.KIZUNASEARCH_STATE_DIR,
  }
  process.env.SUPABASE_ACCESS_TOKEN = token
  process.env.KIZUNASEARCH_STATE_DIR = root
  t.after(() => {
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  })
  const table = {
    name: 'books', key: 'id', rls: true,
    columns: [{ name: 'id', type: 'int4' }, { name: 'title', type: 'text' }, { name: 'price', type: 'int4' }],
  }
  const writes = []
  let next
  const path = join(root, 'preview.json')
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const endpoint = 'https://api.supabase.com/v1/projects/' + project + '/database/query'
    assert.equal(init.headers.Authorization, 'Bearer ' + token)
    if (url === endpoint + '/read-only') return Response.json([{ tables: [table] }])
    assert.equal(url, endpoint)
    const { query, read_only } = JSON.parse(init.body)
    assert.equal(read_only, false)
    assert.equal(query, next.sql)
    writes.push(query)
    table.installed = next.operation === 'delete' ? undefined : marker(next.config)
    return Response.json([])
  })
  async function save(operation = 'setup', file = path, extra = {}) {
    next = await execute(operation, {
      ...host, table: 'books', ...(operation === 'setup' ? { search: 'title' } : {}),
      ...extra, 'save-plan': file,
    })
    return { ...host, plan: file, confirm: project, yes: true, sha256: next.sha256 }
  }
  return { path, table, writes, root, save }
}

const call = (flags, name, args) => handle({
  jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args },
}, version, flags)
const tools = async flags =>
  (await handle({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, version, flags)).result.tools

test('a saved target and SQL are evidence, never authority to run their contents', async t => {
  const { path, save, table, writes, root } = fixture(t)
  const flags = await save()
  const file = JSON.parse(readFileSync(path, 'utf8'))
  assert.equal(statSync(path).mode & 0o777, 0o600)
  assert(!JSON.stringify(file).includes('fixture-token'))
  assert.deepEqual(file.before, table)
  assert.equal(migrationPath('books', new Date('2026-03-04T10:11:12Z')),
    join('supabase', 'migrations', '20260304101112_kizunasearch_books.sql'))
  for (const altered of [
    { yes: false }, { confirm: undefined }, { management: false }, { project: 'r'.repeat(20) },
    { sha256: file.sqlSha256 },
  ]) await assert.rejects(reviewedChange({ ...flags, ...altered }, 'mcp'))
  for (const [key, value] of [
    ['sql', file.sql + '\nselect 1;'], ['operation', 'delete'], ['target', 'r'.repeat(20)],
    ['config', { ...file.config, search: ['price'] }], ['before', { ...table, rls: false }],
  ]) {
    const plan = join(root, key + '.json')
    writeFileSync(plan, JSON.stringify({ ...file, [key]: value }))
    await assert.rejects(reviewedChange({ ...flags, plan }, 'serve'))
  }
  const draft = await reviewedChange({ ...flags, yes: false, confirm: undefined }, 'migration')
  const result = await draft.exportSQL(flags.sha256)
  assert.equal(result.sql, file.sql)
  await assert.rejects(draft.apply(flags.sha256), /cannot apply/)
  table.columns.push({ name: 'new_column', type: 'bool' })
  await assert.rejects(draft.exportSQL(flags.sha256), /changed/)
  const reviewed = await reviewedChange(flags, 'apply')
  await assert.rejects(reviewed.apply(flags.sha256), /changed/)
  assert.equal(writes.length, 0)
})

test('only an owner-approved host lists a write tool and accepts that one digest', async t => {
  const { save, writes, table } = fixture(t)
  const flags = await save()
  const args = { sha256: flags.sha256 }
  assert.equal((await tools(host)).some(tool => !tool.annotations.readOnlyHint), false)
  assert.equal((await call(host, 'apply_index', args)).error.code, -32602)
  const review = await reviewedChange(flags, 'mcp')
  const approved = { ...host, review }
  const writeTools = (await tools(approved)).filter(tool => !tool.annotations.readOnlyHint)
  assert.deepEqual(writeTools.map(tool => tool.name), ['apply_index'])
  assert.equal(writeTools[0].annotations.destructiveHint, true)
  assert.equal((await call(approved, 'apply_index', { ...args, sql: 'select 1' })).error.code, -32602)
  assert.equal((await call(approved, 'apply_index', { sha256: '0'.repeat(64) })).result.isError, true)
  const invoke = async name => {
    const response = await call(approved, name, args)
    assert.ok(!response.result.isError, response.result.content[0].text)
    return JSON.parse(response.result.content[0].text)
  }
  assert.equal((await invoke('get_index_status')).state, 'ready')
  assert.ok((await invoke('export_migration')).sql.includes('kizunasearch_books'))
  assert.equal(writes.length, 0)
  const [first, second] = await Promise.all([invoke('apply_index'), invoke('apply_index')])
  assert.equal(first.operationId, args.sha256)
  assert.equal(second.state, 'verified')
  assert.equal((await invoke('apply_index')).alreadyApplied, true)
  assert.equal((await invoke('get_index_status')).observed, 'verified')
  table.installed = undefined
  assert.equal((await call(approved, 'apply_index', args)).result.isError, true)
  assert.equal(writes.length, 1)
})

test('rolling back a rebuild restores the earlier search state for each legacy marker', async t => {
  for (const [fragments, version] of [[false, 2], [true, 2], [true, 3]]) {
    await t.test(`v${version} with fragments ${fragments}`, async t => {
      const { path, root, save, table, writes } = fixture(t)
      await save('setup', path, { fragments })
      const { config } = JSON.parse(readFileSync(path, 'utf8'))
      const legacy = `KizunaSearch:v${version} ` + JSON.stringify(config)
      table.installed = legacy
      const flags = await save('edit', join(root, 'edit.json'))
      const approved = { ...host, review: await reviewedChange(flags, 'mcp') }
      const invoke = async name => JSON.parse((await call(approved, name, { sha256: flags.sha256 })).result.content[0].text)
      assert.equal((await invoke('apply_index')).alreadyApplied, false)
      assert.equal(table.installed, marker(config))
      assert.equal((await invoke('get_index_status')).observed, 'verified')
      table.installed = legacy
      assert.equal((await invoke('get_index_status')).observed, 'unchanged')
      assert.equal((await call(approved, 'apply_index', { sha256: flags.sha256 })).result.isError, true)
      assert.equal(writes.length, 1)
    })
  }
})

test('a receipt from an earlier release still verifies the search it installed', async t => {
  const { path, root, save, table } = fixture(t)
  const flags = await save()
  const approved = { ...host, review: await reviewedChange(flags, 'mcp') }
  const invoke = async name => JSON.parse((await call(approved, name, { sha256: flags.sha256 })).result.content[0].text)
  assert.equal((await invoke('apply_index')).alreadyApplied, false)
  const receipt = join(root, 'operations', flags.sha256 + '.jsonl')
  const [first, ...rest] = readFileSync(receipt, 'utf8').trim().split('\n').map(line => JSON.parse(line))
  assert.equal(first.format, 2)
  const { config } = JSON.parse(readFileSync(path, 'utf8'))
  table.installed = 'KizunaSearch:v2 ' + JSON.stringify(config)
  assert.equal((await invoke('get_index_status')).observed, 'changed')
  delete first.format
  writeFileSync(receipt, [first, ...rest].map(row => JSON.stringify(row)).join('\n') + '\n')
  assert.equal((await invoke('get_index_status')).observed, 'verified')
})

test('the HTTP host exposes no review routes by default and rejects extra inputs', async t => {
  const request = fetch
  const { save, writes } = fixture(t)
  const flags = await save()
  const key = 'x'.repeat(36)
  const connect = async (settings, port) => {
    const server = service(settings, version, key, port)
    await new Promise((resolve, reject) => server.once('error', reject).listen(port, '127.0.0.1', resolve))
    t.after(() => server.close())
    return (op, body) => request('http://127.0.0.1:' + port + '/v1/' + op, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      body: JSON.stringify(body),
    })
  }
  const port = 25000 + process.pid % 12000
  const regular = await connect(host, port)
  const digest = { sha256: flags.sha256 }
  assert.equal((await regular('apply_index', digest)).status, 404)
  const send = await connect({ ...host, review: await reviewedChange(flags, 'serve') }, port + 1)
  assert.equal((await send('apply_index', { ...digest, project })).status, 400)
  assert.equal((await send('apply_index', { sha256: 'unapproved' })).status, 400)
  assert.equal((await (await send('get_index_status', digest)).json()).state, 'ready')
  assert.equal((await (await send('apply_index', digest)).json()).state, 'verified')
  assert.equal((await (await send('apply_index', digest)).json()).alreadyApplied, true)
  assert.equal(writes.length, 1)
})

test('a new review is required for every edit or removal', async t => {
  const { save, root, writes } = fixture(t)
  const start = await save()
  const first = await reviewedChange(start, 'apply')
  await first.apply(start.sha256)
  const edit = await save('edit', join(root, 'edit.json'), { return: 'title,price' })
  const second = await reviewedChange(edit, 'apply')
  await assert.rejects(second.apply(start.sha256))
  assert.equal((await second.apply(edit.sha256)).operation, 'edit')
  const remove = await save('delete', join(root, 'remove.json'))
  const last = await reviewedChange(remove, 'apply')
  assert.equal((await last.apply(remove.sha256)).operation, 'delete')
  assert.equal(writes.length, 3)
})

test('a managed MCP draft is a portable review for the same project', async t => {
  const { root, writes } = fixture(t)
  const result = await call(host, 'plan', { table: 'books', key: 'id', search: 'title' })
  const json = result.result.content[0].text
  assert.ok(!result.result.isError, json)
  const path = join(root, 'mcp.json')
  writeFileSync(path, json)
  const { sha256 } = JSON.parse(json)
  const review = await reviewedChange({ ...host, plan: path, sha256 }, 'migration')
  assert.equal((await review.inspect(sha256)).state, 'ready')
  assert.equal(writes.length, 0)
})

async function pairing(t, writable = false) {
  const request = fetch
  const context = fixture(t)
  const flags = await context.save()
  const { before, config, operation } = JSON.parse(readFileSync(context.path, 'utf8'))
  let time = Date.now()
  const code = 'fixture-code'
  const port = 38000 + process.pid % 7000
  const { server, origin } = bridge({ port, operator: { project, writable, code, now: () => time } })
  await new Promise((resolve, reject) => server.once('error', reject).listen(port, '127.0.0.1', resolve))
  t.after(() => new Promise(resolve => server.close(resolve)))
  let cookie = ''
  const send = async (path, body = {}, extra = {}) => {
    const response = await request(origin + '/connect/' + path, {
      method: path === 'status' ? 'GET' : 'POST',
      headers: { origin, 'content-type': 'application/json', cookie, ...extra },
      body: path === 'status' ? undefined : JSON.stringify(body),
    })
    const session = response.headers.get('set-cookie')
    if (session && path === 'pair') {
      assert.match(session, /HttpOnly; SameSite=Strict; Path=\/connect;/)
      cookie = session.split(';')[0]
    }
    return { status: response.status, value: await response.json() }
  }
  return { ...context, send, code, input: { before, config, operation },
    approve: { confirm: project, sha256: flags.sha256 }, advance: minutes => { time += minutes * 60_000 } }
}

test('Studio requires one timely pairing from the terminal origin', async t => {
  const { send, code, advance } = await pairing(t)
  assert.deepEqual((await send('status')).value, { configured: false, connected: false, terminal: true })
  assert.equal((await send('tables')).status, 403)
  assert.equal((await send('pair', { code }, { origin: 'https://example.com' })).status, 403)
  assert.equal((await send('pair', { code }, { 'content-type': 'text/plain' })).status, 415)
  assert.equal((await send('pair', { code: 'invalid' })).status, 403)
  advance(5)
  assert.equal((await send('pair', { code })).status, 403)
})

test('paired Studio reports drift, exports plans and defaults to read only', async t => {
  const { send, code, table, input, approve, writes } = await pairing(t)
  const projectInfo = { target: project, writable: false }
  assert.deepEqual((await send('pair', { code })).value, projectInfo)
  assert.deepEqual((await send('status')).value.paired, projectInfo)
  assert.equal((await send('pair', { code })).status, 403)
  assert.deepEqual((await send('tables')).value, [table])
  assert.equal((await send('review', { ...input, operation: 'info' })).status, 400)
  const saved = await send('review', input)
  assert.equal(saved.value.sha256, approve.sha256)
  assert.equal((await send('apply', approve)).status, 404)
  table.columns.push({ name: 'genre', type: 'text' })
  const drift = await send('review', input)
  assert.equal(drift.status, 409)
  assert.deepEqual(drift.value.changes, ['Added genre'])
  assert.equal((await send('logout')).status, 200)
  assert.equal((await send('tables')).status, 403)
  assert.equal((await send('pair', { code })).status, 403)
  assert.equal(writes.length, 0)
})

test('paired writes require a fresh exact review and never accept SQL', async t => {
  const { send, code, input, approve, writes, advance } = await pairing(t, true)
  assert.equal((await send('pair', { code })).value.writable, true)
  assert.equal((await send('apply', approve)).status, 409)
  assert.equal((await send('review', input)).status, 200)
  for (const extra of [{ confirm: 'another-project' }, { sql: 'select 1' }, { sha256: 'changed' }]) {
    assert.equal((await send('apply', { ...approve, ...extra })).status, 409)
  }
  advance(10)
  assert.equal((await send('apply', approve)).status, 409)
  assert.equal(writes.length, 0)
  assert.equal((await send('review', input)).status, 200)
  assert.equal((await send('apply', approve)).value.state, 'verified')
  assert.equal((await send('apply', approve)).value.alreadyApplied, true)
  advance(50)
  assert.equal((await send('tables')).status, 403)
  assert.equal(writes.length, 1)
})

test('paired Studio rechecks a table that changed after review', async t => {
  const { send, code, input, table, approve, writes } = await pairing(t, true)
  await send('pair', { code })
  assert.equal((await send('review', input)).status, 200)
  table.rls = false
  const response = await send('apply', approve)
  assert.equal(response.status, 409)
  assert.deepEqual(response.value.changes, ['Row security changed.'])
  assert.equal(writes.length, 0)
})

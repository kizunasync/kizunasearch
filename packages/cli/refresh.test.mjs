import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHash, randomUUID } from 'node:crypto'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { marker } from './lifecycle.mjs'
import { plan } from './planner.mjs'
import { refreshPlan } from './refresh.mjs'
import { processJobs } from './worker.mjs'
import { handle } from './agent.mjs'
import { service } from './service.mjs'

const root = mkdtempSync(join(tmpdir(), 'ks-refresh-'))
const config = plan({ table: 'library', key: 'id', search: ['title'], vector: 'vectors' }).config
const catalog = join(root, 'tables.json')
const saved = join(root, 'library.json')
const host = { catalog }
writeFileSync(saved, JSON.stringify(config))
writeFileSync(catalog, JSON.stringify([{
  name: 'library', rls: true, key: 'id', installed: marker(config),
  columns: [{ name: 'id', type: 'uuid' }, { name: 'title', type: 'text' }, { name: 'vectors', type: 'vector(3)' }],
}]))
const name = 'preview_index'
const input = { table: 'library', operation: 'retry', field: 'title', limit: 12 }
const cli = (...args) => spawnSync(process.execPath, [
  fileURLToPath(new URL('./cli.mjs', import.meta.url)), 'embeddings', ...args, '--config', saved, '--agent=yes',
], { timeout: 10000, encoding: 'utf8' })
const call = (args, flags) => handle({
  jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args },
}, 'test', flags)

test('CLI, Studio planner, MCP and local HTTP agree on the retry export', async t => {
  const expected = refreshPlan(config, input)
  assert.equal(expected.readOnly, true)
  assert.match(expected.sql, /where state = 'failed'/)
  assert.match(expected.sql, /limit 12/)
  const result = cli('retry', '--field', 'title', '--limit', '12')
  assert.equal(result.status, 0, result.stderr)
  const { sha256, sql } = JSON.parse(result.stdout)
  assert.equal(sql, expected.sql)
  const mcp = JSON.parse((await call(input, host)).result.content[0].text)
  assert.equal(mcp.sql, sql)
  assert.equal(mcp.sha256, sha256)
  const token = randomUUID()
  const port = 30500 + process.pid % 18000
  const server = service(host, 'test', token, port)
  await new Promise((resolve, reject) => server.once('error', reject).listen(port, '127.0.0.1', resolve))
  t.after(() => server.close())
  const reply = await fetch('http://127.0.0.1:' + port + '/v1/index-plans', {
    method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  assert.equal(reply.status, 200)
  assert.deepEqual(await reply.json(), { version: 'test', ...mcp })
})

test('the embedding operator and agent interfaces reject missing grants or mixed settings', async () => {
  assert.equal((await call(input, {})).result.isError, true)
  assert.equal((await call({ ...input, operation: 'work' }, host)).result.isError, true)
  assert.equal((await call({ ...input, catalog: '/outside' }, host)).error.code, -32602)
  assert.notEqual(cli('setup', '--apply').status, 0)
  for (const change of [{ field: 'unindexed' }, { field: 'id' }, { limit: 101 }, { limit: 0.1 }]) {
    assert.throws(() => refreshPlan(config, { ...input, ...change }))
  }
})

test('the worker stops on changes to row content, dimensions or model digest', async t => {
  const digest = text => createHash('sha256').update(text).digest('hex')
  const flags = { field: 'title', model: 'test:demo', revision: digest('model') }
  const job = {
    id: '42', input: 'test', input_hash: digest('test'), model: flags.model, revision: flags.revision,
    generation: randomUUID(), source_version: '222', attempts: 0, dimensions: 3,
  }
  let count = 0
  const transport = t.mock.method(globalThis, 'fetch', async path => {
    if (path.endsWith('/embed')) return Response.json({ embeddings: [[1, 2, 3]] })
    return Response.json({ models: [{ name: flags.model, digest: count++ < 2 ? flags.revision : digest('next') }] })
  })
  await assert.rejects(processJobs(config, flags, [{ ...job, input: 'edited' }]), /unmodified/)
  await assert.rejects(processJobs(config, flags, [job, job]), /unmodified/)
  assert.equal(transport.mock.callCount(), 0)
  await assert.rejects(processJobs(config, flags, [{ ...job, dimensions: 4 }]), /size/)
  await assert.rejects(processJobs(config, flags, [job]), /digest/)
})

import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { database } from './fixture.mjs'
import { examples, requestFor } from './cases.mjs'
import { execute, names, workspace } from './setup.mjs'

const work = workspace()
const attempt = mkdtempSync(join(work, 'run-'))
const registry = process.argv.includes('--registry')
const clients = {
  javascript: ['node', 'node', 'javascript.mjs'],
  typescript: ['node', 'node', 'typescript.ts'],
  python: ['python', 'python3', '-B', 'run.py'],
  'python-async': ['python', 'python3', '-B', 'run.py', '--async'],
  dart: ['dart', 'dart', 'run', 'bin/main.dart'],
  csharp: ['csharp', 'dotnet', 'bin/Release/net8.0/Live.dll'],
  swift: [registry ? 'remote' : 'swift', 'swift', 'test', '-j', '4', '--filter', 'LiveTests'],
  kotlin: ['kotlin', 'build/install/live/bin/live'],
}

function equivalent(actual, expected, path = 'response') {
  if (typeof actual === 'number' && typeof expected === 'number') {
    assert(Math.abs(actual - expected) <= 1e-10, path + ' changed a number')
  } else if (expected && typeof expected === 'object') {
    assert(actual && typeof actual === 'object', path + ' missing')
    assert.equal(Array.isArray(actual), Array.isArray(expected), path)
    assert.deepEqual(Object.keys(actual).sort(), Object.keys(expected).sort(), path)
    for (const [k, value] of Object.entries(expected)) equivalent(actual[k], value, path + '.' + k)
  } else assert.equal(actual, expected, path)
}

/** The Swift SDK decodes hits into its Hit type, which has no missing field yet, so its results are compared without it. */
const withoutMissing = value => Array.isArray(value) ? value.map(({ missing, ...hit }) => hit)
  : Array.isArray(value?.hits) ? { ...value, hits: value.hits.map(({ missing, ...hit }) => hit) } : value

const selected = process.argv.slice(2).filter(s => !s.startsWith('--'))
if (!selected.length) selected.push(...names)
for (const name of selected) assert(names.includes(name), 'Unknown SDK ' + name)
const { target, anonToken } = await database()
const suite = await examples(target)
console.log('Verified demo grants and RLS for both roles, then', suite.length, 'reference cases.')
const file = join(attempt, 'cases.json')
writeFileSync(file, JSON.stringify(suite.map(({ expected, failure, status, ...input }) => input)))

// Record only synthetic request data. Each tested call is served by PostgREST in the disposable container.
async function run(name) {
  const traces = []
  const server = createServer(async (req, res) => {
    try {
      if (req.method !== 'POST' || !/^\/rest\/v1\/rpc\/kizunasearch_[a-z0-9_]+$/.test(req.url)) {
        res.writeHead(404).end()
        return
      }
      const chunks = []
      for await (const chunk of req) chunks.push(chunk)
      const body = Buffer.concat(chunks).toString('utf8')
      const path = req.url.slice('/rest/v1'.length)
      const reply = await fetch(target + path, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: req.headers.authorization || '',
        },
        redirect: 'error',
        signal: AbortSignal.timeout(6000),
        body,
      })
      const data = await reply.text()
      traces.push({
        path, params: JSON.parse(body), status: reply.status,
        forwardedKey: req.headers.apikey === anonToken(), value: JSON.parse(data),
      })
      res.writeHead(reply.status, { 'Content-Type': 'application/json' }).end(data)
    } catch (error) {
      console.error('Fixture transport:', error.message)
      res.writeHead(502).end()
    }
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const [folder, command, ...args] = clients[name]
  const results = join(attempt, name + '.json')
  try {
    await execute(join(work, folder), command, args, {
      KS_URL: 'http://127.0.0.1:' + server.address().port,
      KS_KEY: anonToken(), KS_CASES: file, KS_RESULTS: results,
    })
  } finally {
    server.close()
    server.closeAllConnections()
    writeFileSync(join(attempt, name + '-requests.json'), JSON.stringify(traces))
  }
  const output = JSON.parse(readFileSync(results))
  assert.equal(output.length, suite.length, name + ' responses')
  let call = 0
  const failures = []
  for (const [index, item] of suite.entries()) {
    const actual = output[index]
    const trace = item.failure === 'client' ? null : traces[call++]
    try {
      if (trace !== null) {
        assert(trace, 'Did not reach PostgREST')
        const expected = requestFor(item)
        assert.equal(trace.path, expected.path)
        equivalent(trace.params, expected.params, 'arguments')
        assert(trace.forwardedKey, 'Missing the publishable key')
        assert.equal(trace.status, item.status ?? 200)
      }
      if (item.failure) {
        assert(actual.rejected, 'Expected a ' + item.failure + ' rejection')
        continue
      }
      assert(!actual.rejected, 'Unexpected ' + actual.reason)
      equivalent(actual, name === 'swift' ? withoutMissing(trace.value) : trace.value)
      const hits = item.page ? actual.hits : actual
      assert.deepEqual(hits.map(hit => hit.id), item.expected.ids, 'different row order')
      if (item.page) {
        assert.equal(actual.total, item.expected.total)
        assert.equal(actual.groups, item.expected.groups)
        assert.equal(actual.count_scope, item.expected.countScope)
        assert.equal(actual.next_cursor, item.expected.cursor)
      }
      if (hits.length) {
        assert.deepEqual(hits[0].fields, item.expected.fields)
        assert.deepEqual(hits[0].positions, item.expected.positions)
      }
    } catch (error) {
      failures.push([item.name, error.message.slice(0, 170)])
    }
  }
  const guides = { python: 1, csharp: 1, swift: 2, kotlin: 2 }[name] ?? 0
  for (let i = 0; i < guides; i++) {
    const trace = traces[call++]
    assert.equal(trace.status, 200)
    assert(trace.forwardedKey)
    assert.equal(trace.path, i ? '/rpc/kizunasearch_products_page' : '/rpc/kizunasearch_products')
    const params = i ? { q: 'headphones', page: { limit: 12 } } : { q: 'headpones' }
    if (!i && name !== 'csharp') params.search_field = 'name'
    equivalent(trace.params, params, name + ' guide')
  }
  writeFileSync(join(attempt, name + '-errors.json'), JSON.stringify(failures, null, 2))
  console.log(name, suite.length - failures.length, 'passed,', failures.length, 'failed,', traces.length, 'RPCs,', guides, 'guide calls')
  if (failures.length) console.error(failures.slice(0, 4))
  assert.equal(traces.length, call, 'unexpected extra or missing RPCs')
  assert.equal(failures.length, 0)
}

for (const name of selected) {
  try {
    await run(name)
  } catch (error) {
    console.error(name, error.message.slice(0, 200))
    process.exitCode = 1
  }
}
console.log('Client evidence:', attempt)

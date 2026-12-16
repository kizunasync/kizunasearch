import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHmac, randomBytes } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import { collections, fieldsWithScope } from './typesense-fixture.mjs'

const image = 'typesense/typesense:30.2'

export async function jsonRequest(origin, path, headers = {}, payload) {
  const reply = await fetch(new URL(path, origin), {
    headers: { ...headers, ...(payload === undefined ? {} : { 'Content-Type': 'application/json' }) },
    method: payload === undefined ? 'GET' : 'POST',
    body: payload === undefined ? undefined : JSON.stringify(payload),
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  })
  return { status: reply.status, body: await reply.json() }
}

export function success(reply, label) {
  const { code, message } = reply.body ?? {}
  const error = code ? ' (' + code + ': ' + message + ')' : ''
  assert(reply.status >= 200 && reply.status < 300, label + ' returned HTTP ' + reply.status + error)
  return reply.body
}

export async function startTypesense(t, fixtures = collections) {
  const adminKey = randomBytes(32).toString('hex')
  const container = execFileSync('docker', [
    'run', '--detach', '--rm', '--publish', '127.0.0.1::8108', '--tmpfs', '/data',
    '--env', 'TYPESENSE_API_KEY', image, '--data-dir', '/data',
  ], { encoding: 'utf8', env: { ...process.env, TYPESENSE_API_KEY: adminKey }, timeout: 120000 }).trim()
  const stop = () => execFileSync('docker', ['stop', '--timeout', '3', container], { timeout: 10000 })
  process.once('exit', stop)
  t.after(() => {
    process.off('exit', stop)
    stop()
  })
  const published = execFileSync('docker', ['port', container, '8108/tcp'], { encoding: 'utf8', timeout: 5000 }).trim()
  assert.match(published, /^127\.0\.0\.1:\d+$/)
  const origin = 'http://' + published
  const call = (path, key, body) => jsonRequest(origin, path, { 'X-TYPESENSE-API-KEY': key }, body)
  let ready = false
  for (let i = 0; i < 50; i++) {
    try {
      const health = await jsonRequest(origin, '/health')
      if (health.body.ok === true) {
        ready = true
        break
      }
    } catch {}
    await sleep(200)
  }
  assert(ready, 'The disposable Typesense server did not start')
  for (const [name, fixture] of Object.entries(fixtures)) {
    const fields = Object.entries(fieldsWithScope(fixture.fields)).map(([name, type]) => ({
      name, type, facet: true, optional: true,
    }))
    success(await call('/collections', adminKey, { name, fields }), 'Create ' + name)
    for (const row of fixture.rows) {
      const document = Object.fromEntries(Object.entries(row).filter(([, value]) => value !== null))
      success(await call('/collections/' + name + '/documents', adminKey, document), 'Index ' + name + '/' + row.id)
    }
  }
  return {
    async scopedKey(collectionNames, params) {
      const { value } = success(await call('/keys', adminKey, {
        description: 'Disposable search fixture', collections: collectionNames, actions: ['documents:search'],
      }), 'Create search-only fixture key')
      const settings = JSON.stringify(params)
      const digest = createHmac('sha256', value).update(settings).digest('base64')
      return Buffer.from(digest + value.slice(0, 4) + settings).toString('base64')
    },
    search(collection, key, params) {
      const query = new URLSearchParams(params)
      return call('/collections/' + collection + '/documents/search?' + query, key)
    },
    multiSearch(key, searches) {
      return call('/multi_search', key, { searches })
    },
  }
}

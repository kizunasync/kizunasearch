import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, realpathSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { caller, workdir, targetFlags } from './session.mjs'
import { appSession, searchSession } from './connections.mjs'
import { applyWithReceipt, status } from './operations.mjs'
import { plan } from './planner.mjs'

const root = realpathSync(mkdtempSync(join(tmpdir(), 'ks-session-')))
const nested = join(root, 'client', 'app')
const ref = 'a'.repeat(20)
mkdirSync(nested, { recursive: true })
mkdirSync(join(root, 'supabase', '.temp'), { recursive: true })
writeFileSync(join(root, 'supabase', 'config.jsonc'), '{}')
writeFileSync(join(root, 'supabase', '.temp', 'project-ref'), ref)
const cli = (...args) => spawnSync(process.execPath,
  [fileURLToPath(new URL('./cli.mjs', import.meta.url)), ...args], {
    timeout: 10000, cwd: nested, encoding: 'utf8', env: { PATH: process.env.PATH, CI: 'true' },
  })

test('workdir selection never implicitly selects a linked project', () => {
  assert.equal(workdir(undefined, nested, {}), root)
  assert.equal(workdir(undefined, root, { SUPABASE_WORKDIR: nested }), nested)
  assert.equal(workdir('../..', nested, { SUPABASE_WORKDIR: nested }), root)
  assert.equal(targetFlags({}, root).project, undefined)
  assert.equal(targetFlags({ remote: ':linked:' }, root).project, ref)
  assert.throws(() => targetFlags({ remote: ref, project: ref }, root))
  assert.throws(() => targetFlags({ remote: ref, catalog: 'tables.json' }, root))
  assert.throws(() => targetFlags({ 'dry-run': true, apply: true }, root))
  assert.throws(() => targetFlags({ remote: 'self:../outside' }, root))
  assert.throws(() => targetFlags({ remote: 'self:west-coast' }, root), /underscores/)
  assert.equal(targetFlags({ remote: 'self:west_coast' }, root).project, 'self:west_coast')
})

test('human prompts require two terminals and never run in CI, agent or structured mode', () => {
  assert.equal(caller({}, {}, true).interactive, true)
  assert.equal(caller({}, { CI: 'true' }, true).interactive, false)
  assert.equal(caller({ agent: 'auto' }, { CURSOR_AGENT: '1' }, true).format, 'json')
  assert.equal(caller({ agent: 'no' }, { CODEX_THREAD_ID: 'present' }, true).interactive, true)
  assert.equal(caller({ agent: 'yes', 'output-format': 'text' }, {}, true).interactive, false)
  assert.equal(caller({ json: true }, {}, true).interactive, false)
  assert.equal(caller({}, {}, false).interactive, false)
  assert.match(cli().stdout, /interactive control panel/)
  assert.equal(JSON.parse(cli('--agent=yes').stdout).help.includes('inspect'), true)
})

test('explicit structured output has stable targets, recovery hints and dry runs', () => {
  const result = cli('plan', '--table', 'tasks', '--key', 'id', '--search', 'name',
    '--dry-run', '--out', 'preview.sql', '--save-config', 'config.json', '--output-format=stream-json')
  assert.equal(result.status, 0, result.stderr)
  const events = result.stdout.trim().split('\n').map(s => JSON.parse(s))
  assert.deepEqual(events.map(e => e.event), ['start', 'result'])
  assert.equal(events[1].data.dryRun, true)
  assert.equal(events[0].command, 'plan')
  assert.equal(events[0].target, null)
  assert(!existsSync(join(root, 'preview.sql')) && !existsSync(join(root, 'config.json')))
  const missing = cli('inspect', '--remote', '--output-format=json')
  const details = JSON.parse(missing.stdout)
  assert.equal(missing.status, 2)
  assert.equal(details.target, ref)
  assert.equal(details.error.code, 'AUTH_REQUIRED')
  assert(details.error.docs_url.includes(details.version))
  const guide = JSON.parse(cli('skill', 'display', '--output-format=json').stdout)
  assert.match(guide.data.markdown, /name: kizunasearch/)
})

test('errors respect explicit CLI modes without interpreting table names or data as flags', () => {
  for (const table of ['json', 'stream-json']) {
    const human = cli('info', '--table', table, '--agent=no')
    assert.match(human.stderr, /^KizunaSearch: /)
    assert.equal(human.stdout, '')
  }
  const compact = cli('info', '--agent', 'yes', '--unrecognized')
  assert.equal(compact.status, 1)
  assert.equal(JSON.parse(compact.stderr).code, 'INVALID_INPUT')
  const streaming = cli('info', '--unrecognized', '--output-format', 'stream-json')
  assert.equal(streaming.status, 2)
  assert.equal(streaming.stderr, '')
  const events = streaming.stdout.trim().split('\n').map(s => JSON.parse(s))
  assert.deepEqual(events.map(e => e.event), ['start', 'result'])
  assert.equal(events[1].command, 'info')
  assert.equal(events[1].error.code, 'INVALID_INPUT')
  const terminated = cli('info', '--agent=no', '--', '--output-format=json')
  assert.match(terminated.stderr, /^KizunaSearch: /)
  assert.equal(terminated.stdout, '')
})

test('named services never reuse application tokens from another target', () => {
  const env = { SUPABASE_URL: 'https://' + ref + '.supabase.co', SUPABASE_USER_JWT: 'unrelated' }
  assert.throws(() => appSession('b'.repeat(20), env))
  assert.throws(() => appSession('self:office', { ...env, KIZUNASEARCH_SELF_OFFICE_URL: 'http://example.com/' }))
  const profile = appSession('self:office', { ...env, KIZUNASEARCH_SELF_OFFICE_URL: 'http://127.0.0.1:54321' })
  assert.equal(profile.jwt, undefined)
  assert.equal(profile.key, undefined)
})

test('an uncertain outcome leaves a receipt that prevents a blind retry', async () => {
  const previous = process.env.KIZUNASEARCH_STATE_DIR
  process.env.KIZUNASEARCH_STATE_DIR = root
  try {
    const table = { name: 'tasks', key: 'id', rls: true, columns: [] }
    const result = plan({ table: 'tasks', key: 'id', search: ['title'] })
    let attempts = 0
    let id
    const client = { async apply() { attempts++; throw Error('Connection interrupted.') } }
    await assert.rejects(applyWithReceipt(client, ref, table, result, ref), err => {
      id = err.operationId
      return Boolean(id)
    })
    assert.equal((await status(id)).state, 'unknown')
    await assert.rejects(applyWithReceipt(client, ref, table, result, ref), /Inspect the project/)
    await assert.rejects(status(id, 'b'.repeat(20)), /Confirm the target/)
    assert.equal(attempts, 1)
  } finally {
    if (previous === undefined) delete process.env.KIZUNASEARCH_STATE_DIR
    else process.env.KIZUNASEARCH_STATE_DIR = previous
  }
})

test('a self-hosted profile accepts only a public application key and a user session', () => {
  const token = role => ['fixture', Buffer.from(JSON.stringify({ role })).toString('base64url'), 'fixture'].join('.')
  const target = 'self:office'
  const root = { KIZUNASEARCH_SELF_OFFICE_URL:'http://127.0.0.1:54321' }
  const pub = { ...root, KIZUNASEARCH_SELF_OFFICE_PUBLISHABLE_KEY:'sb_publishable_fixture' }
  const legacy = { ...root, KIZUNASEARCH_SELF_OFFICE_ANON_KEY:token('anon') }
  const user = { KIZUNASEARCH_SELF_OFFICE_USER_JWT:token('authenticated') }
  assert.equal(searchSession(target, pub).headers.Authorization, undefined)
  assert.equal(searchSession(target, legacy).headers.Authorization, 'Bearer ' + token('anon'))
  for (const profile of [pub, legacy]) {
    const { headers } = searchSession(target, { ...profile, ...user })
    assert.equal(headers.Authorization, 'Bearer ' + token('authenticated'))
    assert.equal(headers.apikey, profile === pub ? 'sb_publishable_fixture' : token('anon'))
  }
  for (const value of ['invalid', 'bad.json.token', token('service_role')]) {
    assert.throws(() => searchSession(target, { ...root, KIZUNASEARCH_SELF_OFFICE_ANON_KEY:value }))
    assert.throws(() => searchSession(target, { ...pub, KIZUNASEARCH_SELF_OFFICE_USER_JWT:value }))
  }
  assert.throws(() => searchSession(target, { ...pub, ...legacy }))
  assert.throws(() => searchSession(ref, { SUPABASE_URL: 'https://' + ref + '.supabase.co', SUPABASE_PUBLISHABLE_KEY:token('anon') }))
})

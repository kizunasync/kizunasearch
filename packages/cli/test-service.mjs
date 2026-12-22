import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdirSync, mkdtempSync, writeFileSync, readFileSync, existsSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { setTimeout as pause } from 'node:timers/promises'

const root = mkdtempSync(join(tmpdir(), 'ks-service-'))
const password = randomBytes(32).toString('hex')
const docker = (...args) => execFileSync('docker', args, {
  encoding: 'utf8', env: { ...process.env, POSTGRES_PASSWORD: password },
}).trim()
const container = docker('run', '--detach', '--rm', '--tmpfs', '/var/lib/postgresql/data',
  '-p', '127.0.0.1::5432', '-e', 'POSTGRES_PASSWORD', '-e', 'POSTGRES_DB=postgres',
  'supabase/postgres:17.12.0.012', 'postgres', '-c', 'config_file=/etc/postgresql/postgresql.conf',
  '-c', 'listen_addresses=*')
try {
  for (let i = 0; i < 120; i++) {
    try {
      if (docker('exec', container, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres').includes('accepting connections')) break
    } catch {}
    await pause(250)
  }
  const pg = sql => docker('exec', container, 'psql', '-XqAt', '-v', 'ON_ERROR_STOP=1',
    '-U', 'postgres', '-d', 'postgres', '-c', sql)
  pg(`create table public.books (id integer primary key, title text, published boolean);
    alter table public.books enable row level security;
    grant select on public.books to authenticated;
    create policy published on public.books for select to authenticated using (published);
    insert into public.books values (1,'Visible title',true), (2,'Private title',false);`)
  const port = docker('port', container, '5432/tcp').split(':').at(-1)
  const env = {
    ...process.env, PGSERVICEFILE: join(root, 'service.conf'), PGPASSWORD: password,
    KIZUNASEARCH_SELF_QA_SERVICE: 'fixture', KIZUNASEARCH_STATE_DIR: root, SUPABASE_WORKDIR: root,
  }
  writeFileSync(env.PGSERVICEFILE, '[fixture]\nhost=127.0.0.1\nport=' + port + '\nuser=postgres\ndbname=postgres\n',
    { mode: 0o600 })
  const invoke = (code, ...args) => {
    const result = spawnSync(process.execPath, [fileURLToPath(new URL('./cli.mjs', import.meta.url)), ...args,
      '--remote=self:qa', '--output-format=json'], { env, encoding: 'utf8', timeout: 30000 })
    assert.equal(result.status, code, (result.stdout + result.stderr).slice(0, 420))
    const reply = JSON.parse(result.stdout)
    assert.equal(reply.target, 'self:qa')
    return reply.data ?? reply.error
  }
  const fields = ['--table', 'books', '--search', 'title']
  const preview = invoke(0, 'plan', ...fields, '--dry-run', '--out', 'unused.sql')
  assert(!existsSync(join(root, 'unused.sql')))
  assert.notEqual(preview.sqlSha256, preview.sha256)
  const change = ['setup', ...fields, '--yes', '--apply', '--confirm', 'self:qa']
  assert.equal(invoke(2, ...change).code, 'APPROVAL_REQUIRED')
  assert.equal(invoke(2, ...change, '--sha256', preview.sqlSha256).code, 'PLAN_STALE')
  pg('alter table public.books add column writer text')
  assert.equal(invoke(2, ...change, '--sha256', preview.sha256).code, 'PLAN_STALE')
  const { sha256, sql } = invoke(0, 'plan', ...fields, '--save-plan', 'books.json')
  const reviewed = ['--plan', 'books.json', '--sha256', sha256]
  mkdirSync(join(root, 'supabase', 'migrations'), { recursive: true })
  const file = invoke(0, 'migration', ...reviewed)
  assert.equal(readFileSync(join(root, file.path), 'utf8'), sql)
  assert.equal(invoke(2, 'migration', ...reviewed, '--out', file.path).code, 'OUTPUT_EXISTS')
  assert.equal(invoke(2, 'apply', ...reviewed).code, 'APPROVAL_REQUIRED')
  const apply = ['apply', ...reviewed, '--yes', '--confirm', 'self:qa']
  assert.equal(invoke(2, ...apply, '--table', 'books').code, 'INVALID_INPUT')
  const result = invoke(0, ...apply)
  assert.equal(result.alreadyApplied, false)
  assert.equal(invoke(0, ...apply).alreadyApplied, true)
  assert.equal(result.operationId, sha256)
  const receipt = join(root, 'operations', sha256 + '.jsonl')
  assert.equal(statSync(receipt).mode & 0o777, 0o600)
  const log = readFileSync(receipt, 'utf8')
  assert(!log.includes(password))
  assert(!log.includes('create function'))
  assert.deepEqual(log.trim().split('\n').map(line => JSON.parse(line).state), ['started','verified'])
  assert.equal(invoke(0, 'status', '--operation', sha256).observed, 'verified')
  assert.equal(invoke(0, 'status', '--table', 'books').installed.search[0], 'title')
  const report = invoke(0, 'doctor', '--table', 'books')
  assert(report.ok && report.checks.length >= 12)
  assert.equal(invoke(0, 'export', '--table', 'books').config.search[0], 'title')
  assert.equal(pg("set role authenticated;select id from public.kizunasearch_books('title')"), '1')
  pg('alter table public.books add column details text')
  assert.equal(invoke(0, 'status', '--operation', sha256).observed, 'changed')
  assert.equal(invoke(2, ...apply).code, 'PLAN_STALE')
  assert.equal(readFileSync(receipt, 'utf8'), log)
  console.log('Verified plan export, migration bytes, stale approvals, one confirmed change, idempotency, RLS and drift.')
} finally {
  docker('stop', '--timeout', '3', container)
}

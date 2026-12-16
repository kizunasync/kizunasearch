import { execFileSync } from 'node:child_process'
import { createHmac, randomBytes } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'

const containers = []
const password = randomBytes(32).toString('hex')
const secret = randomBytes(32).toString('hex')

function docker(args, input) {
  return execFileSync('docker', args, { input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'inherit'] }).trim()
}

function start(...args) {
  const id = docker(['run', '--detach', '--rm', '--label', 'kizunasearch.example=cmdk', ...args])
  containers.unshift(id)
  return id
}

async function waitFor(name, ready) {
  for (let i = 0; i < 100; i++) {
    if (await ready()) return
    await sleep(200)
  }
  throw new Error(name + ' did not start in time.')
}

function signToken(claims) {
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url')
  const body = encode({ alg: 'HS256', typ: 'JWT' }) + '.' + encode(claims)
  return body + '.' + createHmac('sha256', secret).update(body).digest('base64url')
}

process.once('exit', () => {
  for (const id of containers) {
    try { docker(['stop', '--timeout', '3', id]) }
    catch { console.error('Could not stop a demo container. Check docker ps.') }
  }
})
// A terminal and npm can both forward the interrupt while Docker is stopping.
for (const signal of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(signal, () => process.exit())


async function startDatabase(scripts, roles) {
  if (containers.length) throw Error('A disposable fixture is already running in this process.')
  const db = start(
    '--tmpfs', '/var/lib/postgresql/data', '--publish', '127.0.0.1::3000',
    '-e', 'POSTGRES_PASSWORD=' + randomBytes(32).toString('hex'), '-e', 'POSTGRES_DB=postgres',
    'supabase/postgres:17.6.1.136', 'postgres', '-c', 'config_file=/etc/postgresql/postgresql.conf',
  )
  await waitFor('Postgres', () => {
    try { return docker(['exec', db, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres']).includes('accepting connections') }
    catch { return false }
  })
  docker(['exec', '-i', db, 'psql', '-U', 'postgres', '-d', 'postgres', '-X', '-v', 'ON_ERROR_STOP=1'],
    scripts.join('\n') + "\ncreate role cmdk_api login noinherit password '" + password +
    "'; grant " + roles.join(', ') + " to cmdk_api;")
  start('--network', 'container:' + db,
    '-e', 'PGRST_DB_URI=postgres://cmdk_api:' + password + '@127.0.0.1:5432/postgres',
    '-e', 'PGRST_DB_ANON_ROLE=anon', '-e', 'PGRST_JWT_SECRET=' + secret, 'postgrest/postgrest:v14.18')

  const target = 'http://' + docker(['port', db, '3000/tcp'])
  await waitFor('PostgREST', async () => {
    try { return (await fetch(target + '/')).ok }
    catch { return false }
  })
  return { target, anonToken: () => signToken({ role: 'anon' }) }
}

export function startFixture(...scripts) {
  return startDatabase(scripts, ['anon'])
}

export async function startAuthenticatedFixture(...scripts) {
  const fixture = await startDatabase(scripts, ['anon', 'authenticated'])
  return {
    ...fixture,
    token: claims => signToken({ ...claims, role: 'authenticated' }),
  }
}

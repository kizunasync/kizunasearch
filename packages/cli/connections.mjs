import { spawn } from 'node:child_process'
import { catalogSQL, fromCatalog, projectURL } from './planner.mjs'
import { management, verifyBefore, verifyAfter } from './management.mjs'
import { selfHosted } from './session.mjs'

function prefix(ref) {
  if (!selfHosted(ref)) throw Error('Use --remote=self:NAME with a configured PostgreSQL service.')
  return 'KIZUNASEARCH_SELF_' + ref.slice(5).toUpperCase() + '_'
}

export function appSession(ref, env = process.env) {
  if (!selfHosted(ref)) {
    const url = projectURL(env.SUPABASE_URL)
    if (ref && url !== 'https://' + ref + '.supabase.co') throw Error('Confirm the target project in SUPABASE_URL.')
    return { url, key: env.SUPABASE_PUBLISHABLE_KEY, jwt: env.SUPABASE_USER_JWT }
  }
  const name = prefix(ref)
  const source = env[name + 'URL']
  let url
  try { url = new URL(source) } catch { throw Error('Configure the Data API URL in ' + name + 'URL.') }
  const loopback = ['127.0.0.1', '[::1]', 'localhost'].includes(url.hostname)
  if (!(url.protocol === 'https:' || url.protocol === 'http:' && loopback) ||
    url.origin + '/' !== url.href || url.username || url.password) {
    throw Error('Choose an HTTPS project origin or a loopback development URL.')
  }
  return {
    url: url.origin, key: env[name + 'PUBLISHABLE_KEY'], anonymous: env[name + 'ANON_KEY'],
    jwt: env[name + 'USER_JWT'],
  }
}

// This only catches misplaced keys. Supabase verifies the signature and the user's permissions.
function tokenRole(value) {
  if (typeof value !== 'string' || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(value)) return
  try {
    return JSON.parse(Buffer.from(value.split('.')[1], 'base64url').toString('utf8'))?.role
  } catch {
    return undefined
  }
}

export function searchSession(ref, env = process.env) {
  const { url, key, jwt, anonymous } = appSession(ref, env)
  if (key && anonymous) throw Error('Use just one application key for this self-hosted project.')
  if (anonymous) {
    if (tokenRole(anonymous) !== 'anon') throw Error('Use the self-hosted project’s anonymous key.')
  } else if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) {
    const name = selfHosted(ref) ? prefix(ref) : 'SUPABASE_'
    throw Error('Set ' + name + 'PUBLISHABLE_KEY.')
  }
  if (jwt && tokenRole(jwt) !== 'authenticated') throw Error('Use a signed-in user token.')
  const bearer = jwt || anonymous
  const headers = { apikey: key || anonymous, 'Content-Type': 'application/json' }
  if (bearer) headers.Authorization = 'Bearer ' + bearer
  return { url, headers }
}

function serviceName(ref) {
  const key = prefix(ref) + 'SERVICE'
  const service = process.env[key]
  if (!service || !/^[A-Za-z0-9_.-]{1,64}$/.test(service)) {
    throw Error('Configure the PostgreSQL service name in ' + key + '.')
  }
  return service
}

export function targetIdentity(ref) {
  return selfHosted(ref) ? [ref, serviceName(ref)] : ref
}

function runService(ref, sql, readOnly) {
  const service = serviceName(ref)
  return new Promise((resolve, reject) => {
    const child = spawn('psql', ['-X', '--no-password', '--no-align', '--tuples-only', '--quiet',
      '--set', 'ON_ERROR_STOP=1', '--dbname', 'service=' + service], {
      env: { ...process.env, PGCONNECT_TIMEOUT: '8', PSQL_PAGER: '' },
      stdio: ['pipe', 'pipe', 'ignore'], timeout: readOnly ? 18000 : 120000,
    })
    const parts = []
    let bytes = 0
    child.on('error', () => reject(Error('Could not start psql. Install it on the operator machine.')))
    child.stdin.on('error', () => reject(Error('The connection failed. Check the PostgreSQL service.')))
    child.stdout.on('data', chunk => {
      bytes += chunk.length
      if (bytes <= 16 * 1024 * 1024) parts.push(chunk)
      else child.kill()
    })
    child.once('close', code => {
      if (code !== 0 || bytes > 16 * 1024 * 1024) {
        return reject(Error('The PostgreSQL service request failed. Check the service and inspect the project.'))
      }
      resolve(Buffer.concat(parts).toString('utf8').trim())
    })
    child.stdin.end(readOnly ? 'begin read only;\n' + sql + '\ncommit;\n' : sql)
  })
}

export function connection(ref) {
  if (!selfHosted(ref)) {
    const client = management()
    return { ...client, checks: sql => client.readChecks(ref, sql) }
  }
  const catalog = async target => {
    if (target !== ref) throw Error('Confirm the target PostgreSQL service.')
    return fromCatalog(JSON.parse(await runService(ref, catalogSQL, true)))
  }
  return {
    catalog,
    checks: async sql => JSON.parse(await runService(ref, sql, true)),
    async apply(target, before, result, confirm) {
      if (ref !== target || ref !== confirm) throw Error('Confirm the target PostgreSQL service.')
      const reviewed = await verifyBefore(catalog, ref, before, result)
      await runService(ref, reviewed.sql, false)
      await verifyAfter(catalog, ref, result)
    },
  }
}

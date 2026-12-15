import { catalogSQL, fromCatalog, plan } from './planner.mjs'

export const safeText = value => String(value).replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/gu, '')
export function project(ref) {
  if (!/^[a-z0-9]{20}$/.test(ref ?? '')) throw Error('Provide the 20-character Supabase project ref.')
  return ref
}

export function management(token = process.env.SUPABASE_ACCESS_TOKEN) {
  if (!token || /\s/.test(token)) throw Error('Set SUPABASE_ACCESS_TOKEN for the Management API.')
  async function request(path, body) {
    const result = await fetch('https://api.supabase.com/v1/' + path, {
      method: body ? 'POST' : 'GET', redirect: 'error', signal: AbortSignal.timeout(body?.read_only === false ? 120000 : 18000),
      cache: 'no-store', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body)
    })
    if (!result.ok) throw Error('Supabase Management API returned HTTP ' + result.status + '. Check project access and inspect the schema before retrying.')
    return result.status === 204 ? null : result.json()
  }
  const catalog = async ref => fromCatalog(await request('projects/' + project(ref) + '/database/query/read-only',
    {query: catalogSQL, disable_statement_timeout: false}))
  return {
    catalog,
    async readChecks(ref, sql) {
      const rows = await request('projects/' + project(ref) + '/database/query/read-only',
        { query: sql, disable_statement_timeout: false })
      return rows[0]?.checks
    },
    async projects() {
      const items = await request('projects')
      return items.map(item => ({ ref: project(item.ref ?? item.id), name: safeText(item.name) }))
    },
    async apply(ref, before, result, confirm) {
      if (project(ref) !== confirm) throw Error('Confirm the target project ref before applying.')
      const reviewed = await verifyBefore(catalog, ref, before, result)
      await request('projects/' + ref + '/database/query', { query: reviewed.sql, read_only: false, disable_statement_timeout: false })
      await verifyAfter(catalog, ref, result)
    }
  }
}

export async function verifyBefore(catalog, ref, before, result) {
  const current = (await catalog(ref)).find(t => t.name === result.config.table)
  if (!current || JSON.stringify(current) !== JSON.stringify(before)) throw Error('The table changed. Review a new migration.')
  const reviewed = plan(result.config, result.operation, current.installed)
  if (reviewed.sql !== result.sql) throw Error('The migration changed. Review a new migration.')
  return reviewed
}

export async function verifyAfter(catalog, ref, result) {
  const after = (await catalog(ref)).find(t => t.name === result.config.table)
  if (!after || (result.operation === 'delete' ? after.installed : after.outdated || JSON.stringify(after.installed) !== JSON.stringify(result.config))) {
    throw Error('Supabase accepted the migration but verification failed. Inspect the project before retrying.')
  }
}

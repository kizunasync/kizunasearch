import { open } from 'node:fs/promises'
import { join } from 'node:path'
import { connection } from './connections.mjs'
import { schemaChecks } from './checks.mjs'
import { applyWithReceipt, approval, status } from './operations.mjs'
import { fromCatalog, plan } from './planner.mjs'

const maxBytes = 4 * 1024 * 1024

export function reviewDocument(target, before, result) {
  const { operation, config, sql, sqlSha256, sha256 } = result
  return { format: 'kizunasearch/1', target, before, operation, config, sql, sqlSha256, sha256 }
}

export function reviewFile(target, before, result) {
  const body = JSON.stringify(reviewDocument(target, before, result), null, 2) + '\n'
  if (Buffer.byteLength(body) > maxBytes) throw Error('A saved plan may contain up to 4 MiB.')
  return body
}

async function readPlan(path) {
  const file = await open(path, 'r')
  try {
    const { size } = await file.stat()
    if (!size || size > maxBytes) throw Error('Choose a nonempty plan of at most 4 MiB.')
    const bytes = Buffer.alloc(size + 1)
    let offset = 0
    while (offset < bytes.length) {
      const { bytesRead } = await file.read(bytes, offset, bytes.length - offset, offset)
      if (!bytesRead) break
      offset += bytesRead
    }
    if (offset !== size) throw Error('The saved plan changed. Review it again.')
    return JSON.parse(bytes.toString('utf8', 0, size))
  } finally {
    await file.close()
  }
}

function regenerate(data, target, digest) {
  if (data?.format !== 'kizunasearch/1' || data.target !== target || digest !== data.sha256) {
    throw Error('The saved target or digest differs from the approved change.')
  }
  const [before] = fromCatalog([data.before])
  if (!data.config || before.name !== data.config.table ||
      (data.operation === 'setup') === Boolean(before.installed)) {
    throw Error('The table or operation changed. Review a new plan.')
  }
  const result = plan(data.config, data.operation, before.installed)
  const { sha256, sqlSha256 } = approval(target, before, result)
  // The saved SQL is review evidence. Only freshly generated SQL reaches a database.
  if (digest !== sha256 || data.sqlSha256 !== sqlSha256 || data.sql !== result.sql ||
      JSON.stringify(data.config) !== JSON.stringify(result.config)) {
    throw Error('The migration or digest differs from the reviewed plan.')
  }
  if (result.operation !== 'delete' && schemaChecks(before, result.config).some(c => c.status !== 'passed')) {
    throw Error('Check the key, column types and row policies before applying a saved plan.')
  }
  return { before, result: { ...result, sha256, sqlSha256 } }
}

export function migrationPath(table, date = new Date()) {
  const timestamp = date.toISOString().replace(/\D/g, '').slice(0, 14)
  return join('supabase', 'migrations', timestamp + '_kizunasearch_' + table + '.sql')
}

export async function reviewedChange(flags, command, document) {
  const { project: target, sha256, confirm, yes } = flags
  if ((!flags.plan && !document) || !flags.management || !target || !/^[a-f0-9]{64}$/.test(sha256 ?? '')) {
    throw Error('A reviewed change requires --plan FILE, --remote=REF and --sha256 DIGEST.')
  }
  if (command !== 'migration' && (!yes || confirm !== target)) {
    throw Error('A reviewed change requires --confirm REF and --yes from the operator.')
  }
  const data = document ?? await readPlan(flags.plan)
  const { before, result } = regenerate(data, target, sha256)
  const base = { target, table: before.name, operation: result.operation, sha256, sqlSha256: result.sqlSha256 }
  const client = connection(target)
  const check = digest => {
    if (digest !== sha256) throw Error('The requested digest differs from the approved change.')
  }
  const inspect = async digest => {
    check(digest)
    const receipt = await status(sha256, target, { optional: true, reconcile: false })
    if (receipt) return { ...base, ...receipt }
    const current = (await client.catalog(target)).find(t => t.name === before.name)
    const state = JSON.stringify(current) === JSON.stringify(before) ? 'ready' : 'changed'
    return { ...base, state }
  }
  const exportSQL = async digest => {
    const current = await inspect(digest)
    if (current.state !== 'ready') throw Error('The table or operation changed. Inspect the project.')
    return { ...base, sql: result.sql }
  }
  let pending
  const apply = async digest => {
    check(digest)
    if (command === 'migration') throw Error('Migration export cannot apply a change.')
    if (pending) return pending
    pending = (async () => {
      const current = await inspect(digest)
      if (current.state === 'verified' && current.observed === 'verified') {
        return { ...base, operationId: digest, state: 'verified', alreadyApplied: true }
      }
      if (current.state !== 'ready') {
        throw Error('Inspect the project and receipt before proceeding. The prior operation or table changed.')
      }
      const operationId = await applyWithReceipt(client, target, before, result, confirm, { once: true })
      return { ...base, operationId, state: 'verified', alreadyApplied: false }
    })()
    try {
      return await pending
    } finally {
      pending = undefined
    }
  }
  return { ...base, inspect, exportSQL, apply }
}

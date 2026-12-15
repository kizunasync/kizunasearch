import { createHash } from 'node:crypto'
import { constants } from 'node:fs'
import { lstat, mkdir, open, readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { connection, targetIdentity } from './connections.mjs'

const fingerprint = value => createHash('sha256').update(JSON.stringify(value)).digest('hex')
/** A search an earlier release installed differs from the same settings rebuilt by this release. */
const searchState = table => table?.outdated ? [true, table.installed] : table?.installed ?? null
const directory = () => join(resolve(process.env.KIZUNASEARCH_STATE_DIR || join(homedir(), '.kizunasearch')), 'operations')
function pathFor(id) {
  if (!/^[a-f0-9]{64}$/.test(id ?? '')) throw Error('Use the 64-character operation digest.')
  return join(directory(), id + '.jsonl')
}

export function approval(ref, before, plan) {
  const sqlSha256 = createHash('sha256').update(plan.sql).digest('hex')
  const sha256 = ref ? fingerprint([targetIdentity(ref), before, plan.operation, sqlSha256]) : sqlSha256
  return { sqlSha256, sha256 }
}

async function record(id, detail, first = false) {
  const dir = directory()
  await mkdir(dir, { recursive: true, mode: 0o700 })
  const stat = await lstat(dir)
  if (!stat.isDirectory() || (process.platform !== 'win32' && (stat.mode & 0o077) !== 0)) {
    throw Error('Choose a private operations directory with mode 0700.')
  }
  const flags = constants.O_WRONLY | constants.O_APPEND | (constants.O_NOFOLLOW || 0)
  const file = await open(pathFor(id), flags | (first ? constants.O_CREAT | constants.O_EXCL : 0), 0o600)
  try {
    await file.writeFile(JSON.stringify({ ...detail, time: new Date().toISOString() }) + '\n')
    await file.sync()
  } finally {
    await file.close()
  }
}

async function history(id) {
  let text
  try { text = await readFile(pathFor(id), 'utf8') }
  catch (err) { if (err.code === 'ENOENT') return []; throw err }
  const rows = text.trim().split('\n').map(line => JSON.parse(line))
  if (!rows.length || rows[0].operationId !== id) throw Error('Could not verify the operation receipt.')
  return rows
}

function compare(receipt, table) {
  if (!table || receipt.shape !== fingerprint([table.name, table.rls, table.key, table.columns])) return 'changed'
  /** Receipts written before 0.1.1-alpha.2 fingerprinted the installed settings alone. */
  const current = fingerprint(receipt.format === 2 ? searchState(table) : table.installed ?? null)
  if (current === receipt.after) return 'verified'
  if (current === receipt.before) return 'unchanged'
  return 'changed'
}

export async function status(id, ref, { optional = false, reconcile = true } = {}) {
  const rows = await history(id)
  if (optional && !rows.length) return null
  if (!rows.length) throw Error('No local receipt for this operation.')
  const first = rows[0]
  if (ref && first.targetHash !== fingerprint(targetIdentity(ref))) throw Error('Confirm the target project for this receipt.')
  const result = {
    operationId: id, operation: first.operation, table: first.table, target: first.target,
    started: first.time, updated: rows.at(-1).time, state: rows.at(-1).state,
  }
  if (ref) {
    const table = (await connection(ref).catalog(ref)).find(t => t.name === first.table)
    const observed = compare(first, table)
    result.observed = observed
    if (reconcile && result.state !== 'verified' && result.state !== observed) {
      await record(id, { state: observed })
      result.state = observed
    }
  }
  return result
}

export async function applyWithReceipt(client, ref, before, plan, confirm, { once = false } = {}) {
  if (ref !== confirm) throw Error('Confirm the target project before applying.')
  const id = approval(ref, before, plan).sha256
  if (plan.sha256 && plan.sha256 !== id) throw Error('The target or migration changed. Review the plan again.')
  const next = plan.operation === 'delete' ? null : plan.config
  const rows = await history(id)
  if (rows.length && (once || ['started', 'unknown'].includes(rows.at(-1).state))) {
    const err = Error('Inspect the project after the interrupted operation before submitting another change.')
    err.operationId = id
    throw err
  }
  const detail = {
    operationId: id, format: 2, state: 'started', target: ref, targetHash: fingerprint(targetIdentity(ref)),
    operation: plan.operation, table: before.name,
    shape: fingerprint([before.name, before.rls, before.key, before.columns]),
    before: fingerprint(searchState(before)), after: fingerprint(next),
  }
  await record(id, detail, !rows.length)
  try {
    await client.apply(ref, before, plan, confirm)
    await record(id, { state: 'verified' })
  } catch (cause) {
    await record(id, { state: 'unknown' }).catch(() => {})
    const err = Error('Inspect the project before retrying with kizunasearch status --operation ' + id + '. ' + cause.message)
    err.operationId = id
    throw err
  }
  return id
}

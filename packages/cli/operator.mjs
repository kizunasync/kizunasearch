import { randomBytes, timingSafeEqual } from 'node:crypto'
import { prepare } from './commands.mjs'
import { connection } from './connections.mjs'
import { approval } from './operations.mjs'
import { fromCatalog } from './planner.mjs'
import { reviewedChange, reviewDocument } from './review.mjs'

const minutes = n => n * 60_000
const validUntil = (now, n) => now() + minutes(n)

async function body(req) {
  const parts = []
  let length = 0
  for await (const part of req) {
    length += part.length
    if (length > 64 * 1024) throw Error('This request exceeds 64 KiB.')
    parts.push(part)
  }
  const value = JSON.parse(Buffer.concat(parts).toString('utf8'))
  if (!value || Array.isArray(value) || typeof value !== 'object') throw Error('Use a JSON object.')
  return value
}

const keys = (value, names) => Object.keys(value).length === names.length &&
  names.every(key => Object.hasOwn(value, key))

function differences(previous, current) {
  if (!current) return ['The table no longer exists.']
  const changes = []
  if (previous.key !== current.key) changes.push('The primary key changed.')
  if (previous.rls !== current.rls) changes.push('Row security changed.')
  if (JSON.stringify([previous.installed, previous.outdated]) !== JSON.stringify([current.installed, current.outdated])) changes.push('Search settings changed.')
  const present = new Map(current.columns.map(c => [c.name, c.type]))
  for (const column of previous.columns) {
    if (!present.has(column.name)) changes.push('Removed ' + column.name)
    else if (present.get(column.name) !== column.type) changes.push('Changed type of ' + column.name)
    present.delete(column.name)
  }
  for (const name of present.keys()) changes.push('Added ' + name)
  if (!changes.length) changes.push('The order of the columns changed.')
  return changes.slice(0, 20)
}

export function pairedProject({ project, code, writable = false, now = Date.now }) {
  const client = connection(project)
  const expires = validUntil(now, 5)
  let pin = Buffer.from(code)
  let session
  let review
  let generation = 0
  let submitting = false

  const connected = sid => session && session.until > now() && session.sid === sid
  const info = () => ({ target: project, writable })
  function status(sid) {
    return { terminal: true, ...(connected(sid) ? { paired: info() } : {}) }
  }
  function logout() {
    generation++
    session = undefined
    review = undefined
  }

  async function handle(path, req, res, sid, send) {
    if (req.headers['content-type']?.split(';')[0] !== 'application/json') return send(415, {})
    let input
    try { input = await body(req) } catch { return send(400, { error: 'Check the request format and size.' }) }
    if (path === 'pair') {
      const provided = Buffer.from(typeof input.code === 'string' ? input.code : '')
      if (!pin || now() >= expires || provided.length !== pin.length || !timingSafeEqual(pin, provided)) {
        return send(403, { error: 'Check the code or restart Studio in your terminal for a new one.' })
      }
      pin.fill(0)
      pin = undefined
      session = { sid: randomBytes(32).toString('base64url'), until: validUntil(now, 60) }
      res.setHeader('Set-Cookie', 'ks_session=' + session.sid + '; HttpOnly; SameSite=Strict; Path=/connect; Max-Age=3600')
      return send(200, info())
    }
    if (!connected(sid)) return send(403, { error: 'Restart Studio in the terminal and pair this tab again.' })
    if (path === 'logout') {
      logout()
      res.setHeader('Set-Cookie', 'ks_session=; HttpOnly; SameSite=Strict; Path=/connect; Max-Age=0')
      return send(200, {})
    }
    if (submitting) return send(409, { error: 'A change is in progress. Inspect its receipt before continuing.' })
    if (path === 'tables' && keys(input, [])) {
      const tables = await client.catalog(project)
      return connected(sid) ? send(200, tables) : send(403, {})
    }
    if (path === 'review' && keys(input, ['before', 'config', 'operation'])) {
      if (!['setup', 'edit', 'delete'].includes(input.operation)) {
        return send(400, { error: 'Choose an operation to review.' })
      }
      review = undefined
      const step = ++generation
      const [before] = fromCatalog([input.before])
      const current = (await client.catalog(project)).find(t => t.name === before.name)
      if (!connected(sid) || generation !== step) return send(409, { error: 'Open the latest review.' })
      if (JSON.stringify(before) !== JSON.stringify(current)) {
        return send(409, { error: 'The table changed. Reload the schema and review your choices.',
          changes: differences(before, current) })
      }
      const result = prepare(input.operation, {}, current, input.config)
      const document = reviewDocument(project, current, { ...result, ...approval(project, current, result) })
      review = { document, until: validUntil(now, 10) }
      return send(200, document)
    }
    if (path !== 'apply' || !writable) return send(404, { error: 'This host does not allow changes.' })
    if (!keys(input, ['sha256', 'confirm']) || input.confirm !== project || !review ||
        input.sha256 !== review.document.sha256 || now() >= review.until) {
      return send(409, { error: 'Confirm the target and open a fresh review for this plan.' })
    }
    const { document } = review
    submitting = true
    try {
      const change = await reviewedChange({ management: true, project, yes: true, ...input }, 'studio', document)
      if (!connected(sid)) return send(403, {})
      return send(200, await change.apply(input.sha256))
    } catch (error) {
      const current = await client.catalog(project).then(tables => tables.find(t => t.name === document.before.name)).catch(() => undefined)
      return send(409, {
        error: 'Studio could not verify the change. Inspect the target and operation receipt before retrying.',
        operationId: error.operationId ?? document.sha256,
        ...(current && JSON.stringify(current) !== JSON.stringify(document.before) &&
          { changes: differences(document.before, current) }),
      })
    } finally {
      submitting = false
    }
  }
  return { handle, status }
}

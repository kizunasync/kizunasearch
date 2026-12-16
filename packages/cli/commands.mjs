import { reviewFile } from './review.mjs'
import { approval, applyWithReceipt } from './operations.mjs'
import { readFile, writeFile } from 'node:fs/promises'
import { inspect, fromCatalog, parseSearch, plan, fieldType } from './planner.mjs'
import { connection } from './connections.mjs'
import { diagnose, schemaChecks } from './checks.mjs'

export const readJSON = async file => JSON.parse(await readFile(file, 'utf8'))
export const split = s => s ? s.split(',').map(x => x.trim()) : []
export const save = (path, text) => writeFile(path, text, {flag:'wx',mode:0o600})
export async function catalog(flags) {
  if (flags.catalog && flags.management) throw Error('Choose either a catalog or a managed connection.')
  if (flags.catalog) return fromCatalog(await readJSON(flags.catalog))
  if (flags.management) return connection(flags.project).catalog(flags.project)
  return inspect(process.env.SUPABASE_URL, process.env.SUPABASE_PUBLISHABLE_KEY)
}

function fixedConditions(text, previous) {
  if (text === undefined) return previous
  if (text === 'off') return undefined
  if (!text) throw Error('Use --where published:true or off.')
  const names = new Set()
  return Object.fromEntries(split(text).map(entry => {
    const pair = /^([a-z][a-z0-9_]*):(true|false)$/.exec(entry)
    if (!pair || names.has(pair[1])) throw Error('Use one fixed filter per boolean field, such as --where published:true.')
    names.add(pair[1])
    return [pair[1], pair[2] === 'true']
  }))
}

function ranking(text, search, previous) {
  if (text === 'off') return undefined
  if (text === undefined) {
    if (previous === undefined) return undefined
    return Object.fromEntries(Object.entries(previous).filter(([field]) => search.includes(field)))
  }
  if (!text) throw Error('Use --weights title:5,body:1 or off.')
  const names = new Set()
  return Object.fromEntries(split(text).map(entry => {
    const pair = /^([a-z][a-z0-9_]*):([1-9][0-9]{0,2})$/.exec(entry)
    if (!pair || names.has(pair[1])) throw Error('Set each field weight once, for example --weights title:5,body:1.')
    names.add(pair[1])
    return [pair[1], Number(pair[2])]
  }))
}

export function parseTuning(text) {
  if (text === 'off') return undefined
  if (typeof text !== 'string' || !text.trim()) throw Error('Use --tuning JSON or off.')
  let value
  try {
    value = JSON.parse(text)
  } catch {
    throw Error('Tuning JSON is malformed. Use an object such as {"matching":"all"} or off.')
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Tuning must be a JSON object.')
  return value
}

export function prepare(operation, flags, table, config) {
  if (table && config && table.name !== config.table) throw Error('Choose the same table as the configuration.')
  if (flags.client !== undefined && (!flags.platform || !['sdk', 'supabase'].includes(flags.client))) {
    throw Error('Use --client sdk or --client supabase with --platform.')
  }
  const previous = table?.installed
  if (operation === 'info') {
    if (!table && !config) throw Error('Use --catalog, --management or --config to inspect search.')
    return { table: table?.name ?? config.table, rls: table?.rls ?? null, installed: table ? previous ?? null : undefined,
      ...(table?.outdated ? { outdated: true } : {}), config: config ? plan(config).config : previous, columns: table?.columns }
  }
  if (operation === 'delete') {
    if (table && !previous) throw Error('No managed installation found. Import a fresh SQL Editor catalog.')
    if (!previous && !config) throw Error('Provide an installed configuration or a fresh catalog.')
    return plan(previous ?? config, 'delete')
  }
  if (operation === 'setup' && previous) throw Error('This table already has search. Use edit.')
  if (operation === 'edit' && !previous && (!config || table)) throw Error('Edit needs an installed configuration or its catalog.')
  if (table?.rls === false) throw Error('Enable RLS and review the read policies first.')
  const base = config ?? previous
  const name = table?.name ?? flags.table ?? base?.table
  const key = flags.key ?? base?.key ?? table?.key
  const detected = table?.columns ?? []
  if (!name || !key || (!flags.search && !base)) throw Error('Provide --table, --key and --search, or use --config.')
  if (table?.key && table.key !== key) throw Error('The selected key differs from the primary key.')
  const specs = (flags.search ? flags.search.split(/,(?!\s*[+-]?\d+\s*\))/) : []).map(raw => {
    const item = raw.trim()
    if (item.includes(':') || detected.length || !Object.hasOwn(base?.types ?? {},item)) return item
    return item + ':' + base.types[item]
  })
  const columns = flags.search ? parseSearch(specs, detected) : {search: base.search, types: base.types}
  const result = plan({
    table: name, key, ...columns,
    where: fixedConditions(flags.where, base?.where),
    weights: flags.weights === undefined && !flags.search ? base?.weights :
      ranking(flags.weights, columns.search, base?.weights),
    tuning: flags.tuning === undefined ? base?.tuning : parseTuning(flags.tuning),
    return: flags.return === undefined ? base?.return : split(flags.return),
    roles: flags.roles === undefined ? base?.roles : split(flags.roles),
    geo: flags.geo === 'off' ? undefined : flags.geo ?? base?.geo,
    vector: flags.vector === 'off' ? undefined : flags.vector ?? base?.vector,
    fragments: flags['no-fragments'] ? false : flags.fragments ?? base?.fragments,
    filters: flags['no-filters'] ? false : flags.filters ?? base?.filters,
    proximity: flags['no-proximity'] ? false : flags.proximity ?? base?.proximity
  }, operation, previous ?? config)
  if (flags.platform !== undefined) {
    const chosen = result.snippets.find(p => p.id === flags.platform)
    if (!chosen) throw Error('Choose a platform from ' + result.snippets.map(p => p.id).join(', ') + '.')
    result.snippet = flags.client === 'supabase' ? chosen.native : chosen.code
    result.snippets = [chosen]
  }
  if (table) {
    const cfg = result.config
    for (const field of Object.keys(cfg.where ?? {})) {
      if (fieldType(detected.find(c => c.name === field)?.type)?.type !== 'bool') {
        throw Error('The fixed filter needs a boolean column named ' + field + '.')
      }
    }
    for (const name of [key, ...cfg.search, ...cfg.return, cfg.geo, cfg.vector].filter(Boolean)) {
      if (!detected.some(c => c.name === name)) throw Error('A configured column is missing from the table.')
    }
  }
  return result
}

export async function execute(operation, flags) {
  const config = flags.config ? await readJSON(flags.config) : null
  if (config && (flags.table && flags.table !== config.table || operation === 'setup' && ['key','roles','search','return','weights','tuning','where'].some(k => k in flags))) {
    throw Error('Use --config on its own or edit the saved configuration.')
  }
  if (flags.apply && !flags.sha256) throw Error('Applying a migration requires --sha256 with the reviewed digest.')
  if (flags.apply && (!flags.management || !flags.yes || !flags.project || flags.confirm !== flags.project || flags.catalog)) {
    throw Error('Applying a migration requires --management --project REF --confirm REF --yes.')
  }
  let table
  if (flags.management || flags.catalog) {
    table = (await catalog(flags)).find(t => t.name === (config?.table ?? flags.table))
    if (!table) throw Error('Choose a table from the project.')
  }
  const result = prepare(operation, flags, table, config)
  if (operation === 'info') return result
  Object.assign(result, approval(flags.management ? flags.project : undefined, table, result))
  if (flags.sha256 && flags.sha256 !== result.sha256) throw Error('The migration digest differs from the one reviewed.')
  if (flags['dry-run']) return { ...result, dryRun: true }
  if (flags['save-plan']) await save(flags['save-plan'], reviewFile(flags.project, table, result))
  if (flags.out) await save(flags.out, result.sql)
  if (flags['save-config']) await save(flags['save-config'], JSON.stringify(result.config,null,2) + '\n')
  if (flags.apply) {
    result.operationId = await applyWithReceipt(connection(flags.project), flags.project, table, result, flags.confirm)
    result.applied = true
  }
  return result
}

export async function inspectCommand(operation, flags) {
  if (!flags.management && !flags.catalog) throw Error('Choose a managed project or an exported catalog.')
  const expected = flags.config ? plan(await readJSON(flags.config)).config : undefined
  if (expected && flags.table && flags.table !== expected.table) throw Error('Match the table to the saved configuration.')
  const table = (await catalog(flags)).find(t => t.name === (flags.table ?? expected?.table))
  if (!table) throw Error('Choose a table from the catalog.')
  if (operation === 'check_project' && !table.installed && !expected) {
    return {
      table: table.name, installed: null, rls: table.rls ?? null, ok: false,
      checks: [
        { id: 'installed', status: 'failed', hint: 'No managed search found. Use plan for a new installation.' },
        { id: 'database_objects', status: 'skipped', hint: 'Refresh the catalog after deployment and check again.' },
      ],
    }
  }
  if (operation === 'export') {
    if (!table.installed) throw Error('No managed installation found. Import a fresh SQL Editor catalog.')
    if (flags.out) await save(flags.out, JSON.stringify(table.installed, null, 2) + '\n')
    return { table: table.name, config: table.installed }
  }
  if (operation === 'lint') {
    const config = expected ?? table.installed
    if (!config) throw Error('Lint requires an installed search or --config FILE.')
    const checks = schemaChecks(table, config)
    return { table: table.name, checks, ok: checks.every(c => c.status === 'passed') }
  }
  return diagnose(table, expected, flags.management ? connection(flags.project) : null)
}

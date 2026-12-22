import { features } from './advanced.mjs'
import { marker, searchIndex, signature } from './lifecycle.mjs'
import { fieldType, isGeography, isVector, plan } from './planner.mjs'
import { wordColumn } from './tiers.mjs'

const inputColumns = c => [...new Set([c.key, ...c.search, ...c.return, ...Object.keys(c.where ?? {}), c.vector, c.geo].filter(Boolean))]
const check = (id, ok, hint) => ({ id, status: ok ? 'passed' : 'failed', ...(ok ? {} : { hint }) })

export function columnChecks(table, config) {
  const columns = new Map(table.columns.map(c => [c.name, c.type]))
  return inputColumns(config).map(name => {
    const type = columns.get(name)
    const id = 'column.' + name
    if (!columns.has(name)) return check(id, false, 'The catalog has no column named ' + name + '.')
    if (config.search.includes(name) && fieldType(type)?.type !== config.types[name]) {
      return check(id, false, 'The search type for ' + name + ' differs from the catalog. Check the column type and refresh the schema.')
    }
    if (Object.hasOwn(config.where ?? {}, name) && fieldType(type)?.type !== 'bool') {
      return check(id, false, 'The fixed filter needs a boolean column named ' + name + '.')
    }
    if (name === config.vector && !isVector(type)) return check(id, false, 'Choose a vector column for ' + name + '.')
    if (name === config.geo && !isGeography(type)) return check(id, false, 'Choose a geography point for ' + name + '.')
    return check(id, true)
  })
}

export function schemaChecks(table, config) {
  return [
    check('row_security', table.rls === true, 'Inspect the read policies and use the SQL Editor schema export.'),
    check('primary_key', table.key === config.key, 'Check the single primary key.'),
    ...columnChecks(table, config),
  ]
}

export function diagnosticSQL(input) {
  const { config, rpc } = plan(input)
  const extra = features(config)
  const relation = `'public."${config.table}"'::regclass`
  const match = marker(config)
  const expressions = []
  const condition = (id, sql) => expressions.push(`('${id}', coalesce((${sql}),false))`)
  for (const ext of ['pgroonga', ...(config.tuning ? ['fuzzystrmatch'] : []), ...(config.geo ? ['postgis'] : []), ...(config.vector ? ['vector'] : [])]) {
    condition('extension.' + ext, `exists (select from pg_extension e
      join pg_namespace n on n.oid = e.extnamespace
      where e.extname = '${ext}' and n.nspname = 'extensions')`)
  }
  const functions = [
    [rpc, signature()], [rpc + '_page', 'text,text,text,jsonb,jsonb'],
    ...(config.fragments ? [['ks_fragments_' + config.table, 'text,text']] : []),
    ...(!config.tuning && config.search.some(name => wordColumn(config.types[name])) ? [['ks_typos_' + config.table, 'text,text']] : []),
  ]
  for (const [name, args] of functions) {
    const path = name.startsWith('ks_fragments_') ? 'pg_catalog' : 'pg_catalog, extensions'
    const reg = `to_regprocedure('public."${name}"(${args})')`
    condition('function.' + name, `exists (select from pg_proc p where p.oid = ${reg}
      and not p.prosecdef and 'search_path=${path}' = any(p.proconfig)
      and obj_description(p.oid,'pg_proc') = '${match}')`)
    for (const role of ['anon', 'authenticated']) {
      condition('execute.' + role + '.' + name,
        `has_function_privilege('${role}', ${reg}, 'EXECUTE') = ${config.roles.includes(role)}`)
    }
  }
  const indexes = [
    ...config.search.map((column, i) => ({ ...searchIndex(config.table, i, config.types[column]), words: wordColumn(config.types[column]) })),
    ...extra.indexes,
  ]
  for (const { name, method, words } of indexes) {
    condition('index.' + name, `exists (select from pg_index i
      join pg_class c on c.oid = i.indexrelid join pg_am a on a.oid = c.relam
      where i.indrelid = ${relation} and c.relname = '${name}' and a.amname = '${method}'
        and i.indisready and i.indisvalid and obj_description(c.oid, 'pg_class') = '${match}'${words ? `
        and c.reloptions @> array['tokenizer=TokenNgram("loose_symbol", true)']` : ''})`)
  }
  for (const role of config.roles) {
    condition('select.' + role, inputColumns(config).map(col =>
      `has_column_privilege('${role}', ${relation}, '${col}', 'SELECT')`).join(' and '))
    condition('read_policy.' + role, `exists (select from pg_policy p
      where p.polrelid = ${relation} and p.polcmd in ('r','*') and p.polpermissive
        and (0 = any(p.polroles) or '${role}'::regrole::oid = any(p.polroles)))`)
  }
  return `select json_agg(r order by r.id) as checks from (values
  ${expressions.join(',\n  ')}
) as r(id, ok);`
}

export async function diagnose(table, expected, client) {
  if (!table) throw Error('Choose a table from a fresh catalog or connected project.')
  const config = expected ? plan(expected).config : table.installed
  if (!config || config.table !== table.name) throw Error('Choose an installed table or provide the matching configuration.')
  const checks = schemaChecks(table, config)
  const installed = table.installed && JSON.stringify(config) === JSON.stringify(table.installed)
  checks.push(check('installed', installed, 'Compare the installed search settings with the reviewed configuration.'))
  const sql = diagnosticSQL(config)
  if (client && installed && !checks.some(c => c.status === 'failed')) {
    const live = await client.checks(sql)
    if (!Array.isArray(live) || !live.length) throw Error('Could not read the diagnostic results.')
    for (const item of live) {
      const stale = table.outdated && /^(function|execute|index)\./.test(item.id)
      checks.push(check(item.id, item.ok === true && !stale, stale
        ? 'An earlier release installed this search. Rebuild it with an edit that keeps the installed fields.'
        : 'Review this object with the project owner.'))
    }
  } else {
    checks.push({ id: 'database_objects', status: 'skipped', hint: 'Run the diagnostic SQL after the schema checks pass.' })
  }
  return {
    table: config.table, checks, sql,
    ok: checks.every(item => item.status === 'passed'),
    failed: checks.filter(item => item.status === 'failed').length,
    skipped: checks.filter(item => item.status === 'skipped').length,
  }
}

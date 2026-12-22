import { canonicalTuning, markJoin, tunedChecks, tunedCTEs, tunedOrder, tunedPositions, tuningVars, validateRequest } from './tuning.mjs'
import { snippets } from './snippets.mjs'
import { fragmentSQL } from './fragments.mjs'
import { pageSQL } from './page.mjs'
import { features, rankedQuery } from './advanced.mjs'
import { catalogMarkerPattern, markerPrefix, markerPrefixes, removal, searchFunctionAccess, searchIndex, signature, tagged } from './lifecycle.mjs'
import { compile } from './core.mjs'
import { highlightWords, matchingOptions, missingWords, optionChecks, optionColumns, strictBody, tierOrder, tierScore, tieredCTEs, typoSQL, wordColumn } from './tiers.mjs'

export const catalogSQL = `select coalesce(json_agg(t order by t.name), '[]') as tables
from (
  select c.relname as name, c.relrowsecurity as rls,
    (select obj_description(p.oid, 'pg_proc') from pg_proc p
      where p.pronamespace = n.oid and p.proname = 'kizunasearch_' || c.relname
        and p.pronargs in (3,4) and not p.prosecdef and obj_description(p.oid,'pg_proc') ~ '${catalogMarkerPattern}'
      order by p.pronargs desc limit 1) as installed,
    (select a.attname from pg_index i
     join pg_attribute a on a.attrelid = i.indrelid and a.attnum = i.indkey[0]
     where i.indrelid = c.oid and i.indisprimary and i.indnkeyatts = 1) as key,
    (select json_agg(json_build_object('name', a.attname, 'type',
       format_type(a.atttypid, null)) order by a.attnum)
     from pg_attribute a
     where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped) as columns
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r'
) t;`

const typeTable = [
  ['text', 'Words', 'text_full_text_search_ops_v2'],
  ['varchar', 'Words', 'varchar_full_text_search_ops_v2', 'character varying'],
  ['text[]', 'Words in list', 'text_array_full_text_search_ops_v2', '_text'],
  ['varchar[]', 'List item', 'varchar_array_term_search_ops_v2', 'character varying[]', '_varchar'],
  ['jsonb', 'JSON values', 'jsonb_ops_v2'],
  ['int4[]', 'Array equality', 'int4_array_ops', 'integer[]', '_int4'],
  ['uuid', 'Exact ID', 'uuid_ops'],
  ['bool', 'True or false', 'bool_ops', 'boolean'],
  ['int2', 'Number', 'int2_ops', 'smallint'],
  ['int4', 'Number', 'int4_ops', 'integer', 'int'],
  ['int8', 'Number', 'int8_ops', 'bigint'],
  ['float4', 'Number', 'float8_ops', 'real'],
  ['float8', 'Number', 'float8_ops', 'double precision'],
  ['numeric', 'Exact decimal', null, 'decimal'],
  ['timestamp', 'Date and time', 'timestamp_ops', 'timestamp without time zone'],
  ['timestamptz', 'Zoned time', 'timestamptz_ops', 'timestamp with time zone']
]
const types = new Map()
for (const [type, label, opclass, ...aliases] of typeTable) {
  const spec = { type, label, opclass: opclass && 'pgroonga_' + opclass }
  for (const name of [type, ...aliases]) types.set(name, spec)
}

export function fieldType(name) {
  const raw = String(name).trim().toLowerCase()
  const decimal = /^(?:numeric|decimal)\s*\(\s*(\d+)\s*(?:,\s*([+-]?\d+)\s*)?\)$/.exec(raw)
  if (decimal) {
    const [, precision, scale = '0'] = decimal
    if (+precision < 1 || +precision > 1000 || Math.abs(+scale) > 1000) return
    return types.get('numeric')
  }
  const spec = types.get(raw.replace(/\(\d+\)/g, ''))
  if (spec?.type !== 'numeric' || !raw.includes('(')) return spec
}
const scalarText = type => type === 'text' || type === 'varchar'
// Catalogs that omit type modifiers leave dimensions and SRID to the migration.
export const isGeography = type => /^(?:extensions\.)?geography(?:\(\s*point\s*(?:,\s*4326\s*)?\))?$/i.test(type)
export function isVector(type) {
  const match = /^(?:extensions\.)?vector(?:\(([1-9]\d*)\))?$/i.exec(type)
  return !!match && (!match[1] || Number(match[1]) <= 2000)
}
const ordered = type => ['int2', 'int4', 'int8', 'float4', 'float8', 'numeric', 'timestamp', 'timestamptz'].includes(type)

// PGroonga 3.2.5 writes eight bytes to a four-byte float4 index. Widen both sides losslessly.
function indexedValue(expression, type) {
  return type === 'float4' ? '(' + expression + '::float8)' : expression
}

function sqlMatch({ name, type, index }) {
  const value = indexedValue('p."' + name + '"', type)
  let match
  if (scalarText(type) || type === 'text[]') {
    const condition = term => `${value} &@~ pgroonga_condition(query => ${term}, index_name => 'public.${index}', fuzzy_max_distance_ratio => 0.25)`
    match = `(${condition('i.term')} or ${condition("i.term || '*'")})`
  } else if (type === 'varchar[]') {
    match = `${value} @> array[i.raw::varchar]`
  } else if (type === 'bool') {
    match = `${value} = (case when lower(i.raw) in ('true','false') then i.raw end)::boolean`
  } else if (type === 'jsonb') {
    match = `(${value} &@~ i.term or ${value} @> (case when pg_input_is_valid(i.raw, 'jsonb') then i.raw end)::jsonb)`
  } else {
    // Cast only the validated text so a mixed-type search cannot fail on an unrelated field.
    const cast = indexedValue(`(case when pg_input_is_valid(i.raw, '${type}') then i.raw end)::${type}`, type)
    if (ordered(type)) {
      const comparisons = [['match', '='], ['lt', '<'], ['lte', '<='], ['gt', '>'], ['gte', '>=']]
      const clauses = comparisons.map(([key, op]) => `($3 = '${key}' and ${value} ${op} ${cast})`)
      return `(($2 = '${name}' or ($2 is null and $3 = 'match')) and (\n          ${clauses.join('\n          or ')}))`
    }
    match = `${value} = ${cast}`
  }
  return `(($2 is null or $2 = '${name}') and $3 = 'match' and ${match})`
}

export function parseSearch(list, detected = []) {
  const types = Object.create(null)
  const search = list.map(item => {
    const [name, type, ...rest] = item.split(':')
    identifier(name)
    if (rest.length || type === '') throw Error('Choose a field name or name:type.')
    if (Object.hasOwn(types, name)) throw Error('Choose each search column once.')
    const column = detected.find(c => c.name === name)
    if (detected.length && !column) throw Error('Unknown search column ' + name + '.')
    types[name] = type ?? column?.type ?? 'text'
    return name
  })
  return { search, types }
}

export function fromCatalog(value) {
  let tables = value?.[0]?.tables ?? value?.tables ?? value
  if (typeof tables === 'string') tables = JSON.parse(tables)
  if (!Array.isArray(tables) || !tables.length || !tables.every(t =>
    typeof t?.name === 'string' && (t.key == null || typeof t.key === 'string') &&
    Array.isArray(t.columns) && t.columns.every(c =>
      typeof c?.name === 'string' && typeof c.type === 'string'))) {
    throw Error('Copy the tables JSON from the schema query. It must contain at least one public table.')
  }
  if (new Set(tables.map(t => t.name)).size !== tables.length ||
      tables.some(t => new Set(t.columns.map(c => c.name)).size !== t.columns.length)) {
    throw Error('The catalog repeats a table or column name. Export the schema again.')
  }
  return tables.map(t => {
    const table = {
      name: t.name, key: t.key || '', rls: typeof t.rls === 'boolean' ? t.rls : null,
      columns: t.columns.map(c => ({ name: c.name, type: c.type }))
    }
    const tagged = typeof t.installed === 'string' && markerPrefixes.find(start => t.installed.startsWith(start))
    if (tagged || (t.installed && typeof t.installed === 'object')) {
      const previous = tagged ? JSON.parse(t.installed.slice(tagged.length)) : t.installed
      if (previous.table !== t.name) throw Error('The installed search belongs to another table.')
      table.installed = canonical(previous).config
      if (tagged ? tagged !== markerPrefix(table.installed) : t.outdated === true) table.outdated = true
    }
    return table
  })
}

export function fromOpenAPI(doc) {
  if (!doc?.definitions || !doc?.paths) throw Error('The Data API returned no schema. Use the SQL Editor option.')
  const tables = []
  for (const [name, def] of Object.entries(doc.definitions)) {
    if (!doc.paths['/' + name]?.get || !def.properties) continue
    const keys = Object.entries(def.properties).filter(([, c]) => /<pk\/>|primary key/i.test(c.description || ''))
    tables.push({
      name, key: keys.length === 1 ? keys[0][0] : '',
      columns: Object.entries(def.properties).map(([name, c]) => ({ name, type: c.format || c.type || 'unknown' }))
    })
  }
  return fromCatalog(tables)
}

export function projectURL(value) {
  const url = String(value).trim().replace(/\/$/, '')
  if (!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url)) {
    throw Error('Enter the project URL from Supabase, such as https://YOUR_PROJECT_REF.supabase.co.')
  }
  return url
}

export async function inspect(url, key) {
  const host = projectURL(url)
  if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) throw Error('Use a Supabase publishable key. Secret and service keys are not accepted.')
  const response = await fetch(host + '/rest/v1/', {
    headers: { apikey: key, Accept: 'application/openapi+json' },
    cache: 'no-store', redirect: 'error', credentials: 'omit', signal: AbortSignal.timeout(12000)
  })
  if (!response.ok) throw Error('The Data API did not expose its schema (HTTP ' + response.status + '). Use the SQL Editor option.')
  return fromOpenAPI(await response.json())
}

function identifier(value, limit = 48) {
  if (typeof value !== 'string' || value.length > limit || !/^[a-z][a-z0-9_]*$/.test(value)) {
    throw Error('Use lowercase names starting with a letter and containing only letters, numbers and underscores (up to ' + limit + ' characters).')
  }
  return value
}

function columns(values) {
  if (!Array.isArray(values) || new Set(values).size > 16) throw Error('Select up to 16 columns.')
  return [...new Set(values.map(value => identifier(value)))]
}

function canonical(input) {
  const table = identifier(input.table, 38)
  const key = identifier(input.key)
  if (input.types != null && (typeof input.types !== 'object' || Array.isArray(input.types))) {
    throw Error('Use a map of field names to PostgreSQL types.')
  }
  const search = columns(input.search)
  const fields = columns(input.return ?? search)
  columns([...search, ...fields])
  if (!search.length) throw Error('Select at least one supported search column.')
  const roles = input.roles ?? ['authenticated']
  if (!Array.isArray(roles) || !roles.length || !roles.every(r => r === 'authenticated' || r === 'anon')) {
    throw Error('Choose authenticated, anon or both roles.')
  }
  const audience = [...new Set(roles)].sort()
  const rpc = 'kizunasearch_' + table
  const col = n => 'p."' + n + '"'
  const relation = 'public."' + table + '"'
  const specs = search.map((name, i) => {
    const kind = fieldType(Object.hasOwn(input.types ?? {}, name) ? input.types[name] : 'text')
    if (!kind) throw Error('Unsupported search type for ' + name + '. Check the type reference.')
    const index = searchIndex(table, i, kind.type)
    return { ...kind, name, index: index.name, method: index.method }
  })
  const types = Object.fromEntries(specs.map(spec => [spec.name, spec.type]))
  const config = { table, key, search, types, return: fields, roles: audience }
  if (input.where !== undefined) {
    if (!input.where || typeof input.where !== 'object' || Array.isArray(input.where)) {
      throw Error('Use a map of boolean columns and required values for fixed row conditions.')
    }
    const rules = Object.keys(input.where).sort().map(key => {
      if (typeof input.where[key] !== 'boolean') throw Error('Fixed row conditions require true or false.')
      return [identifier(key), input.where[key]]
    })
    if (rules.length) config.where = Object.fromEntries(rules)
  }
  if (input.weights !== undefined) {
    if (!input.weights || typeof input.weights !== 'object' || Array.isArray(input.weights) ||
        Object.keys(input.weights).some(name => !search.includes(name))) {
      throw Error('Set weights only for fields in Search.')
    }
    const boosted = search.filter(name => Object.hasOwn(input.weights, name) && input.weights[name] !== 1)
    if (boosted.length) config.weights = Object.fromEntries(boosted.map(name => [name, input.weights[name]]))
  }
  for (const prop of ['geo', 'vector']) {
    if (input[prop] != null) config[prop] = identifier(input[prop])
  }
  for (const prop of ['proximity', 'filters', 'fragments']) {
    if (input[prop] === true) config[prop] = true
  }
  if (input.tuning !== undefined) config.tuning = canonicalTuning(input.tuning, specs)
  return {config, specs, rpc, relation, col}
}

export function plan(input, operation = 'setup', previous = null) {
  if (!['setup', 'edit', 'delete'].includes(operation)) throw Error('Unknown migration operation.')
  const {config, specs, rpc, relation, col} = canonical(input)
  const {table, key, search} = config
  const old = operation === 'setup' ? null : canonical(previous ?? (operation === 'delete' ? input : {})).config
  if (old && old.table !== table) throw Error('Choose the same table for both configurations.')
  const {fields, highlights, added, removed, indexed, unindexed, returnAdded, returnRemoved, changed} = compile(config, old)
  const extra = features(config)
  const args = signature()
  const diff = {
    added, removed, indexed, unindexed, returnAdded, returnRemoved,
    changed: changed || JSON.stringify(config) !== JSON.stringify(old)
  }
  const cleanup = old ? removal(old, features(old)) : ''
  const opening = "begin;\nset local lock_timeout = '3s';\nset local search_path = pg_catalog, extensions;"
  if (operation === 'delete') return { config: old, rpc, operation,
    diff: {
      added: [], removed: [...new Set([...old.search, ...old.return])],
      indexed: [], unindexed: old.search, returnAdded: [], returnRemoved: old.return, changed: true
    },
    sql: opening + '\n' + cleanup + '\ncommit;\n', snippet: '' }
  const indexes = specs.map(s => {
    const expression = indexedValue('"' + s.name + '"', s.type)
    const operator = s.opclass ? ' extensions.' + s.opclass : ''
    const loose = wordColumn(s.type) ? ` with (tokenizer = 'TokenNgram("loose_symbol", true)')` : ''
    return `create index "${s.index}" on ${relation} using ${s.method} (${expression}${operator})${loose};\n${tagged(config, s.index)}`
  })
  for (const index of extra.indexes) indexes.push(
    `create index "${index.name}" on ${relation} using ${index.method} (${index.expression});\n${tagged(config, index.name)}`)
  const checks = specs.map(s => `(attname = '${s.name}' and atttypid = '${s.type}'::regtype)`)
  const fixed = Object.entries(config.where ?? {}).map(([name, value]) => `${col(name)} is ${value}`)
  for (const name of Object.keys(config.where ?? {})) {
    if (!search.includes(name)) checks.push(`(attname = '${name}' and atttypid = 'bool'::regtype)`)
  }
  const fragment = name => `public."ks_fragments_${table}"(${col(name)}::text,i.raw)`
  if (config.fragments && !specs.some(s => scalarText(s.type))) throw Error('Fragment matching requires a text or varchar column.')
  const decimals = fields.filter(name => config.types[name] === 'numeric')
  const projection = stringify => fields.map(n =>
    `'${n}', ${col(n)}${stringify && decimals.includes(n) ? '::text' : ''}`
  ).join(', ')
  const project = projection(true)
  const positions = specs.filter(s => highlights.includes(s.name)).map(({ name }) =>
    config.tuning ? `'${name}', ${tunedPositions(name)}` : `'${name}', case when $2 is null or $2 = '${name}' then
        ${config.fragments ? 'coalesce(case when (select bare from gate) and i.prefix then ' + fragment(name) + ' end, ' : ''}pgroonga_match_positions_character(coalesce(${col(name)}::text, ''), i.keywords)${config.fragments ? ')' : ''}
        else array[]::integer[] end`
  ).join(',\n      ')
  const parts = { specs, match: sqlMatch, fixed, project, positions, relation, words: extra.words, decimals, pageProject: projection(false) }
  /** The final join checks the fixed conditions again, because a table that inherits from this one later can repeat its primary key. */
  const parameters = { specs, relation, key, scope: fixed, weights: config.weights, fragments: config.fragments, table, target: '20', match: sqlMatch }
  const allowed = config.tuning ? [...matchingOptions, 'tuning'] : matchingOptions
  const plain = `  with input as (
    select btrim($1) as raw, pgroonga_query_escape(btrim($1)) as term, ${highlightWords('btrim($1)')} as keywords,
      ${optionColumns()}
    where ${config.tuning ? tunedChecks : optionChecks()}
      and ($4 - array[${allowed.map(n => "'" + n + "'").join(',')}]) = '{}'::jsonb
      and char_length(btrim($1)) between 1 and 80
  ), active as (
    select * from input
  ), ${config.tuning ? tunedCTEs(config, parameters) : tieredCTEs(parameters)}, top as (
    select *${config.tuning ? ', row_number() over (order by ' + tunedOrder + ') as result_order' : ''} from tiered order by ${config.tuning ? tunedOrder : tierOrder() + ', pk'} limit 20
  )
  select ${col(key)}::text, jsonb_build_object(${project}), ${tierScore()},
    jsonb_build_object(
      ${positions}
    ), ${missingWords('r.seen')}
  from top r join ${relation} p on ${col(key)} = r.pk${markJoin(config)} cross join input i${fixed.length ? '\n  where ' + fixed.join(' and ') : ''}
  order by ${config.tuning ? 'r.result_order' : tierOrder('r.') + ', ' + col(key)}
  limit 20`
  /** PL/pgSQL resolves column names only when the function runs, so the migration checks returned columns up front. */
  const returned = fields.filter(name => !search.includes(name))
  const returnedCheck = returned.length ? `
  if (select count(*) from pg_attribute where attrelid = '${relation}'::regclass
      and attnum > 0 and not attisdropped and attname in (${returned.map(name => `'${name}'`).join(', ')})) <> ${returned.length}
  then raise exception 'Check each returned column'; end if;` : ''
  /** Another function with the search's name would make the API call ambiguous, whatever its arguments. */
  const names = `do $names$
declare
  existing text;
begin
  select p.oid::regprocedure::text into existing from pg_proc p
  where p.pronamespace = 'public'::regnamespace and p.proname in ('${rpc}', '${rpc}_page') limit 1;
  if existing is not null then raise exception 'Remove or rename % before installing this search', existing; end if;
end
$names$;`
  const sql = `${opening}
create extension if not exists pgroonga with schema extensions;
${extra.setup}

do $guard$
begin
  if not exists (
    select 1 from pg_catalog.pg_extension
    where extname = 'pgroonga' and extnamespace = 'extensions'::regnamespace
  ) then raise exception 'PGroonga must be in the extensions schema'; end if;
  if not exists (
    select 1 from pg_class c
    join pg_index i on i.indrelid = c.oid and i.indisprimary and i.indnkeyatts = 1
    join pg_attribute a on a.attrelid = c.oid and a.attnum = i.indkey[0]
    where c.oid = '${relation}'::regclass and c.relkind = 'r'
      and c.relrowsecurity and a.attname = '${key}'
      and a.atttypid in ('int2'::regtype,'int4'::regtype,'int8'::regtype,'uuid'::regtype,'text'::regtype,'varchar'::regtype)
  ) then raise exception 'Check the table, RLS and single primary key'; end if;
  if exists (select from pg_inherits where inhparent = '${relation}'::regclass)
  then raise exception 'Choose a table that no other table inherits from'; end if;
  if (select count(*) from pg_attribute where attrelid = '${relation}'::regclass
      and attnum > 0 and not attisdropped and (${checks.join('\n         or ')})) <> ${checks.length}
  then raise exception 'Check each search column and its expected PostgreSQL type'; end if;${returnedCheck}
${extra.checks}
end
$guard$;
${cleanup}
${names}

${indexes.join('\n')}
${fragmentSQL(config)}
${config.tuning ? '' : typoSQL(config, specs)}

create function public."${rpc}"(q text, search_field text default null, comparison text default 'match', options jsonb default '{}'::jsonb)
returns table (id text, fields jsonb, score double precision, positions jsonb${extra.enabled ? ', distance_m double precision' : ''}, missing text[])
language plpgsql stable security invoker
set search_path = pg_catalog, extensions
as $search$
${strictBody(extra.enabled ? rankedQuery(config, parts) : plain, tuningVars(config), validateRequest(config, specs))}
$search$;
${searchFunctionAccess(config, `public."${rpc}"(${args})`)}

${pageSQL(config, parts)}
commit;
`
  const sample = {
    numeric: '19.95', bool: 'true', uuid: 'YOUR_ROW_UUID', 'int4[]': '{1,2}', timestamp: '2026-01-01 12:00:00',
    timestamptz: '2026-01-01T12:00:00Z', text: 'headphones', varchar: 'headphones',
    'text[]': 'headphones', 'varchar[]': 'audio', jsonb: 'headphones'
  }
  const query = sample[specs[0].type] ?? '42'
  const calls = snippets(rpc, query, specs[0].name)
  const snippet = calls.find(p => p.id === 'vanilla').code
  return { config, operation, diff, rpc, sql, snippet, snippets: calls }
}

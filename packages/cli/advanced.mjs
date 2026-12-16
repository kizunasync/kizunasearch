import { markJoin, tunedChecks, tunedCTEs, tunedOrder } from './tuning.mjs'
import { highlightWords, matchingOptions, missingWords, optionChecks, optionColumns, tierOrder, tieredCTEs } from './tiers.mjs'

const qualified = (name, source = 'p') => source + '."' + name + '"'

export function features(config) {
  const { geo, vector, proximity, table, search, types } = config
  const setup = []
  const checks = []
  const indexes = []
  if (config.tuning) {
    setup.push('create extension if not exists fuzzystrmatch with schema extensions;')
    setup.push(`do $tuning$
begin
  if current_setting('server_encoding') <> 'UTF8' then raise exception 'Custom search requires a UTF-8 database'; end if;
  if not exists (select from pg_extension where extname = 'fuzzystrmatch' and extnamespace = 'extensions'::regnamespace)
  then raise exception 'Install fuzzystrmatch in the extensions schema'; end if;
end
$tuning$;`)
  }
  if (geo) {
    setup.push('create extension if not exists postgis with schema extensions;')
    checks.push(`attname = '${geo}' and atttypid = 'extensions.geography'::regtype
      and postgis_typmod_type(atttypmod) = 'Point' and postgis_typmod_srid(atttypmod) = 4326`)
    indexes.push({ suffix: 'geo', method: 'gist', expression: '"' + geo + '"' })
  }
  if (vector) {
    setup.push('create extension if not exists vector with schema extensions;')
    checks.push(`attname = '${vector}' and atttypid = 'extensions.vector'::regtype and atttypmod between 1 and 2000`)
    indexes.push({ suffix: 'vector', method: 'hnsw', expression: '"' + vector + '" extensions.vector_cosine_ops' })
  }
  const words = search.filter(n => ['text', 'varchar'].includes(types[n]))
  if (proximity && !words.length) throw Error('Word proximity requires a text or varchar search column.')
  const enabled = !!(geo || vector || proximity || config.filters)
  return {
    enabled, setup: setup.join('\n'), indexes: indexes.map(i => ({ ...i, name: 'ss_' + table + '_' + i.suffix })),
    checks: checks.map(expr => `  if not exists (select from pg_attribute where attrelid = 'public."${table}"'::regclass
    and not attisdropped and ${expr}) then raise exception 'Check the location or vector column type and dimensions'; end if;`).join('\n'),
    words
  }
}

function decimalInput(columns, value) {
  if (!columns.length) return value
  const raw = `(${value} #>> '{}')`
  return `case when f.key in (${columns.map(n => "'" + n + "'").join(',')}) and jsonb_typeof(${value}) = 'string'
          then case when char_length(${raw}) between 1 and 80 and ${raw} ~ '^[+-]?([0-9]+([.][0-9]*)?|[.][0-9]+)([eE][+-]?[0-9]+)?$'
            and pg_input_is_valid(${raw}, 'numeric') then to_jsonb(${raw}::numeric) end
          else ${value} end`
}

function rangePredicate(names, decimals) {
  if (!names.length) return "not ($4 ? 'ranges')"
  return `not exists (
      select from jsonb_each(coalesce($4->'ranges','{}')) f
      cross join lateral (select case f.key ${names.map(n => `when '${n}' then to_jsonb(${qualified(n)})`).join(' ')} end as amount) v
      cross join lateral (select ${decimalInput(decimals, "(f.value->'gte')")} as lo,
        ${decimalInput(decimals, "(f.value->'lte')")} as hi) bounds
      where v.amount is null or jsonb_typeof(v.amount) <> 'number'
        or case when jsonb_typeof(f.value) <> 'object' then true else
          f.value = '{}'::jsonb or (f.value - array['gte','lte']) <> '{}'::jsonb
          or (f.value ? 'gte' and (jsonb_typeof(bounds.lo) is distinct from 'number' or v.amount < bounds.lo))
          or (f.value ? 'lte' and (jsonb_typeof(bounds.hi) is distinct from 'number' or v.amount > bounds.hi))
        end
    )`
}

export function rankedQuery(config, parts, page = false) {
  const { geo, vector, search, key, proximity } = config
  const { specs, match, fixed, project, positions, relation, words } = parts
  const lexicalLimit = page || geo
    ? `limit case when $4->>'mode' = 'hybrid' then 100 else null end`
    : 'limit 100'
  const numbers = search.filter(name => ['int2', 'int4', 'int8', 'float4', 'float8', 'numeric'].includes(config.types[name]))
  const decimals = numbers.filter(name => config.types[name] === 'numeric')
  const allowed = ['mode', 'filters', 'ranges', ...matchingOptions, ...(config.tuning ? ['tuning'] : []), ...(geo ? ['lat','lng','radius_m','sort','viewport'] : []),
    ...(vector ? ['embedding'] : []), ...(proximity ? ['max_gap'] : [])]
  const list = names => names.map(n => "'" + n + "'").join(',')
  const point = 'st_setsrid(st_makepoint(i.lng, i.lat), 4326)::geography'
  const distance = geo ? `case when i.radius_m is not null then st_distance(${qualified(geo)}, ${point}) end` : 'null::float8'
  const scope = [`not exists (select from jsonb_each(coalesce($4->'filters', '{}'::jsonb)) f
      cross join lateral (select ${decimalInput(decimals, 'f.value')} as val) target
      where target.val is null or case f.key ${search.map(n => `when '${n}' then to_jsonb(${qualified(n)})`).join(' ')} end is distinct from target.val)`]
  scope.push(...fixed, rangePredicate(numbers, decimals))
  if (geo) scope.push(`(not ($4 ?| array['lat','lng','radius_m']) or
        (i.lat between -90 and 90 and i.lng between -180 and 180 and i.radius_m between 0 and 20040000
        and st_dwithin(${qualified(geo)}, ${point}, i.radius_m)))`)
  if (geo) scope.push(`(not ($4 ? 'viewport') or
      (i.west between -180 and 180 and i.east between -180 and 180 and i.south between -90 and 90
       and i.north between i.south and 90 and st_y(${qualified(geo)}::geometry) between i.south and i.north
       and case when i.west <= i.east then st_x(${qualified(geo)}::geometry) between i.west and i.east
         else st_x(${qualified(geo)}::geometry)>=i.west or st_x(${qualified(geo)}::geometry)<=i.east end))`)
  if (proximity) {
    const tests = words.map(name => `(($2 is null or $2 = '${name}') and exists (
      select from regexp_split_to_table(lower(p."${name}"), '[^[:alnum:]]+') with ordinality a(word, n)
      join regexp_split_to_table(lower(p."${name}"), '[^[:alnum:]]+') with ordinality b(word, n)
        on b.n between a.n + 1 and a.n + 1 + ($4->>'max_gap')::int
      where a.word = i.tokens[1] and b.word = i.tokens[2]))`)
    scope.push(`(not ($4 ? 'max_gap') or (($4->>'max_gap')::int between 0 and 32 and cardinality(i.tokens) = 2
        and (${tests.join(' or ')})))`)
  }
  const parameters = { specs, relation, key, scope, weights: config.weights, fragments: config.fragments, table: config.table, target: page ? 'page_size' : '20', match }
  const hybridScope = vector && config.tuning ? `
      and (i.mode = 'semantic' or (
        not exists (select from excluded e where e.pk = ${qualified(key)})
        and exists (select from masks m where m.required = 0
          or exists (select from scored s where s.pk = ${qualified(key)}))))` : ''
  const semantic = vector ? `select ${qualified(key)} as pk, row_number() over (order by ${qualified(vector)} <=> i.v, ${qualified(key)}) as pos
    from ${relation} p cross join input i
    where i.mode in ('semantic','hybrid') and ${qualified(vector)} is not null
      and vector_norm(${qualified(vector)}) > 0 and ${scope.join(' and ')}${hybridScope}
    order by ${qualified(vector)} <=> i.v, ${qualified(key)} limit 100` :
    `select pk, pos from lexical where false`
  /** The final join checks the fixed conditions again, because a table that inherits from this one later can repeat its primary key. */
  return `  with raw as (
    select btrim($1) as raw, pgroonga_query_escape(btrim($1)) as term, ${highlightWords('btrim($1)')} as keywords,
      regexp_split_to_array(lower(btrim($1)), '[^[:alnum:]]+') as tokens,
      coalesce($4->>'mode','lexical') as mode,
      ($4->>'lat')::float8 as lat, ($4->>'lng')::float8 as lng, ($4->>'radius_m')::float8 as radius_m,
      ($4#>>'{viewport,west}')::float8 as west, ($4#>>'{viewport,east}')::float8 as east,
      ($4#>>'{viewport,north}')::float8 as north, ($4#>>'{viewport,south}')::float8 as south,
      ${optionColumns()}
      ${vector ? ", ($4->>'embedding')::vector as v" : ''}
    where ${config.tuning ? tunedChecks : optionChecks()} and ($4 - array[${list(allowed)}]) = '{}'::jsonb
      and jsonb_typeof(coalesce($4->'ranges', '{}')) = 'object'
      and jsonb_typeof(coalesce($4->'filters', '{}')) = 'object'
      and char_length(btrim($1)) <= 80
      and not exists (select from jsonb_object_keys(coalesce($4->'filters','{}')) k where k not in (${list(search)}))
  ), input as not materialized (
    select * from raw where ((mode = 'lexical' and raw <> '' and not ($4 ? 'embedding'))
      ${page ? "or (mode = 'browse' and raw = '' and $2 is null and $3 = 'match' and not ($4 ? 'embedding'))" : ''}
      ${vector ? "or (mode in ('semantic','hybrid') and vector_norm(v) > 0 and (mode = 'semantic' or raw <> '') and $2 is null and $3 = 'match')" : ''})
      and (not ($4 ? 'sort') or $4->>'sort' = 'relevance' or ($4->>'sort' = 'distance' and radius_m is not null))
  ), active as (
    select * from input where mode in ('lexical', 'hybrid')
  ), ${config.tuning ? tunedCTEs(config, parameters) : tieredCTEs(parameters)}, lexical as (
    select pk, row_number() over (order by ${config.tuning ? tunedOrder : tierOrder() + ', pk'}) as pos, seen from tiered
    union all
    select ${qualified(key)}, row_number() over (order by ${qualified(key)}), null from ${relation} p cross join input i
    where i.mode = 'browse' and ${scope.join(' and ')}
    order by pos ${lexicalLimit}
  ), semantic as (
    ${semantic}
  ), ranks as (
    select pk, sum(1.0::float8 / (60 + pos)) as relevance, max(seen) as seen
    from (select pk, pos, seen from lexical union all select pk, pos, null from semantic) hits group by pk
  )
  select ${qualified(key)}::text, jsonb_build_object(${project}), r.relevance,
    jsonb_build_object(${positions}), ${distance} as distance_m, ${missingWords('coalesce(r.seen, 0)')}
  from ranks r join ${relation} p on ${qualified(key)} = r.pk${markJoin(config)} cross join input i${fixed.length ? '\n  where ' + fixed.join(' and ') : ''}
  order by case when $4->>'sort' = 'distance' then ${distance} end, r.relevance desc, ${qualified(key)}
  ${page ? '' : 'limit 20'}`
}

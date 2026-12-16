import { fragmentInputSQL } from './fragments.mjs'
import { searchFunctionAccess, wordColumn } from './lifecycle.mjs'

export { wordColumn }

/**
 * ASCII punctuation plus the dashes, quotes, ellipses and CJK marks that keyboards substitute,
 * listed because the [:punct:] class depends on the database locale.
 */
const punctuation = '!-/:-@[-`{-~\u00a1\u00a7\u00ab\u00b6\u00b7\u00bb\u00bf\u2010-\u2027\u2030-\u205e\u3001-\u3003\u3008-\u3011\u3014-\u301f\u3030\u303d\uff01-\uff0f\uff1a-\uff20\uff3b-\uff40\uff5b-\uff65'

/**
 * Typed words: split on whitespace, drop empty and punctuation-only words and later repeats
 * of a word in any letter case, keep the first 10.
 */
export function typedWords(source) {
  return `select row_number() over (order by d.n)::int as ord, d.word from (
      select distinct on (lower(x.word)) x.word, x.n
      from ${source} with ordinality as x(word, n)
      where x.word <> '' and x.word !~ '^[${punctuation}]+$'
      order by lower(x.word), x.n
    ) d
    order by d.n limit 10`
}

export const matchingOptions = ['matching', 'typo_tolerance', 'prefix']

/**
 * Spellings one edit away from the start of a word, as a PGroonga prefix query. Edits on the last
 * character collapse into the word minus that character, so a word of n characters still gives
 * about 54 * (n - 1) terms, which is why the caller only expands words of up to 16 characters.
 */
function nearPrefix(w) {
  const each = (from, to) => `generate_series(${from}, char_length(${w}) - ${to}) k`
  const alphabet = `regexp_split_to_table(case when ${w} ~ '^[0-9]+$' then '0123456789' else 'abcdefghijklmnopqrstuvwxyz' end, '') a(c)`
  return `(select string_agg(pgroonga_query_escape(v) || '*', ' OR ' order by v) from (
          select left(${w}, -1)
          union select left(${w}, k - 1) || c || substr(${w}, k + 1) from ${each(1, 1)}, ${alphabet}
          union select left(${w}, k) || c || substr(${w}, k + 1) from ${each(0, 2)}, ${alphabet}
          union select left(${w}, k - 1) || substr(${w}, k + 1) from ${each(1, 1)}
          union select left(${w}, k - 1) || substr(${w}, k + 1, 1) || substr(${w}, k, 1) || substr(${w}, k + 2) from ${each(1, 1)}
        ) x(v) where v <> ${w})`
}

/** Typed words, in order, that a tiered record with this bitmask did not match. */
export const missingWords = seen => `array(select w.word from typed w where (${seen} >> w.ord) & 1 = 0 order by w.ord)`

/** Typed words without the punctuation around them, for literal highlight positions. */
export const highlightWords = raw => `array(select regexp_replace(w.word, '^[${punctuation}]+|[${punctuation}]+$', '', 'g')
      from (${typedWords(`regexp_split_to_table(${raw}, '[[:space:]]+')`)}) w order by w.ord)`

export function optionChecks(options = '$4') {
  return `jsonb_typeof(${options}) = 'object'
      and jsonb_typeof(coalesce(${options}->'typo_tolerance', 'true')) = 'boolean'
      and jsonb_typeof(coalesce(${options}->'prefix', 'true')) = 'boolean'
      and coalesce(${options}->'matching', '"fill"') in ('"fill"', '"best"', '"all"')`
}

export function optionColumns(options = '$4') {
  return `coalesce(${options}->>'matching', 'fill') as matching,
      ${options}->'typo_tolerance' is distinct from 'false'::jsonb as typos,
      ${options}->'prefix' is distinct from 'false'::jsonb as prefix`
}

/**
 * CTEs that rank every record in scope by matched words, then by spelling level.
 * Expects a one-row `active` CTE with raw, term, matching, typos and prefix.
 * Produces `tiered(pk, matched, lvl, exact, points, s, seen)` with only the chosen groups, where
 * `seen` has bit n set when the record matched typed word n.
 */
export function tieredCTEs({ specs, relation, key, scope, weights, fragments, table, target, match }) {
  const col = name => 'p."' + name + '"'
  const where = scope.map(condition => '\n      and ' + condition).join('')
  const weight = name => Object.hasOwn(weights ?? {}, name) ? weights[name] : 1
  const indexed = specs.map((spec, c) => ({ ...spec, c }))
  const words = indexed.filter(spec => wordColumn(spec.type))
  const records = indexed.filter(spec => !wordColumn(spec.type))
  const field = name => `($2 is null or $2 = '${name}')`
  const arm = (spec, query, lvl, exact, guard = '') => `select ${col(key)} as pk, t.ord, ${lvl} as lvl, ${exact} as exact, ${spec.c} as col,
      pgroonga_score(p.tableoid, p.ctid)::float8 as s
    from active i cross join terms t
    join ${relation} p on ${col(spec.name)} &@~ pgroonga_condition(query => ${query}, index_name => 'public.${spec.index}')
    where ${guard}${field(spec.name)} and $3 = 'match'${where}`
  const found = words.length ? words.flatMap(spec => [
    arm(spec, 't.term', 0, 1),
    arm(spec, 't.pterm', 'case when t.last then 0 else 1 end', 0, 'i.prefix and t.pterm is not null and ')
  ]).join('\n    union all\n    ') : `select ${col(key)} as pk, 0 as ord, 0 as lvl, 0 as exact, 0 as col, 0::float8 as s from ${relation} p where false`
  const whole = records.length ? records.map(spec => `select ${col(key)} as pk, ${spec.c} as col
    from active i cross join ${relation} p
    where ${match(spec)}${where}`).join('\n    union all\n    ') : 'select pk, col from found where false'
  const texts = words.filter(spec => spec.type !== 'text[]')
  const near = words.length ? [`select ${col(key)} as pk, t.ord, 2 as lvl, 0 as exact, t.col, 0::float8 as s
    from active i cross join lateral public."ks_typos_${table}"(i.raw, $2) t
    join ${relation} p on p.ctid = t.row_id
    where (select open from gate)${where}`, ...words.map(spec => `select ${col(key)}, f.ord, 2, 0, ${spec.c}, 0::float8
    from active i cross join fterms f
    join ${relation} p on ${col(spec.name)} &@~ pgroonga_condition(query => f.fterm, index_name => 'public.${spec.index}')
    where ${field(spec.name)}${where}`)].join('\n    union all\n    ') : 'select * from found where false'
  const fragmentMatching = fragments && texts.length > 0
  const fragmentInput = fragmentMatching ? `
  ), fragment_input as materialized (
    ${fragmentInputSQL}` : ''
  const pieces = fragmentMatching ? texts.map(spec => `select ${col(key)} as pk, ${spec.c} as col
    from fragment_input i cross join ${relation} p
    where ${field(spec.name)} and (i.candidate is null or lower(left(${col(spec.name)}::text,256)) ~ i.candidate)
      and public."ks_fragments_${table}"(${col(spec.name)}::text, i.raw) is not null${where}`).join('\n    union all\n    ') : 'select pk, col from whole where false'
  const count = '(select count(*)::int from terms)'
  return `typed as (
    ${typedWords("active i cross join regexp_split_to_table(i.raw, '[[:space:]]+')")}
  ), terms as materialized (
    select ord, pgroonga_query_escape(word) as term,
      (select string_agg(pgroonga_query_escape(m[1]), ' ' order by k)
        from regexp_matches(word, '[0-9]+|[^0-9${punctuation}[:punct:][:space:]]+', 'g') with ordinality as r(m, k)) || '*' as pterm,
      ord = count(*) over () as last
    from typed
  ), found as (
    ${found}
  ), whole as (
    ${whole}
  ), gate as (
    select i.typos and $3 = 'match' and f.n < case when i.matching = 'best' then 1 else ${target} end as open,
      i.typos and $3 = 'match' and f.n = 0 as bare
    from active i cross join (select count(*) as n from (
        select pk from found group by pk having bit_or(1 << ord) = (2 << ${count}) - 2
        union select pk from whole) c) f
  ), fterms as (
    select t.ord, ${nearPrefix('lower(t.word)')} as fterm
    from typed t cross join active i
    where (select bare from gate) and i.prefix and t.ord = (select max(ord) from typed)
      and char_length(t.word) between 4 and 16 and t.word ~ '^([[:alpha:]]+|[0-9]+)$'
  ), near as (
    ${near}${fragmentInput}
  ), pieces as (
    ${pieces}
  ), hits as (
    select pk, ord, lvl, exact, col, s from found
    union all select pk, ord, lvl, exact, col, s from near
    union all select pk, 0, 0, 1, col, 0 from whole
    union all select pk, 0, 2, 0, col, 0 from pieces
  ), word_hits as (
    select pk, ord, min(lvl) as lvl, max(exact) as exact, bit_or(1 << col) as cols, sum(s) as s
    from hits group by pk, ord
  ), records as (
    select pk, count(*) filter (where ord > 0) as w, count(*) filter (where ord > 0 and lvl < 2) as w1,
      count(*) filter (where ord > 0 and lvl = 0) as w0, count(*) filter (where ord > 0 and exact = 1) as x,
      bool_or(ord = 0 and lvl = 0) as whole_hit, bool_or(ord = 0 and lvl = 2) as piece_hit,
      bit_or(1 << ord) filter (where ord > 0) as seen, bit_or(cols) as cols, sum(s) as s
    from word_hits group by pk
  ), scored as (
    select pk, case when whole_hit or piece_hit then n else w end::int as matched,
      case when whole_hit then 0 when piece_hit and w < n then 2 when w1 < w then 2 when w0 < w then 1 else 0 end as lvl,
      case when whole_hit then n else x end::int as exact,
      ${weights ? indexed.map(spec => `(case when cols & ${1 << spec.c} <> 0 then ${weight(spec.name)} else 0 end)`).join(' + ') : '0'} as points, s,
      case when whole_hit or piece_hit then (2 << n) - 2 else coalesce(seen, 0) end as seen
    from records cross join (select ${count} as n) k
  ), ranked as (
    select r.*, rank() over (order by matched desc, lvl) as start
    from scored r cross join active i
    where i.matching <> 'all' or r.matched = ${count}
  ), tiered as (
    select pk, matched, lvl, exact, points, s, seen
    from ranked cross join active i
    where i.matching = 'all' or start <= case when i.matching = 'best' then 1 else ${target} end
  )`
}

export const tierOrder = (alias = '') => `${alias}matched desc, ${alias}lvl, ${alias}points desc, ${alias}exact desc, ${alias}s desc`
export const tierScore = (alias = 'r.') => `((${alias}matched * 3 + 2 - ${alias}lvl) * 1000000 + ${alias}points * 100 + ${alias}exact * 5 + ${alias}s / (1 + ${alias}s))::float8`

/**
 * PGroonga widens a word with no exact hit into a prefix search unless match escalation is off.
 * A function-level SET fails at create time when the library is not loaded yet, so the body
 * switches escalation off at run time and restores the caller's value afterwards.
 */
export function strictBody(statement, variables = '', validation = '') {
  return `#variable_conflict use_column
declare${variables}
  saved text := current_setting('pgroonga.match_escalation_threshold', true);
begin${validation}
  perform set_config('pgroonga.match_escalation_threshold', '-1', true);
  return query
${statement};
  perform set_config('pgroonga.match_escalation_threshold', coalesce(saved, '0'), true);
end`
}

/**
 * PGroonga expands a word to near spellings only through match escalation, so this helper turns
 * escalation back on for its own statement. A sequential scan would evaluate the fuzzy condition
 * row by row, so it is disabled for the helper. Escalation also completes a word that no row
 * contains as typed, so each field subtracts the same search without the distance ratio and keeps
 * only whole-word near spellings.
 */
export function typoSQL(config, specs) {
  const words = specs.map((spec, c) => ({ ...spec, c })).filter(spec => wordColumn(spec.type))
  if (!words.length) return ''
  const name = 'public."ks_typos_' + config.table + '"'
  const relation = 'public."' + config.table + '"'
  const rows = (spec, fuzzy) => `select p.ctid, t.ord, ${spec.c}
    from terms t join ${relation} p on p."${spec.name}" &@~ pgroonga_condition(query => t.term,
      index_name => 'public.${spec.index}'${fuzzy ? ', fuzzy_max_distance_ratio => t.ratio' : ''})
    where $2 is null or $2 = '${spec.name}'`
  const arms = words.map(spec => `(${rows(spec, true)}\n    except\n    ${rows(spec, false)})`).join('\n    union all\n    ')
  return `create function ${name}(q text, search_field text)
returns table (row_id tid, ord integer, col integer)
language plpgsql stable security invoker
set search_path = pg_catalog, extensions
set enable_seqscan = off
as $typos$
#variable_conflict use_column
declare
  saved text := current_setting('pgroonga.match_escalation_threshold', true);
begin
  perform set_config('pgroonga.match_escalation_threshold', '0', true);
  return query
  with typed as (
    ${typedWords("regexp_split_to_table(case when char_length(btrim($1)) <= 80 then btrim($1) end, '[[:space:]]+')")}
  ), terms as materialized (
    select ord, pgroonga_query_escape(word) as term, least(0.25, 2.2 / char_length(word))::real as ratio
    from typed where char_length(word) >= 4
  )
    ${arms};
  perform set_config('pgroonga.match_escalation_threshold', coalesce(saved, '0'), true);
end
$typos$;
${searchFunctionAccess(config, name + '(text,text)')}`
}

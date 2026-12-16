import { tuningAliases, wordColumn } from './lifecycle.mjs'

export const tuningDefaults = {
  matching: 'drop', prefix: 'last', full_tolerance: false, min_len_one_typo: 4, min_len_two_typos: 7,
  max_typos: 2, numeric_typos: true, typo_tokens_threshold: 1, drop_tokens_threshold: 1,
  drop_tokens_mode: 'right_to_left', split_join: 'fallback', punctuation: 'join', accents: 'fold',
  operators: true, highlights: 'token', tie_break: 'asc', max_candidates: 0,
}

const choices = {
  matching: ['fill', 'best', 'all', 'drop'], prefix: [true, false, 'last'],
  drop_tokens_mode: ['right_to_left', 'left_to_right', 'both_sides'],
  split_join: ['off', 'fallback', 'always'], punctuation: ['join', 'split', 'keep'],
  accents: ['fold', 'preserve'], highlights: ['literal', 'token', 'off'], tie_break: ['asc', 'desc'],
  full_tolerance: [true, false], numeric_typos: [true, false], operators: [true, false],
}
const bounds = {
  min_len_one_typo: [1, 80], min_len_two_typos: [1, 80], max_typos: [0, 2],
  typo_tokens_threshold: [0, 100], drop_tokens_threshold: [0, 100], max_candidates: [0, 100],
}
const fieldKeys = ['max_typos', 'prefix', 'full_tolerance']
const keys = Object.keys(tuningDefaults)
const list = names => names.map(n => "'" + n + "'").join(',')
const wordNames = specs => specs.filter(s => wordColumn(s.type)).map(s => s.name)

function checkKeys(input, names) {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).some(k => !names.includes(k))) throw Error('Check the search tuning keys and field names.')
}

function readRules(input, names) {
  const rules = {}
  for (const key of names) {
    if (!Object.hasOwn(input, key)) continue
    const value = input[key]
    if (choices[key] ? !choices[key].includes(value) :
      !Number.isInteger(value) || value < bounds[key][0] || value > bounds[key][1]) {
      throw Error('Invalid tuning value for ' + key + '.')
    }
    rules[key] = value
  }
  return rules
}

/** Only canonical, allowlisted values may reach the ownership comment or the SQL defaults. */
export function canonicalTuning(input, specs) {
  const words = wordNames(specs)
  if (!words.length) throw Error('Search tuning requires a text, varchar or text[] search column.')
  checkKeys(input, [...keys, ...Object.keys(tuningAliases), 'fields'])
  for (const [alias, key] of Object.entries(tuningAliases)) {
    if (!Object.hasOwn(input, alias)) continue
    if (Object.hasOwn(input, key)) throw Error('Specify ' + key + ' only once in tuning.')
    input = { ...input, [key]: input[alias] }
  }
  const settings = readRules(input, keys)
  const limits = { ...tuningDefaults, ...settings }
  if (limits.min_len_one_typo > limits.min_len_two_typos) throw Error('Set min_len_one_typo no higher than min_len_two_typos.')
  if (Object.hasOwn(input, 'fields')) {
    checkKeys(input.fields, words)
    settings.fields = Object.fromEntries(words.filter(n => Object.hasOwn(input.fields, n)).map(name => {
      const field = input.fields[name]
      checkKeys(field, fieldKeys)
      return [name, readRules(field, fieldKeys)]
    }))
  }
  return settings
}

export const tuningVars = config => config.tuning ? `
  ks_rules jsonb := '${JSON.stringify({ ...tuningDefaults, ...config.tuning, fields: config.tuning.fields ?? {} })}';
  ks_request jsonb := coalesce($4->'tuning', '{}');
  ks_field record;` : ''

function validRules(value, names) {
  return names.map(name => {
    const ref = `(${value}->'${name}')`
    if (choices[name]) return `${ref} in (${choices[name].map(v => `'${JSON.stringify(v)}'::jsonb`).join(', ')})`
    const [min, max] = bounds[name]
    return `(jsonb_typeof(${ref}) = 'number' and ${ref}::text ~ '^[0-9]{1,3}$' and ${ref} between '${min}'::jsonb and '${max}'::jsonb)`
  }).join('\n      and ')
}

export function validateRequest(config, specs) {
  if (!config.tuning) return ''
  const error = "raise exception 'Invalid search tuning' using errcode = '22023';"
  return `
  if jsonb_typeof(ks_request) <> 'object' or jsonb_typeof(coalesce(ks_request->'fields','{}')) <> 'object'
    then ${error} end if;${Object.entries(tuningAliases).map(([alias, key]) => `
  if ks_request ? '${alias}' then
    if ks_request ? '${key}' then ${error} end if;
    ks_request := (ks_request - '${alias}') || jsonb_build_object('${key}', ks_request->'${alias}');
  end if;`).join('')}
  if (ks_request - array[${list([...keys, 'fields'])}]) <> '{}' then ${error} end if;
  ks_rules := ks_rules || (ks_request - 'fields');
  if not (${validRules('ks_rules', keys)}) then ${error} end if;
  if (ks_rules->>'min_len_one_typo')::int > (ks_rules->>'min_len_two_typos')::int then ${error} end if;
  for ks_field in select * from jsonb_each(ks_request->'fields') loop
    if ks_field.key not in (${list(wordNames(specs))}) or jsonb_typeof(ks_field.value) <> 'object'
      or (ks_field.value - array[${list(fieldKeys)}]) <> '{}' or not (
      ${validRules('(ks_rules || ks_field.value)', fieldKeys)}) then ${error} end if;
    ks_rules := jsonb_set(ks_rules, array['fields',ks_field.key],
      coalesce(ks_rules#>array['fields',ks_field.key], '{}') || ks_field.value);
  end loop;
  if $4 ? 'matching' then ks_rules := jsonb_set(ks_rules, '{matching}', $4->'matching'); end if;`
}

export const tunedChecks = `jsonb_typeof($4) = 'object'
      and jsonb_typeof(coalesce($4->'typo_tolerance','true')) = 'boolean'
      and coalesce($4->'prefix','true') in ('true','false','"last"')
      and coalesce($4->'matching','"drop"') in ('"drop"','"fill"','"best"','"all"')`

export const tunedOrder = `matched desc, lvl, points desc, exact desc,
        case when ks_rules->>'tie_break' = 'desc' then pk end desc, pk`

const rule = key => `(ks_rules->>'${key}')`
const num = key => rule(key) + '::int'
const enabled = key => rule(key) + '::boolean'
const fullFor = name => `coalesce((ks_rules#>>array['fields',${name},'full_tolerance'])::boolean, ${enabled('full_tolerance')})`
const punct = '[[:punct:]\u2010-\u2027\u3001-\u3003\uff01-\uff0f\uff1a-\uff20]'
const split = text => `case when ${rule('punctuation')} = 'split' then regexp_replace(${text}, '${punct}', ' ', 'g') else ${text} end`
function normalize(text) {
  const value = `lower(case when ${rule('punctuation')} = 'join' then regexp_replace(${text}, '${punct}', '', 'g') else ${text} end)`
  return `case when ${rule('accents')} = 'fold' then regexp_replace(normalize(${value}, NFD), U&'[\\0300-\\036f]', '', 'g')
        else normalize(${value}, NFC) end`
}

export function tunedPositions(name) {
  return `case when ${rule('highlights')} = 'off' or r.seen is null or ($2 is not null and $2 <> '${name}') then '[]'::jsonb
        when ${rule('highlights')} = 'literal' and not ${fullFor("'" + name + "'")} and exists (select from shared) then '[]'::jsonb
        when ${rule('highlights')} = 'literal' then to_jsonb(pgroonga_match_positions_character(coalesce(p."${name}"::text, ''),
          array(select word from typed where (r.seen & (1 << ord)) <> 0 order by ord)))
        else coalesce(marks.ranges->'${name}', '[]'::jsonb) end`
}

export function markJoin(config) {
  return config.tuning ? ' left join marks on marks.pk = r.pk' : ''
}

/** Use the same normalization for typed terms and source tokens. Keep source spans in code points. */
function tokens(specs) {
  const nonWords = specs.filter(s => !wordColumn(s.type)).map(s => s.name)
  const typedOnly = nonWords.length ? `coalesce($2 in (${list(nonWords)}),false)` : 'false'
  return `query_parts as (
    select ord, case when ${enabled('operators')} then left(part, 1) = '-' else false end as negative,
      case when ${enabled('operators')} then part ~ '^-?"[^"]*"$' else false end as quoted,
      case when ${enabled('operators')} then regexp_replace(part, '^-"?|^"|"$', '', 'g') else part end as raw
    from active i cross join lateral regexp_matches(i.raw, case when ${enabled('operators')}
      then '(-?"[^"]*"|[^[:space:]]+)' else '([^[:space:]]+)' end, 'g') with ordinality m(parts,ord)
    cross join lateral (select parts[1] as part) x
  ), atoms as (
    select q.ord, q.negative, q.quoted, case when q.quoted then 0 else a.n end as part,
      string_agg(a.source, ' ' order by a.n) as word, array_agg(a.norm order by a.n) as phrase
    from query_parts q cross join lateral (
      select source, n, ${normalize('source')} as norm
      from regexp_split_to_table(${split('q.raw')}, '[[:space:]]+') with ordinality u(source,n)
    ) a where a.norm <> '' and not ${typedOnly}
    group by 1,2,3,4
    union all select 1,false,false,1,raw,array[raw] from active where ${typedOnly}
  ), typed as materialized (
    select row_number() over w::int as ord, word, phrase, quoted, lead(phrase[1]) over w as following,
      lead(quoted) over w as next_quoted, lead(word) over w is null as last
    from (select distinct on (phrase,quoted) * from atoms where not negative order by phrase,quoted,ord,part) d
    window w as (order by ord, part)
    order by d.ord, d.part
  ), masks as (
    select count(*)::int as n, bit_or(1 << ord) as full_mask,
      coalesce(bit_or(1 << ord) filter (where quoted),0) as required
    from typed having count(*) between 1 and 10
  )`
}

function sourceTokens(specs, relation, key, scope) {
  const values = specs.map((s, col) => ({ ...s, col })).filter(s => wordColumn(s.type)).map(s =>
    `(${s.col}, '${s.name}', ${s.type === 'text[]' ? `p."${s.name}"` : `array[p."${s.name}"::text]`})`)
  return `scoped as materialized (
    select ${[...new Set([key,...wordNames(specs)])].map(n => 'p."' + n + '"').join(',')} from active i cross join ${relation} p where $3 = 'match'${scope.map(x => '\n      and ' + x).join('')}
  ), labels as (
    select p."${key}" as pk, v.col, v.name, a.element, a.label, ${fullFor('v.name')} as anywhere,
      coalesce($4->'prefix', ks_rules#>array['fields',v.name,'prefix'], ks_rules->'prefix') as allow_prefix,
      case when $4->'typo_tolerance' = 'false' then 0 else
        coalesce((ks_rules#>>array['fields',v.name,'max_typos'])::int, ${num('max_typos')}) end as max_edits
    from scoped p cross join lateral (values ${values.join(',\n      ')}) v(col,name,items)
    cross join lateral unnest(v.items) with ordinality a(label,element)
    where ($2 is null or $2 = v.name) and a.label is not null
  ), spans as (
    select l.pk,l.col,l.name,l.element,l.anywhere,l.allow_prefix,l.max_edits,x.n,
      sum(char_length(x.parts[1]) + char_length(x.parts[2])) over
        (partition by l.pk,l.col,l.element order by x.n)::int as hi,
      x.parts[2] as original, char_length(x.parts[2]) as len, ${normalize('x.parts[2]')} as norm
    from labels l cross join lateral regexp_matches(${split('l.label')}, '([[:space:]]*)([^[:space:]]+)', 'g')
      with ordinality x(parts,n)
  ), words as materialized (
    select pk,col,name,anywhere,allow_prefix,max_edits,original,norm,hi-len as lo,hi,
      lead(norm) over w as following, lead(hi) over w as next_hi,
      array_agg(norm) over w as phrase, array_agg(hi) over w as ends
    from spans where norm <> ''
    window w as (partition by pk,col,element order by n rows between current row and 39 following)
  ), excluded as (
    select distinct pk from words w join atoms a on a.negative and w.norm = a.phrase[1]
      and w.phrase[:cardinality(a.phrase)] = a.phrase
  )`
}

function candidates(config, specs, match, scope, relation) {
  const typed = specs.map((s,col) => ({ ...s, col })).filter(s => !wordColumn(s.type))
  const whole = typed.map(s => `
    union all select p."${config.key}", m.full_mask, ${s.col}, '${s.name}', null, null, 0, true
    from ${relation} p cross join active i cross join masks m
    where ${match(s)}${scope.map(x => '\n      and ' + x).join('')}`).join('')
  const fragments = config.fragments ? `
    union all select l.pk, m.full_mask,l.col,l.name,pos[1],pos[1]+pos[2],4,false
    from labels l cross join active i cross join masks m
    cross join lateral (select public."ks_fragments_${config.table}"(l.label,i.raw) as marks offset 0) f
    cross join lateral generate_subscripts(f.marks,1) g(n)
    cross join lateral (select array[f.marks[g.n][1],f.marks[g.n][2]] pos) mark
    where l.allow_prefix <> 'false' and l.max_edits > 0 and ${num('typo_tokens_threshold')} > 0
      and (${enabled('numeric_typos')} or i.raw !~ '(^|[[:space:]])[0-9]+([[:space:]]|$)')
      and l.name in (${list(specs.filter(s => ['text','varchar'].includes(s.type)).map(s => s.name))})` : ''
  return `pairs as (
    select w.*,t.ord,t.quoted,t.phrase as query,t.following as next_term,t.next_quoted,
      w.allow_prefix = 'true' or (w.allow_prefix = '"last"' and t.last) as prefix,
      least(w.max_edits, case
        when ${num('typo_tokens_threshold')} = 0 or (not ${enabled('numeric_typos')} and t.phrase[1] ~ '^[0-9]+$') then 0
        when char_length(t.phrase[1]) >= ${num('min_len_two_typos')} then 2
        when char_length(t.phrase[1]) >= ${num('min_len_one_typo')} then 1 else 0 end) as edits
    from words w cross join typed t cross join masks m
    where not exists (select from excluded e where e.pk=w.pk)
  ), distances as materialized (
    select pk,ord,col,name,lo,case when quoted then ends[cardinality(query)] else hi end hi,
      norm, norm=query[1] as exact, edits,
      case when quoted then case when phrase[:cardinality(query)] = query then 0 end
        when anywhere and strpos(norm,query[1]) > 0 then null
        when norm = query[1] or (prefix and starts_with(norm, query[1])) then 0
        when edits > 0 and abs(char_length(norm)-char_length(query[1])) <= edits and char_length(norm) <= 255 then
          extensions.levenshtein_less_equal(query[1],norm,edits) end as lvl
    from pairs
  ), variations as materialized (
    select * from distances where lvl <= edits
  ), spellings as (
    select ord,norm,row_number() over (partition by ord order by min(lvl), count(distinct pk) desc,norm) as candidate
    from variations where not exact and ${num('max_candidates')} > 0 group by ord,norm
  ), possible(pk,bits,col,name,lo,hi,lvl,exact) as materialized (
    select v.pk,1 << v.ord,v.col,v.name,v.lo,v.hi,v.lvl,v.exact
    from variations v left join spellings s using (ord,norm)
    where (v.exact or ${num('max_candidates')} = 0 or s.candidate <= ${num('max_candidates')})
    union all select pk,1 << ord,col,name,null,null,0,norm=query[1] from pairs
      where anywhere and not quoted and strpos(norm,query[1]) > 0
    union all select pk,1 << ord,col,name,lo,next_hi,3,false from pairs
      where ${rule('split_join')} <> 'off' and not quoted and norm || following = query[1]
    union all select pk,3 << ord,col,name,lo,hi,3,false from pairs
      where ${rule('split_join')} <> 'off' and not quoted and not next_quoted and norm = query[1] || next_term${whole}${fragments}
  )`
}

function selection(config, target) {
  const points = config.weights ? config.search.map((name, col) =>
    `case when cols & ${1 << col} <> 0 then ${config.weights[name] ?? 1} else 0 end`).join(' + ') : '0'
  return `coverage as (
    select pk,bit_or(bits) filter (where lvl=0) as exact_mask,
      bit_or(bits) filter (where lvl<=1) as one_mask,bit_or(bits) filter (where lvl<=2) as two_mask,
      bit_or(bits) filter (where lvl<=3) as joined_mask
    from possible h where not exists (select from excluded e where e.pk=h.pk) group by pk
  ), gate as (
    select case when count(*) filter (where exact_mask=m.full_mask) >= ${num('typo_tokens_threshold')} then 0
      when count(*) filter (where one_mask=m.full_mask) >= ${num('typo_tokens_threshold')} then 1 else 2 end as edits,
      count(*) filter (where two_mask=m.full_mask)=0 as bare,
      count(*) filter (where joined_mask=m.full_mask)=0 as fragments
    from coverage cross join masks m
  ), evidence as materialized (
    select h.* from possible h cross join gate g where not exists (select from excluded e where e.pk=h.pk)
      and (h.lvl <= g.edits or (h.lvl=3 and (g.bare or ${rule('split_join')}='always')) or (h.lvl=4 and g.fragments))
  ), records as (
    select pk, bit_or(bits) as seen, bit_or(1 << col) as cols, bit_or(bits) filter (where exact) as exact_mask,
      bit_or(bits) filter (where lvl=0) as direct, bit_or(bits) filter (where lvl<=1) as one_edit
    from evidence group by pk
  ), scored as materialized (
    select pk,bit_count(seen::bit(32))::int as matched,
      case when seen=direct then 0 when seen=one_edit then 1 else 2 end as lvl,
      coalesce(bit_count(exact_mask::bit(32)),0)::int as exact, ${points} as points, 0::float8 as s,seen
    from records cross join masks m where (seen & m.required) = m.required
  ), steps as (
    select n-k as dropped,(2 << k)-2 as first_mask, ((2 << k)-2) << (n-k) as last_mask
    from masks m cross join lateral generate_series(1,m.n) k
    where ${rule('matching')}='drop' and (${num('drop_tokens_threshold')} > 0 or k=m.n)
  ), attempts as (
    select d.*, count(*) as hits from steps d join scored r on
      (${rule('drop_tokens_mode')} <> 'left_to_right' and (r.seen & d.first_mask)=d.first_mask)
      or (${rule('drop_tokens_mode')} <> 'right_to_left' and (r.seen & d.last_mask)=d.last_mask)
    group by d.dropped,d.first_mask,d.last_mask
  ), chosen as materialized (
    select * from attempts order by (hits >= ${num('drop_tokens_threshold')}) desc,
      case when hits >= ${num('drop_tokens_threshold')} then dropped end, hits desc, dropped limit 1
  ), ranked as (
    select r.*, rank() over (order by matched desc, lvl) as start
    from scored r cross join masks m left join chosen d on true
    where case ${rule('matching')}
      when 'all' then seen=m.full_mask
      when 'drop' then (
        (${rule('drop_tokens_mode')} <> 'left_to_right' and (r.seen & d.first_mask)=d.first_mask)
        or (${rule('drop_tokens_mode')} <> 'right_to_left' and (r.seen & d.last_mask)=d.last_mask))
      else true end
  ), letters as materialized (
    select distinct t.ord,ch as needle
    from typed t cross join lateral string_to_table(t.phrase[1],null) part(ch)
    where (select required from masks)=0 and not exists (select from ranked)
      and ch ~ '[[:alnum:]]'
  ), shared as materialized (
    select p.pk,p.col,p.name,p.ord,p.lo,p.original,p.norm,c.needle
    from pairs p join letters c on c.ord=p.ord and strpos(p.norm,c.needle)>0
    where p.anywhere
  ), fallback as (
    select pk,bit_or(1 << ord) as seen,bit_or(1 << col) as cols,count(distinct needle)::int as letters
    from shared group by pk
    having (${rule('matching')} <> 'all' and (${rule('matching')} <> 'drop' or ${num('drop_tokens_threshold')} > 0))
      or bit_or(1 << ord)=(select full_mask from masks)
  ), tiered as (
    select * from ranked where case ${rule('matching')}
      when 'fill' then start <= ${target} when 'best' then start=1 else true end
    union all
    select pk,bit_count(seen::bit(32))::int,3,${points},letters,0::float8,seen,1 from fallback
  )`
}

/** Match on normalized words, then project spans back to the original code points.
 * A gap between adjacent ranges keeps repeated letters distinct through range_agg.
 */
function highlights(config) {
  return `needles as (
    select pk,name,lo,original,norm,query[1] as needle from pairs
    where anywhere and not quoted and strpos(norm,query[1])>0 and exists (select from ranked)
    union all select pk,name,lo,original,norm,needle from shared
  ), occurrences as (
    select h.pk,h.name,h.lo,h.original,h.norm,v.stop-char_length(h.needle) as first,v.stop
    from needles h cross join lateral (
      select sum(char_length(piece)+char_length(h.needle)) over (order by n)::int as stop,
        lead(n) over (order by n) as more
      from string_to_table(h.norm,h.needle) with ordinality t(piece,n)
    ) v where v.more is not null and ${rule('highlights')}='token'
      and h.name = any(array[${list(config.return)}]::text[])
  ), positions_in_source as (
    select pk,name,lo,hi from evidence where lo is not null and ${rule('highlights')}='token'
      and exists (select from ranked) and name = any(array[${list(config.return)}]::text[])
    union all
    select o.pk,o.name,o.lo+coalesce(x.a,o.first),o.lo+coalesce(x.b,o.stop)
    from occurrences o left join lateral (
      select min(pos-len) as a,max(pos) as b from (
        select sum(char_length(unit)) over w::int as pos,char_length(unit) as len,
          sum(char_length(${normalize('unit')})) over w::int as last_pos,
          char_length(${normalize('unit')}) as width
        from regexp_matches(o.original,U&'(.[\\0300-\\036f]*)','g') with ordinality m(parts,n)
        cross join lateral (select parts[1] as unit) u
        where char_length(o.original)<>char_length(o.norm)
        window w as (order by n)
      ) mapped where width>0 and last_pos>o.first and last_pos-width<o.stop
    ) x on true
  ), spans_by_field as (
    select pk,name,range_agg(int8range(lo::bigint*2,hi::bigint*2-${fullFor('name')}::int)) as segments
    from positions_in_source group by pk,name
  ), marks as (
    select pk,jsonb_object_agg(name,positions) as ranges from (
      select pk,name,jsonb_agg(array[lower(span)/2,(upper(span)+1)/2-lower(span)/2] order by lower(span)) as positions
      from spans_by_field cross join lateral unnest(segments) as u(span)
      group by pk,name
    ) marked group by pk
  )`
}

export function tunedCTEs(config, { specs, relation, key, match, scope, target }) {
  return [tokens(specs), sourceTokens(specs, relation, key, scope),
    candidates(config, specs, match, scope, relation), selection(config, target), highlights(config)].join(', ')
}

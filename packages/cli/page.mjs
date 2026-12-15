import { rankedQuery } from './advanced.mjs'
import { marker } from './lifecycle.mjs'

export function pageSQL(config, parts) {
  const { table, roles, return: fields } = config
  const names = 'array[' + fields.map(name => "'" + name + "'").join(',') + ']::text[]'
  const id = 'public."kizunasearch_' + table + '_page"'
  const signature = id + '(text,text,text,jsonb,jsonb)'
  // Keep the database values numeric through sorting and grouping, then serialize exact decimals for clients.
  const query = rankedQuery(config, { ...parts, project: parts.pageProject }, true)
  const { decimals } = parts
  const facet = decimals.length
    ? `case when k in (${decimals.map(n => "'" + n + "'").join(',')}) then to_jsonb(value #>> '{}') else value end`
    : 'value'
  const hit = decimals.length
    ? `jsonb_set(to_jsonb(c), '{fields}', c.fields || jsonb_build_object(${decimals.map(n => `'${n}', c.fields->>'${n}'`).join(', ')}))`
    : 'to_jsonb(c)'
  // JSON encoders can spell the same coordinate 1e-8 or 1.0E-8. PostgreSQL retains the extra scale.
  const cursorOptions = config.vector ? `case when jsonb_typeof($4->'embedding') = 'array'
      then jsonb_set($4, '{embedding}', coalesce((
        select jsonb_agg(case when jsonb_typeof(component) = 'number'
          then to_jsonb(trim_scale(component::numeric)) else component end order by ordinal)
        from jsonb_array_elements($4->'embedding') with ordinality as embedding(component, ordinal)
      ), '[]'::jsonb)) else $4 end` : '$4'
  const anchor = `'v1:' || encode(sha256(convert_to(jsonb_build_array(fingerprint,
      case when grouped is null then to_jsonb(c.id) else c.fields->grouped end,
      c.fields->sort_name)::text, 'UTF8')), 'hex')`
  return `create function ${id}(
  q text, search_field text default null, comparison text default 'match',
  options jsonb default '{}'::jsonb, page jsonb default '{}'::jsonb
) returns jsonb
language plpgsql stable security invoker
set search_path = pg_catalog, extensions
as $page$
declare
  page_size integer;
  grouped text := $5->>'group_by';
  sort_name text := $5->>'sort_by';
  descending boolean;
  facets text[];
  fingerprint text;
  response jsonb;
  saved text := current_setting('pgroonga.match_escalation_threshold', true);
begin
  if $5 is null or jsonb_typeof($5) <> 'object' then
    raise exception 'Invalid page settings';
  end if;
  if ($5 - array['cursor','limit','facets','group_by','sort_by','descending']) <> '{}'::jsonb
    or ($5 ? 'limit' and (jsonb_typeof($5->'limit') <> 'number' or $5->>'limit' !~ '^([1-9][0-9]?|100)$'))
    or ($5 ? 'descending' and jsonb_typeof($5->'descending') <> 'boolean')
    or ($5 ? 'facets' and jsonb_typeof($5->'facets') <> 'array')
    or ($5 ? 'group_by' and (grouped is null or grouped <> all(${names})))
    or ($5 ? 'sort_by' and (sort_name is null or sort_name <> all(${names})))
    then raise exception 'Invalid page settings'; end if;
  if jsonb_array_length($5->'facets') > 8 then raise exception 'Invalid page settings'; end if;
  facets := array(select jsonb_array_elements_text($5->'facets'));
  if not facets <@ ${names} then raise exception 'Invalid page settings'; end if;
  if $5 ? 'cursor' and coalesce($5->>'cursor','') !~ '^v1:[0-9a-f]{64}$' then
    raise exception 'Start a new page sequence for this request';
  end if;
  page_size := coalesce(($5->>'limit')::integer,20);
  descending := coalesce(($5->>'descending')::boolean,false);
  fingerprint := encode(sha256(convert_to(jsonb_build_array(current_user,current_setting('request.jwt.claims',true),
    '${marker(config)}', $1, $2, $3, ${cursorOptions}, $5 - 'cursor')::text, 'UTF8')), 'hex');
  perform set_config('pgroonga.match_escalation_threshold', '-1', true);
  with matches(id,fields,score,positions,distance_m,missing) as materialized (
${query}
  ), ordered as (
    select m.*,row_number() over(order by
      case when not descending then nullif(fields->sort_name,'null'::jsonb) end asc nulls last,
      case when descending then nullif(fields->sort_name,'null'::jsonb) end desc nulls last,
      case when $4->>'sort' = 'distance' then distance_m end,
      score desc,id) as seq
    from matches m
  ), grouped_rows as (
    select o.*,row_number() over(partition by case when grouped is null then to_jsonb(o.id) else o.fields->grouped end order by seq) as member
    from ordered o
  ), candidates as (
    select *,row_number() over(order by seq) as rn from grouped_rows where member=1
  ), bounds as (
    select case when $5 ? 'cursor' then
      (select c.rn from candidates c where ${anchor} = $5->>'cursor')
      else 0::bigint end as start_row
  ), buckets as (
    select k, m.fields->k as value, count(*) as n
    from matches m cross join (select distinct unnest(facets) as k) keys
    where m.fields ? k group by k,m.fields->k
  ), counts as (
    select *,row_number() over(partition by k order by n desc,value) as bucket from buckets
  ), summaries as (
    select k,jsonb_build_object('truncated', count(*)>50,
      'values',jsonb_agg(jsonb_build_object('value',${facet},'count',n) order by bucket) filter(where bucket<=50)) as summary
    from counts group by k
  )
  select jsonb_build_object('total',(select count(*) from matches),
    'count_scope',case when $4->>'mode' in ('hybrid','semantic') then 'candidates' else 'matches' end,
    'groups',(select count(*) from candidates),
    'facets',coalesce((select jsonb_object_agg(k,summary) from summaries),'{}'::jsonb),
    'hits',coalesce((select jsonb_agg(${hit}-array['seq','member','rn'] order by rn)
      from candidates c where rn>start_row and rn<=start_row+page_size),'[]'::jsonb),
    'next_cursor',case when (select count(*) from candidates)>start_row+page_size
      then (select ${anchor} from candidates c where c.rn = start_row+page_size) end)
      into response from bounds where start_row is not null;
  perform set_config('pgroonga.match_escalation_threshold', coalesce(saved, '0'), true);
  if response is null then raise exception 'Start a new page sequence for this request'; end if;
  return response;
end
$page$;
comment on function ${signature} is '${marker(config)}';
revoke all on function ${signature} from public, anon, authenticated;
grant execute on function ${signature} to ${roles.join(', ')};`
}

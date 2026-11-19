import { plan } from './planner.mjs'

const digest = /^[0-9a-f]{64}$/
const textTypes = new Set(['text', 'varchar'])

export function modelSpec(model, revision) {
  if (typeof model !== 'string' || !/^[a-z0-9._:/-]{1,128}$/i.test(model) || /cloud/i.test(model)) {
    throw Error('Choose an installed local model name, including its tag.')
  }
  if (typeof revision !== 'string' || !digest.test(revision)) {
    throw Error('Provide the 64 lowercase hexadecimal digits of the local model digest.')
  }
  return { model, revision }
}

export function embeddingTarget(input, field) {
  const { config } = plan(input)
  const { table, key, vector, search, types } = config
  const eligibleFields = search.filter(name => textTypes.has(types[name]))
  field ??= eligibleFields.length === 1 ? eligibleFields[0] : undefined
  if (!vector || key === vector || search.includes(vector) || !eligibleFields.includes(field) || field === key) {
    throw Error('Choose a vector column and one indexed text field separate from the primary key.')
  }
  // A stable suffix keeps object names within PostgreSQL's 63-byte limit.
  let hash = 2166136261
  for (const c of vector) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619)
  const schema = 'ks_vec_' + table + '_' + (hash >>> 0).toString(16).padStart(8, '0')
  const relation = 'public."' + table + '"'
  const marker = 'KizunaSearch:refresh:1 ' + [table, key, field, vector].join('/')
  return { config, schema, relation, marker, table, key, field, vector }
}

function guarded(target) {
  const { schema, marker, relation } = target
  return `do $guard$
begin
  if not exists (select from pg_namespace n
    where n.nspname = '${schema}' and n.nspowner = current_user::regrole
      and obj_description(n.oid, 'pg_namespace') = '${marker}')
    or not exists (select from pg_trigger t
      where t.tgrelid = '${relation}'::regclass and t.tgname = '${schema}'
        and t.tgenabled in ('O', 'A')
        and t.tgfoid = to_regprocedure('${schema}.invalidate()'))
  then raise exception 'Check the refresh generation, source field and owner.'; end if;
end
$guard$;`
}

function setup(target, { model, revision, eligible }) {
  const { schema, relation, marker, key, vector, field, config } = target
  modelSpec(model, revision)
  if (eligible != null && (typeof eligible !== 'string' || config.types[eligible] !== 'bool')) {
    throw Error('Choose an indexed boolean eligibility column.')
  }
  const changed = eligible ? ` or new."${eligible}" is distinct from old."${eligible}"` : ''
  const visible = eligible ? `p."${eligible}" is true and ` : ''
  return `begin;
set local lock_timeout = '3s';
set local search_path = pg_catalog;
lock table ${relation} in share row exclusive mode;
do $check$
begin
  if not exists (
    select from pg_class c
    join pg_index i on i.indrelid = c.oid and i.indisprimary and i.indnkeyatts = 1
    join pg_attribute a on a.attrelid = c.oid and a.attnum = i.indkey[0]
    where c.oid = '${relation}'::regclass and c.relkind = 'r' and c.relrowsecurity
      and a.attname = '${key}' and c.relowner = current_user::regrole
  ) then raise exception 'Run as the table owner and check row security and the primary key.'; end if;
  if not exists (select from pg_attribute
    where attrelid = '${relation}'::regclass and attname = '${vector}' and not attisdropped
      and atttypid = 'extensions.vector'::regtype and atttypmod between 1 and 2000 and not attnotnull
      and attgenerated = '')
  then raise exception 'Choose a nullable vector column with fixed dimensions.'; end if;
  if not exists (select from pg_attribute
    where attrelid = '${relation}'::regclass and attname = '${field}' and not attisdropped
      and atttypid in ('text'::regtype, 'varchar'::regtype) and attgenerated = '')
  then raise exception 'Choose a text or varchar source column.'; end if;
  if exists (select from ${relation} where "${vector}" is not null)
  then raise exception 'Use an empty vector column for a new generation.'; end if;
end
$check$;

create schema "${schema}";
comment on schema "${schema}" is '${marker}';
revoke all on schema "${schema}" from public, anon, authenticated;
create table ${schema}.generation (
  singleton boolean primary key default true check (singleton),
  generation uuid not null default gen_random_uuid(),
  model text not null,
  revision text not null,
  dimensions integer not null
);
insert into ${schema}.generation(model, revision, dimensions)
select '${model}', '${revision}', atttypmod from pg_attribute
where attrelid = '${relation}'::regclass and attname = '${vector}' and not attisdropped;

create table ${schema}.failures as
select "${key}" as source_id from ${relation} with no data;
alter table ${schema}.failures
  add primary key (source_id),
  add foreign key (source_id) references ${relation} ("${key}") on delete cascade on update cascade,
  add column source_version text not null,
  add column input_hash text not null,
  add column attempts integer not null,
  add column failed_at timestamptz not null default clock_timestamp();
alter table ${schema}.generation enable row level security;
alter table ${schema}.failures enable row level security;

create function ${schema}.invalidate() returns trigger
language plpgsql security invoker set search_path = pg_catalog as $invalidate$
begin
  if tg_op = 'INSERT' then
    new."${vector}" := null;
  elsif new."${field}" is distinct from old."${field}"${changed}
    or new."${key}" is distinct from old."${key}" then
    new."${vector}" := null;
  elsif new."${vector}"::text is distinct from old."${vector}"::text and not exists (
    select from pg_namespace where nspname = '${schema}' and nspowner = current_user::regrole
  ) then
    raise insufficient_privilege using message = 'Only the embedding operator can update a managed vector.';
  end if;
  return new;
end
$invalidate$;
revoke all on function ${schema}.invalidate() from public, anon, authenticated;
create trigger "${schema}" before insert or update on ${relation}
for each row execute function ${schema}.invalidate();

create view ${schema}.jobs with (security_invoker = true) as
select p."${key}" as source_id, p."${key}"::text as id,
  p."${field}"::text as input, p.xmin::text as source_version,
  h.input_hash, g.generation, g.model, g.revision, g.dimensions,
  coalesce(f.attempts, 0) as attempts, f.failed_at,
  case when not (${visible}coalesce(p."${field}" ~ '[^[:space:]]', false)) then 'excluded'
    when p."${vector}" is not null then 'current'
    when f.attempts is not null then 'failed'
    else 'pending' end as state
from ${relation} p
cross join ${schema}.generation g
cross join lateral (select encode(sha256(convert_to(p."${field}", 'UTF8')), 'hex') as input_hash) h
left join ${schema}.failures f on f.source_id = p."${key}"
  and f.source_version = p.xmin::text and f.input_hash = h.input_hash;
revoke all on all tables in schema "${schema}" from public, anon, authenticated;
commit;
`
}

function readQueue(target, operation, limit) {
  const { schema } = target
  const read = operation === 'status'
    ? `select g.generation, g.model, g.revision, g.dimensions,
  count(*) filter (where j.state = 'current') as current,
  count(*) filter (where j.state = 'pending') as pending,
  count(*) filter (where j.state = 'failed') as failed,
  count(*) filter (where j.state = 'excluded') as excluded
from ${schema}.generation g left join ${schema}.jobs j using (generation)
group by g.generation, g.model, g.revision, g.dimensions;`
    : `select coalesce(jsonb_agg(to_jsonb(batch)), '[]'::jsonb) as jobs
from (
  select id, input, input_hash, source_version, generation, model, revision, dimensions, attempts
  from ${schema}.jobs
  where state = '${operation === 'retry' ? 'failed' : 'pending'}'
  order by failed_at nulls first, source_id
  limit ${limit}
) as batch;`
  return `begin read only;
set local search_path = pg_catalog;
${guarded(target)}
${read}
commit;
`
}

function detach(target) {
  const { schema, relation } = target
  return `begin;
set local lock_timeout = '3s';
set local search_path = pg_catalog;
lock table ${relation} in share row exclusive mode;
${guarded(target)}
drop trigger "${schema}" on ${relation};
drop function ${schema}.invalidate();
drop view ${schema}.jobs;
drop table ${schema}.failures, ${schema}.generation;
drop schema "${schema}" restrict;
commit;
`
}

export function refreshPlan(config, input) {
  const target = embeddingTarget(config, input.field)
  const operation = input.operation
  if (!['setup', 'status', 'backfill', 'retry', 'detach'].includes(operation)) {
    throw Error('Choose setup, status, backfill, retry or detach.')
  }
  const limit = input.limit ?? 25
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
    throw Error('Choose a batch limit between 1 and 100.')
  }
  const sql = operation === 'setup' ? setup(target, input)
    : operation === 'detach' ? detach(target) : readQueue(target, operation, limit)
  const { table, field, vector } = target
  return { operation, table, field, vector, readOnly: !['setup', 'detach'].includes(operation), sql }
}

export { guarded as refreshGuard }

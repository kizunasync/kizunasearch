export const prefix = 'KizunaSearch:v3 '
/** Marker prefix of releases before 0.1.1-alpha.2, accepted when reading and removing their objects. */
export const legacyPrefix = 'KizunaSearch:v2 '
export const signature = () => 'text,text,text,jsonb'
export const marker = config => prefix + JSON.stringify(config)
export const tagged = (config, index) => `comment on index public."${index}" is '${marker(config)}';`
export const wordColumn = type => type === 'text' || type === 'varchar' || type === 'text[]'

export function searchIndex(table, position, type) {
  return { name: 'ss_' + table + '_' + (position + 1), method: type === 'numeric' ? 'btree' : 'pgroonga' }
}

export function removal(previous, advanced) {
  const { table, search } = previous
  const name = 'kizunasearch_' + table
  const rpcs = ['text,text,text', signature()].map(args => `to_regprocedure('public."${name}"(${args})')`).join(', ')
  const typos = search.some(column => wordColumn(previous.types[column])) && `public."ks_typos_${table}"(text,text)`
  const page = `public."${name}_page"(text,text,text,jsonb,jsonb)`
  const fragment = `public."ks_fragments_${table}"(text,text)`
  const checks = [
    ...search.map((column, i) => searchIndex(table, i, previous.types[column])),
    ...advanced.indexes
  ]
  const owned = `('${marker(previous)}', '${legacyPrefix + JSON.stringify(previous)}')`
  return `lock table public."${table}" in share row exclusive mode;
do $ownership$
begin
  if not exists (select from pg_proc where oid in (${rpcs}))
    or exists (select from pg_proc where oid in (${rpcs})
      and (prosecdef or coalesce(obj_description(oid, 'pg_proc'), '') not in ${owned}))
  then raise exception 'Search changed or lacks an ownership marker. Inspect the project again.'; end if;
  ${typos ? `if exists (select from pg_proc where oid = to_regprocedure('${typos}')
    and (prosecdef or coalesce(obj_description(oid, 'pg_proc'), '') not in ${owned}))
  then raise exception 'Typo function changed. Inspect the project again.'; end if;` : ''}
  if not exists (select from pg_proc where oid = '${page}'::regprocedure and not prosecdef
    and obj_description(oid, 'pg_proc') in ${owned})
  then raise exception 'Page function changed. Inspect the project again.'; end if;
  ${previous.fragments ? `if not exists (select from pg_proc where oid = '${fragment}'::regprocedure and not prosecdef
    and obj_description(oid, 'pg_proc') in ${owned})
  then raise exception 'Fragment function changed. Inspect the project again.'; end if;` : ''}
  if (select count(*) from pg_class c join pg_index i on c.oid = i.indexrelid
    join pg_am a on a.oid = c.relam
    where i.indrelid = 'public."${table}"'::regclass and not i.indisprimary and not i.indisunique
      and obj_description(c.oid, 'pg_class') in ${owned}
      and (${checks.map(index => `(c.relname = '${index.name}' and a.amname = '${index.method}')`).join('\n        or ')})) <> ${checks.length}
  then raise exception 'Check the index owners and definitions. No changes made.'; end if;
end
$ownership$;
drop function ${page};
drop function if exists public."${name}"(text,text,text);
drop function if exists public."${name}"(${signature()});
${typos ? `drop function if exists ${typos};` : ''}
${previous.fragments ? `drop function ${fragment};` : ''}
${checks.map(i => `drop index public."${i.name}";`).join('\n')}`
}

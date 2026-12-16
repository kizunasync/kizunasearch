const tuningPrefix = 'KizunaSearch:v6 '
const previousTuningPrefix = 'KizunaSearch:v5 '
export const tuningAliases = { min_len_1typo: 'min_len_one_typo', min_len_2typo: 'min_len_two_typos' }
const fragmentPrefix = 'KizunaSearch:v4 '
const currentPrefix = 'KizunaSearch:v3 '
const legacyPrefixes = [currentPrefix, 'KizunaSearch:v2 ']
const fragmentPrefixes = [fragmentPrefix, ...legacyPrefixes]
export const markerPrefixes = [tuningPrefix, previousTuningPrefix, ...fragmentPrefixes]
export const catalogMarkerPattern = '^(' + markerPrefixes.join('|') + ')'
export const markerPrefix = config => config.tuning ? tuningPrefix : config.fragments ? fragmentPrefix : currentPrefix
export const signature = () => 'text,text,text,jsonb'
export const marker = config => markerPrefix(config) + JSON.stringify(config)
export const tagged = (config, index) => `comment on index public."${index}" is '${marker(config)}';`
export const wordColumn = type => type === 'text' || type === 'varchar' || type === 'text[]'

export function searchFunctionAccess(config, declaration) {
  return `comment on function ${declaration} is '${marker(config)}';
revoke all on function ${declaration} from public, anon, authenticated;
grant execute on function ${declaration} to ${config.roles.join(', ')};`
}

export function searchIndex(table, position, type) {
  return { name: 'ss_' + table + '_' + (position + 1), method: type === 'numeric' ? 'btree' : 'pgroonga' }
}

export function removal(previous, advanced) {
  const { table, search } = previous
  const name = 'kizunasearch_' + table
  const rpcs = ['text,text,text', signature()].map(args => `to_regprocedure('public."${name}"(${args})')`).join(', ')
  const typos = !previous.tuning && search.some(column => wordColumn(previous.types[column])) && `public."ks_typos_${table}"(text,text)`
  const page = `public."${name}_page"(text,text,text,jsonb,jsonb)`
  const fragment = `public."ks_fragments_${table}"(text,text)`
  const checks = [
    ...search.map((column, i) => searchIndex(table, i, previous.types[column])),
    ...advanced.indexes
  ]
  const compatible = previous.tuning ? [marker(previous)] :
    (previous.fragments ? fragmentPrefixes : legacyPrefixes).map(prefix => prefix + JSON.stringify(previous))
  if (previous.tuning && ![previous.tuning, ...Object.values(previous.tuning.fields ?? {})]
    .some(settings => Object.hasOwn(settings, 'full_tolerance'))) {
    // A v5 marker stores the original keys in canonical order, including any same-named columns.
    const names = Object.entries(tuningAliases)
    const tuning = Object.fromEntries(Object.entries(previous.tuning).map(([key, value]) =>
      [names.find(([, current]) => current === key)?.[0] ?? key, value]))
    compatible.push(previousTuningPrefix + JSON.stringify({ ...previous, tuning }))
  }
  const owned = '(' + compatible.map(value => `'${value}'`).join(', ') + ')'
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

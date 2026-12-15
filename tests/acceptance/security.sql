begin;

insert into public.places (id, title, category, location, published)
select 100, 'Unpublished café', 'cafe', location, false
from public.places where id = 1;

do $guard$
declare
  api_role text;
  relation regclass;
  proc record;
  functions_seen int := 0;
begin
  foreach api_role in array array['anon', 'authenticated'] loop
    if exists (select from pg_roles where rolname = api_role and (rolsuper or rolbypassrls)) then
      raise exception '% bypasses row security', api_role;
    end if;
    foreach relation in array array['public.products'::regclass, 'public.places'::regclass] loop
      if not (select relrowsecurity from pg_class where oid = relation)
         or not has_table_privilege(api_role, relation, 'SELECT')
         or has_table_privilege(api_role, relation, 'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
         or has_any_column_privilege(api_role, relation, 'INSERT,UPDATE,REFERENCES') then
        raise exception 'Unexpected permissions for % on %', api_role, relation;
      end if;
    end loop;
  end loop;

  for proc in
    select oid, proname, proacl, proowner, prosecdef, proconfig
    from pg_proc
    where pronamespace = 'public'::regnamespace and proname in (
      'kizunasearch_products', 'kizunasearch_products_page', 'ks_fragments_products', 'ks_typos_products',
      'kizunasearch_places', 'kizunasearch_places_page', 'ks_typos_places'
    )
  loop
    functions_seen := functions_seen + 1;
    if proc.prosecdef or not coalesce(proc.proconfig && array[
           'search_path=pg_catalog', 'search_path=pg_catalog, extensions'
       ], false) or exists (
         select from aclexplode(coalesce(proc.proacl, acldefault('f', proc.proowner)))
         where grantee = 0 and privilege_type = 'EXECUTE'
       ) or not has_function_privilege('anon', proc.oid, 'EXECUTE')
         or not has_function_privilege('authenticated', proc.oid, 'EXECUTE') then
      raise exception 'Unexpected execution policy on %', proc.proname;
    end if;
  end loop;
  if functions_seen <> 7 then raise exception 'Missing or overloaded demo function'; end if;

  if (select count(*) from public.products where not published) <> 1
     or (select count(*) from public.places where not published) <> 1 then
    raise exception 'Both fixtures must contain a private control row';
  end if;
end;
$guard$;

create function pg_temp.verify_demo_reader() returns void
language plpgsql security invoker set search_path = pg_catalog as $guard$
begin
  if (select count(*) from public.products) <> 128
     or (select count(*) from public.places) <> 12
     or exists (select from public.products where id = 9)
     or exists (select from public.places where id = 100)
     or exists (select from public.kizunasearch_products('Prototype') where id = '9')
     or exists (select from public.kizunasearch_places('café') where id = '100')
     or (public.kizunasearch_products_page('', options => '{"mode":"browse"}')->>'total')::int <> 128
     or (select count(*) from public.kizunasearch_products('headphones')) <> 4 then
    raise exception 'Row visibility changed for %', current_user;
  end if;
end;
$guard$;
set local role anon;
select pg_temp.verify_demo_reader();
set local role authenticated;
select pg_temp.verify_demo_reader();
reset role;
commit;

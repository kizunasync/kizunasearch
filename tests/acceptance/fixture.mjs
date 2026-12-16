import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { startFixture } from '../../examples/cmdk/demo/database.mjs'
import { plan } from '../../packages/cli/planner.mjs'

const uuid = randomUUID()
export const types = [
  ['text', 'Blue studio headphones', 'blue'],
  ['varchar', 'Résumé', 'résumé'],
  ['text[]', '{Violet lake,Stone}', 'violet'],
  ['varchar[]', '{Fruit,Audio}', 'Audio'],
  ['jsonb', '{"label":"Emerald"}', 'emerald'],
  ['int4[]', '{20,21}', '{20,21}'],
  ['uuid', uuid, uuid],
  ['bool', 'true', 'true'],
  ['int2', '17', '17'],
  ['int4', '200000', '200000'],
  ['int8', '9007199254740993', '9007199254740993'],
  ['float4', '1.25', '1.25'],
  ['float8', '-0.125', '-0.125'],
  ['timestamp', '2025-01-02 00:00:00', '2025-01-02'],
  ['timestamptz', '2025-01-03T00:00:00Z', '2025-01-03T01:00:00+01'],
  ['numeric(22,2)', '9007199254740993.01', '9007199254740993.01'],
]

function typedFixture() {
  const names = types.map((_, i) => 'c' + i)
  const columns = types.map(([type], i) => names[i] + ' ' + type).join(', ')
  const values = types.map(([, value]) => "'" + value + "'").join(', ')
  const config = {
    table: 'typed', key: 'id', search: names, return: ['c0', 'c15'],
    types: Object.fromEntries(types.map(([type], i) => [names[i], type])),
    filters: true, proximity: true, roles: ['anon', 'authenticated'],
  }
  return `
    create table public.typed (id int primary key, ${columns});
    alter table public.typed enable row level security;
    create policy visible on public.typed for select to anon, authenticated using (id = 1);
    revoke all on public.typed from public, anon, authenticated;
    grant select on public.typed to anon, authenticated;
    insert into public.typed values (1, ${values}), (2, ${values});
    ${plan(config).sql}
  `
}

export function tunedFixture() {
  const config = {
    table: 'tuned_items', key: 'id', search: ['name', 'sku'], return: ['name', 'sku'],
    tuning: {}, roles: ['anon'],
  }
  return `
    create table public.tuned_items (id integer primary key, name text not null, sku text not null, published boolean not null);
    insert into public.tuned_items select id, name, '4321', published from public.products;
    alter table public.tuned_items enable row level security;
    create policy visible on public.tuned_items for select to anon using (published);
    revoke all on public.tuned_items from public, anon, authenticated;
    grant select on public.tuned_items to anon;
    ${plan(config).sql}
  `
}

export async function database(...extraSql) {
  const files = ['catalog/catalog.sql', 'catalog/products.sql', 'places/places.sql', 'places/search.sql']
  const sql = files.map(file => readFileSync(new URL('../../docs/generated/' + file, import.meta.url), 'utf8'))
  return startFixture(...sql, readFileSync(new URL('security.sql', import.meta.url), 'utf8'), typedFixture(), ...extraSql)
}
